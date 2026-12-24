/**
 * 从「分一分」到用乘法口诀求商的逐问跟学。圈出几份、每份几个和发了几轮
 * 用不同的手势表示。画面与讲词共用分组、起落点和读数顺序，示范不写入答卷。
 */
import { dealLayout } from './book-sharing-steps.ts';
import { groupCenter } from './book-relation-steps.ts';
import { candyGroups, cucumberGroups } from './book-sharing-material.ts';
import { connection, nameParts, readAloud, fillCard, numberMap, writeSign, type SharingCard } from './book-sharing-cards.ts';
import { count, drag, num, swipe, tap, type Point } from './book-lesson-story.ts';
import { layout, legacyFrames, type LessonLayout } from './book-lesson-layout.ts';
import legacy from './book-sharing-v36.json' with { type: 'json' };
import type { SharingLessonPlan } from './book-activity.ts';

export type ShareItem = '饼干' | '橘子' | '糖' | '枫叶' | '小棒' | '杯子' | '黄瓜' | '玉米' | '风车' | '方块'
  | '桃' | '灯笼' | '圆片' | '竹笋' | '小鱼' | '凳子' | '胡萝卜' | '气球' | '三角形' | '兔子' | '花';

type Sets = {
  display: 'sets'; item: ShareItem; sizes: number[]; columns: number; vertical: boolean;
  labels: string[]; first: number; end: number;
};
type Deal = { display: 'deal'; item: ShareItem; total: number; parts: number; begin: number; end: number };
type Move = { display: 'move'; sizes: number[]; targets: number[] };
export type SharingLessonPicture = { kind: 'sharingLesson' } & (Sets | Deal | Move | SharingCard);

const many = (n: number, size: number) => Array<number>(n).fill(size);
const numbers = (n: number, unit = '', step = 1) =>
  Array.from({ length: n }, (_, i) => (unit ? count : num)((i + 1) * step) + unit);

export function setCenter({ sizes, columns }: Sets, i: number): Point {
  const rows = sizes.length / columns, row = Math.floor(i / columns);
  if (rows === 1) return groupCenter(i, columns, row, rows);
  return [groupCenter(i % columns, columns, 0, 1)[0], 170 + (row - (rows - 1) / 2) * 304 / rows];
}

type Options = { columns?: number; vertical?: boolean; labels?: string[]; first?: number; end?: number; demo?: number };
// 按行接着圈。第二行的口头计数接着第一行，原图已圈出的一份可以保留。
function sets(item: ShareItem, sizes: number[],
  { columns = sizes.length, vertical = false, labels = numbers(sizes.length), first = 0, end = sizes.length, demo = 1 }: Options = {}) {
  const picture: Sets = { display: 'sets', item, sizes, columns, vertical, labels, first, end };
  const plan = layout({ kind: 'sharingLesson', ...picture });
  for (let i = first; i < end;) {
    const next = Math.min(end, i + columns - i % columns);
    const from = setCenter(picture, i);
    const n = next - i;
    plan.add('group', n === 1 ? tap(...from) : swipe(from, setCenter(picture, next - 1)), n > 1 ? n : undefined);
    i = next;
  }
  plan.show(demo);
  return plan;
}

export function giveOne({ total, parts }: Deal, round: number) {
  const { source, slot, each } = dealLayout(total, parts);
  const which = round * parts + Math.floor(round * parts / each);
  return drag(source(which), slot(which));
}

// 每轮同时给所有人一件。单独点第几轮时，重建该轮开头已经分好的物品。
function deal(item: ShareItem, total: number, parts: number, begin = 0, end = total / parts) {
  const picture: Deal = { display: 'deal', item, total, parts, begin, end };
  const plan = layout({ kind: 'sharingLesson', ...picture });
  for (let i = begin; i < end; i++) plan.add('move', giveOne(picture, i));
  plan.show();
  return plan;
}

export const sugarAt = (group: number, slot: number): Point => [180 + group * 220 + (slot % 2 - .5) * 74, slot < 2 ? 192 : 103];
function sweets(i: number) {
  if (i < 2 || i === 3) {
    const same = i === 3;
    return sets('糖', same ? [2, 2, 2] : [1, 1, 4], { labels: same ? ['两块', '两块', '两块'] : ['一块', '一块', '四块'] });
  }
  const sizes = i === 2 ? [1, 2, 3] : [1, 1, 4];
  const targets = i === 2 ? [0] : [0, 1];
  const plan = layout({ kind: 'sharingLesson', display: 'move', sizes, targets });
  targets.forEach((g, j) => plan.add('move', drag(sugarAt(2, sizes[2] - 1 - j), sugarAt(g, 1))));
  plan.show();
  return plan;
}

function comparePiles(candies: boolean, i: number) {
  const sizes = (candies ? candyGroups : cucumberGroups)[i];
  const unit = candies ? '块' : '根';
  return sets(candies ? '糖' : '黄瓜', sizes, { labels: sizes.map(n => count(n) + unit) });
}

function biscuits(i: number) {
  if (i === 4) return sets('饼干', many(4, 3), { columns: 2, labels: numbers(4, '份') });
  return sets('饼干', many(4, 2), { first: i === 1 || i === 2 ? 1 : 0, end: i < 2 ? i + 1 : 4, labels: numbers(4, '份') });
}

function packUp(i: number) {
  const stick = i < 2, unit = stick ? '份' : '盒', size = [2, 5, 2, 4, 8][i], n = (stick ? 10 : 16) / size;
  return sets(stick ? '小棒' : '杯子', many(n, size), { columns: i > 2 ? n / 2 : n, vertical: i === 2, first: Number(stick), labels: numbers(n, unit) });
}

function oranges(i: number) {
  if (i === 4) return sets('橘子', many(6, 3), { labels: numbers(6, '', 3) });
  const begin = i ? i - 1 : 0, end = i || 3;
  return deal('橘子', 18, 6, begin, end);
}

function lanterns(i: number) {
  if (i === 2) return sets('灯笼', many(4, 6), { columns: 2, labels: numbers(4, '串') });
  return sets('灯笼', many(6, 4), { columns: 3, labels: numbers(6, '', 4), first: i * 3, end: i ? 6 : 3 });
}

function shoots(i: number) {
  if (i === 3) return readAloud(12, 4);
  if (i === 4) return nameParts(12, 4, [0, 2, 4], ['竹笋总数', '每盘个数', '盘数']);
  const minus = i === 2;
  return sets('竹笋', [4, 4, 4], { end: i ? 3 : 1, labels: minus ? ['剩八个', '剩四个', '剩零个'] : numbers(3, '盘') });
}

function plates(i: number) {
  if (i >= 3) return nameParts(15, 3, [(i - 3) * 2]);
  if (i === 1) return sets('竹笋', many(5, 3), { labels: ['剩十二', '剩九', '剩六', '剩三', '剩零'] });
  return deal('竹笋', 15, 3, 0, i ? 5 : 1);
}

function dots(i: number) {
  if (!i) return sets('圆片', many(12, 1));
  const size = [0, 2, 3, 6][i], n = 12 / size;
  return sets('圆片', many(n, size), { demo: 2, labels: numbers(n, '份') });
}

function recall(i: number) {
  if (!i) return sets('圆片', [2, 2, 2]);
  if (i === 1) return deal('圆片', 6, 2);
  return sets('圆片', many(4, 3), { demo: i === 2 ? 2 : 1, vertical: true, end: i === 4 ? 1 : 4, labels: i === 4 ? ['三个'] : numbers(4, '列') });
}

function flowers(i: number) {
  if (i === 1) return deal('花', 10, 2);
  return i ? sets('花', [6, 4], { labels: ['六枝', '四枝'] })
    : sets('花', many(4, 5), { labels: numbers(4, '', 5) });
}

export function sharingLessonSteps(plan: SharingLessonPlan, i: number) {
  return legacyFrames(sharingLessonLayoutSteps(plan, i), legacy[plan.task][i]);
}

export function sharingLessonLayoutSteps({ task }: SharingLessonPlan, i: number): LessonLayout {
  switch (task) {
    case 'outing':
      if (i === 0) return sets('饼干', many(3, 4), { columns: 1 });
      if (i === 1) return deal('橘子', 18, 3, 0, 1);
      return sets('糖', [4, 5], { columns: 1, labels: ['四块', '五块'] });
    case 'candy': return sweets(i);
    case 'biscuits': return biscuits(i);
    case 'fairCandy': return comparePiles(true, i);
    case 'leaves':
      if (!i) return sets('枫叶', [2, 2], { columns: 1, labels: ['两片', '四片'] });
      return sets('枫叶', many(4, 4), { labels: i === 1 ? numbers(4, '份') : numbers(4, '', 4) });
    case 'packs': return packUp(i);
    case 'oranges': return oranges(i);
    case 'cucumbers': return comparePiles(false, i);
    case 'corn': return sets('玉米', many(i ? 9 : 7, 2), { first: i ? 7 : 1, vertical: true, labels: numbers(i ? 9 : 7, '袋') });
    case 'wheels': return !i ? sets('风车', many(4, 3), { labels: numbers(4, '', 3) })
      : deal('风车', 12, 3);
    case 'cubes':
      if (i === 2) return deal('方块', 15, 5);
      return sets('方块', many(5, 3), { end: i ? 5 : 1, labels: numbers(5, '', 3) });
    case 'peaches': return i === 0 ? sets('桃', [3, 3], { first: 1, labels: numbers(2, '盘') })
      : deal('桃', i === 1 ? 6 : 12, i === 1 ? 2 : 4);
    case 'lanterns': return lanterns(i);
    case 'counters': {
      const each = [2, 6, 3][i], groups = 18 / each;
      return sets('圆片', many(groups, each), { columns: [3, 1, 6][i], vertical: i === 2, labels: numbers(groups, '份') });
    }
    case 'shoots': return shoots(i);
    case 'dots': return dots(i);
    case 'read': return readAloud([8, 15, 18, 36][i], [4, 5, 3, 6][i]);
    case 'plates': return plates(i);
    case 'fish': return i === 0 ? deal('小鱼', 15, 5)
      : sets('小鱼', many(5, 3), { end: 1, labels: ['三条'] });
    case 'terms': return nameParts([12, 10, 15, 24][i], [4, 5, 3, 6][i], [[0, 2, 4], [4, 2, 0], [2, 0, 4], [4, 2, 0]][i]);
    case 'stools': return sets('凳子', many(3, 5), { columns: 1, labels: i ? numbers(3, '人') : numbers(3, '', 5) });
    case 'carrots': return sets('胡萝卜', many(6, 5), { end: i === 2 ? 1 : 6, labels: i === 1 ? numbers(6, '捆') : numbers(6, '', 5) });
    case 'divideDots': return sets('圆片', i ? many(3, 6) : [5, 5], { columns: 1, labels: numbers(i ? 3 : 2, '份') });
    case 'draw': return i ? deal('圆片', 18, 6)
      : sets('圆片', many(3, 6), { columns: 1 });
    case 'sign': return i ? sets('糖', [2, 2, 2], { labels: ['两块', '两块', '两块'] })
      : writeSign();
    case 'monkeys':
      if (i === 1) return sets('桃', many(4, 3), { labels: numbers(4, '只') });
      return fillCard('monkeys', i);
    case 'balloons': return i ? fillCard('balloons', i) : deal('气球', 6, 3);
    case 'recall': return recall(i);
    case 'map': return numberMap(i);
    case 'fruit': case 'bones': return connection(task, i);
    case 'translate':
      if (i === 1) return fillCard(task, i);
      return sets(i ? '圆片' : '三角形', i ? many(5, 5) : many(6, 2));
    case 'operators': case 'covered': return fillCard(task, i);
    case 'rabbits': return i ? fillCard('rabbits', i)
      : sets('兔子', many(6, 5), { labels: numbers(6, '', 5) });
    case 'flowers': return flowers(i);
    case 'stories': return sets('桃', many(4, 3), { demo: i ? 2 : 1, labels: i ? numbers(4, '盘') : numbers(4, '', 3) });
    case 'journal': return sets('饼干', [4, 4, 4], { labels: ['四袋', '四袋', '四袋'] });
  }
}
