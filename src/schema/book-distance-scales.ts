/**
 * 读刻度、摆尺、估长和画线。量长从物体起点数间隔，不把右端读数当长度。
 * 缺刻度的尺只画书上四条刻度，估计题只画参照物。
 */
import { after, drag, measure, label, line, piece, range, ruler, sampleLine, swipe, tap,
  tick, type Item, type Move, type Point } from './book-distance-board.ts';
import { sparsePair } from './book-distance-material.ts';
import type { DistanceMaterial as M } from './book-distance-source.ts';

const unit = label(400, 308, '图尺上的一大格表示 1 厘米', 30);

function centimeter(i: number, m: M['centimeter']) {
  if (i >= 5 && i <= 7) return stationery('centimeter', i, m.item);
  const from = i === 2 ? m.start : 0, end = from + 1;
  const scale = ruler([92, 173], 154, 4);
  const items: Item[] = [scale, label(400, 309, '厘米　cm')];
  if (i === 3 || i === 4) items.push(piece(m.examples[i - 3], 92, 24, 154, 149));
  return measure(items, [[swipe(tick(scale, from), tick(scale, end))]]);
}

type Written = 'centimeter' | 'pencil' | 'crayon' | 'strips' | 'recall';
export function stationery(task: Written, i: number, { name, span: [a, b] }: M['pencil']['item']) {
  const end = b <= 4 ? 5 : Math.max(8, b);
  const scale = ruler([88, 173], end === 5 ? 124 : 624 / end, end);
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

function align(i: number, m: M['align']) {
  const [offset, tilt] = i ? m.poses[i - 1] : [0, 0];
  const x = 133, y = 164, angle = tilt * 5;
  const scale = ruler([x, y], 105, 5);
  const start: Point = [x + offset * 52, y];
  const items: Item[] = [piece('纸条', x, y, 525, 142), scale];
  const moves: Move[] = [[tap(...start)]];
  if (offset) {
    scale.move = { from: start, angle, step: 1 };
    moves.push([drag(start, scale.start), undefined, false]);
  } else if (angle) {
    scale.move = { from: start, angle, step: 1 };
    moves.push([drag(tick({ ...scale, angle }, 5), tick(scale, 5)), undefined, false]);
  } else moves.push([swipe(start, tick(scale, 5))]);
  return measure(items, moves);
}

function readings(i: number, m: M['readings']) {
  const { start, end, first } = m.rows[Math.max(0, i - 1)];
  const last = Math.max(Math.ceil(end), first + 5);
  const scale = ruler([106, 168], 565 / (last - first), last, 'cm', 0, first);
  const p = tick(scale, start), q = tick(scale, end);
  const moves: Move[] = [[tap(...p)], [swipe(p, q), i === 2 ? Math.round(end - start) : undefined]];
  return measure([scale, piece('纸条', p[0], 79, q[0] - p[0], 89, 0, '#a1d8e5'), unit], moves);
}

function fingers(i: number, m: M['fingers']) {
  const [a, b] = m.lengths, end = i === 2 ? b : a, scale = ruler([90, 170], 616 / m.end, m.end);
  const items: Item[] = [piece('食指', 56, 30, 68, 140), piece('食指', tick(scale, end)[0] - 34, 30, 68, 140)];
  if (i) items.push(scale); else items.push(after(1, scale));
  return measure(items,
    i === 2 ? [[swipe(tick(scale, 0), tick(scale, a))], [swipe(tick(scale, a), tick(scale, b))]]
      : [[swipe(tick(scale, 0), tick(scale, a))]]);
}

function longest(i: number, { spans: pencils }: M['longest']) {
  const items: Item[] = range(11).map(k => line([98 + k * 60, 22], [98 + k * 60, 310], '#92bada', 2));
  const moves: Move[] = [];
  pencils.forEach(([a, b], j) => {
    const x = 98 + a * 60, u = 98 + b * 60, y = 62 + j * 98;
    items.push(piece('铅笔', u, y + 21, u - x, 42, 180, ['#ca393f', '#458bbe', '#248755'][j]), label(745, y + 10, '①②③'[j]));
    if (i === 3 || i === j) moves.push([swipe([x, y], [u, y]), b - a]);
  });
  return measure(items, moves);
}

function clip(i: number, m: M['clip']) {
  const { name, length: n } = m.items[i >= 2 ? 1 : 0];
  const match = name === '火柴', gap = Math.min(match ? 100 : 172, 600 / n);
  const x = 94, y = 189;
  const items: Item[] = [piece(name, x, match ? 85 : 47, gap * n + (match ? 20 : 0), match ? 35 : 113),
    label(x + gap / 2, 256, '1 厘米', 29), line([x, y], [x + gap, y])];
  const moves: Move[] = [];
  for (let j = 0; j <= (i % 2 ? n : 1); j++) {
    items.push(after(j <= 1 ? 0 : j, line([x + gap * j, y - 15], [x + gap * j, y + 15])));
    if (j) moves.push([swipe([x + gap * (j - 1), y], [x + gap * j, y]), 1]);
  }
  return measure(items, moves);
}

export function draw(i: number, { length }: Pick<M['draw'], 'length'>) {
  const end = Math.max(5, length), scale = ruler([118, 159], 530 / end, end);
  const a = scale.start, b = tick(scale, length);
  const items: Item[] = [scale, unit];
  const moves: Move[] = [[tap(...a)]];
  if (i === 3) {
    items.push(line(a, b)); scale.move = { from: [118, 244], angle: 0, step: 0 };
    moves[0] = [drag(scale.move.from, a), undefined, false];
  }
  if (i !== 1) moves.push([swipe(a, b), length]);
  return measure(items, moves);
}

function copy(i: number, m: M['copy']) {
  const end = Math.max(8, m.length), copyRuler = ruler([100, 195], 600 / end, end);
  const a = copyRuler.start, b = tick(copyRuler, m.length), p: Point = [a[0], sampleLine], q: Point = [b[0], sampleLine];
  const items: Item[] = [line(p, q), { ...copyRuler, move: { from: p, angle: 0, step: 1 } }];
  const moves: Move[] = [[swipe(p, q)],
    [drag(p, a), undefined, false],
    [swipe(a, b)]];
  if (i === 2) items.push(line(a, b));
  return measure(items, moves);
}

function flag(i: number, { lengths, end, markers }: M['flag']) {
  const scale = ruler([76, 193], 648 / end, end);
  const items: Item[] = [scale, line(scale.start, tick(scale, end)), piece('小旗', 76, 58, 81, 135)];
  const moves: Move[] = [[tap(...scale.start)]];
  lengths.forEach((n, j) => {
    if (i !== 4 && j !== Math.max(0, i - 1)) return;
    const p = tick(scale, n), name = markers[j], w = name === '花' ? 68 : name === '树' ? 105 : 76;
    moves.push([swipe(scale.start, p), n]);
    items.push(after(moves.length, piece(name === '树' ? '大树' : name, p[0] - w / 2, 43, w, 150)));
  });
  if (i === 4) moves.push([swipe(tick(scale, lengths[1]), tick(scale, lengths[2])), lengths[2] - lengths[1]]);
  return measure(items, moves);
}

function golomb(i: number, m: M['golomb']) {
  const end = m.ticks.at(-1)!;
  const scale = { ...ruler([106, 144], 588 / end, end, 'sparse'), marks: m.ticks };
  const items: Item[] = [scale, label(400, 296, '厘米')];
  if (!i) return measure(items, [0, 1].map(j => [swipe(tick(scale, m.ticks[j]), tick(scale, m.ticks[j + 1]))]));
  const [a, b] = sparsePair(m, i - 1);
  const moves: Move[] = [[tap(...tick(scale, a))], [swipe(tick(scale, a), tick(scale, b))]];
  return measure(items, moves);
}

export const scales = { centimeter, align, fingers, longest, clip, readings, draw, copy, flag, golomb,
  pencil: (i: number, m: M['pencil']) => stationery('pencil', i, m.item),
  crayon: (i: number, m: M['crayon']) => stationery('crayon', i, m.items[i < 2 ? 0 : 1]),
  strips: (i: number, m: M['strips']) => stationery('strips', i, m.items[i < 2 ? 0 : 1]),
};
