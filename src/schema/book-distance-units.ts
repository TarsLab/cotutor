/**
 * 米和厘米的换算与选择。把米尺按题意分段，在同一条尺上比较。
 * 一米剪绳和铁丝还原从相同的分段动作出发，明确每次取的是哪一部分。
 */
import { after, measure, label, line, piece, range, red, ruler, swipe, tap, teal,
  type Item, type Move, type Point } from './book-distance-board.ts';
import { benchReference, cm } from './book-distance-material.ts';
import type { DistanceMaterial as M } from './book-distance-source.ts';
import { draw, stationery } from './book-distance-scales.ts';
import { observe } from './book-distance-observe.ts';

const a: Point = [90, 155], b: Point = [710, 155];
function metreScale(step: number): Item[] {
  const w = step * 6.2;
  return [{ ...ruler(a, 6.2, 100, 'metre'), marks: range(100 / step + 1).map(n => n * step) },
    label(400, 291, '厘米'), ...range(100 / step).map(j =>
      piece('纸条', 90 + w * j, 101, w, 54, 0, j % 2 ? '#ffd180' : '#9edac7'))];
}
function meter(i: number, { step }: Pick<M['meter'], 'step'>) {
  if (i === 2) return measure([piece('小朋友', 247, 29, 144, 271), line([157, 300], [607, 300]), line([470, 300], [470, 94], red), label(553, 199, '1 米')],
    [[swipe([470, 300], [470, 94])]]);
  if (i <= 1) return measure([ruler(a, 62, 10, 'blank'), piece('食指', 54, 28, 72, 127), piece('食指', 674, 28, 72, 127), label(710, 291, '1 米')],
    i ? [[tap(...a)], [tap(...b)]] : [[swipe(a, b)]]);
  return measure(metreScale(step), [[swipe(a, b), 100 / step]]);
}

function bench(i: number, m: M['bench']) {
  const item = m.items[i - 1], vertical = item?.vertical ?? true;
  const end = vertical ? 288 - benchReference(true) : 101 + benchReference(false);
  const scene: Item[] = vertical ? [line([127, 288], [636, 288]), line([510, 288], [510, end], red), label(591, 157, '1 米')] :
    [line([101, 254], [end, 254], red), label(253, 305, '1 米')];
  if (item) {
    const { name, size } = item;
    const h = name === '绳子' ? 85 : 206;
    scene.push(vertical ? piece(name, 224, 288 - size, 193, size) : piece(name, 101, 229 - h, size, h));
  }
  return measure(scene, [[vertical ? swipe([510, 288], [510, end]) : swipe([101, 254], [end, 254])]]);
}

function compare(i: number, m: M['compare']) {
  const [n, u, k, v] = m.pairs[i];
  const left = cm(n, u), right = cm(k, v);
  const text = (value: number, unit: string) => value + ' ' + unit;
  const d = Math.min(left, right);
  if (Math.max(left, right) === 100 && d % 10 === 0) {
    return measure([...metreScale(10), label(400, 68, left === 100 ? text(n, u) : text(k, v))],
      [[swipe(a, [90 + d * 6.2, 155]), d / 10]]);
  }
  // 比例悬殊时把一米放大比较，余下的整米按题面读。
  const limit = d >= 100 ? Math.max(left, right) : Math.min(100, Math.max(left, right));
  const end: Point = [90 + 620 * d / limit, 155];
  const scale = limit === 100 ? ruler(a, 6.2, 100, 'metre') : ruler(a, 620 / limit, limit, 'blank');
  return measure([scale, label(400, 72, limit === 100 ? '1 米' : limit + ' 厘米'),
    label(400, 292, text(n, u) + '　和　' + text(k, v)), line(a, b, teal), line([90, 117], [end[0], 117], red, 9)],
    [[swipe(a, end)], [swipe(a, b)]]);
}

function cut(i: number, { step, removed }: M['cut']) {
  if (!i) return measure(metreScale(step), [[swipe(a, b), 100 / step]]);
  const items: Item[] = [label(400, 66, '1 米'), label(400, 290, '每段 ' + step + ' 厘米')];
  const w = step * 6.2, x = 90 + removed * 6.2;
  range(100 / step).forEach(j => {
    const u = 90 + j * w;
    items.push(piece('绳子', u, 107, w, 99), line([u, 147], [u, 191], red, 3));
  });
  items.push(after(1, line([x, 108], [x, 192], red, 6, true)));
  const moves: Move[] = [[swipe(a, [x, 155]), removed / step]];
  if (i === 2) moves.push([swipe([x, 155], b), (100 - removed) / step]);
  return measure(items, moves);
}

function half(i: number, { left }: M['half']) {
  const items: Item[] = [label(226, 66, '第一次用去'), label(475, 66, '第二次', 28), label(633, 66, '剩下', 28), label(633, 263, left + ' 米')];
  for (const [x, w, c] of [[92, 309, '#94bbdf'], [401, 154, '#f2b874'], [555, 154, '#6ebda5']] as const) {
    items.push(line([x, 155], [x + w, 155], c, 21), line([x, 125], [x, 190]));
  }
  items.push(line([709, 125], [709, 190]));
  const moves: Move[] = !i ? [[tap(401, 155)], [swipe([401, 155], [709, 155])]]
    : [[swipe([709, 155], [401, 155])]];
  if (i) items.push(after(1, label(475, 263, left + ' 米')));
  if (i === 2) {
    moves.push([swipe([401, 155], [92, 155])]);
    items.push(after(2, label(236, 263, left * 2 + ' 米')));
  }
  return measure(items, moves);
}

function tools(i: number, { tools: names }: M['tools']) {
  const items: Item[] = [];
  names.forEach((name, j) => {
    const x = 103 + j * 198;
    items.push(piece(name, x - 79, 62, 158, 158), label(x, 286, name, 31));
  });
  if (!i) return measure(items, [[swipe([103, 132], [697, 132])]]);
  const plan = measure(items, [[tap(103, 132), undefined, false]]);
  plan.frames[0].actionFor = demo => tap(103 + 198 * names.findIndex(name => name === demo[0]?.trim()), 132);
  return plan;
}

function pole(i: number, { amount, parts }: M['pole']) {
  const items: Item[] = [piece('旗杆', 552, 22, 170, 287)];
  // 一拃和铅笔要放大看。分开两个画面，旗杆旁始终保留同一比例的小朋友。
  if (i !== 3) items.push(line([480, 27], [480, 312], '#91a6b2', 2, true), piece('小朋友', 513, 309 - 287 / parts, 17, 287 / parts));
  const moves: Move[] = [];
  if (i <= 1 || i === 5) {
    items.push(piece(i === 5 ? '铅笔' : '一拃', 88, i === 5 ? 137 : 41, i === 5 ? 385 : 309, i === 5 ? 45 : 167),
      line([88, 222], [397, 222]), label(243, 279, amount + ' 厘米'));
    moves.push([swipe([88, 222], [397, 222])]);
  } else if (i === 3) {
    items.push(label(221, 155, '一个小朋友的身高', 30), label(221, 201, '算一份', 30));
    const gap = 287 / parts;
    for (const j of range(parts + 1)) {
      const y = 309 - j * gap;
      items.push(line([396, y], [491, y], teal, 3));
      if (j < parts) items.push(piece('小朋友', 411, y - gap, 17, gap));
    }
    moves.push([swipe([462, 309], [462, 22]), parts]);
  } else {
    items.push(piece('小朋友', 183, 78, 104, 231), line([340, 286], [340, 309], red, 10), label(383, 245, amount + ' 厘米', 28));
    moves.push([swipe([148, 309], [148, 78])]);
  }
  if (i !== 2) moves.push([swipe([552, 309], [552, 22])]);
  return measure(items, moves);
}

function choose(i: number, { examples }: M['units']) {
  if (!i) return measure([line([102, 93], [222, 93], red), line([102, 223], [702, 223], teal),
    label(360, 103, '20 厘米'), label(398, 290, '1 米')], [[tap(145, 93)], [swipe([102, 223], [702, 223])]]);
  const { icon: name, width: w, height: h, vertical } = examples[(i - 1) % examples.length];
  const x = (800 - w) / 2, y = (340 - h) / 2;
  const move = vertical ? swipe([x + w + 34, y + h], [x + w + 34, y]) : swipe([x, y + h + 17], [x + w, y + h + 17]);
  return measure([piece(name, x, y, w, h)], [[move]]);
}

function recall(i: number, m: M['recall']) {
  if (i === 1) return meter(4, { step: 10 });
  if (i === 2 || i === 3) return stationery('recall', i, m.item);
  if (!i) return measure([piece(m.item.name, 83, 121, 215, 54), piece(m.room, 408, 51, 313, 203)],
    [[swipe([121, 200], [654, 200])]]);
  return measure([ruler([100, 164], 148, 4), label(400, 299, '图尺示意')],
    [[swipe([100, 164], [248, 164])]]);
}

function organize(i: number, m: M['organize']) {
  if (i === 1) return meter(4, { step: 10 });
  if (i === 3 || i === 4) return draw(i === 3 ? 3 : 0, m);
  if (i === 5) return measure([label(190, 142, m.labels[0]), label(610, 142, m.labels[1]), line([190, 182], [610, 182])],
    [[swipe([190, 182], [610, 182])]]);
  return measure([label(207, 261, '厘米'), label(590, 261, '米'), label(207, 71, m.labels[2]), label(590, 71, m.labels[3]),
    line([207, 204], [207, 97]), line([590, 204], [590, 97])],
    [[swipe([207, 204], [207, 97])], [swipe([590, 204], [590, 97])]]);
}

function reflection(i: number, m: M['reflection']) {
  if (i === 1) return observe.spans(7, m);
  if (i === 2) return meter(1, { step: 10 });
  return measure([piece(m.items[0], 116, 48, 219, 236), piece(m.items[1], 405, 165, 271, 38, -16)],
    [[tap(220, 157)]]);
}

export const units = { meter, bench, compare, cut, tools, pole, recall, organize, half, reflection,
  units: choose, objects: choose, chooseUnit: choose };
