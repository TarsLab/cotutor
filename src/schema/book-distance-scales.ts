/**
 * 读刻度、摆尺、估长和画线。量长从物体起点数间隔，不把右端读数当长度。
 * 缺刻度的尺只画书上四条刻度，估计题只画参照物。
 */
import { after, copyRuler, counts, drag, explain, label, line, num, piece, range, ruler, sampleLine, swipe, tap,
  tick, type Article, type Item, type Move, type Point } from './book-distance-board.ts';
import { golombTicks } from './book-distance-material.ts';
import type { DistanceTask } from './book-distance-tasks.ts';

const unit = label(400, 308, '图尺上的一大格表示 1 厘米', 30);
const first = '先找左端';
const say = (n: number) => n === 2 ? '两' : num(n);

function centimeter(i: number) {
  if (i >= 5 && i <= 7) return stationery('centimeter', i);
  const from = i === 2 ? 2 : 0, end = from + 1;
  const scale = ruler([92, 173], 154, 4);
  const items: Item[] = [scale, label(400, 309, '厘米　cm')];
  if (i === 3 || i === 4) items.push(piece(i === 3 ? '食指' : '便利贴', 92, 24, 154, 149));
  const title = ['尺上的 cm 表示什么？', '从 0 到 1 有多长？', '从 2 到 3 有几大格？', '你的食指也这么宽吗？', '便利贴的两边对着哪里？'][i];
  const answer = ['两个字母表示厘米。量短的物体常用厘米。', '从零到一是一大格，长一厘米。', '从二到三也是一大格，长一厘米。',
    '图里食指约一厘米宽。把自己的食指放在真尺旁边比一比。', '这张便利贴从零到一，宽约一厘米。'][i];
  return explain(title ?? '身边什么东西约一厘米宽？', items,
    [['比一比这两条长刻度线之间的距离。', swipe(tick(scale, from), tick(scale, end))]],
    answer ?? '找一样东西，用自己的尺从零量起，看另一端离一有多近。', i === 8 ? '用自己的尺核对。' : '1 大格是 1 厘米。', '从一条长线到下一条长线');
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
  const start: Move = ['左端对着哪一条刻度线？', tap(...p)];
  const one: Move = ['到下一条长线，才是一大格。', swipe(p, tick(scale, a + 1))];
  const how: Move = ['数一数，两端之间有几大格？', swipe(p, q), counts(n)];
  if (task === 'centimeter' && i === 5 || task === 'pencil' && !i) {
    return explain('把尺的边缘还是刻度 0 对准左端？', items, [start, one],
      '对着零刻度，尺子的边缘还在它左边。从零到一才是一大格。', '左端对齐 0 刻度。', first);
  }
  if (task === 'pencil' && i === 1) return explain('笔尖对着几？', items,
    [['从笔尖往下找到长线。', swipe([q[0], 128], q)]],
    '笔尖对着八，左端对着零，铅笔占八大格。', '从 0 到 8。', '再看右端');
  if (task === 'recall' && i === 2) return explain('蜡笔下面的第一个一厘米', items, [start, one],
    '蜡笔从一开始。从一走到二，才是蜡笔下面的第一个一厘米。', '从 1 到 2。', first);
  const moves: Move[] = [how];
  if (task === 'strips' && i === 2 || task === 'crayon' && i === 2 || task === 'recall') {
    moves.splice(0, 1, start, one, ['从这里接着数。', swipe(tick(scale, a + 1), q), counts(n).slice(1)]);
  } else if (task === 'crayon' && !i || task === 'centimeter' && i === 7) moves.unshift(start);
  const caption = '从 ' + a + ' 到 ' + b + '，数中间的格。';
  return explain((task === 'strips' ? right ? '右边的' : '左边的' : '') + name + '有多长？', items, moves,
    '从' + num(a) + '到' + num(b) + '，一共' + num(n) + '大格。' + name + '长' + num(n) + '厘米。',
    name + '长 ' + n + ' 厘米。', caption);
}

function align(i: number) {
  const x = 133, y = 164, angle = i === 3 ? -9 : 0;
  const scale = ruler([x, y], 105, 5);
  const start: Point = [i === 1 ? x + 52 : x, y];
  const items: Item[] = [piece('纸条', x, y, 525, 142), scale];
  const moves: Move[] = [['先看零和左端。', tap(...start)]];
  if (i === 1) {
    scale.move = { from: start, angle, step: 1 };
    moves.push(['让刻度零回到左端。', drag(start, scale.start), undefined, false]);
  } else if (angle) {
    scale.move = { from: start, angle, step: 1 };
    moves.push(['看右端，把尺转到纸边。', drag(tick({ ...scale, angle }, 5), tick(scale, 5)), undefined, false]);
  } else moves.push(['顺着长边检查尺子。', swipe(start, tick(scale, 5))]);
  return explain(['怎样检查尺的位置？', '左图漏量了哪一段？', '中图的尺放得怎样？', '右图的尺和长边平行吗？'][i], items, moves,
    ['零刻度对齐左端，尺子还要顺着长边放直。', '原来零在纸边右边，漏量了一小段。要让零对准左端。',
      '零和纸的左端对齐，尺子沿长边放直，量法合适。', '原来尺子斜了。按住零这一头，把尺子摆直。'][i],
    ['先对零，再放直。', '原图零没对齐。', '沿边对齐。', '原图尺子斜了。'][i]);
}

function readings(i: number) {
  const start = i === 1 ? -24 / 113 : i === 2 ? 1 : 0, end = i === 3 ? 4.75 : 5;
  const scale = ruler([106, 168], 113, i === 2 ? 6 : 5, 'cm', 0, i === 2 ? 1 : 0);
  const p = tick(scale, start), q = tick(scale, end);
  const moves: Move[] = [['先核对左端。', tap(...p)], ['沿纸条量到右端。', swipe(p, q), i === 2 ? counts(4) : undefined]];
  return explain(['只看右端够吗？', '左图说长 5 厘米', '中图说长 4 厘米', '右图说大约 5 厘米'][i],
    [scale, piece('纸条', p[0], 79, q[0] - p[0], 89, 0, '#a1d8e5'), unit], moves,
    ['先看左端从哪里开始，数到右端。还要看说的是正好还是大约。', '从零到五已有五厘米，左边还多了一段，这里留空。',
      '从一到五有四大格。五减一得四，正好四厘米，可以打勾。', '从零开始，离五还差一点。说大约五厘米合适，可以打勾。'][i],
    ['两头都要看。', '比 5 厘米长。', '5 − 1 = 4（厘米）', '大约 5 厘米。'][i]);
}

function fingers(i: number) {
  const end = i === 2 ? 10 : 5, scale = ruler([90, 170], 56, 11);
  const items: Item[] = [piece('食指', 56, 30, 68, 140), piece('食指', tick(scale, end)[0] - 34, 30, 68, 140)];
  if (i) items.push(scale); else items.push(after(1, scale));
  return explain(i === 2 ? '两段 5 厘米合起来呢？' : '用两指比出 5 厘米', items,
    i === 2 ? [['先量第一段。', swipe(tick(scale, 0), tick(scale, 5))], ['再量第二段。', swipe(tick(scale, 5), tick(scale, 10))]]
      : [['两根手指之间有多远？', swipe(tick(scale, 0), tick(scale, 5))]],
    i ? '一根手指在零，另一根在' + num(end) + '，中间是' + num(end) + '厘米。'
      : '先比画，再保持两指的距离，用自己的尺子核对。屏幕上的长度会变。', i ? '0 到 ' + end + '。' : '用真尺核对。');
}

function longest(i: number) {
  const items: Item[] = range(11).map(k => line([98 + k * 60, 22], [98 + k * 60, 310], '#92bada', 2));
  const pencils = [[1, 10], [0, 8], [1, 9]];
  const moves: Move[] = [];
  pencils.forEach(([a, b], j) => {
    const x = 98 + a * 60, u = 98 + b * 60, y = 62 + j * 98;
    items.push(piece('铅笔', u, y + 21, u - x, 42, 180, ['#ca393f', '#458bbe', '#248755'][j]), label(745, y + 10, '①②③'[j]));
    if (i === 3 || i === j) moves.push(['只数' + num(j + 1) + '号从笔尖到笔尾的格。', swipe([x, y], [u, y]), counts(b - a)]);
  });
  return explain(i === 3 ? '笔尖没对齐，哪支最长？' : (i + 1) + ' 号铅笔占几格？', items, moves,
    ['一号笔尖左边空一格，铅笔占九格。', '二号从最左边开始，占八格。', '三号两端各空一格，铅笔占八格。',
      '一号九格，二号和三号各八格。一号多一格，所以最长。'][i], ['9 格', '8 格', '8 格', '1 号最长。'][i]);
}

function clip(i: number) {
  const match = i >= 2, n = match ? 6 : 3, gap = match ? 100 : 172;
  const name = match ? '火柴' : '回形针', x = 94, y = 189;
  const items: Item[] = [piece(name, x, match ? 85 : 47, match ? 620 : 516, match ? 35 : 113),
    label(x + gap / 2, 256, '1 厘米', 29), line([x, y], [x + gap, y])];
  const moves: Move[] = [];
  for (let j = 0; j <= (i % 2 ? n : 1); j++) {
    items.push(after(j <= 1 ? 0 : j, line([x + gap * j, y - 15], [x + gap * j, y + 15])));
    if (j) moves.push([j === 1 ? '先找标出的一厘米。' : '从上一段末尾接着摆。', swipe([x + gap * (j - 1), y], [x + gap * j, y]), [num(j)]]);
  }
  return explain(i % 2 ? name + '大约有几厘米？' : '找' + name + '下面的一厘米', items, moves,
    i % 2 ? '一段接一段，不留空。' + name + '差不多能摆' + num(n) + '段，大约' + num(n) + '厘米。' : '两条短竖线之间表示一厘米。用这一段当小尺子。',
    i % 2 ? '约 ' + n + ' 厘米。' : '拿 1 厘米比。', '估计长度');
}

export function draw(i: number) {
  const scale = ruler([118, 159], 106, 5);
  const a = scale.start, b = tick(scale, 3);
  const items: Item[] = [scale, unit];
  const moves: Move[] = [['找到零刻度。', tap(...a)]];
  if (i === 3) {
    items.push(line(a, b)); scale.move = { from: [118, 244], angle: 0, step: 0 };
    moves[0] = ['把尺子放回线段旁。', drag(scale.move.from, a), undefined, false];
  }
  if (i !== 1) moves.push([i === 3 ? '读另一端的刻度。' : '沿尺边画满三大格。', swipe(a, b), counts(3)]);
  return explain(['画一条 3 厘米的线段', '起点放在哪里？', '从 0 开始画 3 厘米', '怎么检查画好的线段？'][i], items, moves,
    ['从零开始，到刻度三停，沿尺边把这两点连起来。', '看清零刻度，在这里点出起点，别从尺子的边缘开始。',
      '从零到一才是一大格。接着数到二、三。三大格就画满三厘米了。', '让零对齐一端，尺边贴住线段，另一端对着三，正好三厘米。'][i],
    i === 1 ? '起点对准 0。' : '0 到 3，长 3 厘米。', '在纸上用真尺试一试');
}

function copy(i: number) {
  const a = copyRuler.start, b = tick(copyRuler, 6), p: Point = [a[0], sampleLine], q: Point = [b[0], sampleLine];
  const items: Item[] = [line(p, q), { ...copyRuler, move: { from: p, angle: 0, step: 1 } }];
  const moves: Move[] = [['从零量起，记住另一端的刻度。', swipe(p, q)],
    ['保持尺子方向，换个地方。', drag(p, a), undefined, false],
    ['沿尺边画到相同的刻度。', swipe(a, b)]];
  if (i === 2) {
    items.push(line(a, b));
    moves[2] = ['量一量新画的线段。', swipe(a, b)];
  }
  return explain(['怎样再画一条一样长的线段？', '怎样用刚才记住的刻度？', '检查两条线段一样长吗？'][i], items, moves,
    '在图上，两条都从零到六，长度一样。屏幕会缩放，纸书上的线要用真尺另量。', '两条都长 6 大格。', '用图尺比较');
}

function flag(i: number) {
  const scale = ruler([76, 193], 54, 12);
  const items: Item[] = [scale, line(scale.start, tick(scale, 12)), piece('小旗', 76, 58, 81, 135)];
  const moves: Move[] = [['让零对准旗杆底端。', tap(...scale.start)]];
  const names = ['花', '大树', '气球'] as const;
  [3, 5, 10].forEach((n, j) => {
    if (i !== 4 && j !== Math.max(0, i - 1)) return;
    const p = tick(scale, n), w = [68, 105, 76][j];
    moves.push(['从旗杆底下往右量到' + num(n) + '。', swipe(scale.start, p), counts(n)]);
    items.push(after(moves.length, piece(names[j], p[0] - w / 2, 43, w, 150)));
  });
  if (i === 4) moves.push(['再比比树和气球相隔几厘米。', swipe(tick(scale, 5), tick(scale, 10)), counts(5)]);
  return explain(['零刻度放在哪里？', '花离旗杆 3 厘米', '树离谁 5 厘米？', '气球画在哪里？', '再检查三个记号'][i], items, moves,
    ['三次都从旗杆底端量。先在三厘米的地方画花。', '从旗杆底端往右量三厘米，在记号上画花。', '从旗杆量，别从花开始。从零到五厘米，在这里画树。',
      '尺子的零没动，量到十厘米，画上气球。', '从旗杆量，三厘米画花，五厘米画树，十厘米画气球。树与气球相隔五厘米。'][i],
    ['花在 3。', '花在 3。', '树在 5。', '气球在 10。', '树到气球相隔 5 厘米。'][i], '在纸书上用真尺量');
}

function golomb(i: number) {
  const scale = ruler([106, 144], 98, 6, 'sparse');
  const items: Item[] = [scale, label(400, 296, '厘米')];
  if (!i) return explain('相邻刻度线间隔一样吗？', items,
    [['先看最左边的一段。', swipe(tick(scale, 0), tick(scale, 1))], ['再看看旁边这一段。', swipe(tick(scale, 1), tick(scale, 4))]],
    '这里的刻度疏密不同。选两条刻度线，用大数减小数，看看相差几厘米。', '只能用尺上有的刻度。');
  const a = golombTicks.find(n => golombTicks.includes(n + i))!, b = a + i;
  const moves: Move[] = [['找到能作起点的刻度。', tap(...tick(scale, a))], ['再看相隔' + say(i) + '厘米的另一条线。', swipe(tick(scale, a), tick(scale, b))]];
  return explain('能直接量 ' + i + ' 厘米吗？', items, moves,
    (i === 2 ? '零加二、一加二，终点都没有线。试试从四开始。' : '') + '从' + num(a) + '到' + num(b) + '，相差' + say(i) + '厘米。' +
    (i === 6 ? '一到六厘米都能直接量出来。' : ''), b + ' − ' + a + ' = ' + i + '（厘米）', '两端都要有刻度线');
}

export const scales = { centimeter, align, fingers, longest, clip, readings, draw, copy, flag, golomb,
  pencil: (i: number) => stationery('pencil', i), crayon: (i: number) => stationery('crayon', i),
  strips: (i: number) => stationery('strips', i), reviewCrayon: (i: number) => stationery('recall', i) };
