/**
 * 会员随题程序只更新一题，原册的版本、目录和其余题目不变。程序与签名随安装代保存，
 * 因而正在上课的旧代和断网冷启动都能核验自己的资源。回退时停用刚退掉的修订，保留在读的一代。
 */
import { randomUUID } from 'node:crypto';
import { copyFile, mkdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises';
import { basename, dirname, join } from 'node:path';
import { isDeepStrictEqual as equal } from 'node:util';
import { walkZones, zoneFile, zonePageProblems, type BookIndex, type Workspace, type Zone, type ZonePage } from '../schema/index.ts';
import { MATH_2B_SOURCE } from '../schema/book-squares.ts';
import { verifyProgramPatch } from '../schema/program-patch.ts';
import { blockGuideRevision, isGuideBlocked, prepareGuideRestore } from './textbook-guide-safety.ts';
import type { GuideUpdateGuard } from './textbook-install.ts';
import { checkedActivityIndex } from './textbook-activity-index.ts';
import { activeZoneDir, generationId, indexGeneration, installedZonesDir, vaultZonesDir, withZoneWrite } from './textbook-disk.ts';
import { jsonDigest, materializePack, parseZonePack } from './textbook-pack.ts';
import { indexQuestions } from './textbook-questions.ts';
import { conflict, findSource, generationHash, hash } from './textbook-update.ts';
import { readZoneBook, readZoneDir, writeZonePages, zonePageFiles } from './textbook-zones.ts';
import { ruleZones } from './textbook-zones-rules.ts';

const receipt = '.program.json', object = '.program.zones.json';
// generationHash 覆盖所有 JSON，令牌本身存在摘要之外。
const undo = '.program-rollback';
const page = 66;

function checked(raw: Buffer, manifest: unknown) {
  const proof = verifyProgramPatch(raw, manifest);
  const pack = parseZonePack(raw.toString('utf8')), c = pack.content;
  const sheet = c.pages[0], column = sheet?.zones[0], q = column?.children?.[0];
  const activity = q?.teacher?.activity;
  if (proof.source !== MATH_2B_SOURCE || c.source.sha256 !== proof.source || c.revision !== proof.revision ||
      c.extractor !== proof.extractor || c.pages.length !== 1 || sheet.page !== page || sheet.printed !== 61 ||
      sheet.fallback || sheet.zones.length !== 1 || column.id !== '61-1' || column.children?.length !== 1 ||
      q?.id !== proof.zone || activity?.layout !== 'explore' || activity.parts.length !== 1 ||
      !activity.parts[0].work?.program?.bundle || checkedActivityIndex(c, false).rows.size !== 1)
    throw new Error('随题讲稿与签名清单或第 61 页转盘不符');
  return { proof, pack, q };
}

async function installed(dir: string) {
  const text = await readFile(join(dir, receipt), 'utf8');
  return checked(await readFile(join(dir, object)), JSON.parse(text));
}

/** 只授权传给本次响应的实际题稿。label 和 say 在安装时已用 PDF 文字层解开，程序和录音未变换。 */
export async function verifiedProgramPatch(index: BookIndex, pdf: number, q: Zone) {
  if (!generationId(index) || index.sha256 !== MATH_2B_SOURCE || pdf !== page || q.id !== '61-1.4') return false;
  try {
    const active = indexGeneration.get(index)!;
    const { q: signed, proof } = await installed(active);
    // 首装即被撤回时没有可切换的上版。跟学和纸面仍可用，新请求不再拿到已停用脚本。
    if (await isGuideBlocked(dirname(dirname(active)), proof.revision, 'program')) return false;
    if (q.kind !== signed.kind || !equal(q.box, signed.box) || !equal(q.teacher, signed.teacher) ||
        !equal(q.explanation, signed.explanation)) return false;
    return { active, revision: proof.revision };
  } catch { return false; }
}

/** 底页可以来自本机规则或已装分块。只替换匹配的题，栏目框必要时向外扩，不改兄弟题及其作答区。 */
export function mergeProgramPage(before: ZonePage, patch: ZonePage): ZonePage {
  const next = structuredClone(before);
  const column = patch.zones[0], q = column.children![0];
  const parent = next.zones.find(z => z.id === column.id);
  if (next.page !== patch.page || next.name !== patch.name || parent && parent.kind !== column.kind)
    return conflict('本机第 61 页的栏目与转盘讲稿不符，已保留本机内容。');
  if (!parent) next.zones.push(column);
  else {
    const items = parent.children ??= [];
    const i = items.findIndex(item => item.id === q.id);
    if (i >= 0) items[i] = q;
    else items.push(q);
    const [l,t,r,b] = parent.box;
    parent.box = [Math.min(l,q.box[0]), Math.min(t,q.box[1]), Math.max(r,q.box[2]), Math.max(b,q.box[3])];
  }
  if (zonePageProblems(next).length) return conflict('转盘与本机第 61 页的题区冲突，已保留本机内容。');
  return next;
}

type Undo = { previous: string; original: string; applied: string; revision: number };
async function rollbackRecord(ws: Workspace, active: string) {
  const record = await readFile(join(active, undo), 'utf8').then(s => JSON.parse(s) as Undo).catch(() => null);
  if (!record || typeof record.previous !== 'string' ||
      record.previous && !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(record.previous) ||
      !Number.isSafeInteger(record.revision) || record.revision < 0 || record.applied !== await generationHash(active)) return;
  const meta = await readZoneBook(active);
  if (!meta) return;
  const prior = record.previous ? join(installedZonesDir(ws.root, MATH_2B_SOURCE), '.packages', record.previous)
    : await activeZoneDir(vaultZonesDir(ws.paths.textbooks, meta.sha));
  if (await stamp(prior) !== record.original ||
      record.revision && ((await installed(prior)).proof.revision !== record.revision ||
        await isGuideBlocked(installedZonesDir(ws.root, MATH_2B_SOURCE), record.revision, 'program'))) return;
  return record;
}

export async function programPatchStatus(ws: Workspace, source: string, expected?: string) {
  if (source !== MATH_2B_SOURCE) return;
  const root = installedZonesDir(ws.root, source);
  const active = await activeZoneDir(root);
  if (active === root || expected && active !== expected) return;
  const patch = await installed(active).catch(() => null);
  if (!patch) return;
  const record = await rollbackRecord(ws, active).catch(() => undefined);
  return { revision: patch.proof.revision,
    ...(record ? { rollback: { revision: record.revision, token: jsonDigest(record) } } : {}) };
}

async function stamp(dir: string) {
  return generationHash(dir).catch((e: NodeJS.ErrnoException) => {
    if (e.code === 'ENOENT') return '';
    throw e;
  });
}

async function switchTo(root: string, generation: string, guard?: GuideUpdateGuard) {
  const file = join(root, '.current');
  if (!generation) return rm(file);
  const tmp = join(root, '.' + randomUUID() + '.tmp');
  try {
    await writeFile(tmp, generation);
    if (guard && (!await guard.current() || await activeZoneDir(root) !== guard.active)) return conflict();
    await rename(tmp, file);
  } catch (e) { await rm(tmp, { force: true }); throw e; }
}

export async function installProgramPatch(ws: Workspace, bytes: Buffer, manifest: unknown, guard?: GuideUpdateGuard) {
  const raw = Buffer.from(bytes);
  const { proof, pack } = checked(raw, manifest);
  const { source, revision } = proof;
  const { file, pdf, before, id, base } = await findSource(ws, pack);
  const patch = materializePack(pack, base).pages[0];
  const root = installedZonesDir(ws.root, source);
  const legacy = vaultZonesDir(ws.paths.textbooks, id.sha);
  const result = { file, sha256: source, revision, pages: 1 };
  return withZoneWrite(root, async () => {
    const current = await activeZoneDir(root);
    if (guard && (current === root || current !== guard.active || !await guard.current())) return conflict();
    if (await isGuideBlocked(root, revision, 'program')) return conflict('这版转盘已停用，已保留本机内容。');
    const active = current === root ? await activeZoneDir(legacy) : current;
    const original = await stamp(active);
    const meta = await readZoneBook(active);
    if (meta?.pack?.commit) return conflict('这册已安装会员讲稿，第 61 页随整册更新。');
    const files = await zonePageFiles(active);
    const saved = await readZoneDir(active);
    if (meta && (meta.sha !== id.sha || meta.pack && meta.pack.sha256 !== source) ||
        !meta && (active !== legacy || files.length) || saved.bad.length || saved.old.length ||
        files.length !== Object.keys(saved.pages).length || files.length !== Object.keys(meta?.pages ?? {}).length ||
        Object.values(saved.pages).some(p => meta?.pages[p.name!]?.pdf !== p.page))
      return conflict('本机分块不完整，已保留本机内容。');
    const previous = active !== legacy ? JSON.parse(await readFile(join(active, '.index.json'), 'utf8')) : null;
    const index: BookIndex = previous?.index ?? base;
    if (active !== legacy && (previous?.sha256 !== source || !previous.index || index.v !== base.v ||
        index.sha !== base.sha || index.pages.length !== base.pages.length || index.layout !== base.layout))
      return conflict('本机教材目录与原件不符。');
    const prior = await installed(active).catch(async (e: NodeJS.ErrnoException) => {
      if (e.code === 'ENOENT' && !await stat(join(active, receipt)).catch(() => null) &&
          !await stat(join(active, object)).catch(() => null)) return null;
      return conflict('本机随题讲稿不完整，已保留本机内容。');
    });
    const old = saved.pages[page];
    const entry = old && meta?.pages[old.name!];
    const hand = old && (entry?.by !== 'pack' || entry.digest !== hash(await readFile(join(active, zoneFile(old.name!)))));
    const oldItem = old?.zones.find(z => z.id === '61-1')?.children?.find(z => z.id === proof.zone);
    // 自动更新不首装，也不合并家庭手改过的第 61 页。
    if (guard && (!prior || hand || !oldItem)) return conflict();
    if (prior) {
      if (prior.proof.revision > revision || prior.proof.revision === revision && prior.proof.sha256 !== proof.sha256)
        return conflict('随题讲稿版本倒退或同版内容不一致。');
      const priorItem = materializePack(prior.pack, base).pages[0].zones[0].children![0];
      if (!equal(priorItem, oldItem)) return conflict('本机转盘题已变化，已保留本机内容。');
      if (prior.proof.revision === revision) {
        const record = await rollbackRecord(ws, active).catch(() => undefined);
        return { ...result, ...(record ? { rollback: { revision: record.revision, token: jsonDigest(record) } } : {}) };
      }
    } else if (oldItem && hand) return conflict('第 61 页已手校，已保留本机内容。');
    for (const p of Object.values(saved.pages)) if (p.page !== page)
      walkZones(p.zones, z => { if (z.id === proof.zone) conflict('转盘题号与其他页重复。'); });
    const sheet = mergeProgramPage(old ?? ruleZones(index)[page - 1], patch);
    const generation = randomUUID(), target = join(root, '.packages', generation);
    await mkdir(target, { recursive: true });
    try {
      for (const name of files) if (name !== zoneFile(sheet.name!)) await copyFile(join(active, name), join(target, name));
      if (meta) await writeFile(join(target, 'book.json'), JSON.stringify(meta));
      await writeZonePages(target, index, [sheet], hand ? 'workbench' : 'pack');
      await indexQuestions(ws.root, source, target, [...Object.values(saved.pages).filter(p => p.page !== page), sheet]);
      await writeFile(join(target, '.index.json'), JSON.stringify({ sha256: source, index }));
      await writeFile(join(target, object), raw);
      await writeFile(join(target, receipt), JSON.stringify(proof));
      const record: Undo = { previous: current === root ? '' : basename(current), original,
        applied: await generationHash(target), revision: prior?.proof.revision ?? 0 };
      await writeFile(join(target, undo), JSON.stringify(record));
      if (prior) await prepareGuideRestore(active, target, source, revision, 'program');
      const now = await stat(pdf);
      if (now.ino !== before.ino || now.ctimeMs !== before.ctimeMs || now.size !== before.size ||
          await activeZoneDir(root) !== current || await stamp(active) !== original) return conflict();
      await switchTo(root, generation, guard);
      return { ...result, rollback: { revision: record.revision, token: jsonDigest(record) } };
    } catch (e) {
      await rm(target, { recursive: true, force: true });
      throw e;
    }
  });
}

export async function rollbackProgramPatch(ws: Workspace, source: string, token: string) {
  if (source !== MATH_2B_SOURCE) return conflict();
  const root = installedZonesDir(ws.root, source);
  return withZoneWrite(root, async () => {
    const active = await activeZoneDir(root);
    const record = active !== root && await rollbackRecord(ws, active).catch(() => undefined);
    if (!record || jsonDigest(record) !== token) return conflict('更新后这册已有变化，无法直接回退。');
    const { proof } = await installed(active);
    await blockGuideRevision(root, proof.revision, 'program');
    await switchTo(root, record.previous);
    return { revision: record.revision };
  });
}
