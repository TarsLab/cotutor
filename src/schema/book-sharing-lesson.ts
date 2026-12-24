/**
 * 从「分一分」到用乘法口诀求商的逐问跟学。圈出几份、每份几个和发了几轮
 * 用不同的手势表示。画面与讲词共用分组、起落点和读数顺序，示范不写入答卷。
 */
import { dealLayout } from './book-sharing-steps.ts';
import { groupCenter } from './book-relation-steps.ts';
import type { SharingData, SharingMaterial } from './book-sharing-source.ts';
import { connection, nameParts, readAloud, fillCard, operatorCard, numberMap, writeSign, type SharingCard } from './book-sharing-cards.ts';
import { count, drag, num, swipe, tap, type Point } from './book-lesson-story.ts';
import { layout, type LessonLayout } from './book-lesson-layout.ts';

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

export const sugarAt = (group: number, slot: number, size = 4): Point => [
  180 + group * 220 + (slot % 2 - .5) * 74, size > 4 ? 210 - Math.floor(slot / 2) * 64 : slot < 2 ? 192 : 103,
];

export function sugarTarget({ targets, sizes }: Move, i: number) {
  const g = targets[i];
  return sugarAt(g, sizes[g] + targets.slice(0, i).filter(t => t === g).length);
}

function sweets({ piles, middle }: SharingMaterial['candy'], i: number) {
  const each = piles.reduce((a, b) => a + b) / piles.length;
  if (i < 2 || i === 3) {
    const sizes = i === 3 ? many(piles.length, each) : piles;
    return sets('糖', sizes, { labels: sizes.map(n => count(n) + '块') });
  }
  const sizes = i === 2 ? middle : piles;
  const targets = sizes.slice(0, 2).flatMap((n, g) => many(each - n, g));
  const picture: Move = { display: 'move', sizes, targets };
  const plan = layout({ kind: 'sharingLesson', ...picture });
  targets.forEach((_, j) => plan.add('move', drag(sugarAt(2, sizes[2] - 1 - j, sizes[2]), sugarTarget(picture, j))));
  plan.show();
  return plan;
}

function biscuits(m: SharingMaterial['biscuits'], i: number) {
  const [total, size] = m.rows[Number(i === 4)], n = total / size;
  return sets('饼干', many(n, size), {
    columns: i === 4 ? n / 2 : n, first: i === 1 || i === 2 ? 1 : 0, end: i < 2 ? i + 1 : n, labels: numbers(n, '份'),
  });
}

function packUp({ sticks, cups }: SharingMaterial['packs'], i: number) {
  const stick = i < sticks.sizes.length, row = stick ? sticks : cups;
  const size = row.sizes[stick ? i : i - sticks.sizes.length], n = row.total / size;
  return sets(stick ? '小棒' : '杯子', many(n, size), { columns: i > 2 ? n / 2 : n, vertical: i === 2,
    first: Number(stick), labels: numbers(n, stick ? '份' : '盒') });
}

function lanterns({ total, each, cluster }: SharingMaterial['lanterns'], i: number) {
  const n = total / each, perRow = total / cluster / 2;
  if (i === 2) return sets('灯笼', many(n, each), { columns: n / 2, labels: numbers(n, '串') });
  return sets('灯笼', many(2 * perRow, cluster), {
    columns: perRow, labels: numbers(2 * perRow, '', cluster), first: i * perRow, end: (i + 1) * perRow,
  });
}

const remainders = (t: number, d: number, unit = '') =>
  Array.from({ length: t / d }, (_, i) => '剩' + num(t - (i + 1) * d) + unit);

function shoots({ total, each }: SharingMaterial['shoots'], i: number) {
  if (i === 3) return readAloud(total, each);
  if (i === 4) return nameParts(total, each, [0, 2, 4], ['竹笋总数', '每盘个数', '盘数']);
  const n = total / each;
  return sets('竹笋', many(n, each), { end: i ? n : 1, labels: i === 2 ? remainders(total, each, '个') : numbers(n, '盘') });
}

function plates({ total, parts }: SharingMaterial['plates'], i: number) {
  if (i >= 3) return nameParts(total, parts, [(i - 3) * 2]);
  const n = total / parts;
  if (i === 1) return sets('竹笋', many(n, parts), { labels: remainders(total, parts) });
  return deal('竹笋', total, parts, 0, i ? n : 1);
}

function recall({ division: [total, size], array: [each, cols] }: SharingMaterial['recall'], i: number) {
  if (!i) return sets('圆片', many(total / size, size));
  if (i === 1) return deal('圆片', total, size);
  return sets('圆片', many(cols, each), { demo: i === 2 ? 2 : 1, vertical: true, end: i === 4 ? 1 : cols,
    labels: i === 4 ? [count(each) + '个'] : numbers(cols, '列') });
}

function flowers({ each, vases, total, parts, first }: SharingMaterial['flowers'], i: number) {
  if (!i) return sets('花', many(vases, each), { labels: numbers(vases, '', each) });
  if (i === 1) return deal('花', total, parts);
  const sizes = [first, total - first];
  return sets('花', sizes, { labels: sizes.map(n => count(n) + '枝') });
}

const fillQuotient = (a: number, b: number) => fillCard(a + '÷' + b + '=□');

export function sharingLessonLayoutSteps({ task, material: m }: SharingData, i: number): LessonLayout {
  switch (task) {
    case 'outing':
      if (i === 0) return sets('饼干', many(...m.biscuits), { columns: 1 });
      if (i === 1) return deal('橘子', ...m.oranges, 0, 1);
      return sets('糖', m.candy, { columns: 1, labels: m.candy.map(n => count(n) + '块') });
    case 'candy': return sweets(m, i);
    case 'biscuits': return biscuits(m, i);
    case 'fairCandy': case 'cucumbers': {
      const candy = task === 'fairCandy', sizes = m.options[i];
      return sets(candy ? '糖' : '黄瓜', sizes, { labels: sizes.map(n => count(n) + (candy ? '块' : '根')) });
    }
    case 'leaves': {
      if (!i) return sets('枫叶', many(2, m.each / 2), { columns: 1, labels: numbers(2, '片', m.each / 2) });
      const n = m.total / m.each;
      return sets('枫叶', many(n, m.each), { labels: i === 1 ? numbers(n, '份') : numbers(n, '', m.each) });
    }
    case 'packs': return packUp(m, i);
    case 'oranges': {
      const each = m.total / m.parts;
      return i === each + 1 ? sets('橘子', many(m.parts, each), { labels: numbers(m.parts, '', each) })
        : deal('橘子', m.total, m.parts, i ? i - 1 : 0, i || each);
    }
    case 'corn': {
      const n = (i ? m.moreTotal : m.total) / m.each;
      return sets('玉米', many(n, m.each), { first: i ? m.total / m.each : 1, vertical: true, labels: numbers(n, '袋') });
    }
    case 'wheels': {
      const n = m.total / m.parts;
      return !i ? sets('风车', many(n, m.parts), { labels: numbers(n, '', m.parts) }) : deal('风车', m.total, m.parts);
    }
    case 'cubes': {
      if (i === 2) return deal('方块', m.total, m.parts);
      const n = m.total / m.each;
      return sets('方块', many(n, m.each), { end: i ? n : 1, labels: numbers(n, '', m.each) });
    }
    case 'peaches': {
      const n = m.total / m.each;
      if (!i) return sets('桃', many(n, m.each), { first: 1, labels: numbers(n, '盘') });
      return i === 1 ? deal('桃', m.total, m.parts) : deal('桃', ...m.example);
    }
    case 'lanterns': return lanterns(m, i);
    case 'counters': {
      const each = m.sizes[i], groups = m.total / each;
      return sets('圆片', many(groups, each), { columns: m.columns[i], vertical: i === 2, labels: numbers(groups, '份') });
    }
    case 'shoots': return shoots(m, i);
    case 'dots': {
      if (!i) return sets('圆片', many(m.total, 1));
      const size = m.sizes[i - 1], n = m.total / size;
      return sets('圆片', many(n, size), { demo: 2, labels: numbers(n, '份') });
    }
    case 'read': return readAloud(...m.rows[i]);
    case 'plates': return plates(m, i);
    case 'fish': {
      const n = m.total / m.parts;
      return i === 0 ? deal('小鱼', m.total, m.parts) : sets('小鱼', many(m.parts, n), { end: 1, labels: [count(n) + '条'] });
    }
    case 'terms': return nameParts(...m.rows[i], m.order[i]);
    case 'stools': return sets('凳子', many(m.parts, m.total / m.parts), { columns: 1,
      labels: i ? numbers(m.parts, '人') : numbers(m.parts, '', m.total / m.parts) });
    case 'carrots': return sets('胡萝卜', many(m.bundles, m.each), { end: i === 2 ? 1 : m.bundles,
      labels: i === 1 ? numbers(m.bundles, '捆') : numbers(m.bundles, '', m.each) });
    case 'divideDots': {
      const { rows, cols } = m.grids[i];
      return sets('圆片', many(rows, cols), { columns: 1, labels: numbers(rows, '份') });
    }
    case 'draw': return i ? deal('圆片', m.total, m.parts) : sets('圆片', many(m.total / m.each, m.each), { columns: 1 });
    case 'sign': return i ? sets('糖', many(m.parts, m.total / m.parts), { labels: Array(m.parts).fill(count(m.total / m.parts) + '块') })
      : writeSign();
    case 'monkeys':
      if (i === 1) return sets('桃', many(m.other, m.each), { labels: numbers(m.other, '只') });
      return fillQuotient(m.total, i === 3 ? m.other : m.each);
    case 'balloons': return i ? fillQuotient(m.total, m.parts) : deal('气球', m.total, m.parts);
    case 'recall': return recall(m, i);
    case 'map': return numberMap(m, i);
    case 'fruit': case 'bones': return connection(m, i);
    case 'translate': {
      const [total, size] = m.rows[i];
      return i === 1 ? fillQuotient(total, size) : sets(i ? '圆片' : '三角形', many(total / size, size));
    }
    case 'operators': return operatorCard(m.rows[i]);
    case 'covered': return fillCard(m.expressions[i], true);
    case 'rabbits': {
      const n = m.total / m.each;
      return i ? fillQuotient(m.total, m.each) : sets('兔子', many(n, m.each), { labels: numbers(n, '', m.each) });
    }
    case 'flowers': return flowers(m, i);
    case 'stories': {
      const [each, n] = m.example;
      return sets('桃', many(n, each), { demo: i ? 2 : 1, labels: i ? numbers(n, '盘') : numbers(n, '', each) });
    }
    case 'journal': return sets('饼干', many(m.parts, m.total / m.parts), { labels: Array(m.parts).fill(count(m.total / m.parts) + m.unit) });
  }
}
