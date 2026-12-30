/**
 * 讲稿、书写和批改共用的作答顺序。独立练习可以换一个例子，可以在原书横线旁
 * 补一处答数，也可以另附整张答卷。这里只描述孩子要做什么，不保存标准答案。
 */
import type { Described } from './book-exercise-words.ts';
import type { ZoneRegion } from './zones.ts';
import { sortingLayouts } from './book-sorting-tasks.ts';
import { sharingLayouts } from './book-sharing-tasks.ts';
import { relationLayout } from './book-relations.ts';
import { productRows } from './book-connections.ts';
import type { GuideActivity, LayoutActivity } from './book-activity-source.ts';

export const tasks = ['relay', 'pairs', 'fingers', 'intervals', 'pose', 'compare', 'price', 'patterns', 'transfer'] as const;
export type ReasoningTask = typeof tasks[number];
export type ResponseKind = 'digits' | 'unit' | 'equation' | 'question' | 'finger';
type Source = Extract<GuideActivity, { layout: 'reasoning' }>;
export type Poster = Described<NonNullable<Source['poster']>>;
export type Relay = NonNullable<Source['relay']>;
export type Fingers = NonNullable<Source['fingers']>;

// 只有配了“打勾或留空”单选的原框才是数学答格。自评、观察记录和没编讲稿的框仍可自由画。
export function printedTick(plan: LayoutActivity | undefined, id: string) {
  if (plan?.layout !== 'mathLesson' || !plan.printed.includes(id)) return false;
  const slot = plan.groups.flat().indexOf(id);
  return slot >= 0 && plan.parts.some((part, i) => {
    const field = part.blanks[plan.fields[i]?.indexOf(slot)];
    return field?.kind === 'choice' && field.onPage && !field.many && field.choices.length === 2 &&
      !!field.unmarked && field.choices.includes(field.unmarked);
  });
}

// 编者量出的算式横线没有印刷格型。孩子端已去掉量图来源，和课本画布一样按空格定位。
export function answerRegion(r: ZoneRegion, kid = false, plan?: LayoutActivity) {
  if (r.kind === 'tick') return printedTick(plan, r.id);
  return r.kind === 'write' && (r.cell === 'blank' || r.cell === 'table' ||
    (!r.cell && !r.tian && (kid || r.src === 'measured')));
}

// 孩子端只需要格序与数量。家庭编译时仍从完整题面计算这些值。
export type PageIndex = {
  printed?: number[]; nested?: true; noteRows?: number; operations?: number[];
};
type PageLayout = LayoutActivity & { pageIndex?: PageIndex };

// 逐问教具和分到子表格的自评记录按整棵题区找格子，制包与孩子端用同一范围。
export function nestedCells(p: PageLayout) {
  if (p.pageIndex) return !!p.pageIndex.nested;
  return p.layout==='mathLesson' || p.layout==='relations' && p.model.kind==='reflection' && !!p.notes;
}

/** 实测长度和自己观察的景物只在书上记。对照题区要算上这些格，启用交卷和分配评分凭据时要排除。 */
export function pageCellNames(p: LayoutActivity) {
  const ids = printedCells(p);
  return 'notes' in p && p.notes ? ids.concat(p.notes) : ids;
}

/** 混合作答的第一格印在书上，答数只留在答卷。附卷不在书上额外叠放热区。 */
export function printedCells(p: PageLayout) {
  if (p.pageIndex) {
    const ids = p.groups.flat();
    return p.pageIndex.printed?.map(i => ids[i]) ?? (p.extra ? [] : ids);
  }
  if (p.layout === 'mathLesson') return p.printed;
  if (p.extra) return [];
  if (p.layout === 'explore') {
    const slots = p.parts.flatMap(part => part.slots);
    return p.groups.flat().filter((_, i) => !slots[i]?.extra);
  }
  if (p.layout === 'sorting') {
    const ids = p.groups.flat();
    return sortingLayouts[p.task].printed.map(i => ids[i]);
  }
  if (p.layout === 'sharingLesson') {
    return p.groups.flat().slice(0, sharingLayouts[p.task].printed);
  }
  if (p.layout === 'relations') {
    const ids = p.groups.flat();
    return relationLayout(p.model, p).printed.map(i => ids[i]);
  }
  if (p.layout === 'practice' && p.task === 'homes') return p.groups[0];
  if (p.layout === 'practice' && p.task === 'matchFacts') return p.groups.map(g => g[0]);
  if (p.layout === 'connections') return p.groups.slice(0, productRows).flat();
  return p.layout === 'reasoning' && p.task === 'pose' ? p.groups.map(g => g[0]) : p.groups.flat();
}
