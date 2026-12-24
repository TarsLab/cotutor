/**
 * 跳格与除法连线的跟学。落点和跳数分别读，沿同一条虚线比较不同动物。
 * 反过来从莲花找荷叶时，按讲稿所指的算式查花，不能假定入口顺序和图上一样。
 */
import type { TrackPlan } from './book-activity.ts';
import { parseArithmetic } from './book-arithmetic.ts';
import type { BookExplanation } from './book-explanation.ts';
import type { LessonFrame } from './book-lesson-steps.ts';
import { count, drag, multiplicationFact, num, quotient, story, swipe, tap, type Point } from './book-lesson-story.ts';
import type { PagePart } from './book-squares.ts';

export const runners = [
  { name: '青蛙', stride: 3, color: '#d43d72' },
  { name: '兔子', stride: 6, color: '#157fb8' },
  { name: '袋鼠', stride: 9, color: '#268245' },
];
export const comparisons = [
  { first: 1, row: 0, end: 6 },
  { first: 2, row: 0, end: 9 },
  { first: 2, row: 1, end: 18 },
];
export const measures = [{ row: 0, end: 6 }, { row: 0, end: 9 }, { row: 0, end: 18 }, { row: 1, end: 18 }];
export type TrackPicture =
  | { kind: 'tracks'; row: number; end: number; jump?: true; first?: number }
  | { kind: 'pond'; expressions: string[]; flowers: number[]; leaves: number[]; target: number; reverse: boolean };

export const landing = (row: number, n: number): Point => [115 + 36 * n, 68 + 112 * row];
export const leafCenter = (i: number): Point => [80 + i % 6 * 128, i < 6 ? 42 : 298];
export const flowerCenter = (f: number): Point => [220 + f * 180, 170];

// 反查和逐片连线共用作答格，不能从答格确定是哪一朵花。只用主讲法中该花自己的触点。
export function pondEntries(p: Extract<TrackPlan, { layout: 'lotus' }>, script: BookExplanation) {
  const reverse = p.starts.slice(p.sequence.length);
  return p.flowers.flatMap(n => {
    const hit = n + '的莲花';
    const start = reverse.find(at => script.methods[0].steps[at]?.hit === hit);
    const box = script.targets?.[hit]?.[0];
    return start !== undefined && box ? [{ hit, start, box }] : [];
  });
}

// 原书归一坐标。线停在花瓣边上，按荷叶位置微微错开，同一朵花能看清多条来线。
export function pondLine(leaf: number, flower: number): [Point, Point] {
  const top = leaf < 6, column = leaf % 6;
  return [[228 + column * 120.5, top ? 131 : 318],
    [357 + flower * 160 + (column - 2.5) * 8, top ? 213 : 252]];
}

function jump(row: number, end: number) {
  const { name, stride } = runners[row], before = end - stride;
  const { frames, add, show } = story(name + '第 ' + end / stride + ' 跳', { kind: 'tracks', row, end, jump: true });
  add('jump', '从 ' + before + ' 出发，每次跳 ' + stride + ' 格',
    before ? '从' + num(before) + '再往前跳' + num(stride) + '格。' : name + '从零出发，跳' + num(stride) + '格。',
    swipe(landing(row, before), landing(row, end)));
  if (!before) frames[0].counts = Array.from({ length: stride }, (_, j) => num(j + 1));
  // 一次滑动包含起跳和落地。落点和加法一起揭晓，下一次动手从新落点开始。
  show(name + '跳了 ' + end / stride + ' 次，到了 ' + end,
    (before ? num(before) + '加' + num(stride) + '等于' + num(end) + '。' : '') + name + '第' + num(end / stride) + '跳，落在' + num(end) + '。',
    before + ' + ' + stride + ' = ' + end);
  return frames;
}

function compare({ first, row, end }: { first?: number; row: number; end: number }) {
  const { name, stride } = runners[row], n = end / stride;
  const lead = first === undefined ? undefined : runners[first];
  const times = lead && end / lead.stride;
  const title = lead ? lead.name + '跳 ' + times + ' 次，相当于' + name + '跳几次'
    : end + ' 里面有几个 ' + stride;
  const { frames, add, show } = story(title, { kind: 'tracks', first, row, end });
  if (first !== undefined && lead && times) {
    add('swipe', '先看' + lead.name + '跳了多远', lead.name + '跳' + count(times) + '次，先找它的落点。',
      swipe(landing(first, 0), landing(first, end)));
    add('group', '对齐 ' + end + ' 这个落点', '沿着虚线，找到' + name + '这一行的' + num(end) + '。',
      drag(landing(first, end), landing(row, end)));
  } else {
    add('group', '先找到 ' + end, '用' + name + '的跳法来量，先找到' + num(end) + '。', tap(...landing(row, end)));
  }
  add('count', name + '每次跳 ' + stride + ' 格，数弧线',
    '从零到' + num(end) + '，每' + num(stride) + '格一段。数一数。', swipe(landing(row, 0), landing(row, end)));
  frames.at(-1)!.counts = Array.from({ length: n }, (_, j) => num(j + 1));
  const caption = lead ? name + '跳 ' + n + ' 次，正好一样远' : end + ' 里面有 ' + n + ' 个 ' + stride;
  show(caption, num(end) + '除以' + num(stride) + '等于' + num(n) + '。' +
    (lead ? name + '跳' + count(n) + '次，正好一样远。' : num(end) + '里面有' + count(n) + '个' + num(stride) + '。'),
    quotient(end, stride), lead ? name + '跳（' + n + '）次' : end + ' 里面有（' + n + '）个 ' + stride);
  return frames;
}

function pond(p: Extract<TrackPlan, { layout: 'lotus' }>, i: number) {
  const { expressions, flowers } = p, leaves = p.fields[i];
  const reverse = i >= expressions.length;
  const facts = leaves.map(index => parseArithmetic(expressions[index])!);
  const { a, b, result } = facts[0], target = flowers.indexOf(result);
  const title = reverse ? '从 ' + result + ' 这朵花找荷叶' : (i < 6 ? '上' : '下') + '排第 ' + (i % 6 + 1) + ' 片荷叶';
  const { frames, add, show } = story(title, { kind: 'pond', expressions, flowers, leaves, target, reverse });
  const flower = flowerCenter(target);
  if (!reverse) {
    const leaf = leafCenter(i), fact = multiplicationFact(b, result);
    add('fact', a + ' ÷ ' + b, num(a) + '除以' + num(b) + '，想一想乘法口诀。', tap(...leaf));
    add('move', fact, fact + '，商是' + num(result) + '。连到' + num(result) + '。', drag(leaf, flower));
    show('用乘法验一验', num(result) + '乘' + num(b) + '正好是' + num(a) + '，连对了。', quotient(a, b), result + ' × ' + b + ' = ' + a);
  } else {
    add('group', '上、下两排都要找', '从这朵花出发，找出所有商是' + num(result) + '的荷叶。', tap(...flower));
    leaves.forEach((leaf, j) => {
      const { a, b } = facts[j];
      add('move', result + ' × ' + b + ' = ' + a,
        num(result) + '乘' + num(b) + '得' + num(a) + '。这片荷叶的商也是' + num(result) + '。', drag(flower, leafCenter(leaf)));
    });
    const upper = leaves.filter(k => k < 6).length, lower = leaves.length - upper;
    show('这 ' + leaves.length + ' 片荷叶的商都是 ' + result, '上排' + count(upper) + '片，下排' + count(lower) + '片，合起来' + count(leaves.length) + '片。',
      upper + ' + ' + lower + ' = ' + leaves.length + '（片）');
  }
  return frames;
}

export function trackSteps(p: TrackPlan, i: number): LessonFrame[] {
  if (!p.fields[i]) return [];
  if (p.layout === 'lotus') return pond(p, i);
  for (const [row, { stride }] of runners.entries()) {
    if (i < 18 / stride) return jump(row, (i + 1) * stride);
    i -= 18 / stride;
  }
  return compare(comparisons[i] ?? measures[i - comparisons.length]);
}

// 第一跳的 3 已印好，虽与第二跳共用入口，不能记成已经示范了 6。
// 反查时每一条指引揭示一个新的连接，其余荷叶仍可由孩子独立完成。
export function trackReveal(p: TrackPlan, part: PagePart, step: number): string[] {
  const i = p.starts.indexOf(part.start);
  if (i < 0) return [];
  if (p.layout === 'lotus') return part.cells.slice(0, step);
  if (!i) return [];
  if (i <= 10) {
    const previous = i > 1 && i !== 6 && i !== 9 ? [p.page + '.' + p.groups.flat()[i - 2]] : [];
    return step >= 1 ? [...previous, ...part.cells] : previous;
  }
  return step >= (i < 14 ? 3 : 2) ? part.cells : [];
}
