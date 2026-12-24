/**
 * 图形和路径。端点按每幅图的相邻顺序保存，共用的边只描一次。
 * 直尺可以贴斜边，弯线只用直边作比较，不把跨过弯路的距离当作路长。
 */
import { after, crossingMap, drag, measure, ink, label, line, path, piece, range, rectangle, red, ruler, swipe, tap, teal, tick,
  type Item, type Move, type Point } from './book-distance-board.ts';
import { sailPairs } from './book-distance-material.ts';
import type { DistanceMaterial as M } from './book-distance-source.ts';

function tilt(i: number, { angles }: M['tilt']) {
  if (!i) return measure([
    { ...path('M160 144Q320 380 561 144', red), until: 1 }, after(1, line([160, 144], [640, 144], teal)),
    label(160, 105, '一头'), label(640, 105, '另一头')],
    [[drag([561, 144], [640, 144]), undefined, false]]);
  if (i <= 3) {
    const items: Item[] = i === 1 ? [piece('黑板', 140, 57, 520, 224)] : i === 2 ?
      [path('M130 97L483 44L668 96L333 159ZM148 105V277M649 102V266M337 161V303', '#956334', 11)]
      : [piece('课本', 255, 62, 292, 245, -8)];
    const a: Point = i === 1 ? [140, 57] : i === 2 ? [130, 97] : [255 + 245 * Math.sin(Math.PI * 8 / 180), 62 + 245 * Math.cos(Math.PI * 8 / 180)];
    const b: Point = i === 1 ? [660, 57] : i === 2 ? [333, 159] : tick(ruler(a, 292, 1, 'blank', -8), 1);
    items.push(line(a, b, red, 8));
    return measure(items, [[swipe(a, b)]]);
  }
  if (i === 7) {
    const segments = angles.map((angle, j) => {
      const a: Point = [60 + j * 247, 125], b = tick(ruler(a, 190, 1, 'blank', angle), 1);
      return { a, b };
    });
    const [{ a, b }] = segments;
    return measure([...segments.map(s => line(s.a, s.b)), label(400, 255, '用真尺量纸质书')],
      [[tap(...a)], [swipe(a, b)]]);
  }
  const angle = angles[i - 4];
  const a: Point = [164, angle > 0 ? 48 : angle < 0 ? 187 : 126];
  const scale = ruler(a, 75, 6, 'blank', angle), b = tick(scale, 6);
  const from: Point = angle ? a : [164, 238];
  scale.move = { from, angle: 0, step: 0 };
  const moves: Move[] = [[angle ? drag([614, a[1]], b) : drag(from, a), undefined, false], [swipe(a, b)]];
  return measure([scale, line(a, b)], moves);
}

function straight(i: number, m: M['straight']) {
  if (!i) return measure([path('M85 105Q195 34 310 109T540 105'), line([85, 247], [540, 202])],
    [[tap(85, 105)], [tap(540, 105)], [tap(310, 109)]]);
  const shape = m.lines[i - 1];
  const [y, v] = { 波浪: [139, 139], 弧线: [97, 200], 上斜: [185, 75], 下斜: [75, 185], 水平: [135, 135] }[shape];
  const a: Point = [180, y], b: Point = [620, v];
  const bend = shape === '波浪' || shape === '弧线';
  const curve = shape === '波浪' ? path('M180 139Q290 33 400 139T620 139') : shape === '弧线' ? path('M180 97Q499-35 620 200') : line(a, b);
  const scale = ruler(a, Math.hypot(440, b[1] - a[1]) / 5, 5, 'blank', Math.atan2(b[1] - a[1], 440) * 180 / Math.PI);
  scale.move = { step: 0, from: [180, 232], angle: 0 };
  return measure([scale, curve],
    [[drag(scale.move.from, a), undefined, false], [swipe(a, b), undefined, !bend]]);
}

function sides(i: number, { shapes }: M['sides']) {
  const { points, inner } = shapes[Math.max(0, i - 1)];
  const items: Item[] = [path('M' + points.join('L') + 'Z')];
  const moves: Move[] = [];
  if (!i) moves.push([tap(...points[0])]);
  else points.forEach((a, j) => moves.push([swipe(a, points[(j + 1) % points.length]), 1]));
  if (inner && i) {
    const [a, b] = inner.map(k => points[k]);
    items.push(line(a, b));
    moves.push([swipe(a, b), 1]);
  }
  return measure(items, moves);
}

function blocks(i: number, m: M['blocks']) {
  const [width, h] = m.solids[i === 2 ? 1 : 0];
  const x = (717 - width) / 2, y = 95;
  const top: Point[] = [[x, y], [x + width, y], [x + width + 83, y - 63], [x + 83, y - 63]];
  const bottom: Point[] = top.map(([u, v]) => [u, v + h]);
  const items: Item[] = [], moves: Move[] = [];
  const edge = (a: Point, b: Point, hidden: boolean, group: number, j: number) => {
    items.push(line(a, b, hidden ? '#748da4' : ink, 5, hidden));
    if (i === 1 || i === 2) items.push(after(group + 1, line(a, b, [teal, red, '#8754a6'][group], 8, hidden)));
    if (!j && (i || !group)) moves.push([swipe(a, b)]);
  };
  for (const [n, row] of [top, bottom].entries()) row.forEach((a, j) => edge(a, row[(j + 1) % 4], n === 1 && j >= 2, n, j));
  top.forEach((a, j) => edge(a, bottom[j], j === 3, 2, j));
  return measure(items, moves);
}

function crossing(i: number, m: M['crossing']) {
  const { parts, gap, lengths, icons } = crossingMap(m);
  const items: Item[] = [...icons, ...parts.map(([a, b]) => line(a, b))];
  const moves: Move[] = [];
  for (const j of i === 5 ? [1, 2, 3] : [Math.max(0, i - 1)]) {
    const [a, b] = parts[j], angle = Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI;
    const scale = ruler(a, gap, lengths[j], 'cm', angle);
    if (!j) {
      scale.move = { step: 0, from: a, angle: 0 };
      moves.push([drag([a[0] + 466, a[1]], b), undefined, false]);
    }
    items.push({ ...scale, after: i === 5 ? j - 1 : 0, until: i === 5 ? j : undefined });
    moves.push([swipe(a, b)]);
  }
  return measure(items, moves);
}

function measureSides(i: number, m: M['rectangle']) {
  const { points, gap, width, height } = rectangle(m, i === 3);
  const items: Item[] = [path('M' + points.join('L') + 'Z')], moves: Move[] = [];
  if (!i) moves.push([tap(...points[0])]);
  const sides = [[0, 1], [3, 2], [0, 3], [1, 2]];
  for (const j of i === 1 ? [0, 1] : i === 2 ? [2, 3] : i === 3 ? [0, 1, 2, 3] : []) {
    const [a, b] = sides[j].map(k => points[k]);
    const scale = ruler(a, gap, j < 2 ? width : height, 'cm', j < 2 ? 0 : 90);
    items.push({ ...scale, after: moves.length, until: moves.length + 1 });
    moves.push([swipe(a, b)]);
  }
  return measure(items, moves);
}

function boat(i: number, { points: sail }: M['boat']) {
  const items: Item[] = [piece('小船', 156, 266, 486, 58), ...sail.map(p => line(p, p, ink, 16))];
  const moves: Move[] = [];
  for (const j of !i || i === 4 ? range(3) : [i - 1]) {
    const [a, b] = sailPairs[j].map(k => sail[k]);
    moves.push([swipe(a, b)]);
  }
  return measure(items, moves);
}

export const lines = { tilt, straight, boat, blocks, crossing, rectangle: measureSides,
  sides, count: sides };
