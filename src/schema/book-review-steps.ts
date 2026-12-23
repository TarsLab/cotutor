/**
 * 单元练习的跟学板书。手势和画面共用坐标，按每次落指揭示一组数量。
 * 等分与排卡在这里给一种演示，孩子自己的操作不从演示继承，也不以手势顺序判分。
 */
import { parseArithmetic } from './book-arithmetic.ts';
import { arithmeticSteps } from './book-arithmetic-steps.ts';
import { drag, num, product, quotient, story, swipe, tap, type Point } from './book-lesson-story.ts';
import { reviewCards, reviewParts, type ReviewQuestion } from './book-review.ts';

export type ReviewPicture = { kind: 'review'; task: ReviewQuestion['task']; index: number };
const lesson = (task: ReviewPicture['task'], index: number, title: string) => story(title, { kind: 'review', task, index });
const numbers = (length: number) => Array.from({ length }, (_, i) => num(i + 1));

export const arrayPoint = (row: number, col: number): Point => [112 + 44 * col, 30 + 40 * row];
export const factLines = [product(6, 8), product(8, 6), quotient(48, 6), quotient(48, 8)];
function facts(i: number) {
  const { frames, add, show } = lesson('facts', i, ['横着数', '竖着数', '知道每行几个，求行数', '知道行数，求每行几个'][i]);
  const vertical = i === 1 || i === 3;
  const row = swipe(arrayPoint(0, 0), arrayPoint(0, 5)), col = swipe(arrayPoint(0, 0), arrayPoint(7, 0));
  add('swipe', ['先看一行', '先看一列', '每 6 个一行', '平均排成 8 行'][i],
    ['数一数，第一行有几个。', '换个方向，数一数第一列。', '四十八个圆片，每六个圈成一行。', '这回知道四十八个圆片平均排成八行。'][i],
    vertical ? col : row);
  if (i < 2) frames[0].counts = numbers(vertical ? 8 : 6);
  add('group', ['这样的 6 个有几行', '这样的 8 个有几列', '数一数有几行', '看一行中有几个'][i],
    ['每行六个，往下数有几行。', '每列八个，往右数有几列。', '每次数一整行。', '沿着第一行数一数。'][i],
    vertical ? row : col);
  frames[1].counts = numbers(vertical ? 6 : 8);
  show(['8 个 6', '6 个 8', '商是行数', '商是每行的个数'][i], [
    '八行，每行六个。六乘八等于四十八，一共四十八个圆片。',
    '六列，每列八个。八乘六也等于四十八，圆片的总数没变。',
    '四十八除以六等于八，排成了八行。',
    '四十八除以八等于六，每行六个。同一个四十八，能写出两道乘法和两道除法。',
  ][i], factLines[i]);
  return frames;
}

export const discX = (group: number) => 66 + group * 80;
function discs(i: number) {
  const { frames, add, show } = lesson('discs', i, ['从一种颜色看起', '比较相邻的两组', '先让每组一样多', '补回多出来的一个'][i]);
  if (i < 2) {
    const name = i ? '绿色' : '橙色', x = discX(i);
    add('swipe', '从上往下看' + name + '这一组', '看这组' + name + '圆片，每层有几个。', swipe([x, 90], [x, 218]));
    frames[0].counts = ['一个', '两个', '两个'];
    show(i ? '这组也有 5 个' : '这组有 5 个', i ? '一加二加二，也是五个。' : '一加二加二，这组有五个。', '1 + 2 + 2 = 5');
  } else if (i === 2) {
    add('move', '最右边多了一个', '最右边这组有六个。把最右边的一个先放到旁边。', drag([746, 218], [746, 292]));
    add('group', '每组 5 个', '现在每组都是五个，数一数有几组。', swipe([discX(0), 145], [discX(8), 145]));
    frames[1].counts = numbers(9);
    show('9 组，每组 5 个', '五乘九等于四十五。还有一个圆片在外面。', product(5, 9));
  } else {
    add('move', '别漏掉单独的一个', '九组五个，已经数了四十五个。再加上刚才留下的一个。', drag([746, 292], [746, 218]));
    show('先乘，再加', '五乘九再加一，一共四十六个。', '5 × 9 + 1 = 46（个）', '答：一共有 46 个圆片。');
  }
  return frames;
}

// 每小段 110，正中竖线分成两个正方形。每张板书都从一张未分的纸开始。
export const cutPoint = (x: number, y: number): Point => [68 + 110 * x, 60 + 110 * y];
export const cutLines = (parts: number): [Point, Point][] => {
  const lines = (parts === 2 ? [2] : [1, 2, 3]).map((x): [Point, Point] => [cutPoint(x, 0), cutPoint(x, 2)]);
  if (parts === 8) lines.push([cutPoint(0, 1), cutPoint(4, 1)]);
  return lines;
};
function partition(i: number) {
  const parts = reviewParts[i];
  const { frames, add, show } = lesson('partition', i, '平均分成 ' + parts + ' 个');
  cutLines(parts).forEach(([from, to], j) => {
    if (parts === 2) add('move', '对准上下两边的中点', '上下两边各有四小段，连起正中间的两个点。', drag(from, to));
    else if (j === 3) add('move', '把每一列再平分', '四列，每列再从中间分成两个。', drag(from, to));
    else add('move', '每列宽一小段', ['从左边数一小段，连到正下方。', '往右一小段，再画一条。', '再画一条，就分成了四列。'][j], drag(from, to));
  });
  show(['每份宽 2 段，高 2 段', '每份宽 1 段，高 2 段', '每份宽 1 段，高 1 段'][i], [
    '两个一样大的正方形。也可以横着平分成两个长方形。',
    '四个一样大的长方形。也可以在正中画个十字，分成一样大的四份。',
    '四列，每列两个。正好八个一样大的小正方形。',
  ][i], ['2 个相同的正方形', '4 个相同的长方形', '8 个相同的正方形'][i]);
  return frames;
}

export const cardX = (index: number) => 64 + index * 112;
export const cardValues = reviewCards.map(expression => parseArithmetic(expression)!.result);
export const cardOrder = reviewCards.map((_, i) => i).sort((a, b) => cardValues[a] - cardValues[b]);
function order(i: number) {
  const rank = i - reviewCards.length;
  const { frames, add, show } = lesson('order', i, rank < 0 ? '先算第 ' + (i + 1) + ' 张卡' : '从小到大，第 ' + (rank + 1) + ' 位');
  if (rank < 0) {
    const [, idea, result] = arithmeticSteps(reviewCards[i], i);
    add('fact', idea.caption, idea.speech, tap(cardX(i), 60));
    show(result.caption, result.speech, ...result.demo!);
  } else {
    const id = cardOrder[rank], value = cardValues[id];
    const relation = ['先找最小的得数', '比 6 大一点', '剩下的唯一一个一位数', '两位数先看十位', '十位是 2', '只剩最后两张', '检查每一对相邻的得数'][rank];
    add('move', relation, [
      '先看得数是一位数的卡，六最小。把整张卡移到第一位。', '比六大，最接近六的是七。', '九还是一位数，放在两位数前面。',
      '看两位数的十位，十八只有一个十。', '二十四有两个十，排在十八后面。', '四十九的十位比七十二小，先放四十九。', '七十二最大，放在最后。',
    ][rank], drag([cardX(id), 60], [cardX(rank), 247]));
    show('第 ' + (rank + 1) + ' 位的得数是 ' + value, rank === 6 ? '从左往右，六、七、九、十八、二十四、四十九、七十二，得数越来越大。' :
      '得数是' + num(value) + '。横线上放的是算式。', ...arithmeticSteps(reviewCards[id], id).at(-1)!.demo!);
  }
  return frames;
}

function books(i: number) {
  const { frames, add, show } = lesson('books', i, i ? '再看每个人分几本' : '先看每组分几本');
  if (!i) {
    add('group', '24 本书平均分给 3 组', '看清分给谁，先把二十四本书平均分给三个小组。', swipe([172, 157], [628, 157]));
    add('count', '只看一个小组', '每组分到的本数一样，数一组就好。', tap(172, 157));
    show('三八二十四', '二十四除以三等于八，每组分得八本。', '24 ÷ 3 = 8（本）', '答：每组分得 8 本。');
  } else {
    add('group', '1 个小组有 4 人', '只分这一组的八本书，组里有四个人。', swipe([160, 157], [640, 157]));
    add('count', '每人分到的一样多', '看一个人的那一份。', tap(160, 157));
    show('4 人合起来正好 8 本', '八除以四等于二，每人分两本。四个人合起来正好八本。', '8 ÷ 4 = 2（本）', '答：每人分得 2 本。');
  }
  return frames;
}

export const corner = (bottom: number, back: number, right: number): Point => [100 + 96 * back + 182 * right, 123 + 166 * bottom - 78 * back];
function frame(i: number) {
  const { frames, add, show } = lesson('frame', i, ['先数上面的连接头', '再数下面的连接头', '40 个连接头可以搭几个框架'][i]);
  if (i < 2) {
    add('swipe', '先看前面两个角', '看' + (i ? '下面' : '上面') + '这一圈，先数前面的两个连接头。', swipe(corner(i, 0, 0), corner(i, 0, 1)));
    add('swipe', '后面还有两个角', '后面也有两个连接头，每个角只数一次。', swipe(corner(i, 1, 0), corner(i, 1, 1)));
    if (!i) show('数的是角上的连接头', '上面一共四个连接头。', '2 + 2 = 4（个）');
    else show('一个框架需要 8 个连接头', '上面四个，下面四个，合起来八个连接头。', '4 + 4 = 8（个）');
  } else {
    add('group', '每 8 个搭一个框架', '小棒够用。四十个连接头，每八个分成一组。', swipe([496, 45], [727, 45]));
    add('count', '数一数能分几组', '一组就能搭一个框架。', swipe([496, 45], [496, 289]));
    frames[1].counts = numbers(5);
    show('五八四十', '四十除以八等于五，可以搭五个框架。', '40 ÷ 8 = 5（个）', '答：能搭 5 个框架。');
  }
  return frames;
}

function cube(i: number) {
  const { frames, add, show } = lesson('cube', i, ['先想清楚，要问什么', '六个面一共有多少个小正方形', '换一个问题，买两个魔方多少钱'][i]);
  if (i === 0) {
    add('group', '要数小正方形', '先找有关的两个数。', swipe([452, 68], [452, 168]));
    show('只用和问题有关的条件', '每面九个，一共有六个面。数小正方形，用不到价钱。', '6 个面，每面 9 个。');
  } else if (i === 1) {
    add('move', '还有 3 个面看不见', '看得见三个面，背后还有三个面。把它们都展开。', drag([209, 170], [553, 170]));
    add('group', '每面 9 个', '每面九个，六个面就是六个九。', swipe([452, 89], [704, 89]));
    show('六九五十四', '九乘六等于五十四。六个面一共有五十四个小正方形。', '9 × 6 = 54（个）', '答：一共有 54 个小正方形。');
  } else {
    add('fact', '每个魔方 7 元', '只知道单价，还要说明买几个。', tap(583, 170));
    add('move', '我给问题添个条件，买 2 个', '比如买两个魔方。再拿一个来。', drag([209, 170], [583, 170]));
    show('两个 7 元', '七乘二等于十四，买两个魔方要十四元。你也能提出别的问题。', '7 × 2 = 14（元）', '答：一共要 14 元。');
  }
  return frames;
}

function reverse(i: number) {
  const { frames, add, show } = lesson('reverse', i, ['先还原小明看到的数', '换回原来的被除数', '重新求商'][i]);
  if (!i) {
    add('move', '小明看到的数除以 6 得 4', '从商四和除数六倒着想，把它们乘起来。', drag([625, 165], [460, 165]));
    show('24 是小明看成的数', '六乘四等于二十四。小明看到的是二十四。', product(6, 4));
  } else if (i === 1) {
    add('move', '把十位和个位换回来', '小明把这两个数字看颠倒了，把二和四换回来。', drag([165, 165], [274, 165]));
    show('十位是 4，个位是 2', '四个十和两个一，原来的被除数是四十二。', product(6, 4), '答：被除数是 42。');
  } else {
    add('group', '用原来的 42 除以 6', '除数还是六，用原来的四十二去除以六。', swipe([224, 165], [460, 165]));
    show('六七四十二', '四十二除以六等于七。再用六乘七，就能算回四十二。', quotient(42, 6), '答：正确的商是 7。');
  }
  return frames;
}

function balls(i: number) {
  const { frames, add, show } = lesson('balls', i, ['读懂第一行的等号', '8 个足球的钱可买几个皮球', '再读第二行的等号', '这笔钱可买几个篮球'][i]);
  if (i === 0 || i === 2) {
    const n = i ? 4 : 3, name = i ? '篮球' : '足球';
    add('count', '两边价钱一样', '买一个' + name + '的钱，可以买几个皮球。', swipe([389, 169], [389 + (n - 1) * 98, 169]));
    frames[0].counts = numbers(n);
    show('这里的 ' + n + ' 数的是皮球', '一个' + name + '的钱可以买' + num(n) + '个皮球。', '1 个' + name + '的钱能买 ' + n + ' 个皮球。');
  } else if (i === 1) {
    add('group', '一个足球换一组皮球', '每个足球的钱可以买三个皮球。', swipe([92, 136], [92, 262]));
    add('count', '一共有 8 组', '八个足球就换成八组。', swipe([92, 64], [708, 64]));
    show('8 组，每组 3 个', '三乘八等于二十四，这笔钱可以买二十四个皮球。', '3 × 8 = 24（个）', '答：可买 24 个皮球。');
  } else {
    add('group', '每 4 个皮球的钱买 1 个篮球', '还是这二十四个皮球的钱，每四个圈成一组。', swipe([52, 40], [316, 40]));
    add('count', '数一数有几组', '每组的钱正好买一个篮球。', swipe([52, 40], [52, 300]));
    frames[1].counts = numbers(6);
    show('24 里面有 6 个 4', '二十四除以四等于六。同一笔钱，能买六个篮球。', '24 ÷ 4 = 6（个）', '答：可买 6 个篮球。');
  }
  return frames;
}

function reflection(i: number) {
  const { frames, add, show } = lesson('reflection', i, ['回想自己学会了什么', '一句口诀，两种用法', '用购物的例子讲清思路'][i]);
  if (!i) {
    add('fact', '挑一件自己想说的事', '想起一道以前让你犯难的题，试着说给老师听。', tap(400, 168));
    show('也可以说说还想弄明白的事', '可以说，我以前不会，现在会了。也可以说，我还想知道。', '我想说的是……');
  } else if (i === 1) {
    add('move', '想一句熟悉的口诀', '比如三八二十四，把乘法的积放到除号前面。', drag([487, 90], [313, 246]));
    show('用乘法口诀也能求商', '三乘八等于二十四。二十四除以三就等于八。', product(3, 8), quotient(24, 3));
  } else {
    add('move', '同一笔钱，先换成皮球', '回想买球的题。先算出能买几个皮球。', drag([145, 168], [400, 168]));
    add('move', '再用皮球换篮球', '知道能买几个皮球，就能换算出几个篮球。', drag([400, 168], [655, 168]));
    show('换成同一种球就能比了', '我学会了先换成同一种球，再比价钱。你也可以说说自己的发现。', '我会用数学解决购物问题。');
  }
  return frames;
}

export function reviewSteps(plan: ReviewQuestion, index: number) {
  return { facts, discs, partition, order, books, frame, cube, reverse, balls, reflection }[plan.task](index);
}
