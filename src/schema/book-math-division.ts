/**
 * 除法竖式的跟学、补格和求助记录共用同一份列序。先试首位，余数和落下来的数字
 * 合成下一次要分的数。简写只省略中间的乘零与减零，商的位置不动。
 */
import type { MathTool } from './book-math-lesson.ts';
import type { layout } from './book-lesson-layout.ts';
import { drag, swipe, tap } from './book-lesson-story.ts';
import { places } from './book-math-product.ts';

export type DivisionTool = Extract<MathTool, { kind: 'longDivision' }>;
export function divisionGrid(width: number) {
  const wide = width === 4;
  const x = (col: number) => 159 + col * (wide ? 57 : 71);
  const y = (row: number) => 26 + row * (wide ? 32 : 41);
  return { x, y, size: wide ? 31 : 39 };
}
/** 竖式草稿和验算只做笔记，不能占用任何一个交卷格。 */
export const divisionDraft = (tool?: MathTool) => tool?.kind === 'longDivision' &&
  (tool.paper === 'work' || tool.paper === 'predict' || tool.verify);
export const divisionLengths = ['一位数', '两位数', '三位数', '四位数'];

type Column = {
  col: number; row: number; digit: number; prefix: number; place: string; quotient: number;
  times: number; remainder: number; skipped: boolean;
};
type Turn = { kind: 'start' | 'lower' | 'divide' | 'subtract' | 'check'; column: Column };
type Entry = { row: number; col: number; digit: number; label: string; after: number; given: boolean };

export function divisionWork({ a, b, compact, verify, given }: DivisionTool) {
  const digits = [...String(a)].map(Number), start = Number(digits[0] < b);
  const turns: Turn[] = [], entries: Entry[] = [];
  let left = start ? digits[0] : 0, row = 1;
  for (let col = start; col < digits.length; col++) {
    const place = places[digits.length - col - 1], digit = digits[col];
    const prefix = left * 10 + digit, quotient = Math.floor(prefix / b), times = quotient * b;
    const remainder = prefix - times, skipped = !!compact && quotient === 0;
    const column = { col, row, digit, prefix, place, quotient, times, remainder, skipped };
    const first = col === start, last = col === digits.length - 1;
    const add = (r: number, c: number, d: number, label: string, printed = false) =>
      entries.push({ row: r, col: c, digit: d, label, after: turns.length, given: printed });
    if (first) turns.push({ kind: 'start', column });
    else {
      turns.push({ kind: 'lower', column });
      if (!skipped || prefix || last) add(row, col, digit, '落下' + place + '位');
    }
    turns.push({ kind: 'divide', column });
    add(0, col, quotient, '商的' + place + '位', first && given);
    if (!skipped) {
      turns.push({ kind: 'subtract', column });
      const product = String(times);
      [...product].forEach((n, j) => {
        const c = col - product.length + j + 1;
        add(row + 1, c, Number(n), '分' + place + '时积的' + places[digits.length - c - 1] + '位', first && given);
      });
      row += 2;
      if (remainder || last) add(row, col, remainder, last ? '最后剩下的数' : '剩下的' + place);
    }
    left = remainder;
  }
  if (verify) turns.push({ kind: 'check', column: turns.at(-1)!.column });
  const fields = entries.filter(v => !v.given);
  return { digits, turns, entries, fields, quotient: Math.floor(a / b), remainder: left, row };
}

export function divisionDrawing(tool: DivisionTool, drawing: ReturnType<typeof layout>) {
  const { turns, digits } = divisionWork(tool);
  const { x: divisionX, y: divisionY } = divisionGrid(digits.length);
  for (const { kind, column: { col, row, place } } of turns) {
    const x = divisionX(col), y = divisionY(row);
    switch (kind) {
      case 'start': drawing.add('ready', tap(divisionX(0), y), undefined, '试最高位，确定从哪一位开始商'); break;
      case 'lower': drawing.add('move', drag([x, divisionY(1)], [x, y]), undefined, '落下' + place + '位'); break;
      case 'divide': drawing.add('group', tap(x, divisionY(0)), undefined, '在' + place + '位上写商'); break;
      case 'subtract': drawing.add('multiply', swipe([460, 188], [714, 188]), undefined, '乘回去，减去已分的' + place); break;
      case 'check': drawing.add('result', tap(583, 176), undefined, '用商和除数验算，有余数还要加上余数'); break;
    }
  }
}

export function divisionRevealed(tool: DivisionTool, step: number, cells: string[]) {
  const { fields, turns } = divisionWork(tool);
  const seen = turns.slice(0, step);
  const result = seen.filter(t => t.kind === 'divide').length === turns.filter(t => t.kind === 'divide').length;
  const rest = seen.length >= turns.length - Number(!!tool.verify);
  if (tool.paper === 'digits') return cells.filter((_, i) => fields[i] ? fields[i].after <= step : result);
  const predict = tool.paper === 'predict';
  return cells.filter((_, i) => predict && i === 0 ? step > 0 : i === Number(predict) ? result : rest);
}
