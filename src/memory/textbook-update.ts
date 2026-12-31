/**
 * 家长端的整册基础分块更新。用当时留存的原包恢复旧底稿，逐页比较生效稿与新版。
 * 比较令牌绑定两版及所有本地文件。回退只指向这次更新的直接前代，后续编辑会使令牌失效。
 */
import { createHash, randomUUID } from 'node:crypto';
import { readFile, readdir, rename, rm, stat, writeFile } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { isDeepStrictEqual as equal } from 'node:util';
import { pageScenes, walkZones, zoneFile, zonePageProblems, type BookIndex, type MemberTextbook, type PackedPage, type PackedZone, type Workspace, type ZoneBook, type ZonePage, type ZonePack } from '../schema/index.ts';
import { pdfIdentity, indexBookFile, textbookFiles } from './textbook-pdf.ts';
import { activeZoneDir, guideObjectsDir, installedZonesDir, withZoneWrite } from './textbook-disk.ts';
import { jsonDigest, materializePack, parseZonePack } from './textbook-pack.ts';
import { readZoneBook, readZoneDir, zonePageFiles } from './textbook-zones.ts';

export class ZoneInstallConflict extends Error {}
export class ZoneMergeConflict extends ZoneInstallConflict {}
export const conflict = (message = '本机分块已变化，请重新查看更新。'): never => { throw new ZoneInstallConflict(message); };
export const hash = (bytes: string | Buffer) => createHash('sha256').update(bytes).digest('hex');
export const hasGuide = (z: PackedZone): boolean => !!(z.teacher || z.explanation || z.prose || z.children?.some(hasGuide));
// 一年级等仅配了动景的整册仍是讲稿，基础分块升级不能抹掉这些页上的分镜。
export const hasPageGuide = (p: PackedPage | ZonePage): boolean => !!pageScenes(p).length || p.zones.some(hasGuide);
export function wholeBasic(c: ZonePack['content']) {
  return c.pages.length === c.source.pages && !c.pages.some(p => p.fallback || hasPageGuide(p));
}
export function checkedBasic(data: string, book: MemberTextbook) {
  if (Buffer.byteLength(data) !== book.bytes || hash(data) !== book.sha256) conflict('分块包大小或校验值与目录不符。');
  const pack = parseZonePack(data), c = pack.content;
  if (c.source.sha256 !== book.source || c.extractor !== book.extractor || c.revision !== book.revision ||
      c.source.pages !== book.pages || !wholeBasic(c)) conflict('下载的内容与所选整册基础分块不符。');
  return pack;
}

export const sourceCache = (ws: Workspace, source: string) => join(ws.root, '.cotutor', 'textbooks', 'original', source);
const layoutTitle = (layout: BookIndex['layout']) => ({ prose: '课文', math: '数学', science: '科学', english: '英语' })[layout];

export async function findSource(ws: Workspace, pack: ZonePack) {
  const c = pack.content;
  for (const file of await textbookFiles(ws.paths.textbooks)) {
    const pdf = join(ws.paths.textbooks, file), before = await stat(pdf);
    if (before.size !== c.source.bytes) continue;
    const id = await pdfIdentity(pdf);
    if (id.sha256 !== c.source.sha256) continue;
    const base = await indexBookFile(pdf, sourceCache(ws, id.sha256), layoutTitle(c.layout), false, id.sha);
    return {file, pdf, id, base, before};
  }
  return conflict('教材目录中没有与分块包 SHA-256 相符的 PDF，请核对原件。');
}

export async function originalPack(root: string, meta: ZoneBook) {
  const ref = meta.pack;
  if (!ref?.digest || ref.commit || ref.units) return conflict('没有可核对的基础分块原包，已保留本机内容。');
  const raw = await readFile(join(guideObjectsDir(root, ref.sha256), ref.digest + '.zones.json'), 'utf8');
  const pack = parseZonePack(raw);
  if (pack.sha256 !== ref.digest || pack.content.revision !== ref.revision || pack.content.source.sha256 !== ref.sha256)
    return conflict('旧分块底稿校验失败，已保留本机内容。');
  return { raw, pack };
}

// 令牌不依靠 mtime，直接编辑 JSON、同一时间内的连续写入也能发现。
export async function generationHash(dir: string) {
  const names = (await readdir(dir)).filter(name => name.endsWith('.json') && name !== '.rollback.json').sort();
  const pairs: string[][] = [];
  for (const name of names) pairs.push([name, hash(await readFile(join(dir, name)))]);
  return jsonDigest([basename(dir), pairs]);
}

export async function loadBaseline(ws: Workspace, active: string, meta: ZoneBook, base: BookIndex) {
  const { raw, pack } = await originalPack(ws.root, meta);
  if (!wholeBasic(pack.content) || meta.sha !== base.sha) return conflict('这份分块含有讲稿或只覆盖部分页面，已保留本机内容。');
  const before = materializePack(pack, base);
  const saved = JSON.parse(await readFile(join(active, '.index.json'), 'utf8')) as {sha256:string;index:BookIndex};
  const current = await readZoneDir(active);
  const count = base.pages.length;
  if (saved.sha256 !== pack.content.source.sha256 || saved.index?.v !== base.v || saved.index.sha !== base.sha ||
      saved.index.layout !== base.layout || saved.index.pages.length !== count || !equal(saved.index.lessons, before.index.lessons) ||
      !equal(saved.index.toc, before.index.toc) || current.bad.length || current.old.length ||
      Object.keys(current.pages).length !== count || Object.keys(meta.pages).length !== count || (await zonePageFiles(active)).length !== count)
    return conflict('本机分块或目录不完整，已保留本机内容。');
  const edited = new Set<number>();
  for (const p of before.pages) {
    const n = p.page, local = current.pages[n], row = saved.index.pages[n - 1];
    if (!local?.name || meta.pages[local.name]?.pdf !== n || row?.n !== n || zonePageProblems(local).length ||
        hasPageGuide(local)) return conflict('存在无法核对的分块或讲稿，请保留现有内容。');
    if (!equal(local, p) || !equal(row, before.index.pages[n - 1])) edited.add(n);
  }
  return { raw, pack, before, edited, local: current.pages, index: saved.index };
}

function view(page: ZonePage) {
  const boxes: {id:string;kind:string;box:number[]}[] = [];
  let cells = page.regions?.length ?? 0;
  walkZones(page.zones, z => {
    boxes.push({id:z.id, kind:z.kind, box:z.box});
    cells += z.regions?.length ?? 0;
  });
  return { boxes, cells };
}

function describe(before: ZonePage, next: ZonePage, indexChanged: boolean) {
  const a = view(before), b = view(next), changes: string[] = [];
  const ids = new Set(a.boxes.map(z => z.id)), nextIds = new Set(b.boxes.map(z => z.id));
  const removed = a.boxes.filter(z => !nextIds.has(z.id)).length, added = b.boxes.filter(z => !ids.has(z.id)).length;
  if (removed) changes.push('删除 ' + removed + ' 块');
  if (added) changes.push('新增 ' + added + ' 块');
  const old = new Map<string, typeof before.zones[number]>();
  walkZones(before.zones, z => old.set(z.id, z));
  const details = new Set<string>();
  walkZones(next.zones, z => {
    const o = old.get(z.id);
    if (!o) return;
    if (!equal(o.box, z.box) || !equal(o.rows, z.rows)) details.add('分块位置');
    if (o.label !== z.label || o.say !== z.say) details.add('名称或点读稿');
    if (!equal(o.regions, z.regions) || !equal(o.objects, z.objects)) details.add('作答区');
  });
  if (a.cells !== b.cells || !equal(before.regions, next.regions) || !equal(before.ignore, next.ignore)) details.add('作答区');
  if (indexChanged) details.add('页码或文字层');
  return [...changes, ...details].join('、') || '分块结构';
}

type Baseline = Awaited<ReturnType<typeof loadBaseline>>;
type ChangeKind = 'local' | 'remote' | 'same' | 'conflict';

// 仅给本机家长显示有差异的短标签和读音。不要把原页文字、答案或整个索引带入页面。
function changedReadings(before: ZonePage, local: ZonePage, remote: ZonePage) {
  const labels = (p: ZonePage) => {
    const result = new Map<string,string>();
    walkZones(p.zones, z => result.set(z.id, z.say && z.say !== z.label ? z.label + ' · ' + z.say : z.label));
    return result;
  };
  const a = labels(before), b = labels(local), c = labels(remote);
  const short = (text: string) => text.length <= 100 ? text : Array.from(text).slice(0, 100).join('') + '…';
  const rows = [];
  for (const id of new Set([...a.keys(), ...b.keys(), ...c.keys()])) {
    const before = a.get(id), local = b.get(id), remote = c.get(id);
    if (before === local && before === remote) continue;
    rows.push({ id, before:short(before ?? '无此块'), local:short(local ?? '无此块'), remote:short(remote ?? '无此块') });
  }
  return rows;
}

export function comparePages(old: Baseline, next: ReturnType<typeof materializePack>, book: MemberTextbook, stamp: string) {
  const from = old.pack.content.revision;
  if (from >= book.revision || old.pack.content.source.sha256 !== book.source) return conflict('没有可应用的新版，请刷新目录。');
  const incoming = new Map(next.pages.map(p => [p.page, p]));
  const changes = [];
  for (const p of old.before.pages) {
    const n = p.page, local = old.local[n], remote = incoming.get(n)!;
    const baseRow = old.before.index.pages[n-1], localRow = old.index.pages[n-1], remoteRow = next.index.pages[n-1];
    const mine = old.edited.has(n), theirs = !equal(remote, p) || !equal(remoteRow, baseRow);
    if (!mine && !theirs) continue;
    const kind: ChangeKind = !mine ? 'remote' : !theirs ? 'local' :
      equal(local, remote) && equal(localRow, remoteRow) ? 'same' : 'conflict';
    const details: string[] = [];
    if (mine) details.push('我的修改 · ' + describe(p, local, !equal(baseRow, localRow)));
    if (theirs) details.push('新版 · ' + describe(p, remote, !equal(baseRow, remoteRow)));
    changes.push({ page:n, name:remote.name!, ...(remoteRow.printed != null ? {printed:remoteRow.printed} : {}),
      kind, details, readings:changedReadings(p,local,remote), before:view(p), local:view(local), remote:view(remote) });
  }
  changes.sort((a,b) => a.page - b.page);
  return { from, to:book.revision, token:jsonDigest([book.source, old.pack.sha256, book.sha256, stamp]), changes };
}

// 保留整页时也保留它的文字层。在写入前检查混合后的整册编号、页名、跨页关系。
export function keepLocalPages(plan: ReturnType<typeof comparePages>, take: number[], old: Baseline, next: ReturnType<typeof materializePack>) {
  const conflicts = new Set(plan.changes.filter(p => p.kind === 'conflict').map(p => p.page));
  if (new Set(take).size !== take.length || take.some(n => !conflicts.has(n))) return conflict('仅可为本次冲突页指定采用新版。');
  const kept = new Set(plan.changes.filter(p => p.kind === 'local' || p.kind === 'conflict' && !take.includes(p.page)).map(p => p.page));
  const files = new Set<string>(), positions = new Map<string,number>();
  for (const p of [...next.pages].sort((a,b) => a.page - b.page)) {
    const n = p.page, page = kept.has(n) ? old.local[n] : p;
    const file = zoneFile(page.name!);
    if (files.has(file)) throw new ZoneMergeConflict('保留的页与新版页名重复，未进行更新。');
    files.add(file);
    walkZones(page.zones, z => {
      if (positions.has(z.id) || (z.cont && (positions.get(z.cont) ?? n) >= n))
        throw new ZoneMergeConflict('所选页面会造成跨页分块不完整，请重新选择。');
      positions.set(z.id, n);
    });
  }
  return kept;
}

type Rollback = { source:string; previous:string; revision:number; original:string; applied:string };
export async function saveRollback(source: string, active: string, target: string, revision: number, stamp: string) {
  const record: Rollback = { source, previous:basename(active), revision, original:stamp, applied:await generationHash(target) };
  await writeFile(join(target,'.rollback.json'), JSON.stringify(record));
  return {revision, token:jsonDigest(record)};
}

async function rollbackRecord(active: string, source: string) {
  const record = await readFile(join(active,'.rollback.json'),'utf8').then(s => JSON.parse(s) as Rollback).catch(() => null);
  if (!record || record.source !== source || !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(record.previous) ||
      !Number.isSafeInteger(record.revision) || record.revision < 1 || record.applied !== await generationHash(active)) return null;
  return record;
}

export async function rollbackStatus(active: string, source: string) {
  const record = await rollbackRecord(active,source);
  return record ? { revision:record.revision, token:jsonDigest(record) } : undefined;
}

export async function rollbackBasicZonePack(ws: Workspace, source: string, token: string) {
  if (!/^[a-f0-9]{64}$/.test(source)) return conflict();
  const root = installedZonesDir(ws.root, source);
  return withZoneWrite(root, async () => {
    const active = await activeZoneDir(root);
    const record = await rollbackRecord(active,source);
    if (!record || jsonDigest(record) !== token) return conflict('更新后这册已有变化，无法直接回退，已保留当前分块。');
    const prior = join(root,'.packages',record.previous);
    const meta = await readZoneBook(prior), current = await readZoneBook(active);
    if (meta?.pack?.sha256 !== source || meta.pack.revision !== record.revision || current?.pack?.sha256 !== source || record.revision >= current.pack.revision ||
        await generationHash(prior) !== record.original) return conflict('上版分块已变化或不完整，已保留当前分块。');
    const tmp = join(root,'.' + randomUUID() + '.tmp');
    try {
      await writeFile(tmp, record.previous);
      await rename(tmp,join(root,'.current'));
    } finally { await rm(tmp,{force:true}); }
    return {revision:record.revision};
  });
}
