/**
 * 读除法、找被除数和配对共用的算式卡。每个数的位置来自算式本身。
 * 连线从正在问的一端出发，未选中的两道水果算式只解释含义，不画配对线。
 */
import {
  boneMatch, coveredExpressions, coveredNumber, fruitExtras, fruitMatch,
  operatorFor, operatorRows, translatePrompts,
} from './book-sharing-material.ts';
import { sharingLayouts } from './book-sharing-tasks.ts';
import { drag, multiplicationFact, num, product, quotient, story, swipe, tap, type Point } from './book-lesson-story.ts';

export type SharingCard =
  | { display: 'formula'; line: string[]; labels: string[]; order: number[]; read: boolean }
  | { display: 'blank'; line: string[]; at: number; answer: string; clue: string; operator: boolean; flower: boolean }
  | { display: 'join'; left: string; right: string }
  | { display: 'match'; fruit: boolean; row: number; column: number; reverse: boolean }
  | { display: 'sign' };

export const termAt = (i: number): Point => [160 + i * 120, 115];
export const marks = ['+', '−', '×', '÷'];
export const markAt = (i: number): Point => [175 + i * 150, 266];
const parts = (s: string) => s.split(/([=+−×÷□])/).filter(Boolean);
const terms = ['被除数', '除数', '商'];
const opName = (op: string) => ['加', '减', '乘', '除以'][marks.indexOf(op)];
const spoken = ([a, op, b, , c]: string[]) => num(+a) + opName(op) + num(+b) + '等于' + num(+c) + '。';

export function readAloud(a: number, b: number) {
  const line = quotient(a, b).split(' '), labels = [num(a), '除以', num(b), '等于', num(a / b)];
  const { frames, add, show } = story('从左往右读', { kind: 'sharingLesson', display: 'formula', line, labels, order: [0, 1, 2, 3, 4], read: true });
  add('swipe', '碰到除号，读两个字', '手指从左边开始，读到最后一个数。', swipe(termAt(0), termAt(4)));
  frames[0].counts = labels;
  show('÷ 读作除以', spoken(line), labels.join('') + '。');
  return frames;
}

export function nameParts(a: number, b: number, order: number[], names = terms, meaning?: string) {
  const line = quotient(a, b).split(' ');
  const labels = [names[0], '', names[1], '', names[2]];
  const { frames, add, show } = story(meaning ?? '指一指，说说这些数的名字', { kind: 'sharingLesson', display: 'formula', line, labels, order, read: false });
  for (const i of order) add('ready', ['除号前面', '', '除号后面', '', '等号后面'][i],
    '指一指' + num(+line[i]) + '，这个数叫什么？', tap(...termAt(i)));
  const explain = order.map(i => num(+line[i]) + '是' + labels[i]).join('，') + '。';
  show(meaning ?? '看位置，认名字', explain + (meaning ?? ''), quotient(a, b));
  return frames;
}

export function writeSign() {
  const { frames, add, show } = story('描一描除号', { kind: 'sharingLesson', display: 'sign' });
  add('swipe', '中间一短横', '从左到右描一条短横。', swipe([275, 170], [525, 170]));
  add('ready', '上面一点', '在正上方点一点。', tap(400, 69));
  add('ready', '下面一点', '下面的点和上面的点对齐。', tap(400, 271));
  show('除号', '一条短横把两个点分开。', '÷ 读作除以。');
  return frames;
}

function operator(i: number) {
  const [a, b, result] = operatorRows[i], op = operatorFor(operatorRows[i]);
  const hints = ['先试一试减法，十二减四能到三吗？', '十八里面有几个六？', '十六减四等于十二，再换一种运算。',
    '二十四到十八少了六。', '二十五到三十还差五。', '六加四只到十，想想四个六。',
    '五和四怎样回到二十？', '三加三只到六，想想三个三。', '十五里面有几个三？'];
  const line = [String(a), op, String(b), '=', String(result)];
  const { frames, add, show } = story('哪个符号放进圆圈里？', {
    kind: 'sharingLesson', display: 'blank', line, at: 1, answer: op,
    clue: hints[i], operator: true, flower: false,
  });
  add('ready', '先看等号右边', hints[i], tap(...termAt(4)));
  add('move', '把符号放进圆圈，再读一读', '试试这个符号。', drag(markAt(marks.indexOf(op)), termAt(1)));
  show('等号两边一样大', spoken(line), line.join(' '));
  return frames;
}

export function fillCard(task: 'operators' | 'covered' | 'rabbits' | 'monkeys' | 'balloons' | 'translate', i: number) {
  if (task === 'operators') return operator(i);
  const flower = task === 'covered';
  const masked = flower ? coveredExpressions[i] : task === 'rabbits' || task === 'translate' ? '30÷5=□' : task === 'balloons' ? '6÷3=□'
    : i === 3 ? '12÷4=□' : '12÷3=□';
  const answer = String(coveredNumber(masked));
  const line = parts(masked), at = line.indexOf('□');
  line[at] = answer;
  const [a, , b, , c] = line;
  const division = line[1] === '÷', x = division ? +b : +a, y = division ? +c : +b;
  const fact = multiplicationFact(x, y);
  const clue = (division ? [b, '×', c, '=', a] : [a, '×', b, '=', c]);
  const slot = division ? [4, -1, 0, -1, 2][at] : at;
  const title = flower ? '小花遮住了哪个数？' : task === 'translate' ? translatePrompts[i] : task === 'rabbits' ? '每笼 5 只，几笼能装 30 只？' :
    task === 'balloons' ? '每人几个，3 人合起来才是 6 个？' : i === 3 ? '12 除以 4，想哪句口诀？' :
    i === 2 ? '缺的数表示什么？' : '每只小猴 3 个桃，能分给几只小猴？';
  const ask = slot === 0 ? '几乘' + num(y) + '得' + num(x * y) + '？' : slot === 2 ? num(x) + '乘几得' + num(x * y) + '？'
    : num(x) + '乘' + num(y) + '是多少？';
  clue[slot] = '□';
  const { frames, add, show } = story(title, { kind: 'sharingLesson', display: 'blank', line, at, answer,
    clue: clue.join(' '), operator: false, flower });
  const start = task === 'translate' ? '被除数三十写在除号前面，除数五写在除号后面。商写在哪儿？' : '先找要填的商。';
  add('ready', flower ? '找找小花盖住的位置' : '找要填的数', flower ? '先看看小花盖在哪里。' : start, tap(...termAt(at)));
  add('fact', '想对应的乘法口诀', ask, swipe([230, 266], [570, 266]));
  const unit = task === 'rabbits' || task === 'balloons' ? '个' : task === 'monkeys' && i !== 3 ? '只' : '';
  show(fact, fact + '。' + spoken(line) + (i === 2 && task === 'monkeys' ? '这里的四表示猴的只数。' : ''),
    line.join(' ') + (unit ? '（' + unit + '）' : ''));
  return frames;
}

export function numberMap(i: number) {
  const [title, left, right, ask, summary] = [
    ['加法和减法', '9 + 3 = 12', '12 − 3 = 9', '知道和，拿走一个加数。', '再减去九也能找回三。'],
    ['加法和乘法', '3 + 3 + 3 + 3', '3 × 4', '数一数几个三相加。', '四个三可以写成三乘四。'],
    ['减法和除法', '6 − 2 − 2 − 2', '6 ÷ 2', '每次减二，减几次到零？', '减了三次，商就是三。'],
    ['乘法和除法', product(3, 6), quotient(18, 6), '从积里找回一个乘数。', '十八除以三还能找回六。'],
    ['试试自己的知识图', '5 + 2 = 7', '7 − 2 = 5', '我先连加法和减法。你想怎么连？', '选两道有联系的算式，讲一讲自己的发现。'],
  ][i];
  const { frames, add, show } = story(title, { kind: 'sharingLesson', display: 'join', left, right });
  add('move', '想一想两边的联系', ask, drag([236, 125], [564, 223]));
  show(summary, summary, ['12 − 9 = 3', '3 × 4 = 12', '6 ÷ 2 = 3', '18 ÷ 3 = 6', '7 − 2 = 5'][i]);
  return frames;
}

export function endpoints({ fruit, row, column, reverse }: Extract<SharingCard, { display: 'match' }>) {
  const a: Point = fruit ? [200 + row * 400, 145] : [305, 62 + row * 107];
  const b: Point = fruit ? [118 + column * 188, 249] : [446, 62 + column * 107];
  return reverse ? { from: b, to: a } : { from: a, to: b };
}

export function connection(task: 'fruit' | 'bones', i: number) {
  const fruit = task === 'fruit', board = fruit ? fruitMatch : boneMatch;
  const reverse = i >= board.sources.length;
  const extra = fruit ? fruitExtras[i - board.sources.length * 2] : undefined;
  const row = extra?.row ?? sharingLayouts[task].fields[i][0];
  const column = extra ? board.targets.indexOf(extra.expression) : board.column(row);
  const [source, target] = [board.sources[row], board.targets[column]];
  const [expr, text] = fruit ? [target, source] : [source, target];
  const picture = { kind: 'sharingLesson', display: 'match', fruit, row, column, reverse } as const;
  const { frames, add, show } = story(fruit ? '先看清图上给了什么' : '原来 15 根骨头，3 只小狗吃了 6 根', picture);
  const route = endpoints(picture);
  if (extra) {
    add('ready', '再想想这个除数', row === 1 ? '红框给的是四组吗？' : '图里先摆了三个盘子吗？', tap(...route.from));
    const why = row === 1 ? '四是分出的组数。' : '三是每盘分到的个数。';
    show(why, why + '这个数要分完才知道。', expr + ' 先不连。');
  } else {
    const why = fruit ? row === 0 ? '二指盘数。' : '二指每组两个。' : ['六根是吃掉的。', '去掉吃掉的，求剩下的。', '十五根是原有的。'][row];
    add('move', reverse ? '从这里往回找' : '找到对应的一边', why, drag(route.from, route.to));
    const explain = fruit ? (row ? '八个石榴，每两个一组，所以连八除以二。' : '六个菠萝平均放进两个盘，所以连六除以二。')
      : text + ['六除以三得二。', '十五减六得九。', '十五除以三得五。'][row];
    show(why, explain, text, expr);
  }
  return frames;
}
