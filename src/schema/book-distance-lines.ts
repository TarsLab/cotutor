/**
 * 图形和路径。端点按每幅图的相邻顺序保存，共用的边只描一次。
 * 直尺可以贴斜边，弯线只用直边作比较，不把跨过弯路的距离当作路长。
 */
import { after, ant, drag, explain, ink, label, line, num, path, piece, range, rectangle, red, ruler, sail, swipe, tap, teal, tick,
  turtle, type Item, type Move, type Point } from './book-distance-board.ts';

function tilt(i: number) {
  if (!i) return explain('捏住两头，怎样让线变直？', [
    { ...path('M160 144Q320 380 561 144', red), until: 1 }, after(1, line([160, 144], [640, 144], teal)),
    label(160, 105, '一头'), label(640, 105, '另一头')],
    [['一头不动，轻轻拉另一头。', drag([561, 144], [640, 144]), undefined, false]],
    '轻轻拉直。两只手之间这一段有两个端点，可以看作线段。', '直直的，有两个端点。');
  if (i <= 3) {
    const items: Item[] = i === 1 ? [piece('黑板', 140, 57, 520, 224)] : i === 2 ?
      [path('M130 97L483 44L668 96L333 159ZM148 105V277M649 102V266M337 161V303', '#956334', 11)]
      : [piece('课本', 255, 62, 292, 245, -8)];
    const a: Point = i === 1 ? [140, 57] : i === 2 ? [130, 97] : [255 + 245 * Math.sin(Math.PI * 8 / 180), 62 + 245 * Math.cos(Math.PI * 8 / 180)];
    const b: Point = i === 1 ? [660, 57] : i === 2 ? [333, 159] : tick(ruler(a, 292, 1, 'blank', -8), 1);
    items.push(line(a, b, red, 8));
    return explain(['', '黑板的上边', '课桌的斜边', '书的下边'][i], items, [['从一个角指到下一个角。', swipe(a, b)]],
      '从一个角到下一个角，中间没有弯。这条直边可以看作线段。', '斜着也可以是线段。');
  }
  if (i === 7) return explain('量纸书上的三条线段', [
    line([45, 107], [310, 107]), line([411, 108], [510, 145]), line([583, 131], [734, 111]), label(400, 255, '用真尺量纸质书')],
    [['先看零对准了哪一头。', tap(45, 107)], ['尺边要紧贴整条线段。', swipe([45, 107], [310, 107])]],
    '零对准一端，尺边贴住线段，再读另一端。屏幕上的图会缩放，实际长度要量纸书。', '按顺序记下自己的读数。');
  const index = i - 4, angle = [0, 20, -8][index];
  const a: Point = [164, [126, 48, 170][index]];
  const scale = ruler(a, 75, 6, 'blank', angle), b = tick(scale, 6);
  const from: Point = index ? a : [164, 238];
  scale.move = { from, angle: 0, step: 0 };
  const moves: Move[] = [[index ? '按住零这一头，把尺转到线段旁。' : '把零和左端对齐。',
    index ? drag([614, a[1]], b) : drag(from, a), undefined, false], ['沿尺边找到另一端。', swipe(a, b)]];
  const answer = ['水平放', '向右下斜', '向右上斜'][index];
  return explain(['左边', '中间', '右边'][index] + '的线段，尺怎样摆？', [scale, line(a, b)], moves,
    '尺子要' + answer + '，让两头都贴住尺边。换到纸书上，用自己的尺量一量。', answer + '。', '只看方向，实际长度量纸书');
}

function straight(i: number) {
  if (!i) return explain('怎样认出线段？', [path('M85 105Q195 34 310 109T540 105'), line([85, 247], [540, 202])],
    [['先找一头。', tap(85, 105)], ['再找另一头。', tap(540, 105)], ['再看看中间直不直。', tap(310, 109)]],
    '除了找到两个端点，还要看中间直不直。用直尺的边比一比。', '中间要直。');
  const a: Point = [180, [0, 139, 185, 75, 97][i]], b: Point = [620, [0, 139, 75, 185, 200][i]];
  const bend = i === 1 || i === 4;
  const curve = i === 1 ? path('M180 139Q290 33 400 139T620 139') : i === 4 ? path('M180 97Q499-35 620 200') : line(a, b);
  const scale = ruler(a, Math.hypot(440, b[1] - a[1]) / 5, 5, 'blank', Math.atan2(b[1] - a[1], 440) * 180 / Math.PI);
  scale.move = { step: 0, from: [180, 232], angle: 0 };
  return explain('第 ' + i + ' 条是线段吗？', [scale, curve],
    [['把尺边对准两头。', drag(scale.move.from, a), undefined, false], ['中间能完全贴住直尺吗？', swipe(a, b), undefined, !bend]],
    bend ? '能找到两头，可是中间有弯，不能整条贴住尺边。这条不是线段。' : '虽然斜着，两个端点之间一直是直的。这是线段。',
    bend ? '不是线段。' : '是线段。');
}

type Shape = { points: Point[]; inner?: [number, number]; why: string };
const simple: Shape[] = [
  { points: rectangle(true), why: '正方形一圈有四条。' },
  { points: [[400, 40], [539, 294], [261, 294]], why: '从顶角出发，走到右下角，再沿底边、另一条斜边回到顶角。三角形有三条。' },
  { points: rectangle(false), why: '长边中间没有拐角，也只数一条。两长两短，共四条。' },
];
const complex: Shape[] = [
  { points: [[283, 52], [523, 52], [523, 285], [255, 285], [368, 168]], why: '向里凹的地方要转弯。两条斜边加上上、右、下三条，一共五条。' },
  { points: [[280, 44], [520, 44], [520, 163], [400, 292], [280, 163]], inner: [4, 2], why: '外边五条，里面共用的横线只算一次，一共六条。' },
  { points: [[292, 55], [507, 55], [618, 282], [218, 282]], inner: [3, 1], why: '外边四条，还要算上里面的一条斜线，一共五条。' },
];
function sides(i: number, shapes: Shape[]) {
  const { points, inner, why } = shapes[Math.max(0, i - 1)];
  const items: Item[] = [path('M' + points.join('L') + 'Z')];
  const moves: Move[] = [];
  if (!i) moves.push(['先给起点做个记号。', tap(...points[0])]);
  else points.forEach((a, j) => moves.push([j ? '走到下一个角，再数一条。' : '从这个角出发。', swipe(a, points[(j + 1) % points.length]), [num(j + 1)]]));
  if (inner) {
    const [a, b] = inner.map(k => points[k]);
    items.push(line(a, b));
    moves.push(['回到起点，再找里面的线段。', swipe(a, b), [num(points.length + 1)]]);
  }
  return explain(i ? ['', '左图', '中图', '右图'][i] + '有几条线段？' : '怎样数才不重复？', items, moves,
    i ? why : '选一个角做记号。沿外边走，回到起点就停，再找里面的线段。', i ? '共 ' + (moves.length) + ' 条。' : '先外边，再里面。');
}

function blocks(i: number) {
  const cube = i === 2, width = cube ? 189 : 345, h = cube ? 189 : 144;
  const x = (717 - width) / 2, y = 95;
  const top: Point[] = [[x, y], [x + width, y], [x + width + 83, y - 63], [x + 83, y - 63]];
  const bottom: Point[] = top.map(([u, v]) => [u, v + h]);
  const items: Item[] = [], moves: Move[] = [];
  const edge = (a: Point, b: Point, hidden: boolean, group: number, j: number) => {
    items.push(line(a, b, hidden ? '#748da4' : ink, 5, hidden));
    if (i === 1 || i === 2) items.push(after(group + 1, line(a, b, [teal, red, '#8754a6'][group], 8, hidden)));
    if (!j && (i || !group)) moves.push([['看上面一圈。', '下面一圈也要数到背面。', '再找上下两圈之间的竖边。'][group], swipe(a, b)]);
  };
  for (const [n, row] of [top, bottom].entries()) row.forEach((a, j) => edge(a, row[(j + 1) % 4], n === 1 && j >= 2, n, j));
  top.forEach((a, j) => edge(a, bottom[j], j === 3, 2, j));
  const count = i === 1 || i === 2;
  return explain(count ? (cube ? '正方体' : '长方体') + '一共有多少条边？' : '找找积木的直边', items, moves,
    count ? '上面四条，下面四条，竖着还有四条。挡住的边用虚线画出来，四加四再加四，一共十二条。'
      : '两面相接的直边可以看作线段。先摸上面，再摸下面，最后摸竖边。翻过来找一找挡住的边。',
    count ? '4 + 4 + 4 = 12（条）' : '看不见的也要算。');
}

function crossing(i: number) {
  const parts = [turtle, ...ant.slice(1).map((b, j) => [ant[j], b])];
  const items: Item[] = [piece('乌龟', 29, 204, 122, 100), piece('小鱼', 630, 47, 110, 90),
    piece('蚂蚁', 20, 63, 75, 52), piece('苹果', 669, 172, 93, 99), ...parts.map(([a, b]) => line(a, b))];
  const moves: Move[] = [];
  for (const j of i === 5 ? [1, 2, 3] : [Math.max(0, i - 1)]) {
    const [a, b] = parts[j], angle = Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI;
    const scale = ruler(a, 80, j ? 3 : 7, 'cm', angle);
    if (!j) {
      scale.move = { step: 0, from: a, angle: 0 };
      moves.push(['零对准乌龟旁的线端，顺着直路转尺。', drag([a[0] + 466, a[1]], b), undefined, false]);
    }
    items.push({ ...scale, after: i === 5 ? j - 1 : 0, until: i === 5 ? j : undefined });
    moves.push([['经过交叉处，继续直走。', '到第一个拐弯处停。', '交叉处没有转弯。', '到苹果旁的线端停。'][j], swipe(a, b)]);
  }
  const text = ['乌龟的路一直到小鱼旁，中间不拐弯。按原版纸书量，长六厘米。', '尺子往右上方斜，另一端读到六。屏幕会缩放，原版纸书上是六厘米。',
    '从蚂蚁旁的线头到第一个弯，原版纸书上约两厘米。', '从第一个弯到第二个弯，中间交叉处不转弯。这段约三厘米。',
    '从第二个弯到苹果旁的线端，约两厘米。', '比如问蚂蚁一共走多远。按原版纸书量，三段约是两厘米、三厘米、两厘米，加起来约七厘米。'];
  return explain(i < 2 ? '乌龟要爬多远？' : i === 5 ? '两条路还能提出什么问题？' : '量蚂蚁的第 ' + (i - 1) + ' 段路', items, moves, text[i],
    ['6 厘米', '6 厘米', '约 2 厘米', '约 3 厘米', '约 2 厘米', '2 + 3 + 2 = 7（厘米）'][i], '原版纸书示例');
}

function measureSides(i: number) {
  const points = rectangle(i === 3), items: Item[] = [path('M' + points.join('L') + 'Z')], moves: Move[] = [];
  if (!i) moves.push(['先让零对准一个角。', tap(...points[0])]);
  const sides = [[0, 1], [3, 2], [0, 3], [1, 2]];
  for (const j of i === 1 ? [0, 1] : i === 2 ? [2, 3] : i === 3 ? [0, 1, 2, 3] : []) {
    const [a, b] = sides[j].map(k => points[k]);
    const scale = ruler(a, 98, j < 2 && i === 1 ? 3 : 2, 'cm', j < 2 ? 0 : 90);
    items.push({ ...scale, after: moves.length, until: moves.length + 1 });
    moves.push([['先沿上边量。', '再量下边。', '把尺子竖过来量左边。', '最后量右边。'][j], swipe(a, b)]);
  }
  return explain(['怎样量纸书上的边？', '上边和下边一样长吗？', '两条竖边怎么量？', '正方形的四条边'][i], items, moves,
    ['尺边贴住这一条边。零对准一端，在另一端读数，量一条记一条。', '原书图里，上下各约三厘米，这两条对边一样长。', '原书图里，左右各约两厘米。长方形每组对边都一样长。',
      '原书图里，四条边都约两厘米。正方形四条边一样长。'][i],
    ['先对好零。', '上下各约 3 厘米。', '左右各约 2 厘米。', '四边各约 2 厘米。'][i], '纸书上用真尺量');
}

function boat(i: number) {
  const items: Item[] = [piece('小船', 156, 266, 486, 58), ...sail.map(p => line(p, p, ink, 16))];
  const moves: Move[] = [];
  const pairs = [[0, 2], [0, 1], [1, 2]];
  for (const j of !i || i === 4 ? range(3) : [i - 1]) {
    const [a, b] = pairs[j].map(k => sail[k]);
    moves.push([['先连上下两点。', '再看看上方和右边这一对。', '把右边和下面两点直接相连。'][j], swipe(a, b)]);
  }
  const why = ['每两点只连一次。上面的点连了两条，另外两点还要连一条，共三条。', '直尺贴住上下两点，从上面的点画到下面的点就停。',
    '从上面的点向右下方斜着画，到右边的点就停。', '从右边的点直接画到下面的点，不绕到上面去。', '从上面的点出发能连两条。另外两个点之间再连一条，一共三条。'];
  return explain(i && i < 4 ? '小船上方的第 ' + i + ' 条线段' : '每两个点都要连，怎样查漏？', items, moves,
    why[i], i && i < 4 ? '每一对只连一次。' : '2 + 1 = 3（条）');
}

export const lines = { tilt, straight, boat, blocks, crossing, rectangle: measureSides,
  sides: (i: number) => sides(i, simple), count: (i: number) => sides(i, complex) };
