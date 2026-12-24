/**
 * 同一进程可同时审稿、上课、回看旧课。题号只在一份题稿里唯一，不能用全局可变表暂存本次的题。
 * 只把公开题面交给共享的画面和批改函数，备课、示范和答案仍从这一代的原页核对。
 */
import { AsyncLocalStorage } from 'node:async_hooks';
import { bindBookActivities, type BookActivities, type CompiledActivity } from '../schema/book-activity.ts';
import { activities as legacy } from '../schema/book-activity-data.ts';
import { walkZones, type ZonePage } from '../schema/index.ts';
import { SQUARES_SOURCE } from '../schema/book-squares.ts';
import { installedZonesDir } from './textbook-disk.ts';
import { installedZonePage } from './textbook-zones.ts';
import { compileActivity, originalActivity } from './textbook-activity-index.ts';

const local = new AsyncLocalStorage<BookActivities>();
bindBookActivities(() => local.getStore());

export function withBookActivities<T>(plans: BookActivities, run: () => T): T {
  return local.run(plans, run);
}

/** 安装时已对照底页检查过印刷页号。家庭手校可能导致单题失效，不能据此替换成另一版同号题。 */
export function lessonActivities(pages: readonly ZonePage[]): BookActivities {
  const plans: Record<string, CompiledActivity> = Object.create(null);
  const seen = new Set<string>();
  for (const { page, zones } of pages) walkZones(zones, q => {
    if (!q.explanation) return;
    if (seen.has(q.id)) {
      delete plans[q.id];
      return;
    }
    seen.add(q.id);
    if (q.teacher?.activity) {
      try {
        const plan = compileActivity(page, q);
        if (q.explanation.follow || originalActivity(q.id, plan)) plans[q.id] = plan;
      } catch { /* 手校稿未通过互动校验，本题仍可看原书。 */ }
    } else if (!q.explanation.follow && Object.hasOwn(legacy, q.id) && legacy[q.id].page === page) {
      plans[q.id] = legacy[q.id];
    }
  });
  return plans;
}

/** 笔迹按原书页共享，收笔和撤回凭据用当前安装的题面。未安装过讲稿的旧练习仍可读写。 */
export async function withWritingActivities<T>(root: string, page: number, run: () => T): Promise<T> {
  if (local.getStore()) return run();
  const sheet = await installedZonePage(installedZonesDir(root, SQUARES_SOURCE), page);
  return sheet ? withBookActivities(lessonActivities([sheet]), run) : run();
}
