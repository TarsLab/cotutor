/**
 * 对着原题做的移动、圈画和连线。形状只由题目决定，手指的起落点和重看时
 * 的图从同一组坐标还原。过河第一问只看规则，不能替四只动物选好石头。
 */
import { count, drag, multiplicationFact, num, product, story, swipe, tap, type Point } from './book-lesson-story.ts';
import { houseCards, houseLabels, riverAnimals, riverStones, riverTotals } from './book-times-material.ts';
import { range } from './book-times-groups.ts';
import { runners } from './book-track-steps.ts';

export type TimesMotion =
  | { display: 'shift'; together: boolean; intro: boolean }
  | { display: 'sign'; rotate: boolean }
  | { display: 'house'; card: number; target: number }
  | { display: 'jump'; runner: number; stride: number; jumps: number }
  | { display: 'river'; animal: number; route: number[] }
  | { display: 'triples'; row: number }
  | { display: 'sticks'; sides: number[] }
  | { display: 'frogs'; begin: number; end: number }
  | { display: 'forest'; trees: number };

export const triangleAt = (row: number, col: number): Point => [200 + col * 100, 53 + row * 78];
export function shift(i: number) {
  const together = i !== 1;
  const { frames, add, show } = story('只挪三角形，怎样把各行排齐？', { kind: 'timesLesson', display: 'shift', together, intro: !i });
  if (!i) add('ready', '先看一样长的两行', '中间两行都有几个？最上面少几个？', tap(...triangleAt(1, 2)));
  add('move', '把最下边的移到空位', '最上面少了两个，最下面正好有两个。', drag(triangleAt(3, 0), triangleAt(0, 0)));
  if (!together) add('move', '再填上另一个空位', '再挪一个，底下的这一行空了。', drag(triangleAt(3, 1), triangleAt(0, 1)));
  if (i === 2) {
    add('count', '现在有几行？', '从上往下，每行数一次。', swipe(triangleAt(0, 2), triangleAt(2, 2)));
    frames.at(-1)!.counts = ['五', '十', '十五'];
  }
  show('图形的总数没有变', '排成三行，每行五个。' + (i === 2 ? '五乘三等于十五。' : ''),
    i === 2 ? product(5, 3) + '（个）' : '每行 5 个。');
  return frames;
}

export function timesSign(rotate: boolean) {
  const { frames, add, show } = story(rotate ? '把加号斜过来' : '描一描乘号', { kind: 'timesLesson', display: 'sign', rotate });
  if (rotate) {
    add('move', '转一转，看符号', '让加号斜过来，算式的意思也变了。', drag([520, 170], [485, 255]));
    show('两个三相加是六', '三加二得五，三乘二表示两个三相加，得六。', '3 + 2 = 5', product(3, 2));
  } else {
    add('swipe', '先描一条斜线', '从左上角开始。', swipe([305, 75], [495, 265]));
    add('swipe', '两条斜线交叉', '再从右上角向左下方描。', swipe([495, 75], [305, 265]));
    show('乘号读作乘', '书上说，数学家从十七世纪开始使用乘号。', '×　乘号');
  }
  return frames;
}

export const houseAt = (i: number): Point => [124 + 184 * i, 235];
export function houses(i: number) {
  const target = [0, 1, 1, 2, 2, 3, 3, 3][i];
  const why = ['两个三相加。', '四个六相加。', '六和四都是乘数。', '五和三中间是乘号。', '三个五相加。',
    '最后加的是五，和是十一。', '这是加法，和是十。', '三加二得五，两个三才是六。'][i];
  const { frames, add, show } = story('这张卡能连到哪座房子？', { kind: 'timesLesson', display: 'house', card: i, target });
  add('move', '先想卡片的意思', why, drag([400, 65], houseAt(target)));
  show(why, target === 3 ? '三座房子都对不上，这张卡不连。' : '找到它的乘法了。', houseCards[i] + '　' + (target === 3 ? '' : '→ ') + houseLabels[target]);
  return frames;
}

export const landing = (n: number): Point => [75 + n * 130, 203];
export function jumps(i: number) {
  const runner = Math.floor(i / 4), stride = [2, 3, 5][runner], n = i % 4 + 2;
  const start = (n - 1) * stride, end = n * stride, name = runners[runner].name;
  const { frames, add, show } = story(name + '每次跳 ' + stride + ' 格，第 ' + n + ' 跳到哪里？',
    { kind: 'timesLesson', display: 'jump', runner, stride, jumps: n });
  add('jump', '从 ' + start + ' 再往前跳', '从' + num(start) + '往前跳' + count(stride) + '格。', swipe(landing(n - 1), landing(n)));
  frames[0].counts = range(stride).map(j => num(start + j + 1));
  const fact = multiplicationFact(stride, n);
  show(fact, name + '跳到了' + num(end) + '。' + fact + '。', start + ' + ' + stride + ' = ' + end);
  return frames;
}

export const stoneAt = (i: number): Point => [120 + i % 4 * 186, 109 + Math.floor(i / 4) * 86];
export function river(i: number) {
  const animal = i - 1, route = [[], [0, 1, 6], [2, 5, 7], [3, 8, 10], [4, 9, 11]][i];
  const title = !i ? '小动物过河要踩怎样的石头？' : riverAnimals[animal] + '要踩得数是 ' + riverTotals[animal] + ' 的石头';
  const { frames, add, show } = story(title, { kind: 'timesLesson', display: 'river', animal, route });
  if (!i) {
    add('ready', '先看看动物身边的数', '每只动物要找三块石头，石头上的得数有什么共同点？', swipe([120, 40], [678, 40]));
    frames[0].counts = riverTotals.map(num);
    show('每只动物走自己的路', '三块石头上的得数，要和动物身边的数一样。', '看数，找 3 块石头。');
  } else {
    route.forEach((stone, j) => add('ready', '第 ' + (j + 1) + ' 块石头',
      ['找到第一块，想想哪句口诀。', '再找一块得数相同的。', '最后一块也要仔细看。'][j], tap(...stoneAt(stone))));
    const fact = ['四五二十', '四四十六', '三四十二', '二四得八'][animal];
    show(fact, fact + '。三块石头的得数都是' + num(riverTotals[animal]) + '。', route.map(k => riverStones[k]).join('　'));
  }
  return frames;
}

export const tripleAt = (row: number, col: number): Point => [78 + col * 39, 42 + row * 51];
// 单独求助某一行时，不能假定上面的几行已经圈过。负进度表示手指还没落下。
export function tripleEnd(row: number, target: number, fraction: number) {
  return row === target && fraction >= 0 ? (3 * (row + 1) - 1) * fraction : -1;
}
export function triples(i: number) {
  const n = i + 1;
  const { frames, add, show } = story('第 ' + n + ' 行，圈出 3 × ' + n, { kind: 'timesLesson', display: 'triples', row: i });
  add('group', '从最左边起，三个一组', '三个三个地数，要数几组？', swipe(tripleAt(i, 0), tripleAt(i, tripleEnd(i, i, 1))));
  frames[0].counts = range(n).map(j => num(3 * (j + 1)));
  show('每往下一行多 3 个', count(n) + '个三，这行圈' + num(n * 3) + '个。', product(3, n));
  return frames;
}

export const stickAt = (n: number, i: number): Point => [400 + (i - (n - 1) / 2) * 244, 228];
export function sticks(i: number) {
  const sides = [[1, 2, 3], [4], [4, 5, 6]][i];
  const { frames, add, show } = story(i ? '第 ' + sides.at(-1) + ' 个三角形用了多少根小棒？' : '比比每条边有几根',
    { kind: 'timesLesson', display: 'sticks', sides });
  if (i === 1) {
    add('count', '先数底边', '第四个图，一条边有几根？', swipe([283, 228], [517, 228]));
    frames[0].counts = ['一', '二', '三', '四'];
  } else {
    add('count', '看一边，多了几根', '每往后一个图，每条边添一根。', swipe(stickAt(3, 0), stickAt(3, 2)));
    frames[0].counts = sides.map(k => num(k) + '根');
  }
  const size = sides.at(-1)!;
  show('三条边一样长', '第' + num(size) + '个图每边' + num(size) + '根，三条边一共' + num(size * 3) + '根。',
    i ? product(size, 3) + '（根）' : '每边 1 根、2 根、3 根。');
  return frames;
}

export function frogs(i: number) {
  const begin = i + 1, end = i === 3 ? 6 : begin;
  const lines = range(end - begin + 1).map(j => j + begin);
  const { frames, add, show } = story('青蛙有几张嘴、几只眼睛、几条腿？', { kind: 'timesLesson', display: 'frogs', begin, end });
  for (const n of lines) {
    add('count', n + ' 只青蛙', count(n) + '只青蛙，按嘴、眼睛、腿的顺序接。', swipe([160, 256], [640, 256]));
    frames.at(-1)!.counts = [count(n) + '张嘴', count(n * 2) + '只眼睛', num(n * 4) + '条腿'];
  }
  show('每多一只，都添一份', '每多一只青蛙，就多一张嘴、两只眼睛、四条腿。', ...lines.map(n => n + ' 只，' + n + ' 张嘴 ' + n * 2 + ' 只眼 ' + n * 4 + ' 条腿'));
  return frames;
}

export const woodAt: Point[] = [[258, 78], [164, 237], [352, 237], [545, 168], [699, 168]];
export function forest(i: number) {
  const trees = i ? 5 : 3;
  const { frames, add, show } = story((i ? '“森林”' : '“森”') + '一共有几画？', { kind: 'timesLesson', display: 'forest', trees });
  for (let n = 0; n < trees; n++) add('ready', '第 ' + (n + 1) + ' 个“木”', !n ? '一个木有四画。' : '再添四画，' + num((n + 1) * 4) + '画。', tap(...woodAt[n]));
  show('每个“木”都是四画', num(trees) + '个木，每个四画，一共有' + num(trees * 4) + '画。', product(4, trees) + '（画）');
  return frames;
}
