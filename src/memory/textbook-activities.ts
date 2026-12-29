/**
 * 同一进程可同时审稿、上课、回看旧课。题号只在一份题稿里唯一，不能用全局可变表暂存本次的题。
 * 只把公开题面交给共享的画面和批改函数，备课、示范和答案仍从这一代的原页核对。
 */
import { local, withBookActivities } from './textbook-activity-context.ts';
export { activitySource, withBookActivities } from './textbook-activity-context.ts';
import type { BookActivities, CompiledActivity } from '../schema/book-activity.ts';
import { walkZones, type ZonePage } from '../schema/index.ts';
import { SQUARES_SOURCE } from '../schema/book-squares.ts';
import { installedZonesDir } from './textbook-disk.ts';
import { installedAnswerPages, installedZonePage } from './textbook-zones.ts';
import { compileActivity } from './textbook-activity-index.ts';

/** 安装时已对照底页检查过印刷页号。家庭手校可能导致单题失效，不能据此替换成另一版同号题。 */
export function lessonActivities(pages: readonly ZonePage[], source = SQUARES_SOURCE): BookActivities {
  const plans: Record<string, CompiledActivity> = Object.create(null);
  const seen = new Set<string>();
  for (const { page, zones } of pages) walkZones(zones, q => {
    if (!q.explanation) return;
    if (seen.has(q.id)) {
      delete plans[q.id];
      return;
    }
    seen.add(q.id);
    if (q.teacher?.activity && q.explanation.follow?.entries.every(e => e.stage)) {
      try { plans[q.id] = compileActivity(page, q, undefined, source); }
      catch { /* 手校稿未通过互动校验，本题仍可看原书。 */ }
    }
  });
  return plans;
}

/** 笔迹按原书页共享，收笔和撤回凭据用当前安装的题面。缺少题面时不借用其他课的作答格。 */
export async function withWritingActivities<T>(root: string, source: string, page: number, run: () => T): Promise<T> {
  if (local.getStore()?.source === source) return run();
  const sheet = await installedZonePage(installedZonesDir(root, source), page);
  const plans = sheet ? lessonActivities([sheet], source) : {};
  return withBookActivities(plans, run, source);
}

/** 仅为当前数学课恢复声明式作答的公开格序。制稿测试已持有整课题面，家庭按本代已安装的原页取。 */
export async function withAnswerActivities<T>(root: string, source: string, pages: number[], run: (generation?: string) => T) {
  if (local.getStore()?.source === source) return run();
  const installed = await installedAnswerPages(installedZonesDir(root, source), pages);
  const plans = installed ? lessonActivities(installed.pages, source) : {};
  return withBookActivities(plans, () => run(installed?.generation), source);
}
