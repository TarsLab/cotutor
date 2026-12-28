/**
 * 会员讲稿切换前把恢复凭据写进新代。确认故障先隔离修订，再原子切回已核对的旧代。
 * 写完隔离标记时若进程退出，下次本机检查可接着回退。网络错误和普通低版本清单不构成撤回。
 */
import { randomUUID } from 'node:crypto';
import { lstat, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises';
import { basename, dirname, join } from 'node:path';
import { z } from 'zod';
import type { Workspace } from '../schema/index.ts';
import { MATH_2B_SOURCE } from '../schema/book-squares.ts';
import { verifyProgramPatch } from '../schema/program-patch.ts';
import { activeZoneDir, guideObjectsDir, installedZonesDir, withZoneWrite } from './textbook-disk.ts';
import { generationHash, hash } from './textbook-update.ts';
import { guideProgramsComplete } from './textbook-guide-programs.ts';
import { readZoneBook } from './textbook-zones.ts';

const kindSchema = z.enum(['book', 'page', 'program']);
export type GuideKind = z.infer<typeof kindSchema>;
const digest = z.string().regex(/^[a-f0-9]{64}$/);
export const GuideRestoreSchema = z.strictObject({
  v: z.literal(1), source: digest, kind: kindSchema, revision: z.int().positive(),
  previous: z.uuid(), original: digest, applied: digest, editable: digest,
  previousKind: z.literal('program').optional(),
}).refine(r => !r.previousKind || r.kind === 'book' && r.source === MATH_2B_SOURCE, '只有二下整册可接续第 61 页试点');
export const guideRestoreFile = '.guide-restore';
const missing = (e: unknown) => (e as NodeJS.ErrnoException).code === 'ENOENT';

function marker(root: string, revision: number, kind: GuideKind) {
  if (!Number.isSafeInteger(revision) || revision < 1) throw Error('无效的讲稿修订');
  return join(root, '.blocked-' + kindSchema.parse(kind) + '-' + revision);
}
export async function isGuideBlocked(root: string, revision: number, kind: GuideKind) {
  try { await lstat(marker(root, revision, kind)); return true; }
  catch (e) { if (missing(e)) return false; throw e; }
}
export async function blockGuideRevision(root: string, revision: number, kind: GuideKind) {
  try { await writeFile(marker(root, revision, kind), '', { flag: 'wx' }); }
  catch (e) { if ((e as NodeJS.ErrnoException).code !== 'EEXIST') throw e; }
}

// 分开核对人工可编辑的目录和页。生成索引损坏可恢复，工作台或外部编辑过的页面不能自动换走。
async function editableStamp(dir: string) {
  const names = (await readdir(dir)).filter(n => !n.startsWith('.') && n.endsWith('.json')).sort();
  const pairs = [];
  for (const name of names) pairs.push([name, hash(await readFile(join(dir, name)))]);
  return hash(JSON.stringify(pairs));
}

export async function prepareGuideRestore(active: string, target: string, source: string, revision: number, kind: GuideKind, previousKind?: 'program') {
  const data = GuideRestoreSchema.parse({ v: 1, source, revision, kind, previousKind, previous: basename(active),
    original: await generationHash(active), applied: await generationHash(target), editable: await editableStamp(target) });
  await writeFile(join(target, guideRestoreFile), JSON.stringify(data), { flag: 'wx' });
}

async function proof(dir: string, source: string) {
  const raw = await readFile(join(dir, guideRestoreFile), 'utf8').catch(e => { if (!missing(e)) throw e; });
  if (!raw) return;
  const value = GuideRestoreSchema.parse(JSON.parse(raw));
  if (value.source === source) return value;
}

async function revisionOf(dir: string, source: string, kind: GuideKind) {
  if (kind === 'program') {
    const manifest = JSON.parse(await readFile(join(dir, '.program.json'), 'utf8'));
    const checked = verifyProgramPatch(await readFile(join(dir, '.program.zones.json')), manifest);
    return checked.source === source ? checked.revision : undefined;
  }
  const pack = (await readZoneBook(dir))?.pack;
  if (!pack?.commit || pack.sha256 !== source || !pack.units?.length || !pack.digest) return;
  const page = pack.units.length === 1 && pack.units[0].id === 'math-2a-p76';
  return page === (kind === 'page') ? pack.revision : undefined;
}

async function validFile(file: string, expected: string) {
  try {
    if (!(await lstat(file)).isFile()) return null;
    const bytes = await readFile(file);
    return hash(bytes) === expected ? bytes : null;
  } catch (e) { if (missing(e)) return null; throw e; }
}

// 每代的 JSON 摘要已经涵盖了题号和录音索引。共享对象另存在册目录中，回退前必须逐一核对。
export async function guideGenerationComplete(objects: string, dir: string) {
  const entries = z.record(z.string(), digest).parse(JSON.parse(await readFile(join(dir, '.questions.json'), 'utf8')));
  if (!await guideProgramsComplete(objects, dir)) return false;
  if (!Object.keys(entries).length) return true;
  const directory = async (path: string) => (await lstat(path).catch(e => { if (!missing(e)) throw e; }))?.isDirectory();
  if (!await directory(dirname(objects)) || !await directory(objects) || !await directory(join(objects, 'questions'))) return false;
  const seen = new Set<string>();
  for (const sha of new Set(Object.values(entries))) {
    const question = await validFile(join(objects, 'questions', sha + '.json'), sha);
    if (!question) return false;
    for (const clip of JSON.parse(question.toString('utf8')).audio?.clips ?? []) {
      if (!seen.size && !await directory(join(objects, 'audio'))) return false;
      const id = digest.parse(clip.sha256);
      if (!seen.has(id) && !await validFile(join(objects, 'audio', id + '.mp3'), id)) return false;
      seen.add(id);
    }
  }
  return true;
}

type Failure = {
  active: string; kind: GuideKind; revision: number;
  withdrawn?: number[]; current?: () => Promise<boolean>;
};

/** 无参数时可离线执行，只处理完整性故障或中断的恢复。有信号时必须匹配本次实际使用的安装代。 */
export async function recoverGuide(ws: Workspace, source: string, failure?: Failure, resumeOnly = false) {
  if (ws.sandbox || !digest.safeParse(source).success) return false;
  const root = installedZonesDir(ws.root, source), objects = guideObjectsDir(ws.root, source);
  return withZoneWrite(root, async () => {
    const active = await activeZoneDir(root);
    if (active === root || failure && failure.active !== active) return false;
    if (!(await lstat(dirname(active))).isDirectory() || !(await lstat(active)).isDirectory()) return false;
    let info = await proof(active, source);
    if (failure) {
      if (failure.current && !await failure.current() || failure.withdrawn && !failure.withdrawn.includes(failure.revision)) return false;
      if (info ? info.kind !== failure.kind || info.revision !== failure.revision :
          await revisionOf(active, source, failure.kind) !== failure.revision) return false;
      // 当前版最后写。这样中途退出也不会因漏记更早的撤回而退到另一份坏稿。
      for (const n of failure.withdrawn ?? []) if (n !== failure.revision) await blockGuideRevision(root, n, failure.kind);
      // 手校只阻止自动换走页面，已确认撤回的程序仍须立即停用。
      if (failure.withdrawn) await blockGuideRevision(root, failure.revision, failure.kind);
    }
    if (!info) {
      if (failure && !failure.withdrawn) await blockGuideRevision(root, failure.revision, failure.kind);
      return false;
    }
    const { revision, kind, editable } = info;
    const blocked = await isGuideBlocked(root, revision, kind);
    if (resumeOnly && !blocked || await editableStamp(active) !== editable) return false;
    if (!failure && !blocked &&
        await generationHash(active) === info.applied && await guideGenerationComplete(objects, active)) return false;
    if (!blocked) await blockGuideRevision(root, revision, kind);
    const visited = new Set([basename(active)]);
    while (info && !visited.has(info.previous)) {
      const name: string = info.previous, prior: string = join(root, '.packages', name);
      visited.add(name);
      if (!(await lstat(prior).catch(e => { if (!missing(e)) throw e; }))?.isDirectory() || await generationHash(prior) !== info.original) return false;
      // 两种发布序列独立编号、独立停用。只能沿写入时明确记录的整册 → 试点边界回查。
      const priorKind: GuideKind = info.previousKind ?? info.kind;
      const previous = await revisionOf(prior, source, priorKind);
      if (!previous || priorKind === info.kind && previous >= info.revision) return false;
      if (!await isGuideBlocked(root, previous, priorKind) && await guideGenerationComplete(objects, prior)) {
        const temp = join(root, '.' + randomUUID() + '.tmp');
        try {
          await writeFile(temp, name, { flag: 'wx' });
          if (await activeZoneDir(root) !== active || await editableStamp(active) !== editable ||
              failure?.current && !await failure.current()) return false;
          await rename(temp, join(root, '.current'));
        } finally { await rm(temp, { force: true }); }
        return true;
      }
      info = await proof(prior, source);
      if (info && (info.revision !== previous || info.kind !== priorKind)) return false;
    }
    return false;
  });
}
