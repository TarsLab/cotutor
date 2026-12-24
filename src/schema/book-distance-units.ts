/**
 * 米和厘米的换算与选择。把米尺分成十段，在同一条尺上比较；
 * 一米剪绳和铁丝还原从相同的分段动作出发，明确每次取的是哪一部分。
 */
import { after, counts, explain, label, line, num, piece, range, red, ruler, swipe, tap, teal,
  type Article, type Item, type Move, type Point } from './book-distance-board.ts';
import { distanceQuestions, unitItems } from './book-distance-material.ts';
import { scales } from './book-distance-scales.ts';
import { observe } from './book-distance-observe.ts';

const a: Point = [90, 155], b: Point = [710, 155];
const tens = range(10).map(j => j === 9 ? '一百' : num((j + 1) * 10));
function metreScale(): Item[] {
  return [ruler(a, 6.2, 100, 'metre'), label(400, 291, '厘米'), ...range(10).map(j =>
    piece('纸条', 90 + 62 * j, 101, 62, 54, 0, j % 2 ? '#ffd180' : '#9edac7'))];
}
function meter(i: number) {
  if (i === 2) return explain('一米到你身上哪里？', [piece('小朋友', 247, 29, 144, 271), line([157, 300], [607, 300]), line([470, 300], [470, 94], red), label(553, 199, '1 米')],
    [['米尺竖起来，零对地面。', swipe([470, 300], [470, 94])]],
    '用自己的米尺比一比。每个人的身高不同，一米到身体的部位也可能不同。', '用手指出一米高的地方。');
  if (i <= 1) return explain(i ? '怎样用手比出一米？' : '米尺上哪一段是一米？',
    [ruler(a, 62, 10, 'blank'), piece('食指', 54, 28, 72, 127), piece('食指', 674, 28, 72, 127), label(710, 291, '1 米')],
    i ? [['一手放在这头。', tap(...a)], ['另一手放在哪里？', tap(...b)]] : [['从零开始找一米。', swipe(a, b)]],
    i ? '两手分别放在这一米的两端。挪开米尺，保持两手的距离。' : '从零刻度到一米的刻度，就是一米。拿真米尺比一比。', '用真米尺核对。');
  return explain(i === 3 ? '一米里有几段 10 厘米？' : '一米等于多少厘米？', metreScale(),
    [[i === 3 ? '从零开始，每十厘米数一段。' : '每次加十厘米。', swipe(a, b), i === 3 ? counts(10) : tens]],
    '一米里有十段十厘米。十个十是一百，一米等于一百厘米。', i === 3 ? '10 段，每段 10 厘米。' : '1 米 = 100 厘米', '每一段同样长');
}

function bench(i: number) {
  const vertical = i === 2 || !i;
  const scene: Item[] = vertical ? [line([127, 288], [636, 288]), line([510, 288], [510, 45], red), label(591, 157, '1 米')] :
    [line([101, 254], [409, 254], red), label(253, 305, '1 米')];
  if (i) scene.push(i === 1 ? piece('绳子', 101, 96, 583, 85) : i === 2 ? piece('猫', 224, 148, 193, 140) : piece('长椅', 101, 23, 531, 206));
  const move = vertical ? swipe([510, 288], [510, 45]) : swipe([101, 254], [409, 254]);
  return explain(['比高和比长，米尺怎样摆？', '常用的跳绳拉直后呢？', '猫蹲着能到一米吗？', '几个人坐的长椅呢？'][i], scene, [[vertical ? '从地面往上比。' : '拉直，沿着长边比。', move]],
    ['比高时竖着放，从地面往上。比长时顺着要量的边放。', '常用的跳绳要从脚下甩过头顶，拉直后通常比一米长。',
      '平常的猫蹲着，从地面到头顶比一米矮。', '能让几个人并排坐的长椅，椅面通常比一米长。'][i],
    ['比高竖着放。', '比 1 米长。', '比 1 米矮。', '比 1 米长。'][i], '拿一米作比较');
}

function compare(i: number) {
  if (!i) return explain('10 米和 10 厘米，哪边大？', [ruler(a, 6.2, 100, 'metre'),
    label(400, 72, '1 米'), label(400, 292, '厘米'), line(a, b, teal), line([90, 117], [152, 117], red, 9)],
    [['先在米尺上量出十厘米。', swipe(a, [152, 155])], ['再看看整整一米。', swipe(a, b)]],
    '十厘米连一米都不到，十米有十个一米。十米大于十厘米，大口朝左。', '10 米 ＞ 10 厘米', '先比一米和十厘米');
  const n = i === 1 ? 100 : 80;
  return explain(n + ' 厘米和 1 米怎样比？', [...metreScale(), label(400, 68, '1 米')],
    [['先在一米上找到这段。', swipe(a, [90 + n * 6.2, 155]), tens.slice(0, n / 10)]],
    i === 1 ? '一百厘米正好是一米，填等号。' : '一米是一百厘米，八十厘米比一米短，大口朝右。',
    i === 1 ? '100 厘米 = 1 米' : '80 厘米 ＜ 1 米', '先换成相同的单位');
}

function cut(i: number) {
  if (!i) return explain('一米的绳子，换成厘米', metreScale(), [['从零开始每次加十。', swipe(a, b), tens]],
    '一米是一百厘米。这样就和剪去的三十厘米用同一个单位了。', '1 米 = 100 厘米', '先换单位');
  const items: Item[] = [label(400, 66, '1 米'), label(400, 290, '每段 10 厘米')];
  range(10).forEach(j => items.push(piece('绳子', 90 + j * 62, 107, 62, 99), line([90 + j * 62, 147], [90 + j * 62, 191], red, 3)));
  items.push(after(1, line([276, 108], [276, 192], red, 6, true)));
  const moves: Move[] = [['剪去三十厘米，占几段？', swipe(a, [276, 155]), counts(3)]];
  if (i === 2) moves.push(['只数剩下的一段。', swipe([276, 155], b), tens.slice(0, 7)]);
  return explain(i === 1 ? '剪去的是几段？' : '剪去 30 厘米，还剩多长？', items, moves,
    i === 1 ? '三十厘米里有三个十厘米，剪去三段。' : '一百减三十，还剩七十厘米。七十加三十正好一百厘米。', i === 1 ? '剪去 3 段。' : '100 − 30 = 70（厘米）', '一米有十段十厘米');
}

function half(i: number) {
  const items: Item[] = [label(226, 66, '第一次用去'), label(475, 66, '第二次', 28), label(633, 66, '剩下', 28), label(633, 263, '3 米')];
  for (const [x, w, c] of [[92, 309, '#94bbdf'], [401, 154, '#f2b874'], [555, 154, '#6ebda5']] as const) {
    items.push(line([x, 155], [x + w, 155], c, 21), line([x, 125], [x, 190]));
  }
  items.push(line([709, 125], [709, 190]));
  const moves: Move[] = !i ? [['先把整根分成两半。', tap(401, 155)], ['再看剩下的这一半。', swipe([401, 155], [709, 155])]]
    : [['从最后剩下的三米找回另一半。', swipe([709, 155], [401, 155])]];
  if (i) items.push(after(1, label(475, 263, '3 米')));
  if (i === 2) {
    moves.push(['第一次用掉的和留下的一样长。', swipe([401, 155], [92, 155])]);
    items.push(after(2, label(236, 263, '6 米')));
  }
  return explain(['第二次分的是哪一段？', '第一次用完还剩几米？', '铁丝原来有多长？'][i], items, moves,
    ['第一次留下的一半，才是第二次拿来分的。这两次分的长度不一样。', '第二次剩三米，接回同样长的三米。三加三是六米。',
      '三加三得六米。这是第一次剩的一半。六加六是十二米。十二的一半是六，六的一半正好是三。'][i],
    ['只分剩下的一半。', '3 + 3 = 6（米）', '6 + 6 = 12（米）'][i], i ? '从剩下的往回想' : '分清两个一半');
}

function tools(i: number) {
  const choices = distanceQuestions.tools!;
  const names = ['软尺', '卷尺', '皮尺', '测量轮'] as const;
  const items: Item[] = [];
  names.forEach((name, j) => {
    const x = 103 + j * 198;
    items.push(piece(name, x - 79, 62, 158, 158), label(x, 286, name, 31));
  });
  return explain(i ? choices[i - 1].ask : '这几件工具有什么不同？', items,
    [[i ? '找找符合这种用法的工具。' : '看一看哪些能弯，哪些能滚。', i ? tap(103 + (i - 1) * 198, 132) : swipe([103, 132], [697, 132])]],
    ['有的尺能弯，有的能拉得很长，还有的工具能在地上滚。', '软尺可以弯，沿圆桌边绕一圈。', '卷尺能从盒子里拉出一段，量完还能收回去。',
      '皮尺能展开很长，量操场长边少挪几次。', '让测量轮沿着要量的路滚，拐弯也要跟着路转。'][i],
    i ? names[i - 1] : '选工具要看量什么。');
}

function pole(i: number) {
  const items: Item[] = [piece('旗杆', 552, 22, 170, 287)];
  // 一拃和铅笔要放大看。分开两个画面，旗杆旁始终保留同一比例的小朋友。
  if (i !== 3) items.push(line([480, 27], [480, 312], '#91a6b2', 2, true), piece('小朋友', 513, 280, 17, 29));
  const moves: Move[] = [];
  if (i <= 1 || i === 5) {
    items.push(piece(i === 5 ? '铅笔' : '一拃', 88, i === 5 ? 137 : 41, i === 5 ? 385 : 309, i === 5 ? 45 : 167),
      line([88, 222], [397, 222]), label(243, 279, '13 厘米'));
    moves.push(['找一样熟悉的东西比一比。', swipe([88, 222], [397, 222])]);
  } else if (i === 3) {
    items.push(label(221, 155, '一个小朋友的身高', 30), label(221, 201, '算一份', 30));
    const gap = 287 / 10;
    for (const j of range(11)) {
      const y = 309 - j * gap;
      items.push(line([396, y], [491, y], teal, 3));
      if (j < 10) items.push(piece('小朋友', 411, y - gap, 17, gap));
    }
    moves.push(['把小朋友的身高当一份。', swipe([462, 309], [462, 22]), counts(10)]);
  } else {
    items.push(piece('小朋友', 183, 78, 104, 231), line([340, 286], [340, 309], red, 10), label(383, 245, '13 厘米', 28));
    moves.push(['从脚底看到头顶。', swipe([148, 309], [148, 78])]);
  }
  if (i !== 2) moves.push(['再看看旗杆有多高。', swipe([552, 309], [552, 22])]);
  const why = ['图中小朋友的一拃大约十三厘米，旗杆比这一拃高得多。十三米更合理。', '每个人的一拃不一样长。旗杆比图中孩子的一拃高得多，选十三米。',
    '小朋友身高一米多，十三厘米还不到一米，小朋友高得多。', '女孩身高一米多，旗杆大约有十份这么高，估计十三米说得通。', '十三厘米比我的身高短得多，学校旗杆却比我高得多。所以选十三米。', '新铅笔就可能比十三厘米长，旗杆更高，十三米合适。'];
  return explain(i === 2 ? '13 厘米和小学生的身高比' : '旗杆高 13 厘米还是 13 米？', items, moves, why[i],
    i === 2 ? '小学生更高。' : '13 米更合理。', '实际有多高要量过才知道');
}

type UnitTask = keyof typeof unitItems;
type Comparison = [Article, number, number, boolean, string, string];
const examples: Record<UnitTask, Comparison[]> = {
  units: [
    ['课桌', 365, 208, false, '想想一张课桌能有六十米长吗？', '六十厘米比一米短，跟一张课桌的长差不多。'],
    ['篮球场', 456, 218, false, '走一大步，能跨过篮球场吗？', '二十八厘米连一大步都不到。篮球场要跑好多步，长二十八米。'],
    ['爪印', 175, 177, true, '用小直尺比一比。', '爪印只有一点大，三厘米合理。'],
  ],
  objects: [
    ['水瓶', 102, 269, true, '从瓶底看到瓶口。', '二十五厘米比二十厘米的尺长五厘米，跟水瓶的高度差不多。'],
    ['书厚', 390, 43, true, '从封面摸到封底。', '看厚度。一本书约一指宽，一厘米合适。'],
    ['大象', 358, 240, true, '把三厘米在尺上比出来。', '三厘米只有手指的一小段长。大象比人还高，高约三米。'],
    ['操场', 493, 184, false, '操场从这头到那头有多远？', '五十厘米只有半米。操场两头相隔很远，五十米合适。'],
  ],
  chooseUnit: [
    ['课本', 346, 240, false, '拿三十厘米的尺作比较。', '数学书比三十厘米的尺短一点，长约二十六厘米。'],
    ['灯管', 490, 43, false, '五十米长，能放进教室吗？', '五十米太长了。五十厘米是半米，跟灯管差不多。'],
    ['教室', 387, 245, true, '从地面看到房顶。', '三厘米才几指宽，房间高约三米。'],
    ['书厚', 362, 98, true, '合上字典，比比厚的这一段。', '六米比一层楼还高。字典厚约六厘米。'],
    ['大树', 196, 272, true, '八厘米和大树比起来呢？', '八厘米比新铅笔还短，大树高约八米。'],
    ['教室', 476, 194, false, '想象从教室前面走到后面。', '十厘米还不到一本书长。教室长约十米。'],
  ],
};
function choose(task: UnitTask, i: number) {
  if (!i) return explain('填单位前先想什么？', [line([102, 93], [222, 93], red), line([102, 223], [702, 223], teal),
    label(360, 103, '20 厘米'), label(398, 290, '1 米')], [['想想量的是什么。', tap(145, 93)], ['要从哪里量到哪里？', swipe([102, 223], [702, 223])]],
    '先想量的是什么，用尺子比画一下。把数和单位连起来读，看看和实物像不像。', '较短常用厘米，较长常用米。');
  const j = task === 'units' && i === 4 ? 0 : i - 1;
  const [name, w, h, vertical, ask, why] = examples[task][j];
  const x = (800 - w) / 2, y = (340 - h) / 2;
  const move = vertical ? swipe([x + w + 34, y + h], [x + w + 34, y]) : swipe([x, y + h + 17], [x + w, y + h + 17]);
  const word = ['篮球场', '大象', '操场', '教室', '大树'].includes(name) ? '米' : '厘米';
  return explain(unitItems[task][j] + '（　）', [piece(name, x, y, w, h)], [[ask, move]], why, '填“' + word + '”。', '连起来读一读');
}

function recall(i: number) {
  if (i === 1) return meter(4);
  if (i === 2 || i === 3) return scales.reviewCrayon(i);
  if (!i) return explain('回想自己量过的物品', [piece('蜡笔', 83, 121, 215, 54), piece('教室', 408, 51, 313, 203)],
    [['想想两件物品分别用什么单位。', swipe([121, 200], [654, 200])]],
    '比如我量蜡笔会用厘米，量教室会用米。两种都是长度单位。', '说说你是怎样量的。');
  return explain('用小图介绍自己的收获', [ruler([100, 164], 148, 4), label(400, 299, '图尺示意')],
    [['例如画一段一厘米。', swipe([100, 164], [248, 164])]], '我在纸上用直尺画一条一厘米的线段，点出两端，标上一厘米。', '在纸上用真尺试一试。');
}

function organize(i: number) {
  if (i === 1) return meter(4);
  if (i === 3 || i === 4) return scales.draw(i === 3 ? 3 : 0);
  if (i === 5) return explain('怎样介绍自己的知识图？', [label(190, 142, '画线段'), label(610, 142, '量线段'), line([190, 182], [610, 182])],
    [['找两件有联系的事。', swipe([190, 182], [610, 182])]],
    '比如先画一条线段，再用尺子量一量，检查长度。', '画完再量。');
  return explain('读小丽的知识图', [label(207, 261, '厘米'), label(590, 261, '米'), label(207, 71, '较短的物体'), label(590, 71, '较长的物体'),
    line([207, 204], [207, 97]), line([590, 204], [590, 97])],
    [['顺着厘米这条线往上看。', swipe([207, 204], [207, 97])], ['米通常用来量什么？', swipe([590, 204], [590, 97])]],
    i === 2 ? '橡皮短，我选厘米。教室长，我选米。' : '量一支铅笔的长，常用厘米。量比较长的物体，常用米。', '说出自己的例子。');
}

function reflection(i: number) {
  if (i === 1) return observe.spans(7);
  if (i === 2) return meter(1);
  return explain('这一单元，你最想教给别人什么？', [piece('课本', 116, 48, 219, 236), piece('铅笔', 405, 165, 271, 38, -16)],
    [['先想起自己动手量的一次经历。', tap(220, 157)]],
    '可以画一次用尺的经过，也可以说一件量的时候才发现的事。', '写一写，画一画。');
}

export const units = { meter, bench, compare, cut, tools, pole, recall, organize, half, reflection,
  units: (i: number) => choose('units', i), objects: (i: number) => choose('objects', i),
  chooseUnit: (i: number) => choose('chooseUnit', i) };
