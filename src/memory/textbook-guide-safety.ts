/**
 * 会员讲稿切换前把恢复凭据写进新代。确认故障先隔离修订，再原子切回已核对的旧代。
 * 写完隔离标记时若进程退出，下次本机检查可接着回退。网络错误和普通低版本清单不构成撤回。
 */
import { randomUUID } from 'node:crypto';
import { lstat, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises';
import { basename, dirname, join } from 'node:path';
import { z } from 'zod';
import type { Workspace } from '../schema/index.ts';
import { activeZoneDir, guideObjectsDir, installedZonesDir, withZoneWrite } from './textbook-disk.ts';
import { generationHash, hash } from './textbook-update.ts';
import { guideProgramsComplete } from './textbook-guide-programs.ts';
import { readZoneBook } from './textbook-zones.ts';

const digest = z.string().regex(/^[a-f0-9]{64}$/);
export const GuideRestoreSchema = z.strictObject({
  v: z.literal(1), source: digest, kind: z.literal('book'), revision: z.int().positive(),
  previous: z.uuid(), original: digest, applied: digest, editable: digest,
});
export const guideRestoreFile = '.guide-restore';
const missing = (e: unknown) => (e as NodeJS.ErrnoException).code === 'ENOENT';

function marker(root: string, revision: number) {
  if (!Number.isSafeInteger(revision) || revision < 1) throw Error('无效的讲稿修订');
  return join(root, '.blocked-book-' + revision);
}
export async function isGuideBlocked(root: string, revision: number) {
  try { await lstat(marker(root, revision)); return true; }
  catch (e) { if (missing(e)) return false; throw e; }
}
export async function blockGuideRevision(root: string, revision: number) {
  try { await writeFile(marker(root, revision), '', { flag: 'wx' }); }
  catch (e) { if ((e as NodeJS.ErrnoException).code !== 'EEXIST') throw e; }
}

// 分开核对人工可编辑的目录和页。生成索引损坏可恢复，工作台或外部编辑过的页面不能自动换走。
async function editableStamp(dir: string) {
  const names = (await readdir(dir)).filter(n => !n.startsWith('.') && n.endsWith('.json')).sort();
  const pairs = [];
  for (const name of names) pairs.push([name, hash(await readFile(join(dir, name)))]);
  return hash(JSON.stringify(pairs));
}

export async function prepareGuideRestore(active: string, target: string, source: string, revision: number) {
  const data = GuideRestoreSchema.parse({ v: 1, source, revision, kind: 'book', previous: basename(active),
    original: await generationHash(active), applied: await generationHash(target), editable: await editableStamp(target) });
  await writeFile(join(target, guideRestoreFile), JSON.stringify(data), { flag: 'wx' });
}

async function proof(dir: string, source: string) {
  const raw = await readFile(join(dir, guideRestoreFile), 'utf8').catch(e => { if (!missing(e)) throw e; });
  if (!raw) return;
  const value = GuideRestoreSchema.parse(JSON.parse(raw));
  if (value.source === source) return value;
}

async function revisionOf(dir: string, source: string) {
  const pack = (await readZoneBook(dir))?.pack;
  if (!pack?.commit || pack.sha256 !== source || !pack.units?.length || !pack.digest) return;
  return pack.revision;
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
  return !!await guideGenerationStats(objects, dir);
}

/** 家长打开数学课本详情时复用恢复前的只读校验。只数本代题稿实际引用的对象，旧版残留的声音不算。 */
export async function guideGenerationStats(objects: string, dir: string) {
  const entries = z.record(z.string(), digest).parse(JSON.parse(await readFile(join(dir, '.questions.json'), 'utf8')));
  const seen = new Set<string>();
  if (!await guideProgramsComplete(objects, dir, seen)) return null;
  const questions = Object.keys(entries).length;
  if (!questions) return { questions, clips: seen.size };
  const directory = async (path: string) => (await lstat(path).catch(e => { if (!missing(e)) throw e; }))?.isDirectory();
  if (!await directory(dirname(objects)) || !await directory(objects) || !await directory(join(objects, 'questions'))) return null;
  let checkedAudioDir = false;
  for (const sha of new Set(Object.values(entries))) {
    const question = await validFile(join(objects, 'questions', sha + '.json'), sha);
    if (!question) return null;
    for (const clip of JSON.parse(question.toString('utf8')).audio?.clips ?? []) {
      if (!checkedAudioDir && !await directory(join(objects, 'audio'))) return null;
      checkedAudioDir = true;
      const id = digest.parse(clip.sha256);
      if (!seen.has(id) && !await validFile(join(objects, 'audio', id + '.mp3'), id)) return null;
      seen.add(id);
    }
  }
  return { questions, clips: seen.size };
}

type Failure = {
  active: string; revision: number;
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
      if (info ? info.revision !== failure.revision :
          await revisionOf(active, source) !== failure.revision) return false;
      // 当前版最后写。这样中途退出也不会因漏记更早的撤回而退到另一份坏稿。
      for (const n of failure.withdrawn ?? []) if (n !== failure.revision) await blockGuideRevision(root, n);
      // 手校只阻止自动换走页面，已确认撤回的程序仍须立即停用。
      if (failure.withdrawn) await blockGuideRevision(root, failure.revision);
    }
    if (!info) {
      if (failure && !failure.withdrawn) await blockGuideRevision(root, failure.revision);
      return false;
    }
    const { revision, editable } = info;
    const blocked = await isGuideBlocked(root, revision);
    if (resumeOnly && !blocked || await editableStamp(active) !== editable) return false;
    if (!failure && !blocked &&
        await generationHash(active) === info.applied && await guideGenerationComplete(objects, active)) return false;
    if (!blocked) await blockGuideRevision(root, revision);
    const visited = new Set([basename(active)]);
    while (info && !visited.has(info.previous)) {
      const name: string = info.previous, prior: string = join(root, '.packages', name);
      visited.add(name);
      if (!(await lstat(prior).catch(e => { if (!missing(e)) throw e; }))?.isDirectory() || await generationHash(prior) !== info.original) return false;
      const previous = await revisionOf(prior, source);
      if (!previous || previous >= info.revision) return false;
      if (!await isGuideBlocked(root, previous) && await guideGenerationComplete(objects, prior)) {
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
      if (info && info.revision !== previous) return false;
    }
    return false;
  });
}
