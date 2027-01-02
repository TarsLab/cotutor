/** 本地、社区和会员共用的分块包安装。在册锁内复核手校和版本，校验整册后原子切换。 */
import { randomUUID } from 'node:crypto';
import { copyFile, mkdir, readFile, readdir, rename, rm, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { zoneFile, type BookIndex, type Workspace, type ZoneRelease, type GuideRelease, type MemberTextbook, type ZoneBook, type ZonePack } from '../schema/index.ts';
import { isGuideBlocked, prepareGuideRestore } from './textbook-guide-safety.ts';
import { activeZoneDir, installedZonesDir, guideObjectsDir, vaultZonesDir, withGuideObjects, withZoneWrite } from './textbook-disk.ts';
import { materializePack, parseZonePack } from './textbook-pack.ts';
import { combineGuideUnits } from './textbook-guide-pack.ts';
import { checkedActivityIndex, interactiveMath } from './textbook-activity-index.ts';
import { ZoneInstallConflict, checkedBasic, comparePages, conflict, generationHash, hasPageGuide, hash, keepLocalPages,
  findSource, sourceCache, loadBaseline, originalPack, rollbackStatus, saveRollback, wholeBasic } from './textbook-update.ts';
export { ZoneInstallConflict, ZoneMergeConflict, rollbackBasicZonePack } from './textbook-update.ts';
import { prepareGuideAudio, type ReceiveGuideClip } from './textbook-guide-audio.ts';
import { guideProgramReceipt, guideProgramsComplete, localReceipt, prepareGuidePrograms, prepareLocalGuide, repairProgramReceipt } from './textbook-guide-programs.ts';
import type { LocalGuide } from '../schema/textbook-guides.ts';
import { toolIds } from './textbook-guide-tools.ts';
import { indexQuestions } from './textbook-questions.ts';
import { readZoneBook, readZoneDir, writeZonePages, zonePageFiles } from './textbook-zones.ts';

/** 后台取包不能一直占用册锁。准备写入时确认原来那一代仍在用，临切换再复核家庭登录和课堂状态。 */
export type GuideUpdateGuard = { active: string; current: () => Promise<boolean>; proceed?: () => boolean };

export async function installZonePack(ws: Workspace, data: string, expected?: ZoneRelease, release?: GuideRelease, receive?: ReceiveGuideClip, guard?: GuideUpdateGuard) {
  const pack = parseZonePack(data), c = pack.content;
  if (expected && (expected.source !== c.source.sha256 || expected.revision !== c.revision || expected.extractor !== c.extractor)) throw new Error('下载内容与清单不符');
  return install(ws, data, pack, { release, receive, guard });
}

// adopt 会在旧目录写入一本没有分块页的 book.json。只有这种登记或完全空白时，才可直接装第一版。
async function emptyLegacyZones(legacy: string) {
  const files = await readdir(legacy).catch((e: NodeJS.ErrnoException) => { if (e.code === 'ENOENT') return [] as string[]; throw e; });
  if (files.some(name => name === '.current' || (name !== 'book.json' && name.endsWith('.json')))) return false;
  if (!files.includes('book.json')) return true;
  const meta = await readZoneBook(legacy);
  return !!meta && !meta.pack && !Object.keys(meta.pages).length;
}

/** 首次自动装入整册。只接受空册或可还原的纯分块，切换前在册锁内再次核对。 */
export async function firstGuideTarget(ws: Workspace, source: string, sha: string) {
  const root = installedZonesDir(ws.root, source);
  const active = await activeZoneDir(root);
  if (active === root) return await emptyLegacyZones(vaultZonesDir(ws.paths.textbooks, sha)) ? root : undefined;
  const meta = await readZoneBook(active);
  if (!meta?.pack || meta.sha !== sha || meta.pack.commit || meta.pack.units || meta.pack.sha256 !== source) return;
  const names = Object.keys(meta.pages);
  const { pack } = await originalPack(ws.root, meta);
  if (!wholeBasic(pack.content) || names.length !== pack.content.source.pages) return;
  const files = new Set(await zonePageFiles(active));
  if (files.size !== names.length) return;
  for (const name of names) {
    const p = meta.pages[name], file = zoneFile(name);
    if (!files.has(file) || p.by !== 'pack' || !p.digest || hash(await readFile(join(active, file))) !== p.digest) return;
  }
  return active;
}

type BasicStatus = {
  state: 'ready' | 'protected' | 'installed' | 'update';
  localRevision?: number;
  editedPages?: number;
  rollback?: { revision:number; token:string };
};

/** 清单只给出远端版本。只有可还原旧包并核对生效页的同一教材才提供更新。 */
export async function basicZoneStatus(ws: Workspace, book: MemberTextbook, sha: string): Promise<BasicStatus> {
  const root = installedZonesDir(ws.root, book.source);
  const protectedState = {state:'protected'} as const;
  try {
    const active = await activeZoneDir(root);
    if (active === root) return {state:await emptyLegacyZones(vaultZonesDir(ws.paths.textbooks, sha)) ? 'ready' : 'protected'};
    const meta = await readZoneBook(active);
    if (!meta?.pack?.digest || meta.pack.commit || meta.pack.units || meta.pack.sha256 !== book.source ||
        meta.pack.revision > book.revision || Object.keys(meta.pages).length !== book.pages) return protectedState;
    const localRevision = meta.pack.revision;
    const rollback = await rollbackStatus(active, book.source);
    const extra = rollback ? {rollback} : {};
    const original = await readFile(join(sourceCache(ws, book.source), sha + '.json'), 'utf8').then(s => JSON.parse(s) as BookIndex).catch(() => null);
    // 机器清过提取缓存时，允许从匹配的原件重新核对，不把当前的修订文字当成底稿。
    const base = original ?? (await findSource(ws, (await originalPack(ws.root, meta)).pack)).base;
    const old = await loadBaseline(ws,active,meta,base);
    if (old.pack.content.extractor !== book.extractor) return protectedState;
    const editedPages = old.edited.size;
    if (localRevision < book.revision) return {state:'update',localRevision,editedPages,...extra};
    if (hash(old.raw) !== book.sha256 || Buffer.byteLength(old.raw) !== book.bytes) return protectedState;
    if (editedPages || Object.values(meta.pages).some(p => p.by !== 'pack'))
      return {state:rollback ? 'installed' : 'protected',localRevision,editedPages,...extra};
    return {state:'installed',...extra};
  } catch { return protectedState; }
}

export async function installBasicZonePack(ws: Workspace, data: string, book: MemberTextbook) {
  return install(ws, data, checkedBasic(data, book), { firstOnly: true });
}

async function review(ws: Workspace, active: string, meta: ZoneBook | null, base: BookIndex, book: MemberTextbook, next: ReturnType<typeof materializePack>) {
  if (meta?.pack?.sha256 !== book.source) return conflict();
  try {
    const stamp = await generationHash(active);
    const old = await loadBaseline(ws,active,meta,base);
    return { stamp, old, plan:comparePages(old,next,book,stamp) };
  } catch (e) {
    if (e instanceof ZoneInstallConflict) throw e;
    return conflict('上次安装的原包或本机分块不完整，已保留现有内容。');
  }
}

export async function compareBasicZonePack(ws: Workspace, data: string, book: MemberTextbook) {
  const pack = checkedBasic(data,book);
  const {base} = await findSource(ws,pack);
  const next = materializePack(pack,base);
  const root = installedZonesDir(ws.root, book.source);
  return withZoneWrite(root, async () => {
    const active = await activeZoneDir(root);
    return (await review(ws, active, await readZoneBook(active), base, book, next)).plan;
  });
}

export async function updateBasicZonePack(ws: Workspace, data: string, book: MemberTextbook, token: string, take: number[]) {
  const result = await install(ws, data, checkedBasic(data,book), { update:{book,token,take} });
  if (!result.rollback) return conflict();
  return {...result,rollback:result.rollback};
}

/** 只有本机同步带得进来的动景和教具。清单没有签名，文件由制稿仓当场编出。 */
export type LocalResources = { guide: LocalGuide; receive: ReceiveGuideClip };

/** 这一册已装的本机清单摘要。缺件、坏件都当作没装，下次开服重新补齐。 */
export async function installedLocalGuide(ws: Workspace, source: string) {
  const root = installedZonesDir(ws.root, source), active = await activeZoneDir(root);
  const pack = active === root ? undefined : (await readZoneBook(active))?.pack;
  if (pack?.programs && !pack.commit && await guideProgramsComplete(guideObjectsDir(ws.root, source), active)) return pack.programs;
}

/** 开服时同一修订也可能改过讲词、动景或教具。都没变就省去 PDF 提取，确实要换才在册锁里备份。 */
export async function updateLocalGuide(ws: Workspace, data: string, backup: () => Promise<void>, local?: LocalResources) {
  const pack = parseZonePack(data), source = pack.content.source.sha256;
  const root = installedZonesDir(ws.root, source);
  const active = await activeZoneDir(root);
  const old = active === root ? undefined : (await readZoneBook(active))?.pack;
  // 会员已经装了同一份讲稿，动景和教具以它签名的清单为准。
  if (old?.digest === pack.sha256 && (!local || old.commit || await installedLocalGuide(ws, source) === hash(localReceipt(local.guide)))) return null;
  return install(ws, data, pack, { backup, local });
}

type Options = { guard?: GuideUpdateGuard; release?: GuideRelease; receive?: ReceiveGuideClip; backup?: () => Promise<void>; local?: LocalResources; firstOnly?: boolean;
  update?: { book:MemberTextbook; token:string; take:number[] } };

function install(ws: Workspace, data: string, pack: ZonePack, opts: Options) {
  const run = () => installPrepared(ws, data, pack, opts);
  // 会员单元在下载第一份共享对象前就已经持锁。
  return opts.release ? run() : withGuideObjects(ws.root, pack.content.source.sha256, run);
}

async function installPrepared(ws: Workspace, data: string, pack: ZonePack, opts: Options) {
  const books = ws.paths.textbooks, c = pack.content, { release, backup, update, local } = opts;
  if (!release && !local && !ws.sandbox && toolIds(pack).length) throw Error('随书教具需要签名的整册清单');
  // 本地可只装一课。会员按整册交付，不能把旧页当作本次漏交的互动讲稿。
  if (interactiveMath(c) && (release || c.pages.some(hasPageGuide)))
    checkedActivityIndex(c, !!release);
  const {file,pdf,before,id,base} = await findSource(ws,pack);
  const { index, pages } = materializePack(pack, base);
  const audio = await prepareGuideAudio(ws.root, pack, release, opts.receive);
  const objects = guideObjectsDir(ws.root, id.sha256);
  const receipt = release ? await prepareGuidePrograms(objects, pack, pages, release, opts.receive)
    : local && await prepareLocalGuide(objects, pack, local.guide, local.receive);
  const programs = receipt ? hash(receipt) : undefined;
  index.file = file;
  index.title = file.replace(/\.pdf$/i, '');
  const root = installedZonesDir(ws.root, id.sha256);
  const legacy = vaultZonesDir(books, id.sha);
  let rollback: BasicStatus['rollback'];
  let kept = new Set<number>();
  await withZoneWrite(root, async () => {
    const current = await activeZoneDir(root);
    if (opts.guard && (current !== opts.guard.active || !await opts.guard.current())) return conflict();
    // 下载和提取原件期间可能装进了随书讲稿或手校页，拿到册锁后再核一次。
    if (opts.firstOnly && (current !== root || !await emptyLegacyZones(legacy))) throw new ZoneInstallConflict('本机已有分块或讲稿，已保留原有内容。');
    const active = current === root ? await activeZoneDir(legacy) : current;
    const meta = await readZoneBook(active);
    if (release && await isGuideBlocked(root, release.revision)) return conflict('这版讲稿已停用，已保留本机内容。');
    if (opts.guard && release && !meta?.pack?.commit &&
        await firstGuideTarget(ws, id.sha256, id.sha) !== current) return conflict();
    if (meta?.pack && meta.pack.sha256 !== id.sha256) throw new Error('本地分块包的指纹与原件不符');
    if (backup) {
      if (active !== legacy && !meta) throw new Error('读不到当前的分块记录');
      if (meta?.pack && meta.pack.revision > c.revision) throw new Error(`已装第 ${meta.pack.revision} 版，跳过较早的第 ${c.revision} 版`);
      if (meta?.pack?.commit && meta.pack.revision === c.revision && meta.pack.digest !== pack.sha256) throw new Error('同一修订与已安装的会员讲稿不同');
    }
    if (release && current !== root && meta?.pack?.commit) {
      if (meta.pack.revision > release.revision) throw new Error('本地已安装更新的讲稿修订');
      if (meta.pack.revision === release.revision && (meta.pack.digest !== pack.sha256 || meta.pack.programs !== programs)) throw new Error('同一讲稿修订的内容不一致');
    }
    const fallback = new Set(c.pages.filter(p => p.fallback).map(p => p.page));
    const saved = !release && fallback.size ? await readZoneDir(active) : undefined;
    let restore: { stamp: string; revision: number } | undefined;
    if (update) {
      const reviewed = await review(ws, active, meta, base, update.book, {index,pages});
      if (update.token !== reviewed.plan.token) return conflict();
      kept = keepLocalPages(reviewed.plan, update.take, reviewed.old, {index,pages});
      restore = { stamp:reviewed.stamp, revision:reviewed.plan.from };
    }
    const applying = pages.filter(p => !kept.has(p.page) && (!fallback.has(p.page) || !saved?.pages[p.page]));
    const replaced = new Set(applying.map(p => p.page));
    const stored = active === legacy ? null : await readFile(join(active, '.index.json'), 'utf8')
      .then(s => JSON.parse(s) as { sha256: string; index: BookIndex }).catch(() => null);
    const previous = stored?.sha256 === id.sha256 && stored.index?.v === index.v && stored.index.pages?.length === index.pages.length ? stored.index : null;
    if (!update && current !== root && previous && meta?.pack?.commit === release?.commit && meta?.pack?.digest === pack.sha256 &&
      (!local || meta.pack.programs === programs) && applying.every(p => meta.pages[p.name!]?.by === 'pack')) {
      const installed = saved ?? await readZoneDir(active);
      if (isDeepStrictEqual(previous.lessons, index.lessons) && isDeepStrictEqual(previous.toc, index.toc) &&
        applying.every(p => isDeepStrictEqual(installed.pages[p.page], p) && isDeepStrictEqual(previous.pages[p.page - 1], index.pages[p.page - 1]))) {
        if (receipt && meta.pack.programs) await repairProgramReceipt(active, receipt, meta.pack.programs);
        return;
      }
    }
    if (!update && !opts.firstOnly) {
      restore = await guardReplacement(ws,active,legacy,meta,base,pack,replaced,opts);
    }
    if (backup) await backup();
    const generation = randomUUID(), target = join(root, '.packages', generation);
    const pointer = join(root, '.' + generation + '.tmp');
    await mkdir(target, { recursive: true });
    try {
      if (!release && active !== legacy && replaced.size < index.pages.length) {
        if (!previous) throw new Error('已安装分块的索引无法读取，请导入完整的分块包');
        index.pages = index.pages.map(p => replaced.has(p.n) ? p : previous.pages[p.n - 1]);
      }
      if (!release && applying.some(p => meta?.pages[p.name!] && !replaced.has(meta.pages[p.name!].pdf))) {
        throw new Error('新页名与本地保留的其他页重名');
      }
      const stale = new Set(Object.entries(meta?.pages ?? {}).filter(([, p]) => replaced.has(p.pdf)).map(([name]) => zoneFile(name)));
      for (const f of release ? [] : await zonePageFiles(active)) if (!stale.has(f)) await copyFile(join(active, f), join(target, f));
      if (meta && !release) {
        meta.pages = Object.fromEntries(Object.entries(meta.pages).filter(([, p]) => !replaced.has(p.pdf)));
        for (const p of Object.values(meta.pages)) if (kept.has(p.pdf) && p.by === 'pack') {
          p.by = 'workbench';
          delete p.digest;
        }
        await writeFile(join(target, 'book.json'), JSON.stringify(meta));
      }
      await writeZonePages(target, index, applying, 'pack');
      const visible = !release && (await zonePageFiles(target)).length > applying.length
        ? Object.values((await readZoneDir(target)).pages) : applying;
      await indexQuestions(ws.root, id.sha256, target, visible);
      const updated = (await readZoneBook(target))!;
      if (receipt) await writeFile(join(target, guideProgramReceipt), receipt, { flag: 'wx' });
      updated.pack = { sha256: id.sha256, revision: c.revision, digest: pack.sha256, ...(programs && { programs }), ...(release ? { commit: release.commit, units: release.units.map(u => ({ id: u.id, title: u.title, sha256: u.sha256 })) } : {}) };
      await writeFile(join(target, 'book.json'), JSON.stringify(updated));
      await writeFile(join(target, '.index.json'), JSON.stringify({ sha256: id.sha256, index }));
      const now = await stat(pdf);
      if (now.ino !== before.ino || now.ctimeMs !== before.ctimeMs || now.size !== before.size) throw new Error('安装期间 PDF 已更换');
      if (!release) {
        await mkdir(objects, { recursive: true });
        const tmp = join(objects, generation + '.tmp');
        // 原包只留带引用的原始 content，保留字段顺序以便复核摘要，避免再存一份 base64。
        const original = pack.audio ? JSON.stringify({ ...JSON.parse(data), audio: undefined }) : data;
        try { await writeFile(tmp, original); await rename(tmp, join(objects, pack.sha256 + '.zones.json')); }
        finally { await rm(tmp, { force: true }); }
      }
      // 旧 vault 与 workspace 使用不同的锁。暂存期间旧工具有可能刚写入手校页。
      if ((opts.firstOnly || active === legacy && !meta?.pack) && !await emptyLegacyZones(legacy))
        throw new ZoneInstallConflict('本机新增了手校页，已保留原有内容。');
      if (restore) {
        rollback = await saveRollback(id.sha256, active, target, restore.revision, restore.stamp);
        if (await generationHash(active) !== restore.stamp || await activeZoneDir(root) !== active) conflict();
      }
      if (release && current !== root && meta?.pack?.commit && meta.pack.units?.length && c.revision > meta.pack.revision)
        await prepareGuideRestore(active, target, id.sha256, c.revision);
      await writeFile(pointer, generation);
      if (opts.guard && !await opts.guard.current()) return conflict();
      await rename(pointer, join(root, '.current'));
    } catch (e) {
      await rm(target, { recursive: true, force: true });
      throw e;
    } finally { await rm(pointer, { force: true }); }
  });
  return { file, sha256: id.sha256, revision: c.revision, pages: pages.length, ...(audio ? { guideAudio: audio } : {}), ...(rollback ? {rollback,kept:[...kept]} : {}) };
}

/** 导入、旧下载和本机同步没有冲突选择步骤。覆盖范围内遇到家庭稿或无法核对的来源时停下。 */
async function guardReplacement(ws: Workspace, active: string, legacy: string, meta: ZoneBook | null, base: BookIndex,
  next: ZonePack, replaced: Set<number>, opts: Options) {
  const stop = () => conflict('要更新的页在工作台改过或无法确认来源，已保留原稿。请到会员内容的课本中心查看更新。');
  if (!meta) {
    if (active !== legacy || !await emptyLegacyZones(legacy)) stop();
    return;
  }
  if (meta.pack?.commit && !opts.release) conflict('本机已有会员讲稿，不能用基础分块覆盖。');
  const files = new Set(await zonePageFiles(active));
  if (!meta.pack) {
    if (!files.size) return;
    return stop();
  }
  let original: ReturnType<typeof materializePack> | undefined;
  let restore: { stamp:string; revision:number } | undefined;
  if (meta.pack.commit && Object.values(meta.pages).some(p => !p.digest)) {
    // 旧会员讲稿按单元留存。只允许可还原的讲稿之间更新，无法核实的页不能视为原稿。
    try {
      const {sha256, units, revision, digest} = meta.pack;
      const packed = [];
      for (const unit of units ?? []) {
        const bytes = await readFile(join(guideObjectsDir(ws.root, sha256), unit.sha256 + '.zones.json'));
        if (hash(bytes) !== unit.sha256) return stop();
        packed.push(parseZonePack(bytes.toString('utf8')));
      }
      const previous = combineGuideUnits(packed, sha256, base.v, revision);
      if (previous.sha256 !== digest) return stop();
      original = materializePack(previous,base);
    } catch { return stop(); }
  } else if (!meta.pack.commit) {
    try {
      const {pack} = await originalPack(ws.root,meta);
      original = materializePack(pack,base);
      if (!opts.backup && !opts.release && wholeBasic(pack.content) && wholeBasic(next.content)) {
        if (next.content.revision < pack.content.revision) conflict('本机分块更新，请从课本中心回退。');
        if (next.content.revision === pack.content.revision && next.sha256 !== pack.sha256)
          conflict('同一版分块的内容不同，已保留本机内容。');
        if (next.content.revision > pack.content.revision) {
          if (active === legacy || (await loadBaseline(ws,active,meta,base)).edited.size) return stop();
          restore = { stamp:await generationHash(active), revision:pack.content.revision };
        }
      }
      if (!opts.backup && !opts.release && !wholeBasic(pack.content) && wholeBasic(next.content) &&
          pack.content.pages.some(hasPageGuide)) conflict('本机已有讲稿，不能用基础分块覆盖。');
    } catch(e) {
      if (e instanceof ZoneInstallConflict) throw e;
      return stop();
    }
  }
  let saved: Awaited<ReturnType<typeof readZoneDir>> | undefined;
  for (const [name,p] of Object.entries(meta.pages)) {
    const file = zoneFile(name);
    const exists = files.delete(file);
    if (!replaced.has(p.pdf) && !opts.release) continue;
    if (!exists && meta.pack.digest === next.sha256) continue; // 同包可补回缺页
    if (!exists || p.by !== 'pack') return stop();
    if (p.digest) {
      if (hash(await readFile(join(active,file))) !== p.digest) return stop();
    } else {
      // 加入页摘要以前安装的包，仍可从留存原包核对实际内容。
      saved ??= await readZoneDir(active);
      const before = original?.pages.find(page => page.page === p.pdf);
      if (!before || !isDeepStrictEqual(saved.pages[p.pdf],before)) return stop();
    }
  }
  if (files.size) return stop();
  return restore;
}
