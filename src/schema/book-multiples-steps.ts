/**
 * 每添一幅拼图或一朵花才走一格，再把这一步读成乘法和口诀。题号与答卷都能从一个
 * 指定小问开始，终帧的 next 只是下一次手势，不把后面几问的配音、答案或帮助提前送出。
 */
import type { MultiplesPlan } from './book-activity.ts';
import type { LessonFrame } from './book-lesson-steps.ts';
import type { PagePart } from './book-squares.ts';
import { count, drag, multiplicationFact, num, product, story, swipe, tap, type Point } from './book-lesson-story.ts';

export type MultiplesPicture = {
  kind: 'multiples'; motif: MultiplesPlan['motif']; factor: number; groups: number;
  pattern?: boolean; nextGap?: string;
};

// 数轴从 0 起跳。表格没有第 0 幅，第一列留给「拼图」「拼板」。
export const multipleX = (factor: number, n: number) =>
  factor === 7 ? 155 + (n - 1) * 97 : 38 + n * 704 / factor;
export const multipleSlot = (factor: number, n: number): Point => [multipleX(factor, n), 59];
export const unitX = (factor: number, i: number) => 276 + i * 452 / (factor - 1);
export const recallX = (n: number, i: number) => 400 + (i - (n - 1) / 2) * 72;
export const recallSlot = (gap: string): Point => [644 + (gap.startsWith('（') ? -60 : 30), 302];
export const patternX = (i: number) => 80 + i * 80;
const patternY = 199;
export const jumpY = 167;
export const countY = 217;
export const reverseSlot: Point = [710, 285];
export const squareSlot: Point = [533, 285];

function groupStory(p: MultiplesPlan, n: number) {
  const k = p.factor, value = n * k, previous = value - k;
  const puzzle = p.motif === 'tangram', plum = p.motif === 'plum';
  const title = puzzle ? '每幅拼图用 7 块七巧板' : plum ? '一天染一瓣，一朵梅花 9 天' : '每朵花有 8 片花瓣';
  const { frames, add, show } = story(title, { kind: 'multiples', factor: k, groups: n, motif: p.motif });
  const group = n + ' 个 ' + k, spoken = count(n) + '个' + num(k);
  const item = puzzle ? '幅拼图' : plum ? '朵梅花' : '朵花';
  if (n === 1) {
    add('count', puzzle ? '数一数小鱼用的拼板' : plum ? '每染一瓣，过 1 天' : '只数花瓣，不数花心',
      puzzle ? '从第一块开始，数数小鱼用了几块拼板。' : plum ? '从冬至开始，一天染红一片花瓣。' : '从第一片花瓣开始数，花心不算。',
      swipe([unitX(k, 0), countY], [unitX(k, k - 1), countY]));
    frames[0].counts = Array.from({ length: k }, (_, i) => num(i + 1));
  } else if (plum) {
    add('swipe', '已过 ' + previous + ' 天，再染 1 朵',
      '已经过了' + num(previous) + '天。再把第' + num(n) + '朵梅花染红。',
      swipe([unitX(k, 0), countY], [unitX(k, k - 1), countY]));
  } else {
    add('move', (n - 1) + ' ' + item + (puzzle ? '用 ' + previous + ' 块' : '有 ' + previous + ' 片花瓣') + '，再添 1 ' + item,
      puzzle ? '摆上第' + num(n) + '幅拼图。' + (n === 2 ? '形状变了，每幅还是七块。' : '又添了七块。')
        : '再添一朵花，就多八片花瓣。',
      drag([400, countY], multipleSlot(k, n)));
  }
  const x = multipleX(k, n);
  if (puzzle) {
    add('group', n + ' 幅拼图，' + group,
      n === 1 ? '一幅是七块，把七填在第一幅下面。' : spoken + '，比前一格多七块。',
      drag([x, 131], [x, 210]));
  } else {
    add('jump', n + ' ' + item + '，' + group,
      n === 1 ? (plum ? '染完一朵，过了九天。从零跳到九。' : '一朵花八片花瓣，从零跳到八。')
        : '从' + num(previous) + '往前跳' + num(k) + '，就是' + spoken + '。',
      swipe([multipleX(k, n - 1), jumpY], [x, jumpY]));
  }
  const sum = n === 1 ? group + ' 是 ' + k : previous + ' + ' + k + ' = ' + value;
  const equation = num(k) + '乘' + num(n), total = num(value);
  add('multiply', sum,
    (n === 1 ? '一个' + num(k) : num(previous) + '加' + num(k) + '是' + total) + '，写成' + equation + '。'
    + (n === k ? '两个乘数相同，只写一道。' : '把两个乘数换个位置。'),
    tap(...(n === k ? squareSlot : reverseSlot)));
  const fact = multiplicationFact(k, n);
  show(group + ' 是 ' + value, (n === k ? equation : equation + '和' + num(n) + '乘' + num(k) + '，都') + '等于' + total
    + '。' + fact + '。', fact, product(k, n), ...(n === k ? [] : [product(n, k)]));
  if (n < k) frames.at(-1)!.next = { start: p.starts[n], action: tap(...multipleSlot(k, n + 1)) };
  else if (plum) frames.at(-1)!.next = { start: p.starts[n], action: tap(x, 237) };
  return frames;
}

function recall(p: MultiplesPlan, i: number) {
  const k = p.factor, gap = p.gaps?.[i];
  if (!gap) return [];
  const [left] = gap.split('_');
  const n = Array.from({ length: k }, (_, j) => j + 1).find(j =>
    gap.replace('_', num(left ? j * k : j)) === multiplicationFact(j, k));
  if (!n) return [];
  const nextGap = p.gaps?.[i + 1]?.replace('_', '（　）');
  const { frames, add, show } = story(gap.replace('_', '（　）'), { kind: 'multiples', motif: 'recall', factor: k, groups: n, nextGap });
  const x = recallX(n, 0), fact = multiplicationFact(n, k), value = k * n;
  add('count', '先看一列', left ? '口诀开头是' + left + '。一列八个点。' : '一共有' + num(value) + '个点，先圈出八个。',
    swipe([x, 60], [x, 270]));
  add('group', '每列 ' + k + ' 个', left ? '把' + count(n) + '列合起来。' : '每八个一列，数数有几列。',
    swipe([x, 165], [recallX(n, n - 1), 165]));
  const answer = left ? num(value) : num(n);
  show(n + ' 个 ' + k + ' 是 ' + value, count(n) + '个' + num(k) + '是' + num(value) + '。' + fact + '，填' + answer + '。',
    gap.replace('_', '（' + answer + '）'), product(n, k));
  if (nextGap) frames.at(-1)!.next = { start: p.starts[i + 1], action: tap(...recallSlot(nextGap)) };
  return frames;
}

function pattern() {
  const { frames, add, show } = story('看看 9 的乘法口诀里的积', {
    kind: 'multiples', motif: 'plum', factor: 9, groups: 9, pattern: true,
  });
  add('swipe', '从 9 到 81，先看个位', '从九开始，沿着个位看过去。', swipe([patternX(0) + 13, patternY], [patternX(8) + 13, patternY]));
  add('swipe', '个位每次小 1，再看十位', '个位从九到一，每次小一。再看看十位。', swipe([patternX(1) - 13, patternY], [patternX(8) - 13, patternY]));
  add('group', '十位每次大 1，个位每次小 1', '从二十七到三十六，先加十，再减一。', tap(652, 274));
  show('每次多 9，就是加 10 再减 1', '每多一个九，就多一个十，再减一。四个九是四十减四，得三十六。',
    '4 个 9 是 4 个十减去 4', '40 − 4 = 36');
  return frames;
}

export function multiplesSteps(p: MultiplesPlan, i: number): LessonFrame[] {
  if (p.motif === 'recall') return recall(p, i);
  return i === p.factor ? pattern() : groupStory(p, i + 1);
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
