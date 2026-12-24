/**
 * 每添一幅拼图或一朵花才走一格。跟学和制包按题面的图组或口诀留空排手势，
 * 旧包按图案或留空补词。题号与答卷都能从一个指定小问开始，不提前送出后面的答案。
 */
import type { MultiplesPlan } from './book-activity.ts';
import { layout, legacyFrames, type LegacyWords, type LessonLayout } from './book-lesson-layout.ts';
import type { PagePart } from './book-squares.ts';
import { drag, multiplicationFact, num, swipe, tap, type Point } from './book-lesson-story.ts';
import legacy from './book-multiples-v36.json' with { type: 'json' };

export type MultiplesPicture = {
  kind: 'multiples'; motif: MultiplesPlan['motif']; factor: number; groups: number;
  pattern?: boolean;
};

// 数轴从 0 起跳。表格没有第 0 幅，第一列留给「拼图」「拼板」。
export const multipleX = (factor: number, n: number) =>
  factor === 7 ? 155 + (n - 1) * 97 : 38 + n * 704 / factor;
export const multipleSlot = (factor: number, n: number): Point => [multipleX(factor, n), 59];
export const unitX = (factor: number, i: number) => 276 + i * 452 / (factor - 1);
export const recallX = (n: number, i: number) => 400 + (i - (n - 1) / 2) * 72;
export const patternX = (i: number) => 80 + i * 80;
const patternY = 199;
export const jumpY = 167;
export const countY = 217;
export const reverseSlot: Point = [710, 285];
export const squareSlot: Point = [533, 285];

function groupLayout({ factor: k, motif }: MultiplesPlan, n: number) {
  const plan = layout({ kind: 'multiples', factor: k, groups: n, motif });
  const { add, show } = plan;
  if (n === 1 || motif === 'plum') {
    const across = swipe([unitX(k, 0), countY], [unitX(k, k - 1), countY]);
    if (n === 1) add('count', across, k);
    else add('swipe', across);
  } else {
    add('move', drag([400, countY], multipleSlot(k, n)));
  }
  const x = multipleX(k, n);
  if (motif === 'tangram') add('group', drag([x, 131], [x, 210]));
  else add('jump', swipe([multipleX(k, n - 1), jumpY], [x, jumpY]));
  add('multiply', tap(...(n === k ? squareSlot : reverseSlot)));
  show(n === k ? 2 : 3);
  return plan;
}

// 一句口诀可以空开头，也可以空得数。按题面辨认点阵列数，换序后仍对应同一幅图。
function recall({ factor: k, gaps }: MultiplesPlan, i: number) {
  const gap = gaps?.[i];
  if (!gap) return;
  const n = Array.from({ length: k }, (_, j) => j + 1).find(j =>
    gap === num(j) + num(k) + '_' || gap === '_' + multiplicationFact(j, k).slice(1));
  if (!n) return;
  const plan = layout({ kind: 'multiples', motif: 'recall', factor: k, groups: n });
  const x = recallX(n, 0);
  plan.add('count', swipe([x, 60], [x, 270]));
  plan.add('group', n === 1 ? tap(x, 165) : swipe([x, 165], [recallX(n, n - 1), 165]));
  plan.show(2);
  return plan;
}

function pattern() {
  const plan = layout({ kind: 'multiples', motif: 'plum', factor: 9, groups: 9, pattern: true });
  plan.add('swipe', swipe([patternX(0) + 13, patternY], [patternX(8) + 13, patternY]));
  plan.add('swipe', swipe([patternX(1) - 13, patternY], [patternX(8) - 13, patternY]));
  plan.add('group', tap(652, 274));
  plan.show(2);
  return plan;
}

export function multiplesLayoutSteps(p: MultiplesPlan, i: number): LessonLayout | undefined {
  if (p.motif === 'recall') return recall(p, i);
  if (p.motif === 'plum' && i === p.factor) return pattern();
  if (i >= 0 && i < p.factor) return groupLayout(p, i + 1);
}

const oldGaps: Record<string, LegacyWords> = legacy.recall;
export function multiplesSteps(p: MultiplesPlan, i: number) {
  const plan = multiplesLayoutSteps(p, i);
  if (!plan) return [];
  const words = p.motif === 'recall' ? oldGaps[p.gaps![i]] : legacy[p.motif][i];
  return words ? legacyFrames(plan, words) : [];
}

// 首幅是课本已印好的例子，借用下一组的作答位置，不能当作已经示范第二组。
// 从中间开始，前面只露出了表格或数轴上的数，不能把那几行的算式和口诀一并记为已讲。
export function multiplesReveal(p: MultiplesPlan, part: PagePart, step: number): string[] {
  if (p.motif === 'recall') return step >= 2 ? part.cells : [];
  const i = p.starts.indexOf(part.start);
  const sums = p.motif === 'tangram' ? 2 : 3;
  const shown: string[] = [];
  // 第一幅动手画面只回顾紧挨着的上一组，换到数轴或表格才显示前面所有的数。
  const first = step || i === p.factor ? sums : Math.max(i, sums);
  for (let n = first; n <= i; n++) shown.push(p.page + '.' + p.groups[n - 2][0]);
  if (!i || i === p.factor) return shown;
  const group = part.cells;
  // 先出现组数，落点和左边乘法随后揭晓。点右式才连同口诀一起展示。
  const hasSum = i + 1 >= sums, left = hasSum ? 1 : 0;
  if (step >= 3) return [...shown, ...group];
  if (step >= 1 && p.motif === 'plum') shown.push(group[left]);
  if (step >= 2) {
    if (hasSum) shown.push(group[0]);
    if (i + 1 < p.factor) {
      if (p.motif === 'plum') shown.push(group[left + 1], group[left + 2]);
      else {
        shown.push(group[left]);
        if (p.motif === 'tangram' && i > 1) shown.push(group[left + 1]);
      }
    }
  }
  return shown;
}
