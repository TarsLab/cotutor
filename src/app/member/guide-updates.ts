/**
 * 家庭实际使用课本或进入首页时，后台跟进已安装的会员讲稿。空闲时不轮询。
 * 二下匹配原件后也可首次自动取得整册。无权或暂时断网时保留已有内容，试点不代替整册。
 */
import { readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { BOOK_INDEX_VERSION, GuideReleaseSchema, memberCompatible, zoneCatalogPath, type Workspace } from '../../schema/index.ts';
import { MATH_2B_SOURCE, SQUARES_SOURCE } from '../../schema/book-squares.ts';
import { activeZoneDir, guideObjectsDir, installedZonesDir } from '../../memory/textbook-disk.ts';
import { firstMathGuideTarget, type GuideUpdateGuard } from '../../memory/textbook-install.ts';
import { guideProgramsComplete } from '../../memory/textbook-guide-programs.ts';
import { hash } from '../../memory/textbook-update.ts';
import { cleanupGuideHistory } from '../../memory/textbook-guide-cleanup.ts';
import { isGuideBlocked, recoverGuide } from '../../memory/textbook-guide-safety.ts';
import { programPatchStatus } from '../../memory/textbook-program-patch.ts';
import { cachedPdfIdentity, textbookFiles } from '../../memory/textbook-pdf.ts';
import { readZoneBook } from '../../memory/textbook-zones.ts';
import { PACKAGE_VERSION } from '../cli/skeleton.ts';
import { downloadGuideUnits, downloadPage76Trial, page76Version } from '../textbook-download.ts';
import { GuideWithdrawn, memberCacheScope, MemberRequestError } from './auth.ts';
import { memberSession } from './client.ts';
import { autoUpdateProgram } from './program.ts';

const day = 24 * 60 * 60_000;
const retry = 15 * 60_000;
type Options = {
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
      !Object.keys(meta.pages).length || Object.values(meta.pages).some(p => p.by !== 'pack')) return;
  const trial = pack.units.some(u => u.id === 'math-2a-p76');
  if (trial && (source !== SQUARES_SOURCE || pack.units.length !== 1 ||
      Object.keys(meta.pages).length !== 1 || meta.pages['76']?.pdf !== 81)) return;
  return { active, kind: trial ? 'page' as const : 'book' as const, revision: pack.revision, programs: pack.programs };
}

async function sources(ws: Workspace) {
  const folders = await readdir(installedZonesDir(ws.root, ''), { withFileTypes: true }).catch(() => []);
  return folders.filter(f => f.isDirectory() && /^[a-f0-9]{64}$/.test(f.name)).map(f => f.name);
}

// 不依赖登录态。启动时先补完被中断的切换，大文件校验与旧代清理留给空闲时执行。
export async function maintainGuides(ws: Workspace, idle?: () => boolean) {
  if (ws.sandbox) return;
  for (const source of await sources(ws)) {
    if (idle && !idle()) return;
    const root = installedZonesDir(ws.root, source);
    if (!idle && !(await readdir(root).catch(() => [])).some(f => f.startsWith('.blocked-'))) continue;
    await recoverGuide(ws, source, undefined, !idle).catch(() => false);
    if (idle?.()) await cleanupGuideHistory(ws, source).catch(() => undefined);
  }
}

const unavailable = (e: unknown) => e instanceof MemberRequestError && [403, 404, 426].includes(e.status);

/** 试点修订不能当整册的 current。尚无整册可领时，已装试点仍按自己的权限和修订检查。 */
async function firstMathGuide(ws: Workspace, session: Awaited<ReturnType<typeof memberSession>>, guard: GuideUpdateGuard) {
  const key = zoneCatalogPath(MATH_2B_SOURCE, BOOK_INDEX_VERSION);
  const raw = await session.guideRelease(key).catch(e => {
    if (unavailable(e)) return null;
    throw e;
  });
  if (raw === null) return false;
  const release = GuideReleaseSchema.parse(raw);
  if (release.source !== MATH_2B_SOURCE || release.extractor !== BOOK_INDEX_VERSION ||
      !memberCompatible(PACKAGE_VERSION, release.minCotutor) ||
      !release.programs?.some(p => p.page === 66 && p.zone === '61-1.4') ||
      await isGuideBlocked(installedZonesDir(ws.root, MATH_2B_SOURCE), release.revision, 'book')) return false;
  if (await guard.current()) await downloadGuideUnits(ws, release, guard, session.guideFiles);
  return true;
}

/** 每轮逐册处理。保留已校验的缓存供重试，下载和登录错误不进入孩子端。 */
export async function syncInstalledGuides(ws: Workspace, options: Options = {}) {
  const idle = options.idle ?? (() => true);
  if (ws.sandbox || !idle()) return;
  const scope = await memberCacheScope();
  if (!scope) return;
  const current = async () => await memberCacheScope() === scope && idle();
  const pending = new Map<string, NonNullable<Awaited<ReturnType<typeof installed>>>>();
  for (const source of await sources(ws)) {
    if (options.due?.(scope, source) === false) continue;
    const local = await installed(ws, source).catch(() => undefined);
    if (local) pending.set(source, local);
  }
  let lower = memberCompatible(PACKAGE_VERSION, '0.6.9') && options.due?.(scope, MATH_2B_SOURCE) !== false;
  if (!pending.size && !lower) return;
  // 只在本机匹配原件。改过文件名也能更新，移走原件的旧记录不会发给会员服务。
  for (const file of await textbookFiles(ws.paths.textbooks)) {
    if ((!pending.size && !lower) || !idle()) return;
    const pdf = await cachedPdfIdentity(join(ws.paths.textbooks, file)).catch(() => undefined);
    if (!pdf) continue;
    const source = pdf.sha256, local = pending.get(source);
    const first = lower && source === MATH_2B_SOURCE && (!local || local.kind === 'program');
    if (source === MATH_2B_SOURCE) lower = false;
    if (!local && !first) continue;
    pending.delete(source);
    try {
      const target = first && await firstMathGuideTarget(ws, pdf.sha, local?.revision).catch(() => undefined);
      if (!target && !local) continue;
      const version = local?.kind === 'page' ? page76Version : PACKAGE_VERSION;
      const session = await memberSession(version);
      if (!await current()) return;
      if (target && (!local || target === local.active)) {
        const applied = await firstMathGuide(ws, session, { active: target, current });
        if (applied || !local) {
          options.checked?.(scope, source, day);
          continue;
        }
      }
      if (!local) continue;
      const guard = { active: local.active, current };
      if (local.kind === 'program') {
        await autoUpdateProgram(ws, session, guard, local.revision);
      } else {
        const key = zoneCatalogPath(source, BOOK_INDEX_VERSION);
        const revision = await isGuideBlocked(installedZonesDir(ws.root, source), local.revision, local.kind)
          ? undefined : local.revision;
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
          if (!await current()) return;
          if (local.kind === 'page') await downloadPage76Trial(ws, release, guard);
          else await downloadGuideUnits(ws, release, guard, session.guideFiles);
        }
      }
      options.checked?.(scope, source, day);
    } catch (error) {
      if (local && error instanceof GuideWithdrawn) {
        await recoverGuide(ws, source, { ...local, current, withdrawn: error.revisions }).catch(() => false);
      }
      // 无权、未上架或版本过低时不反复取清单。断网或文件损坏则缩短重试间隔。
      options.checked?.(scope, source, unavailable(error) ? day : retry);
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
    await maintainGuides(workspace(), idle);
    if (idle()) maintenanceDue = now() + day;
  };
  const check = () => {
    if (!idle()) return;
    running ??= maintain().then(() => syncInstalledGuides(workspace(), {
      idle,
      due(scope, source) {
        const saved = next.get(source);
        return !saved || saved.scope !== scope || now() >= saved.at;
      },
      checked(scope, source, delay) { next.set(source, { scope, at: now() + delay }); },
    })).catch(() => undefined).finally(() => { running = undefined; });
    return running;
  };
  return { check, stop: () => { stopped = true; } };
}
