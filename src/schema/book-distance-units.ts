/**
 * 米和厘米的换算与选择。把米尺分成十段，在同一条尺上比较；
 * 一米剪绳和铁丝还原从相同的分段动作出发，明确每次取的是哪一部分。
 */
import { after, measure, label, line, piece, range, red, ruler, swipe, tap, teal,
  type Article, type Item, type Move, type Point } from './book-distance-board.ts';
import { type unitItems } from './book-distance-material.ts';
import { scales } from './book-distance-scales.ts';
import { observe } from './book-distance-observe.ts';

const a: Point = [90, 155], b: Point = [710, 155];
function metreScale(): Item[] {
  return [ruler(a, 6.2, 100, 'metre'), label(400, 291, '厘米'), ...range(10).map(j =>
    piece('纸条', 90 + 62 * j, 101, 62, 54, 0, j % 2 ? '#ffd180' : '#9edac7'))];
}
function meter(i: number) {
  if (i === 2) return measure([piece('小朋友', 247, 29, 144, 271), line([157, 300], [607, 300]), line([470, 300], [470, 94], red), label(553, 199, '1 米')],
    [[swipe([470, 300], [470, 94])]]);
  if (i <= 1) return measure([ruler(a, 62, 10, 'blank'), piece('食指', 54, 28, 72, 127), piece('食指', 674, 28, 72, 127), label(710, 291, '1 米')],
    i ? [[tap(...a)], [tap(...b)]] : [[swipe(a, b)]]);
  return measure(metreScale(),
    [[swipe(a, b), 10]]);
}

function bench(i: number) {
  const vertical = i === 2 || !i;
  const scene: Item[] = vertical ? [line([127, 288], [636, 288]), line([510, 288], [510, 45], red), label(591, 157, '1 米')] :
    [line([101, 254], [409, 254], red), label(253, 305, '1 米')];
  if (i) scene.push(i === 1 ? piece('绳子', 101, 96, 583, 85) : i === 2 ? piece('猫', 224, 148, 193, 140) : piece('长椅', 101, 23, 531, 206));
  const move = vertical ? swipe([510, 288], [510, 45]) : swipe([101, 254], [409, 254]);
  return measure(scene, [[move]]);
}

function compare(i: number) {
  if (!i) return measure([ruler(a, 6.2, 100, 'metre'),
    label(400, 72, '1 米'), label(400, 292, '厘米'), line(a, b, teal), line([90, 117], [152, 117], red, 9)],
    [[swipe(a, [152, 155])], [swipe(a, b)]]);
  const n = i === 1 ? 100 : 80;
  return measure([...metreScale(), label(400, 68, '1 米')],
    [[swipe(a, [90 + n * 6.2, 155]), n / 10]]);
}

function cut(i: number) {
  if (!i) return measure(metreScale(), [[swipe(a, b), 10]]);
  const items: Item[] = [label(400, 66, '1 米'), label(400, 290, '每段 10 厘米')];
  range(10).forEach(j => items.push(piece('绳子', 90 + j * 62, 107, 62, 99), line([90 + j * 62, 147], [90 + j * 62, 191], red, 3)));
  items.push(after(1, line([276, 108], [276, 192], red, 6, true)));
  const moves: Move[] = [[swipe(a, [276, 155]), 3]];
  if (i === 2) moves.push([swipe([276, 155], b), 7]);
  return measure(items, moves);
}

function half(i: number) {
  const items: Item[] = [label(226, 66, '第一次用去'), label(475, 66, '第二次', 28), label(633, 66, '剩下', 28), label(633, 263, '3 米')];
  for (const [x, w, c] of [[92, 309, '#94bbdf'], [401, 154, '#f2b874'], [555, 154, '#6ebda5']] as const) {
    items.push(line([x, 155], [x + w, 155], c, 21), line([x, 125], [x, 190]));
  }
  items.push(line([709, 125], [709, 190]));
  const moves: Move[] = !i ? [[tap(401, 155)], [swipe([401, 155], [709, 155])]]
    : [[swipe([709, 155], [401, 155])]];
  if (i) items.push(after(1, label(475, 263, '3 米')));
  if (i === 2) {
    moves.push([swipe([401, 155], [92, 155])]);
    items.push(after(2, label(236, 263, '6 米')));
  }
  return measure(items, moves);
}

function tools(i: number) {
  const names = ['软尺', '卷尺', '皮尺', '测量轮'] as const;
  const items: Item[] = [];
  names.forEach((name, j) => {
    const x = 103 + j * 198;
    items.push(piece(name, x - 79, 62, 158, 158), label(x, 286, name, 31));
  });
  return measure(items, [[i ? tap(103 + (i - 1) * 198, 132) : swipe([103, 132], [697, 132])]]);
}

function pole(i: number) {
  const items: Item[] = [piece('旗杆', 552, 22, 170, 287)];
  // 一拃和铅笔要放大看。分开两个画面，旗杆旁始终保留同一比例的小朋友。
  if (i !== 3) items.push(line([480, 27], [480, 312], '#91a6b2', 2, true), piece('小朋友', 513, 280, 17, 29));
  const moves: Move[] = [];
  if (i <= 1 || i === 5) {
    items.push(piece(i === 5 ? '铅笔' : '一拃', 88, i === 5 ? 137 : 41, i === 5 ? 385 : 309, i === 5 ? 45 : 167),
      line([88, 222], [397, 222]), label(243, 279, '13 厘米'));
    moves.push([swipe([88, 222], [397, 222])]);
  } else if (i === 3) {
    items.push(label(221, 155, '一个小朋友的身高', 30), label(221, 201, '算一份', 30));
    const gap = 287 / 10;
    for (const j of range(11)) {
      const y = 309 - j * gap;
      items.push(line([396, y], [491, y], teal, 3));
      if (j < 10) items.push(piece('小朋友', 411, y - gap, 17, gap));
    }
    moves.push([swipe([462, 309], [462, 22]), 10]);
  } else {
    items.push(piece('小朋友', 183, 78, 104, 231), line([340, 286], [340, 309], red, 10), label(383, 245, '13 厘米', 28));
    moves.push([swipe([148, 309], [148, 78])]);
  }
  if (i !== 2) moves.push([swipe([552, 309], [552, 22])]);
  return measure(items, moves);
}

type UnitTask = keyof typeof unitItems;
type Comparison = [Article, number, number, boolean];
const examples: Record<UnitTask, Comparison[]> = {
  units: [
    ['课桌', 365, 208, false],
    ['篮球场', 456, 218, false],
    ['爪印', 175, 177, true],
  ],
  objects: [
    ['水瓶', 102, 269, true],
    ['书厚', 390, 43, true],
    ['大象', 358, 240, true],
    ['操场', 493, 184, false],
  ],
  chooseUnit: [
    ['课本', 346, 240, false],
    ['灯管', 490, 43, false],
    ['教室', 387, 245, true],
    ['书厚', 362, 98, true],
    ['大树', 196, 272, true],
    ['教室', 476, 194, false],
  ],
};
function choose(task: UnitTask, i: number) {
  if (!i) return measure([line([102, 93], [222, 93], red), line([102, 223], [702, 223], teal),
    label(360, 103, '20 厘米'), label(398, 290, '1 米')], [[tap(145, 93)], [swipe([102, 223], [702, 223])]]);
  const j = task === 'units' && i === 4 ? 0 : i - 1;
  const [name, w, h, vertical] = examples[task][j];
  const x = (800 - w) / 2, y = (340 - h) / 2;
  const move = vertical ? swipe([x + w + 34, y + h], [x + w + 34, y]) : swipe([x, y + h + 17], [x + w, y + h + 17]);
  return measure([piece(name, x, y, w, h)], [[move]]);
}

function recall(i: number) {
  if (i === 1) return meter(4);
  if (i === 2 || i === 3) return scales.reviewCrayon(i);
  if (!i) return measure([piece('蜡笔', 83, 121, 215, 54), piece('教室', 408, 51, 313, 203)],
    [[swipe([121, 200], [654, 200])]]);
  return measure([ruler([100, 164], 148, 4), label(400, 299, '图尺示意')],
    [[swipe([100, 164], [248, 164])]]);
}

function organize(i: number) {
  if (i === 1) return meter(4);
  if (i === 3 || i === 4) return scales.draw(i === 3 ? 3 : 0);
  if (i === 5) return measure([label(190, 142, '画线段'), label(610, 142, '量线段'), line([190, 182], [610, 182])],
    [[swipe([190, 182], [610, 182])]]);
  return measure([label(207, 261, '厘米'), label(590, 261, '米'), label(207, 71, '较短的物体'), label(590, 71, '较长的物体'),
    line([207, 204], [207, 97]), line([590, 204], [590, 97])],
    [[swipe([207, 204], [207, 97])], [swipe([590, 204], [590, 97])]]);
}

function reflection(i: number) {
  if (i === 1) return observe.spans(7);
  if (i === 2) return meter(1);
  return measure([piece('课本', 116, 48, 219, 236), piece('铅笔', 405, 165, 271, 38, -16)],
    [[tap(220, 157)]]);
}

export const units = { meter, bench, compare, cut, tools, pole, recall, organize, half, reflection,
  units: (i: number) => choose('units', i), objects: (i: number) => choose('objects', i),
  chooseUnit: (i: number) => choose('chooseUnit', i) };
