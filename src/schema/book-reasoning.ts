/**
 * 讲稿、书写和批改共用的作答顺序。独立练习可以换一个例子，可以在原书横线旁
 * 补一处答数，也可以另附整张答卷。这里只描述孩子要做什么，不保存标准答案。
 */
import type { ZoneRegion } from './zones.ts';
import { sortingLayouts } from './book-sorting-tasks.ts';
import { sharingLayouts } from './book-sharing-tasks.ts';
import { relationLayout } from './book-relations.ts';
import { productRows } from './book-connections.ts';
import type { GuideActivity } from './book-activity-source.ts';

export const tasks = ['relay', 'pairs', 'fingers', 'intervals', 'pose', 'compare', 'price', 'patterns', 'transfer'] as const;
export type ReasoningTask = typeof tasks[number];
export type ResponseKind = 'digits' | 'unit' | 'equation' | 'question' | 'finger';
// 舞台印在问题前的条件也要随卷给批改老师。单交第二问时仍按原题编号取。
export const posterConditions = [
  '要张贴一些书法作品，如果每行贴 9 张，可以贴 4 行。',
  '要张贴 36 张书法作品，如果贴 6 行，',
];
type Assignment = {
  groups: number; row: ResponseKind[]; starts: number;
  paper: 'extra' | 'printed' | 'mixed'; whole: boolean;
};
const twoSteps: Assignment = {
  groups: 1, row: ['equation', 'equation', 'digits', 'digits'], starts: 2, paper: 'extra', whole: true,
};
export const assignments: Record<ReasoningTask, Assignment> = {
  relay: { groups: 2, row: ['digits'], starts: 2, paper: 'extra', whole: false },
  pairs: { groups: 1, row: Array(8).fill('digits'), starts: 8, paper: 'printed', whole: false },
  fingers: { groups: 1, row: ['finger', 'digits'], starts: 3, paper: 'extra', whole: true },
  intervals: { groups: 1, row: ['digits', 'digits', 'digits', 'unit'], starts: 1, paper: 'printed', whole: true },
  pose: { groups: 2, row: ['question', 'digits'], starts: 2, paper: 'mixed', whole: true },
  compare: twoSteps,
  price: { groups: 1, row: ['equation', 'digits'], starts: 1, paper: 'extra', whole: true },
  patterns: { groups: 7, row: ['equation', 'equation'], starts: 7, paper: 'extra', whole: true },
  transfer: { ...twoSteps, starts: 4 },
};

// 编者量出的算式横线没有印刷格型。孩子端已去掉量图来源，和课本画布一样按空格定位。
export function answerRegion(r: ZoneRegion, kid = false) {
  return r.kind === 'write' && (r.cell === 'blank' || r.cell === 'table' ||
    (!r.cell && !r.tian && (kid || r.src === 'measured')));
}

/** 自己观察的景物只在书上记。对照题区要算上这些格，启用交卷和分配评分凭据时要排除。 */
export function pageCellNames(p: GuideActivity) {
  const ids = printedCells(p);
  return p.layout === 'campus' && p.notes ? ids.concat(p.notes) : ids;
}

/** 混合作答的第一格印在书上，答数只留在答卷。附卷不在书上额外叠放热区。 */
export function printedCells(p: GuideActivity) {
  if (p.extra) return [];
  if (p.layout === 'sorting') {
    const ids = p.groups.flat();
    return sortingLayouts[p.task].printed.map(i => ids[i]);
  }
  if (p.layout === 'sharingLesson') return p.groups.flat().slice(0, sharingLayouts[p.task].printed);
  if (p.layout === 'relations') {
    const ids = p.groups.flat();
    return relationLayout(p.model).printed.map(i => ids[i]);
  }
  if (p.layout === 'practice' && p.task === 'homes') return p.groups[0];
  if (p.layout === 'practice' && p.task === 'matchFacts') return p.groups.map(g => g[0]);
  if (p.layout === 'connections') return p.groups.slice(0, productRows).flat();
  return p.layout === 'reasoning' && assignments[p.task].paper === 'mixed' ? p.groups.map(g => g[0]) : p.groups.flat();
}
