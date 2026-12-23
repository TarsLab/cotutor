/**
 * 复习与关联的逐问跟学。相邻板书沿用同一组对象，只改变所求的量、看的方向或分类标准。
 * 按动作安排讲词和计数，末帧的示范只用于回看。乘法表里的除法示例只记实际展示的三式。
 */
import { productPairs, type ConnectionPlan } from './book-connections.ts';
import { drag, multiplicationFact, num, product, quotient, story, swipe, tap, type Action, type Point } from './book-lesson-story.ts';
import type { PagePart } from './book-squares.ts';

type Topic = ConnectionPlan['task'];
export type ConnectionPicture = { kind: 'connections'; task: Topic; index: number };
const series = (length: number, unit = 1) => Array.from({ length }, (_, i) => num((i + 1) * unit));
function board(task: Topic, index: number, title: string) {
  const { frames, add, show } = story(title, { kind: 'connections', task, index });
  function act(action: Action, caption: string, speech: string, counts?: string[]) {
    add(action.gesture === 'tap' ? 'fact' : action.gesture === 'drag' ? 'move' : counts ? 'count' : 'swipe', caption, speech, action);
    if (counts) frames.at(-1)!.counts = counts;
  }
  return { frames, act, show };
}

export const nodeAt = (id: number): Point => [105 + id % 2 * 590, id < 2 ? 57 : 279];
function network(i: number) {
  const { frames, act, show } = board('network', i, [
    '把学过的运算画在一起', '从加法走到减法', '盖住一个加数', '换一个数盖住', '两个加数一样多吗',
    '从连加走到乘法', '从一叠彩纸拿走一些', '每次拿走同样多', '从乘法走到除法',
  ][i]);
  if (i === 0) {
    act(swipe(nodeAt(0), nodeAt(1)), '先放上加法和减法', '先把熟悉的加法和减法放在上面。');
    act(swipe(nodeAt(2), nodeAt(3)), '下面添上两种新运算', '下面添上新学的乘法和除法。');
    show('四种运算都到齐了', '接下来，用算式把有联系的运算连起来。', '加、减、乘、除');
  } else if (i === 1) {
    act(drag(nodeAt(0), nodeAt(1)), '用 3、4、7 连起来', '三加四得七。从七里面拿走四，就能找回三。');
    show('从和里减去一个加数', '这两道算式用的是同样的三个数。', '3 + 4 = 7', '7 − 4 = 3');
  } else if (i === 2 || i === 3) {
    const hide = i === 2;
    act(tap(hide ? 612 : 312, 191), '盖住 ' + (hide ? 28 : 67), '六十七加二十八等于九十五。这次盖住' + (hide ? '二十八。' : '六十七。'));
    act(swipe([647, 95], [153, 95]), '从 95 里减去看得见的数', '从和里减去还看得见的加数。');
    show('找回被盖住的加数', hide ? '九十五减六十七等于二十八。' : '九十五减二十八等于六十七。两个加数都找回来了。',
      '67 + 28 = 95', hide ? '95 − 67 = 28' : '95 − 28 = 67');
  } else if (i === 4) {
    act(swipe([260, 166], [539, 166]), '把两个加数比一比', '二十八加三十七，第二个加数比第一个大。');
    show('加数不同，不能直接写成两个 28', '二十八加三十七等于六十五。两个二十八加起来只有五十六。', '28 + 37 = 65', '28 + 28 = 56');
  } else if (i === 5) {
    act(swipe([245, 166], [555, 166]), '一组有 2 个，数一数有几组', '这里每次都加二。', ['一个二', '两个二', '三个二']);
    act(drag(nodeAt(0), nodeAt(2)), '相同的加数可以用乘法表示', '把三个二相加写成一道乘法。');
    show('每次加 2，加了 3 个 2', '二乘三等于六。二是每份的个数，三是份数。', '2 + 2 + 2 = 6', product(2, 3));
  } else if (i === 6) {
    act(drag([520, 170], [520, 276]), '从 31 张里拿走 19 张', '原来有三十一张彩纸，用了十九张。把用掉的拿走。');
    show('剩下的张数用减法求', '三十一减十九，还剩十二张。', '31 − 19 = 12（张）');
  } else if (i === 7) {
    act(swipe([245, 166], [555, 166]), '每次减 2，减到 0', '从六开始，每次拿走两个。', ['剩四个', '剩两个', '正好拿完']);
    act(drag(nodeAt(1), nodeAt(3)), '减了几次，就有几个 2', '三个二正好减完，用除法表示。');
    show('商是拿走的次数', '六除以二等于三。每次拿两个，正好拿三次。', '6 − 2 − 2 − 2 = 0', quotient(6, 2));
  } else {
    act(drag(nodeAt(2), nodeAt(3)), '把积和一个乘数送到除法里', '六乘九等于五十四。知道积和一个乘数，就能找回另一个乘数。');
    show('用除法找回两个乘数', '五十四除以六得九，五十四除以九得六。', product(6, 9), quotient(54, 6), quotient(54, 9));
  }
  return frames;
}

export const dotAt = (r: number, c: number, cols = 3): Point => [213 + (c - (cols - 1) / 2) * 94, 106 + 128 * r];
function dots(i: number) {
  const { frames, act, show } = board('dots', i, [
    '从六个蓝点出发', '换个方向圈一圈', '一列就是一个 2', '一行就是一个 3',
    '每次拿走一列', '每次拿走一行', '一句口诀算四道题', '把六个点换成八个点',
  ][i]);
  const column = (c: number) => swipe(dotAt(0, c), dotAt(1, c));
  const row = (r: number, n = 3) => swipe(dotAt(r, 0, n), dotAt(r, n - 1, n));
  if (i === 0) {
    act(row(0), '先看上面一行', '看看这六个蓝点，先把上面一行圈在一起。', series(3));
    show('每行一样多', '每行三个，有两行。用同一幅图，能讲加、减、乘、除。', '两行，一共 6 个');
  } else if (i === 1) {
    act(column(0), '先竖着圈', '这一列有两个点。每两个圈在一起。');
    act(row(0), '再横着圈', '换个方向，每行三个，也能一样多。');
    show('分组变了，总数没变', '三列，每列两个。两行，每行三个。总数都是六个。', '3 个 2 和 2 个 3');
  } else if (i < 4) {
    const byCol = i === 2;
    act(byCol ? column(0) : row(0), '数出第一组', byCol ? '一列就是一份。' : '这次把一行当作一份。', series(byCol ? 2 : 3));
    act(byCol ? row(0) : column(0), '把同样多的几份合起来', '每次添一整份。', byCol ? ['一个二', '两个二', '三个二'] : ['一个三', '两个三']);
    show(byCol ? '3 个 2 相加' : '2 个 3 相加', byCol ? '三个二相加，二乘三得六。' : '两个三相加，三乘二得六。',
      byCol ? '2 + 2 + 2 = 6' : '3 + 3 = 6', byCol ? product(2, 3) : product(3, 2));
  } else if (i < 6) {
    const byCol = i === 4, times = byCol ? 3 : 2;
    for (let n = 0; n < times; n++) {
      const left = (times - n - 1) * (byCol ? 2 : 3);
      act(byCol ? column(n) : row(n), '第 ' + (n + 1) + ' 次', !n ? byCol ? '先拿走一列，两个点。' : '先拿走一行，三个点。'
        : left ? '还剩四个，再拿走一列。' : '最后一份也拿走。');
    }
    show('正好拿完，商是份数', byCol ? '每次拿两个，拿了三次。六除以二等于三。' : '每次拿三个，拿了两次。六除以三等于二。',
      byCol ? '6 − 2 − 2 − 2 = 0' : '6 − 3 − 3 = 0', quotient(6, byCol ? 2 : 3));
  } else if (i === 6) {
    act(row(0), '两行，每行 3 个', '二三得六。先用二、三、六写出两道乘法。');
    act(column(0), '把 6 分成同样多的几份', '再用同样的三个数，写两道除法。');
    show('二三得六', '六除以二得三，六除以三得二。一句口诀，四道算式。', product(2, 3), product(3, 2), quotient(6, 2), quotient(6, 3));
  } else {
    act(row(0, 4), '每行多添了一个点', '换成八个点，先数第一行。', series(4));
    act(row(1, 4), '还有一行 4 个', '再来一个四。把两行合起来，就有八个。');
    show('两个 4 是 8，8 里面有两个 4', '四乘二等于八。每次减四，两次减完。八除以四等于二。', product(4, 2), quotient(8, 4));
  }
  return frames;
}

export const priceAt = (i: number): Point => [208 + i * 192, 164];
function priceMap(i: number) {
  const { frames, act, show } = board('priceMap', i, [
    '把问号放在不同的地方', '问号在大括号上', '求一共花多少元',
    '问号在小格里', '求一个多少钱', '这回要数几个', '求一共能买几个',
  ][i]);
  const all = swipe(priceAt(0), priceAt(2));
  if (i === 0) {
    act(all, '一个物品画一个格', '每个五元，买三个。画三个一样大的格子。', series(3));
    act(drag([400, 270], [400, 42]), '把问号放到整段上面', '想知道一共多少钱，把问号放在三格上面。');
    show('先看问号，再决定怎么算', '问号的位置变了，要求的量也会变。', '每格 5 元，共 3 格');
  } else if (i <= 2) {
    act(all, '把 3 个 5 元合起来', i === 1 ? '大括号把三格连在一起。' : '把钱一格一格地合起来。',
      i === 1 ? ['一个五元', '两个五元', '三个五元'] : ['五元', '十元', '十五元']);
    if (i === 1) show('问号管着整段', '三格合起来是总价。求总价用乘法。', '单价 × 数量 = 总价');
    else show('买 3 个，一共花 15 元', '五乘三等于十五，一共花十五元。', '5 × 3 = 15（元）');
  } else if (i <= 4) {
    act(i === 3 ? tap(...priceAt(0)) : all, i === 3 ? '一格表示一个物品' : '总价 15 元，平均分成 3 份',
      i === 3 ? '这次已知总价十五元，问号在一格里面。' : '三个物品一样贵，把十五元平均分成三份。', i === 4 ? series(3) : undefined);
    if (i === 3) show('求每个物品的价钱', '知道总价和数量，求单价用除法。', '总价 ÷ 数量 = 单价');
    else show('一个物品 5 元', '十五除以三等于五，每个五元。', '15 ÷ 3 = 5（元）');
  } else {
    act(i === 5 ? tap(400, 285) : all, i === 5 ? '问号后面的单位是“个”' : '每 5 元画一格',
      i === 5 ? '一格五元。问号旁边写的是个，要数能买几个。' : '十五元里，每五元就能买一个。', i === 6 ? ['五元', '十元', '十五元'] : undefined);
    if (i === 5) show('求能买几个', '知道总价和单价，求数量也用除法。', '总价 ÷ 单价 = 数量');
    else show('15 元里面有 3 个 5 元', '十五除以五等于三。能买三个，得数的单位是个。', '15 ÷ 5 = 3（个）');
  }
  return frames;
}

export const deskAt = (r: number, c: number): Point => [76 + c * 79, 67 + r * 69];
function desks(i: number) {
  const { frames, act, show } = board('desks', i, [
    '一幅图，三种问法', '一排看作一份', '四排合在一起', '一共有多少张桌子',
    '换个条件求排数', '每五张圈成一排', '求能摆几排', '还可以求每排几张',
  ][i]);
  const row = swipe(deskAt(0, 0), deskAt(0, 4)), col = swipe(deskAt(0, 0), deskAt(3, 0));
  if (i === 0) {
    act(row, '先找到第一排', '先从横着的一排看起。', series(5));
    show('排排一样多', '每排都是五张。换个问题，算式也会变。', '每排 5 张');
  } else if (i <= 3) {
    act(i === 1 ? row : col, i === 1 ? '每份有几张' : '每次添一排', i === 1 ? '每排五张，就是每份有五张。' : '一排有五张，一起往下数。',
      i === 1 ? series(5) : i === 2 ? ['一排', '两排', '三排', '四排'] : series(4, 5));
    if (i === 1) show('每份一样多才能这样算', '知道每份数和份数，就能把它们相乘求总数。', '每份数 × 份数 = 总数');
    else if (i === 2) show('一共是 4 个 5', '四排就是四份，合起来是四个五。', '5 + 5 + 5 + 5');
    else show('求总张数用乘法', '五乘四等于二十，一共有二十张桌子。', '5 × 4 = 20（张）');
  } else if (i <= 6) {
    act(i === 6 ? col : row, i === 6 ? '数一数圈出了几排' : '20 张桌子，每 5 张一排',
      i === 4 ? '现在知道一共有二十张，每排放五张。' : i === 5 ? '用一个点代表一张桌子，每五个圈在一起。' : '一个圈代表一排。',
      i === 6 ? ['一排', '两排', '三排', '四排'] : series(5));
    if (i === 4) show('这次求份数', '总数里有几个五，就能摆几排。', '总数 ÷ 每份数 = 份数');
    else if (i === 5) show('一圈就是一排', '每圈五个，最后数有几个圈。', '20 张，每排 5 张');
    else show('20 里有 4 个 5', '二十除以五等于四，能摆四排。', '20 ÷ 5 = 4（排）');
  } else {
    act(col, '20 张桌子，平均摆成 4 排', '现在给了排数，把二十张平均摆成四排。', series(4));
    act(row, '数一排有几张', '每排一样多，数一排就好。', series(5));
    show('这次求每份数', '二十除以四等于五，每排五张。', '20 ÷ 4 = 5（张）');
  }
  return frames;
}

export const poles: Point[] = [[400, 42], [528, 170], [400, 298], [272, 170]];
export const tick = (cm: number) => 100 + cm * 150;

function compass(i: number) {
  const { frames, act, show } = board('compass', i, [
    '方向和测量，画两条线', '沿着指针找对面', '从东开始转一圈', '转一转方向图',
    '厘米和米', '画一条线段', '身体上的小尺子',
  ][i]);
  if (i === 0) {
    act(swipe([108, 170], [376, 80]), '认方向，画方向图', '读地图的时候要认方向。先添上方向图。');
    act(swipe([108, 170], [376, 260]), '量长短，选合适的尺子', '量长短的时候，要选长度单位。还能用尺子画线段。');
    show('把学过的本领连在一起', '把自己量过的东西也添进去，比如一支铅笔。', '认方向、量长短');
  } else if (i === 1) {
    act(swipe(poles[0], poles[2]), '从北走到对面', '从北穿过中心，正对着的方向是南。');
    act(swipe(poles[1], poles[3]), '再从东走到对面', '从东穿过中心，正对着的方向是西。');
    show('两组相对的方向', '记住一边，就能找出另一边。', '北和南相对', '东和西相对');
  } else if (i === 2) {
    for (const [n, name] of [...'南西北东'].entries()) {
      act(tap(...poles[(n + 2) % 4]), '从东出发，顺时针走', n ? n === 3 ? '又回到东。' : '接着是' + name + '。' : '从东开始，跟着钟表指针转，先到南。');
    }
    show('沿着圆圈回到起点', '东，南，西，北，转了一圈又回到东。', '东 → 南 → 西 → 北 → 东');
  } else if (i === 3) {
    act(drag(poles[0], poles[1]), '让北转到纸的右边', '把方向图顺时针转四分之一圈。看看北和南在哪里。');
    show('纸转了，相对的方向没变', '东和西还在彼此的对面，南和北也是。绕一圈的顺序也没变。', '东、西相对，南、北相对');
  } else if (i === 4) {
    act(tap(210, 159), '选铅笔的长度单位', '铅笔比较短，可以用厘米量。');
    act(tap(586, 159), '再给走廊选单位', '走廊长得多，用米量方便。');
    show('把米和厘米连起来', '一米等于一百厘米。', '1 米 = 100 厘米');
  } else if (i === 5) {
    act(swipe([tick(0), 105], [tick(3), 105]), '从零刻度起，沿着尺边画', '先点出一个端点，沿着尺边画直，再点出另一个端点。');
    show('线段是直的，有两个端点', '量线段时，一端对准零刻度，再读另一端对着的刻度。', '画直，标出两个端点');
  } else {
    act(swipe([112, 170], [688, 170]), '每一步尽量一样长', '没有尺子，也可以用脚步估一估。', ['一步', '两步', '三步', '四步', '五步']);
    show('记下大约走了几步', '量教室可以数步子。量课桌可以张开手，一拃一拃地量。', '步子越均匀，估得越准');
  }
  return frames;
}

export const library: Point = [185, 234], printer: Point = [386, 234];
export const north: Point = [709, 83];

function route(i: number) {
  const { frames, act, show } = board('route', i, [
    '读一读学校的示意图', '认准图上的北', '从图书馆找打印室',
    '两个端点对着哪里', '数一数有几段 1 厘米', '量教室的长',
  ][i]);
  if (i === 0) {
    act(tap(...library), '先找到熟悉的地方', '看学校示意图，先找到图书馆，再用方向说清别的房间在哪里。');
    show('先说从哪儿看', '把图书馆当作出发的地方。', '从图书馆出发');
  } else if (i === 1) {
    act(tap(...north), '找旁边写着“北”的箭头', '右上角的红三角指北。走廊里的箭头指疏散路线。');
    act(swipe([650, 83], [768, 83]), '上面是北，右面是东', '这张图上北下南，左西右东。');
    show('指北标志告诉我们方向', '读方向看指北标志，走廊里的箭头告诉我们往哪儿走。', '上北下南，左西右东');
  } else if (i === 2) {
    act(swipe(library, printer), '从图书馆往右找', '图书馆右边紧挨着打印室。这张图的右面是东。');
    show('说清谁在谁的哪一面', '打印室在图书馆的东面。反过来说，图书馆在打印室的西面。', '打印室在图书馆的东面');
  } else if (i === 3) {
    for (const end of [0, 3]) act(swipe([tick(end), 88], [tick(end), 210]), end ? '再对右端点' : '先对左端点',
      end ? '右端点正对着三厘米的刻度。' : '顺着左端点往下找，正对着零刻度。');
    show('量两个端点之间的长度', '这幅图用来读刻度。真的量长度，要用手里的直尺。', '左端对 0，右端对 3');
  } else if (i === 4) {
    act(swipe([tick(0), 88], [tick(1), 88]), '0 到 1 是 1 厘米', '从零走到一，走了一厘米。');
    act(swipe([tick(1), 88], [tick(3), 88]), '再走两个 1 厘米', '从刚才停下的地方接着数。', ['已走一段', '两段', '三段']);
    show('数的是间隔', '一到二、二到三，又走了两厘米。一共三段，线段长三厘米。', '1 + 1 + 1 = 3（厘米）');
  } else {
    act(swipe([96, 263], [704, 263]), '量一间教室的长', '教室比较长，用米作单位方便。本子的一条边可以用厘米量。');
    show('长短不同，单位也可以不同', '一米等于一百厘米。', '1 米 = 100 厘米');
  }
  return frames;
}

export const buttonCell = (r: number, c: number): Point => [260 + 280 * c, 90 + 160 * r];
function buttons(i: number) {
  const { frames, act, show } = board('buttons', i, [
    '给纽扣分两次类', '红纽扣有几颗', '蓝纽扣有几颗', '按颜色合起来', '换个顺序再分一次',
  ][i]);
  const row = (r: number) => swipe(buttonCell(r, 0), buttonCell(r, 1));
  const col = (c: number) => swipe(buttonCell(0, c), buttonCell(1, c));
  if (!i) {
    act(row(0), '先看同一行的颜色', '上面一行都是红的，下面一行都是蓝的。');
    act(col(0), '再看同一列的形状', '同一行里，左边是方的，右边是圆的。');
    show('每颗纽扣都有颜色和形状', '先按颜色分，再按形状分。看左上格，都是红色的方纽扣。', '先看颜色，再看形状');
  } else if (i <= 2) {
    const red = i === 1;
    act(tap(...buttonCell(i - 1, 0)), '先数方纽扣', red ? '左上格，两排各两颗，四颗红方纽扣。' : '左下格，上排四颗，下排两颗，一共六颗蓝方纽扣。');
    act(tap(...buttonCell(i - 1, 1)), '再数圆纽扣', red ? '右上格，两颗加三颗，五颗红圆纽扣。' : '右下格，一颗加两颗，三颗蓝圆纽扣。');
    show('同一种颜色的合在一起', red ? '四加五，一共有九颗红纽扣。' : '六加三，一共有九颗蓝纽扣。', red ? '4 + 5 = 9（颗）' : '6 + 3 = 9（颗）');
  } else if (i === 3) {
    act(row(0), '上面两格合成一行', '四加五，上面一共有九颗红纽扣。');
    act(row(1), '下面两格合成一行', '六加三，下面也有九颗蓝纽扣。');
    show('红的和蓝的合起来', '九加九，一共十八颗纽扣。', '9 + 9 = 18（颗）');
  } else {
    act(col(0), '方的在左边', '左边四加六，有十颗方纽扣。');
    act(col(1), '圆的在右边', '右边五加三，有八颗圆纽扣。');
    show('分法变了，总数没变', '十加八也是十八颗。只要每颗都数一次，总数就不变。', '10 + 8 = 18（颗）');
  }
  return frames;
}

export const column = (c: number) => 53 + c * 77;
export const rowEnds = (r: number) => r === 1 ? [9] : r === 9 ? [1] : r === 3 || r === 8 ? [1, 9] : [9, 1];
// 大表的局部放大。左上角留给行头和列头，虚线表示略过的行列。
export const patch = (r: number, c: number): Point => [220 + c * 180, 50 + r * 116];
export const windowCell = (r: number, c: number): Point => [502 + c * 130, 107 + r * 123];
function products(i: number) {
  const title = i >= 1 && i <= 9 ? '第 ' + i + ' 行，从 ' + i * i + ' 开始' : ({
    0: '红数和格子里的积', 10: '用口诀检查一个积', 11: '一行和一列各有什么规律',
    12: '左边小表，从同一列入手', 13: '右边小表，从 63 入手', 14: '把小表放回大表', 15: '看乘法，写除法',
  } as Record<number, string>)[i];
  const { frames, act, show } = board('products', i, title);
  if (i === 0 || i === 10) {
    const first = !i;
    act(swipe(patch(1, 1), patch(1, 0)), '往左找到行头', first ? '从十六往左找，这一行的行头是四。' : '从四十二往左找，找到六。');
    act(swipe(patch(1, 1), patch(0, 1)), '往上找到列头', first ? '再从十六往上找，这一列的列头也是四。' : '再往上找，找到七。');
    show('两个红数相乘，就是格子里的积', first ? '四四十六。填别的格，也可以这样找两个乘数。' : '六七四十二。用口诀就能检查填的数。',
      first ? product(4, 4) : product(6, 7));
  } else if (i <= 9) {
    for (const end of rowEnds(i)) {
      const direction = end === 1 ? -1 : 1;
      const caption = (end === 1 ? '向左，每格少 ' : '向右，每格多 ') + i;
      const counts = Array.from({ length: Math.abs(end - i) + 1 }, (_, j) => num((i + j * direction) * i));
      act(swipe([column(i), 193], [column(end), 193]), caption,
        '从' + num(i * i) + (end === 1 ? '往左，每次减' : '往右，每次加') + num(i) + '。', counts);
    }
    const neighbor = i === 9 ? 8 : i + 1;
    show(i === 5 ? '个位上，5 和 0 轮流出现' : '从 ' + i + ' 到 ' + i * 9 + '，每次多 ' + i,
      i === 1 ? '一乘几就得几，第一行和上面的列头一样。' : i === 5 ? '看看这一行，个位上，五和零轮流出现。'
        : multiplicationFact(i, neighbor) + '。这一行从左到右，每次多' + num(i) + '。', product(i, neighbor));
  } else if (i === 11) {
    act(swipe(patch(2, 1), patch(2, 2)), '第 6 行，向右多一个 6', '从四十二到四十八，行头六不变，多了一个六。');
    act(swipe(patch(1, 1), patch(2, 1)), '第 7 列，向下多一个 7', '从三十五到四十二，列头七不变，多了一个七。');
    show('向右加行头，向下加列头', '在同一行里，向右加行头的数。在同一列里，向下加列头的数。', '42 + 6 = 48', '35 + 7 = 42');
  } else if (i === 12) {
    act(swipe(patch(1, 2), patch(2, 2)), '从 24 到 30，多了 6', '往下多六，就是第六列。四六二十四，五六三十。行头是四和五。');
    act(swipe(patch(1, 1), patch(2, 1)), '左边是第 5 列', '四乘五得二十。再添五，五乘五得二十五。');
    show('沿着第 5 列补齐', '左上填二十，左下填二十五。', product(4, 5), product(5, 5));
  } else if (i === 13) {
    act(swipe(patch(2, 2), patch(2, 1)), '七九六十三，先把 7 当行头', '把六十三放在第七行第九列。往左减七，是五十六。');
    act(swipe(patch(2, 2), patch(1, 2)), '向上减 9', '从六十三往上减九，是五十四。');
    act(tap(...patch(1, 1)), '左上是第 6 行第 8 列', '六八四十八。把最后一格填好。');
    show('交换行和列，也能填出另一种', '也可以把六十三放在第九行第七列。这样五十四和五十六就交换位置了。', '48　54', '56　63');
  } else if (i === 14) {
    act(swipe(windowCell(0, 1), windowCell(1, 1)), '从 24 往下找 30', '大表里有好几个二十四。要让下面一格正好是三十。');
    act(swipe(windowCell(1, 1), windowCell(1, 0)), '再看左边一列', '往左再框一列，就找到刚才那张小表了。');
    show('找到一个数，还要核对邻居', '这张小表在第四、五行和第五、六列相交的地方。', '20　24', '25　30');
  } else {
    act(tap(146, 84), '4 和 6 交换着当除数', '四乘六得二十四。二十四除以四得六，二十四除以六得四。');
    act(tap(146, 247), '5 和 5 相同', '五乘五得二十五。二十五除以五得五，交换两个五还是这一道。');
    show('两个乘数相同，只写一道除法', '用积除以一个乘数，就得到另一个乘数。挑别的格子也试一试。', quotient(24, 4), quotient(24, 6), quotient(25, 5));
  }
  return frames;
}

export function connectionSteps(plan: ConnectionPlan, index: number) {
  return ({ network, dots, priceMap, desks, compass, route, buttons, products })[plan.task](index);
}

export function connectionReveal(plan: ConnectionPlan, part: PagePart, step: number) {
  const i = plan.starts.indexOf(part.start);
  if (plan.task !== 'products' || step < 1 || !part.cells.length) return [];
  if (i === 15) {
    let at = 0;
    return productPairs().flatMap(([a, b]) => {
      const from = at;
      at += a === b ? 1 : 2;
      return a === 4 && b === 6 || step >= 2 && a === 5 && b === 5 ? part.cells.slice(from, at) : [];
    });
  }
  if (i === 12 && step === 1) return [];
  if (i === 13) return part.cells.slice(Math.max(0, 3 - step));
  if (i <= 9 && step === 1) return rowEnds(i)[0] === 1 ? part.cells.slice(0, i - 1) : part.cells.slice(i - 1);
  return part.cells;
}
