/**
 * 乘数卡、运算顺序和两张表的跟学。每次翻开的是本问的一格，
 * 找行头和列头的动作不会把相邻小问的积一起填出来。
 */
import { multiplicationFact, num, product, story, swipe, tap, drag, type Point } from './book-lesson-story.ts';
import { chainExpressions, mixedExpressions, rhymeRows, signRows } from './book-times-material.ts';
import { operatorFor } from './book-sharing-material.ts';
import { termAt } from './book-sharing-cards.ts';
import { bothWays, range, type Writing } from './book-times-groups.ts';

type Tags = { display: 'tags'; labels: string[]; notes: string[]; order: number[] };
type Chain = { display: 'chain'; a: number; b: number; sign: string; c: number; result: number };
export type Table = { display: 'table'; row: number; col: number; rhyme: boolean; overview: boolean };
export type TimesCard = Tags | Table | Chain
  | { display: 'operator'; line: string[] }
  | { display: 'swap'; a: number; b: number };

export function tagAt(n: number, i: number): Point {
  return [400 + (i - (n - 1) / 2) * Math.min(300, 750 / n), 126];
}
export function tags(title: string, labels: string[], notes: string[], ask: string, reason: string, demo: Writing,
  order = range(labels.length)) {
  const { frames, add, show } = story(title, { kind: 'timesLesson', display: 'tags', labels, notes, order });
  const pos = (i: number) => tagAt(labels.length, i);
  const from = pos(order[0]);
  add('ready', ask, ask, order.length === 1 ? tap(...from) : swipe(from, pos(order.at(-1)!)));
  show(reason, reason, ...[demo].flat());
  return frames;
}

export function reverseFact(i: number) {
  const [a, b] = [[2, 3], [4, 5], [1, 2]][i];
  const rhyme = multiplicationFact(a, b);
  const { frames, add, show } = story(rhyme + '，能写哪两道乘法？', { kind: 'timesLesson', display: 'swap', a, b });
  add('ready', '先找积', rhyme + '。哪个数写在等号后面？', tap(...termAt(4)));
  add('move', '交换两个乘数', '把两个乘数换个位置，积要不要换？', drag([160, 240], [400, 240]));
  show('乘数交换位置，积相同', num(a) + '乘' + num(b) + '，' + num(b) + '乘' + num(a) + '，都得' + num(a * b) + '。', ...bothWays(a, b));
  return frames;
}

export const signs = ['+', '−', '×'];
export const signAt = (i: number): Point => [220 + i * 180, 255];
export function chooseSign(i: number) {
  const row = signRows[i], [a, b, r] = row;
  const op = operatorFor(row), line = [String(a), op, String(b), '=', String(r)];
  const { frames, add, show } = story('圆圈里填什么符号？', { kind: 'timesLesson', display: 'operator', line });
  add('ready', '看看要得到几', '等号右边是' + num(r) + '。', tap(...termAt(4)));
  const hint = op === '×' ? '把两个数相加够吗？' : op === '+' ? '试试把两份合在一起。' : '看看这两个数相差几。';
  add('move', hint, hint, drag(signAt(signs.indexOf(op)), termAt(1)));
  const read = num(a) + ['加', '减', '乘'][signs.indexOf(op)] + num(b) + '等于' + num(r) + '。';
  show('读一读，检查两边', (op === '×' ? multiplicationFact(a, b) + '。' : '') + read, line.join(' '));
  return frames;
}

export function chain(task: 'chains' | 'mixed', i: number) {
  const expr = (task === 'chains' ? chainExpressions : mixedExpressions)[i];
  const [a, b, c] = expr.split(/[×+−]/).map(Number);
  const sign = expr.includes('+') ? '+' : '−', result = a * b + (sign === '+' ? c : -c);
  const { frames, add, show } = story('先算哪一步？', { kind: 'timesLesson', display: 'chain', a, b, sign, c, result });
  add('fact', '先找乘号两边的数', '先盖住后半段，' + num(a) + '乘' + num(b) + '用哪句口诀？', swipe([134, 86], [390, 86]));
  const last = (sign === '+' ? '加' : '减') + num(c);
  add('count', '用积接着算', multiplicationFact(a, b) + '，再' + last + '。', swipe([252, 240], [552, 240]));
  show('先算乘法，再算' + (sign === '+' ? '加法' : '减法'), num(a * b) + last + '等于' + num(result) + '。', expr + ' = ' + result);
  return frames;
}

export const cellAt = (row: number, col: number): Point => [100 + 100 * col, 32 + 46 * row];
export const rhymeAt = (row: number, col: number): Point => [95 + (col - 1) * 122, 42 + (row - 1) * 51];

// 乘法表每行有一个观察入口，左上 1、2、2 已经印好，不占填空入口。
export const printedProduct = (row: number, col: number) => row * col <= 2;
const tableEntries = range(6).flatMap(i =>
  [0, ...range(6).map(j => j + 1).filter(col => !printedProduct(i + 1, col))].map(col => [i + 1, col]));
export function tableSteps(i: number) {
  const [row, col] = i === 0 ? [1, 2] : tableEntries[i - 1];
  const { frames, add, show } = story(!col ? '看第 ' + row + ' 行的规律' : '这一格和哪两个红数相交？',
    { kind: 'timesLesson', display: 'table', row, col, rhyme: false, overview: !col });
  if (!col) {
    add('swipe', '看这一行，往右多一格', '从左边的红数' + num(row) + '出发，往右每走一格，会多几？',
      swipe(cellAt(row, 0), cellAt(row, 6)));
    show('行头的数不变', '每次多一个' + num(row) + '。用' + num(row) + '乘上面的列号。', '每次加 ' + row + '。');
  } else {
    const point = cellAt(row, col), top = cellAt(0, col), left = cellAt(row, 0);
    add('swipe', '沿这一行找到红数', '先找左边这一行的乘数。', i ? swipe(left, point) : swipe(point, left));
    add('ready', '再看这一列', '再找上面这一列的乘数。', row === 1 ? tap(...top) : swipe(top, point));
    const fact = multiplicationFact(row, col);
    show(fact, fact + '，这一格填' + num(row * col) + '。', product(row, col));
  }
  return frames;
}

const rhymes = rhymeRows.flatMap((row, i) => row.map((_, j) => [i + 1, j + 1]));
export function rhymeSteps(i: number) {
  // 整理规律只读第三行原书已印的开头，避免替孩子补出另一张卡片。
  const third = rhymeRows[2].map(s => s.replace('_', ''));
  if (i === 24) return tags('一句口诀能写几道不同的乘法？', third.slice(1), ['两个数不同', '两个数相同'],
    '试着交换两个乘数。', '两个乘数相同，交换后还是同一道。', ['2 × 3 和 3 × 2', '只有 3 × 3']);
  if (i === 25) return tags('乘法表和口诀表一样大吗？', ['算式卡', '口诀卡'], ['6 行，每行 6 张', '每行多 1 张'],
    '找一找共用同一句口诀的乘法。', '二乘三和三乘二，共用一句口诀。', ['36 张算式卡', '21 张口诀卡']);
  const overview = !i || i === 22;
  const [row, col] = overview ? i ? [6, 0] : [3, 3] : i === 23 ? [6, 4] : rhymes[i - 1];
  const { frames, add, show } = story(overview ? '每一行的卡片是怎么排的？' : '补出这张口诀卡',
    { kind: 'timesLesson', display: 'table', row, col, rhyme: true, overview });
  if (overview) {
    const down = i === 22;
    add('swipe', down ? '往下数每行有几张卡' : '读一读第三行的开头', down ? '每往下一行，多了几张卡？' : '第二个数都是什么？',
      swipe(rhymeAt(down ? 1 : row, 1), rhymeAt(row, down ? 1 : col)));
    frames[0].counts = down ? range(row).map(j => num(j + 1)) : third;
    show('每往下一行多一张', down ? '一到六加起来，共二十一句。' : '同一行的第二个数一样，第一个数从一开始。',
      down ? '1 + 2 + 3 + 4 + 5 + 6 = 21' : third.join('、'));
  } else {
    const hint = col === 1 ? '这一行从一开始。' : row === col ? '这行最后一张的两个数相同。' : '比前一张多一个' + num(row) + '。';
    add('fact', '看行数，再看它是第几张', hint, tap(...rhymeAt(row, col)));
    const fact = multiplicationFact(row, col);
    show('把口诀接完整', fact + '。', fact);
  }
  return frames;
}
