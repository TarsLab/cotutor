/** 跟学时让落下的数字沿原列移动。右侧只解释手头这一步，点完、划完才写出对应的商或积。 */
import type { MathPanel } from './book-math-pen.ts';
import { divisionWork, divisionGrid, type DivisionTool } from '../../schema/book-math-division.ts';

const ink = '#193f50', teal = '#087560', clay = '#a84a17', blue = '#17658b';
type Props = MathPanel<DivisionTool>;

export function DivisionPicture({ pen, tool, step, fraction }: Props) {
  const { b, a } = tool;
  const { turns, entries, digits, quotient, remainder } = divisionWork(tool);
  const { x, y, size } = divisionGrid(digits.length);
  const gap = Math.round(size / 2), dy = Math.round(size / 3);
  const turn = turns[step], done = !turn || fraction >= 1;
  const { col, row, prefix, times, quotient: q, remainder: left, digit, skipped, place } =
    (turn ?? turns.at(-1)!).column;
  const upper = y(1) - gap - 1, right = x(digits.length - 1) + 40;
  const first = turn?.kind === 'start', bring = turn?.kind === 'lower', divide = turn?.kind === 'divide';
  const sub = turn?.kind === 'subtract', check = turn?.kind === 'check';
  const has = (after: number) => after <= step + Number(done);
  const pos = col === 0 ? '首位够分' : '看前两位';
  const amount = prefix + ' 个' + (place === '个' ? '一' : place);
  const header = first ? '先试最高位' : bring ? '落下' + place + '位' : divide ? '商写在' + place + '位' :
    sub ? '乘回去，再相减' : check ? '验算' : '读出商和余数';
  const question = first ? digits[0] + ' 和 ' + b + ' 比一比' : bring ? done ? amount : '把 ' + digit + ' 拉到下面' :
    divide ? prefix + ' ÷ ' + b + ' 商 ' + (done ? q : '？') : sub ? q + ' × ' + b + ' = ' + (done ? times : '？') :
    check ? quotient + ' × ' + b + (remainder ? ' ＋ ' + remainder : '') : '商是 ' + quotient;
  const note = first ? done ? pos : '够每份分一个' + ['十','百','千'][digits.length - 2] + '吗' : bring ? done ? '接着往下分' : '同一列对齐' :
    divide ? done && skipped ? '商写 0，减 0 可省' : amount : sub ? done ? prefix + ' − ' + times + ' = ' + left : '减掉分走的，还剩多少' :
    check ? done ? '合起来是 ' + a : '与原来的数比一比' : remainder ? '还余 ' + remainder : '正好分完';
  return pen(0, {
    size, ink, content: digits.map((_, c) => pen(1, { c, d: 'M' + (x(c) - 35) + ' 8V330' })),
    d: 'M' + right + ' ' + upper + 'H123Q123 79 106 91', ink2: ink, y: y(1)+dy, b,
    content2: first && pen(2, { x: x(0)-27, y: y(1)-gap, width: 54 + (done ? x(col)-x(0) : 0), size }),
    content3: divide && pen(3, { x: x(col)-25, y: y(0)-gap, size, teal }),
    content4: digits.map((n,i) => pen(4, { i, x: x(i), y: y(1) + dy, fill: bring && i === col ? clay : ink, n })),
    content5: turns.map(({kind, column}, i) => kind === 'subtract' && has(i+1) &&
        pen(5, { i, d: 'M120 ' + (y(column.row+1)+gap) + 'H' + right, ink })),
    content6: entries.map((e,i) => has(e.after) &&
        pen(6, { i, x: x(e.col), y: y(e.row)+dy, fill: !e.row ? teal : e.row % 2 ? blue : ink, digit: e.digit })),
    content7: bring && !done && pen(7, {
        d: 'M' + x(col) + ' ' + (y(1)+gap) + 'V' + (y(row)-gap), clay, x: x(col)-22, y: y(row)-gap, size,
        content: fraction > 0 && pen(8, { x: x(col), y: y(1) + (y(row)-y(1)) * fraction + dy, clay, digit }),
      }),
    teal, header, active: question.length > 11, fill: sub || check ? clay : ink, question,
    content8: sub && pen(9, { d: 'M460 201h' + 254 * fraction, clay }), active2: note.length > 10, blue, note,
  });
}
