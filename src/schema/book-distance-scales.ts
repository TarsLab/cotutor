/**
 * 读刻度、摆尺、估长和画线。量长从物体起点数间隔，不把右端读数当长度。
 * 缺刻度的尺只画书上四条刻度，估计题只画参照物。
 */
import { after, copyRuler, drag, measure, label, line, piece, range, ruler, sampleLine, swipe, tap,
  tick, type Article, type Item, type Move, type Point } from './book-distance-board.ts';
import { golombTicks } from './book-distance-material.ts';
import type { DistanceTask } from './book-distance-tasks.ts';

const unit = label(400, 308, '图尺上的一大格表示 1 厘米', 30);

function centimeter(i: number) {
  if (i >= 5 && i <= 7) return stationery('centimeter', i);
  const from = i === 2 ? 2 : 0, end = from + 1;
  const scale = ruler([92, 173], 154, 4);
  const items: Item[] = [scale, label(400, 309, '厘米　cm')];
  if (i === 3 || i === 4) items.push(piece(i === 3 ? '食指' : '便利贴', 92, 24, 154, 149));
  return measure(items, [[swipe(tick(scale, from), tick(scale, end))]]);
}

type Written = Extract<DistanceTask, 'centimeter' | 'pencil' | 'crayon' | 'strips' | 'recall'>;
function stationery(task: Written, i: number) {
  const right = i >= 2;
  const [name, a, b]: [Article, number, number] = task === 'centimeter' ? ['纸条', 0, 5]
    : task === 'pencil' ? ['铅笔', 0, 8] : task === 'strips' ? right ? ['纸条', 2, 8] : ['纸条', 0, 3]
    : right ? ['蜡笔', 1, 4] : ['橡皮', 0, 4];
  const short = b <= 4, scale = ruler([88, 173], short ? 124 : 78, short ? 5 : 8);
  const p = tick(scale, a), q = tick(scale, b), n = b - a;
  const items: Item[] = [scale, piece(name, p[0], 83, q[0] - p[0], 90), unit];
  const start: Move = [tap(...p)];
  const one: Move = [swipe(p, tick(scale, a + 1))];
  const how: Move = [swipe(p, q), n];
  if (task === 'centimeter' && i === 5 || task === 'pencil' && !i) {
    return measure(items, [start, one]);
  }
  if (task === 'pencil' && i === 1) return measure(items, [[swipe([q[0], 128], q)]]);
  if (task === 'recall' && i === 2) return measure(items, [start, one]);
  const moves: Move[] = [how];
  if (task === 'strips' && i === 2 || task === 'crayon' && i === 2 || task === 'recall') {
    moves.splice(0, 1, start, one, [swipe(tick(scale, a + 1), q), n - 1]);
  } else if (task === 'crayon' && !i || task === 'centimeter' && i === 7) moves.unshift(start);
  return measure(items, moves);
}

function align(i: number) {
  const x = 133, y = 164, angle = i === 3 ? -9 : 0;
  const scale = ruler([x, y], 105, 5);
  const start: Point = [i === 1 ? x + 52 : x, y];
  const items: Item[] = [piece('纸条', x, y, 525, 142), scale];
  const moves: Move[] = [[tap(...start)]];
  if (i === 1) {
    scale.move = { from: start, angle, step: 1 };
    moves.push([drag(start, scale.start), undefined, false]);
  } else if (angle) {
    scale.move = { from: start, angle, step: 1 };
    moves.push([drag(tick({ ...scale, angle }, 5), tick(scale, 5)), undefined, false]);
  } else moves.push([swipe(start, tick(scale, 5))]);
  return measure(items, moves);
}

function readings(i: number) {
  const start = i === 1 ? -24 / 113 : i === 2 ? 1 : 0, end = i === 3 ? 4.75 : 5;
  const scale = ruler([106, 168], 113, i === 2 ? 6 : 5, 'cm', 0, i === 2 ? 1 : 0);
  const p = tick(scale, start), q = tick(scale, end);
  const moves: Move[] = [[tap(...p)], [swipe(p, q), i === 2 ? 4 : undefined]];
  return measure([scale, piece('纸条', p[0], 79, q[0] - p[0], 89, 0, '#a1d8e5'), unit], moves);
}

function fingers(i: number) {
  const end = i === 2 ? 10 : 5, scale = ruler([90, 170], 56, 11);
  const items: Item[] = [piece('食指', 56, 30, 68, 140), piece('食指', tick(scale, end)[0] - 34, 30, 68, 140)];
  if (i) items.push(scale); else items.push(after(1, scale));
  return measure(items,
    i === 2 ? [[swipe(tick(scale, 0), tick(scale, 5))], [swipe(tick(scale, 5), tick(scale, 10))]]
      : [[swipe(tick(scale, 0), tick(scale, 5))]]);
}

function longest(i: number) {
  const items: Item[] = range(11).map(k => line([98 + k * 60, 22], [98 + k * 60, 310], '#92bada', 2));
  const pencils = [[1, 10], [0, 8], [1, 9]];
  const moves: Move[] = [];
  pencils.forEach(([a, b], j) => {
    const x = 98 + a * 60, u = 98 + b * 60, y = 62 + j * 98;
    items.push(piece('铅笔', u, y + 21, u - x, 42, 180, ['#ca393f', '#458bbe', '#248755'][j]), label(745, y + 10, '①②③'[j]));
    if (i === 3 || i === j) moves.push([swipe([x, y], [u, y]), b - a]);
  });
  return measure(items, moves);
}

function clip(i: number) {
  const match = i >= 2, n = match ? 6 : 3, gap = match ? 100 : 172;
  const name = match ? '火柴' : '回形针', x = 94, y = 189;
  const items: Item[] = [piece(name, x, match ? 85 : 47, match ? 620 : 516, match ? 35 : 113),
    label(x + gap / 2, 256, '1 厘米', 29), line([x, y], [x + gap, y])];
  const moves: Move[] = [];
  for (let j = 0; j <= (i % 2 ? n : 1); j++) {
    items.push(after(j <= 1 ? 0 : j, line([x + gap * j, y - 15], [x + gap * j, y + 15])));
    if (j) moves.push([swipe([x + gap * (j - 1), y], [x + gap * j, y]), 1]);
  }
  return measure(items, moves);
}

export function draw(i: number) {
  const scale = ruler([118, 159], 106, 5);
  const a = scale.start, b = tick(scale, 3);
  const items: Item[] = [scale, unit];
  const moves: Move[] = [[tap(...a)]];
  if (i === 3) {
    items.push(line(a, b)); scale.move = { from: [118, 244], angle: 0, step: 0 };
    moves[0] = [drag(scale.move.from, a), undefined, false];
  }
  if (i !== 1) moves.push([swipe(a, b), 3]);
  return measure(items, moves);
}

function copy(i: number) {
  const a = copyRuler.start, b = tick(copyRuler, 6), p: Point = [a[0], sampleLine], q: Point = [b[0], sampleLine];
  const items: Item[] = [line(p, q), { ...copyRuler, move: { from: p, angle: 0, step: 1 } }];
  const moves: Move[] = [[swipe(p, q)],
    [drag(p, a), undefined, false],
    [swipe(a, b)]];
  if (i === 2) items.push(line(a, b));
  return measure(items, moves);
}

function flag(i: number) {
  const scale = ruler([76, 193], 54, 12);
  const items: Item[] = [scale, line(scale.start, tick(scale, 12)), piece('小旗', 76, 58, 81, 135)];
  const moves: Move[] = [[tap(...scale.start)]];
  const names = ['花', '大树', '气球'] as const;
  [3, 5, 10].forEach((n, j) => {
    if (i !== 4 && j !== Math.max(0, i - 1)) return;
    const p = tick(scale, n), w = [68, 105, 76][j];
    moves.push([swipe(scale.start, p), n]);
    items.push(after(moves.length, piece(names[j], p[0] - w / 2, 43, w, 150)));
  });
  if (i === 4) moves.push([swipe(tick(scale, 5), tick(scale, 10)), 5]);
  return measure(items, moves);
}

function golomb(i: number) {
  const scale = ruler([106, 144], 98, 6, 'sparse');
  const items: Item[] = [scale, label(400, 296, '厘米')];
  if (!i) return measure(items, [[swipe(tick(scale, 0), tick(scale, 1))], [swipe(tick(scale, 1), tick(scale, 4))]]);
  const a = golombTicks.find(n => golombTicks.includes(n + i))!, b = a + i;
  const moves: Move[] = [[tap(...tick(scale, a))], [swipe(tick(scale, a), tick(scale, b))]];
  return measure(items, moves);
}

export const scales = { centimeter, align, fingers, longest, clip, readings, draw, copy, flag, golomb,
  pencil: (i: number) => stationery('pencil', i), crayon: (i: number) => stationery('crayon', i),
  strips: (i: number) => stationery('strips', i), reviewCrayon: (i: number) => stationery('recall', i) };
