/**
 * 家庭实际使用课本或进入首页时，后台按孩子首页的课本清单取得和更新会员资源。空闲时不轮询。
 * 只认在学和另外摆在首页的本机原件。无权或暂时断网时保留已有内容，试点不代替整册。
 */
import { readdir } from 'node:fs/promises';
import { BOOK_INDEX_VERSION, GuideReleaseSchema, memberCompatible, zoneCatalogPath, type Workspace } from '../../schema/index.ts';
import { MATH_2B_SOURCE, SQUARES_SOURCE } from '../../schema/book-squares.ts';
import { activeZoneDir, guideObjectsDir, installedZonesDir } from '../../memory/textbook-disk.ts';
import { firstGuideTarget, type GuideUpdateGuard } from '../../memory/textbook-install.ts';
import { guideProgramsComplete } from '../../memory/textbook-guide-programs.ts';
import { hash } from '../../memory/textbook-update.ts';
import { cleanupGuideHistory } from '../../memory/textbook-guide-cleanup.ts';
import { isGuideBlocked, recoverGuide } from '../../memory/textbook-guide-safety.ts';
import { programPatchStatus } from '../../memory/textbook-program-patch.ts';
import { enabledBooks } from '../textbook-shelf.ts';
import { syncBookAudio } from './grade-audio.ts';
import { readZoneBook } from '../../memory/textbook-zones.ts';
import { PACKAGE_VERSION } from '../cli/skeleton.ts';
import { downloadGuideUnits, downloadPage76Trial, page76Version } from '../textbook-download.ts';
import { GuideWithdrawn, memberCacheScope, MemberRequestError } from './auth.ts';
import { memberSession } from './client.ts';
import { autoUpdateProgram } from './program.ts';

const day = 24 * 60 * 60_000;
const retry = 15 * 60_000;
type Options = {
  workspace?: () => Workspace;
  selected?: (sources: Set<string>) => void;
  idle?: () => boolean;
  due?: (scope: string, source: string) => boolean;
  checked?: (scope: string, source: string, delay: number) => void;
};

async function installed(ws: Workspace, source: string) {
  const root = installedZonesDir(ws.root, source);
  const active = await activeZoneDir(root);
  if (active === root) return;
  if (source === MATH_2B_SOURCE) {
    const program = await programPatchStatus(ws, source, active);
    if (program) return { active, kind: 'program' as const, revision: program.revision };
  }
  const meta = await readZoneBook(active), pack = meta?.pack;
  if (!meta || pack?.sha256 !== source || !pack.commit || !pack.digest || !pack.units?.length ||
      !Object.keys(meta.pages).length) return;
  const edited = Object.values(meta.pages).some(p => p.by !== 'pack');
  // 已经手校的册不能自动替换。其他原装页仍可取签名程序，须继续查询当前修订的撤回通知。
  if (edited && !pack.programs) return;
  const trial = pack.units.some(u => u.id === 'math-2a-p76');
  if (trial && (source !== SQUARES_SOURCE || pack.units.length !== 1 ||
      Object.keys(meta.pages).length !== 1 || meta.pages['76']?.pdf !== 81)) return;
  return { active, kind: trial ? 'page' as const : 'book' as const, revision: pack.revision, programs: pack.programs, edited };
}

async function sources(ws: Workspace) {
  const folders = await readdir(installedZonesDir(ws.root, ''), { withFileTypes: true }).catch(() => []);
  return folders.filter(f => f.isDirectory() && /^[a-f0-9]{64}$/.test(f.name)).map(f => f.name);
}

// 不依赖登录态。启动时先补完被中断的切换，大文件校验与旧代清理留给空闲时执行。
export async function maintainGuides(ws: Workspace, idle?: () => boolean, selected?: Iterable<string>) {
  if (ws.sandbox) return;
  for (const source of selected ?? await sources(ws)) {
    if (idle && !idle()) return;
    const root = installedZonesDir(ws.root, source);
    if (!idle && !(await readdir(root).catch(() => [])).some(f => f.startsWith('.blocked-'))) continue;
    await recoverGuide(ws, source, undefined, !idle).catch(() => false);
    if (idle?.()) await cleanupGuideHistory(ws, source).catch(() => undefined);
  }
}

const unavailable = (e: unknown) => e instanceof MemberRequestError && [403, 404, 426].includes(e.status);

/** 试点修订不能当整册的 current。尚无整册可领时，已装试点仍按自己的权限和修订检查。 */
async function firstGuide(ws: Workspace, source: string, session: Awaited<ReturnType<typeof memberSession>>, guard: GuideUpdateGuard, fromTrial: boolean) {
  const key = zoneCatalogPath(source, BOOK_INDEX_VERSION);
  const raw = await session.guideRelease(key).catch(e => {
    if (unavailable(e)) return null;
    throw e;
  });
  if (raw === null) return false;
  const release = GuideReleaseSchema.parse(raw);
  if (release.source !== source || release.extractor !== BOOK_INDEX_VERSION ||
      !memberCompatible(PACKAGE_VERSION, release.minCotutor) ||
      fromTrial && !release.programs?.some(p => p.page === 66 && p.zone === '61-1.4') ||
      await isGuideBlocked(installedZonesDir(ws.root, source), release.revision, 'book')) return false;
  if (!await guard.current()) return false;
  await downloadGuideUnits(ws, release, guard, session.guideFiles);
  return true;
}

/** 每轮逐册处理。保留已校验的缓存供重试，下载和登录错误不进入孩子端。 */
export async function syncInstalledGuides(ws: Workspace, options: Options = {}) {
  const idle = options.idle ?? (() => true);
  if (ws.sandbox || !idle()) return;
  const scope = await memberCacheScope();
  if (!scope) return;
  const books = await enabledBooks(ws);
  options.selected?.(new Set(books.keys()));
  for (const [source, pdf] of books) {
    if (!idle()) return;
    if (options.due?.(scope, source) === false) continue;
    // 下载期间家长可能关掉老师、撤下课本或换掉同名原件。切换前用最新的工作区重查。
    const current = async () => {
      const live = options.workspace?.() ?? ws;
      return idle() && live.root === ws.root && !live.sandbox && await memberCacheScope() === scope &&
        (await enabledBooks(live)).has(source);
    };
    // 每次签发和读取对象前用内存中的配置判断，避免为几千段音频反复扫描档案。
    const proceed = () => idle() && (!options.workspace || options.workspace().config === ws.config);
    const local = await installed(ws, source).catch(() => undefined);
    const first = !local || local.kind === 'program';
    const target = first && await firstGuideTarget(ws, source, pdf.sha, local?.revision).catch(() => undefined);
    if (!await current()) continue;
    // 年级包的已审字词录音独立上架，没有随书讲稿的册也能取得。
    const audio = await syncBookAudio(ws, source, current, proceed);
    const delay = audio && !audio.ok ? retry : day;
    if (!target && !local) {
      if (audio) options.checked?.(scope, source, delay);
      continue;
    }
    try {
      const version = local?.kind === 'page' ? page76Version : PACKAGE_VERSION;
      const session = await memberSession(version);
      if (!await current()) continue;
      if (target && (!local || target === local.active)) {
        const applied = await firstGuide(ws, source, session, { active: target, current, proceed }, !!local);
        if (applied || !local) {
          if (await current()) options.checked?.(scope, source, delay);
          continue;
        }
      }
      if (!local) continue;
      const guard = { active: local.active, current, proceed };
      if (local.kind === 'program') {
        await autoUpdateProgram(ws, session, guard, local.revision);
      } else {
        const key = zoneCatalogPath(source, BOOK_INDEX_VERSION);
        const revision = await isGuideBlocked(installedZonesDir(ws.root, source), local.revision, local.kind)
          ? undefined : local.revision;
        if (local.edited) {
          if (revision !== undefined) await session.guideRelease(key, revision);
          if (await current()) options.checked?.(scope, source, delay);
          continue;
        }
        const release = GuideReleaseSchema.parse(await (local.kind === 'page'
          ? session.pageGuideRelease(key, undefined, revision) : session.guideRelease(key, revision)));
        if (release.source !== source || release.extractor !== BOOK_INDEX_VERSION ||
            !memberCompatible(version, release.minCotutor)) throw new Error('讲稿不兼容');
        // 首装没有上一代可退。只给未停用、清单逐字节相同的本代补齐坏掉的对象。
        const repair = local.kind === 'book' && local.programs && release.revision === revision &&
          hash(JSON.stringify(release)) === local.programs &&
          !await guideProgramsComplete(guideObjectsDir(ws.root, source), local.active);
        if ((release.revision > local.revision || repair) &&
            !await isGuideBlocked(installedZonesDir(ws.root, source), release.revision, local.kind)) {
          if (!await current()) continue;
          if (local.kind === 'page') await downloadPage76Trial(ws, release, guard);
          else await downloadGuideUnits(ws, release, guard, session.guideFiles);
        }
      }
      if (await current()) options.checked?.(scope, source, delay);
    } catch (error) {
      if (local && error instanceof GuideWithdrawn) {
        await recoverGuide(ws, source, { ...local, current, withdrawn: error.revisions }).catch(() => false);
      }
      // 无权、未上架或版本过低时不反复取清单。断网或文件损坏则缩短重试间隔。
      if (proceed() && await current()) options.checked?.(scope, source, unavailable(error) ? delay : retry);
    }
  }
}

/** 每个家庭服务一份，合并并发打开首页和课本的请求。换账号不继承上次的检查时间。 */
export function guideUpdates(workspace: () => Workspace, busy: () => boolean, now = Date.now) {
  const next = new Map<string, { scope: string; at: number }>();
  let running: Promise<void> | undefined, stopped = false;
  const idle = () => !stopped && !busy();
  let maintenanceDue = 0;
  const maintain = async () => {
    if (now() < maintenanceDue) return;
    const ws = workspace();
    if (!ws.sandbox) await maintainGuides(ws, idle, (await enabledBooks(ws)).keys());
    if (idle()) maintenanceDue = now() + day;
  };
  const run = async () => {
    await maintain();
    const ws = workspace();
    await syncInstalledGuides(ws, {
      idle, workspace,
      selected(sources) {
        for (const source of next.keys()) if (!sources.has(source)) next.delete(source);
      },
      due(scope, source) {
        const saved = next.get(source);
        return !saved || saved.scope !== scope || now() >= saved.at;
      },
      checked(scope, source, delay) { next.set(source, { scope, at: now() + delay }); },
    });
  };
  let rescan = false;
  const check = (changed = false) => {
    if (!idle()) return;
    if (running && changed) rescan = true;
    running ??= (async () => {
      do {
        rescan = false;
        await run();
      } while (rescan && idle());
    })().catch(() => undefined).finally(() => { running = undefined; });
    return running;
  };
  return { check, stop: () => { stopped = true; } };
}
