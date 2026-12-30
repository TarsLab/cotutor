/**
 * 孩子端课页索引。家庭服务还用同一题材计算答案、示范和批改，不可把那份题材原样带入首屏。
 * 独立答卷已自带公开材料，这里只给原页留定位、选格、跟学入口和原笔分类，跟学画面另按触点取。
 */
import type { CompiledActivity } from '../../schema/book-activity.ts';
import type { ActivityEntry } from '../../schema/book-presentation.ts';
import { jsonDigest } from '../../memory/textbook-pack.ts';
import { localMathBlank } from '../../schema/book-lesson-ink.ts';
import { nestedCells, printedCells, type PageIndex } from '../../schema/book-reasoning.ts';
import type { ZonePage } from '../../schema/index.ts';
import { practiceSummary } from './book-grade-rules.ts';

// 新增公开入口时需同时核对首屏和完整课页，避免两个投影一起遗漏同一个字段。
const entries = { marks: true, player: true, paperEntry: true } satisfies Record<keyof ActivityEntry, true>;
const pageKeys = new Set([
  ...Object.keys(entries),
  'layout', 'task', 'page', 'kind', 'method', 'badge', 'heading', 'anchor', 'pencil', 'extra', 'whole',
  'starts', 'groups', 'fields', 'notes', 'paper', 'lines',
]);

// 只输出通过装订检查的格序。操作格在家庭与原题独立比对过，摘要不能反向参与写权限校验。
function pageIndex(plan: Exclude<CompiledActivity, { layout: 'mathLesson' | 'explore' }>): PageIndex {
  const ids = plan.groups.flat(), printed = printedCells(plan);
  const index: PageIndex = {};
  if (nestedCells(plan)) index.nested = true;
  if (printed.length !== (plan.extra ? 0 : ids.length) || printed.some((id, i) => id !== ids[i]))
    index.printed = printed.map(id => ids.indexOf(id));
  const operations = plan.paper?.rows.flatMap(({ blanks, cells }) =>
    cells.flatMap((cell, i) => localMathBlank(blanks[i]) ? [ids.indexOf(cell)] : []));
  if (operations?.length) index.operations = operations;
  if (plan.layout === 'share') index.noteRows = plan.parts.length;
  return index;
}

export function kidActivity(plan: CompiledActivity) {
  if (plan.layout === 'mathLesson' || plan.layout === 'explore') return plan;
  const page = Object.fromEntries(Object.entries(plan).filter(([key]) => pageKeys.has(key)));
  return { ...page, pageIndex: pageIndex(plan),
    ...(plan.layout === 'illustration' && plan.task === 'grid' && { diagram: plan.diagram }) };
}

// 这里只投影编译后的公开对象。判据、识图提示和参考答案都不能影响孩子端答卷的摘要。
export function paperDetail(plan: CompiledActivity) {
  if (plan.paper) return { paper: plan.paper };
  if (plan.layout === 'mathLesson' && plan.parts.some(p => Object.keys(p.sheet.params).length))
    return { params: plan.parts.map(p => p.sheet.params) };
}

export function kidOutline(plan: CompiledActivity) {
  const detail = paperDetail(plan);
  if (!detail) return kidActivity(plan);
  const paperKey = jsonDigest(detail);
  if (plan.layout === 'mathLesson') {
    return { ...plan, paperKey, parts: plan.parts.map(({ sheet, ...part }) => ({
      ...part, sheet: { ...sheet, params: {} },
    })) };
  }
  const { submit, jointGroups } = plan.paper!;
  return { ...kidActivity(plan), paper: undefined, paperKey, paperIndex: { submit, jointGroups } };
}

export function kidPracticeSummary(pages: readonly ZonePage[], source?: string, deferPaper = false) {
  const summary = practiceSummary(pages, source);
  const activities = Object.fromEntries(Object.entries(summary.activities).map(([id, plan]) => [id, deferPaper ? kidOutline(plan) : kidActivity(plan)]));
  return { ...summary, activities };
}
