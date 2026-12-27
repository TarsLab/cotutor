/**
 * 多位数乘两位数。制稿、跟学、帮助记录和答卷共用同一列序。
 * 第二行先算几个十，再把末位放到十位。它省写的个位零既不占答格，也不丢失数值。
 */
import type { MathTool } from './book-math-lesson.ts';
import type { layout } from './book-lesson-layout.ts';
import { drag, swipe, tap } from './book-lesson-story.ts';
import { byPlace, productColumns, trailing, places } from './book-math-product.ts';

export type LongProduct = Extract<MathTool, { kind: 'longProduct' }>;
export function arrayMetrics(a: number, b: number) {
  const dx = Math.min(22, 305 / a), dy = Math.min(18, 285 / b);
  return { dx, dy, first: 214 - dx * (a - 1) / 2, top: 230 - dy * 5, bottom: 243 + dy * (b - 10) / 2 };
}
export const partialX = (col: number) => 335 - col * 58;
export const partialY = [156, 217, 293];
export const offsets = ['个位', '十位'];
export const productDraft = (tool?: MathTool) => tool?.kind === 'longProduct' && (tool.paper === 'work' || tool.verify);
export const byDigit = (tool: LongProduct) => tool.paper === 'digits' || tool.paper === 'align';
type Column = ReturnType<typeof productColumns>[number];
type Turn =
  | { kind: 'split' | 'shift' | 'total' | 'check' | 'zeros' | 'core' | 'tens' | 'ones' }
  | { kind: 'multiply' | 'carry'; row: number; column: Column };
type Place = { row: number; pos: number; digit: number; after: number; given: boolean };

export function longProductWork({ a, b, mode, given, verify }: LongProduct) {
  const turns: Turn[] = [], entries: Place[] = [];
  const units = b % 10, tens = Math.floor(b / 10);
  const partials = [a * units, a * tens], result = a * b;
  const zeros = trailing(a) + trailing(b);
  if (mode === 'array') {
    turns.push({ kind: 'split' }, { kind: 'tens' }, { kind: 'ones' }, { kind: 'total' });
  } else if (mode === 'short') {
    turns.push({ kind: 'core' }, { kind: 'zeros' });
  } else {
    turns.push({ kind: 'split' });
    for (const [row, factor] of [units, tens].entries()) {
      if (row) turns.push({ kind: 'shift' });
      const printed = !!given && !row;
      for (const column of productColumns(a, factor)) {
        if (!printed) turns.push({ kind: 'multiply', row, column });
        const put = (pos: number, digit: number) =>
          entries.push({ row, pos, digit, after: printed ? 0 : turns.length, given: printed });
        put(column.pos, column.written);
        if (column.last && column.value >= 10) put(column.pos + 1, Math.floor(column.value / 10));
        if (column.out && !printed) turns.push({ kind: 'carry', row, column });
      }
    }
    turns.push({ kind: 'total' });
    for (let pos = 0; pos < String(result).length; pos++)
      entries.push({ row: 2, pos, digit: byPlace(result, pos), after: turns.length, given: false });
  }
  const complete = turns.length;
  if (verify) turns.push({ kind: 'check' });
  return { turns, entries, partials, fields: entries.filter(e => !e.given), complete, result, zeros };
}

export function longProductDrawing(tool: LongProduct, drawing: ReturnType<typeof layout>) {
  const { turns } = longProductWork(tool);
  const { top, bottom } = arrayMetrics(tool.a, tool.b);
  for (const t of turns) {
    switch (t.kind) {
      case 'split':
        drawing.add('group', tool.mode === 'array' ? swipe([42, 231], [385, 231]) : swipe([253, 94], [360, 94]),
          undefined, '把第二个乘数分成几个十和几个一');
        break;
      case 'tens': drawing.add('group', tap(214, top), undefined, '看整十的部分'); break;
      case 'ones': drawing.add('group', tap(214, bottom), undefined, '看剩下的部分'); break;
      case 'core': drawing.add('multiply', tap(393, 87), undefined, '先看末尾的零前面的数'); break;
      case 'zeros': drawing.add('move', drag([590, 90], [590, 257]), undefined, '还原积的计数单位'); break;
      case 'multiply':
        drawing.add('multiply', tap(partialX(t.column.pos), 40), undefined,
          '用第二个乘数的' + places[t.row] + '位乘第一个乘数的' + places[t.column.pos] + '位');
        break;
      case 'carry':
        drawing.add('move', drag([589, 260], [partialX(t.column.pos + 1), 67]), undefined, '把满十的部分进到下一位');
        break;
      case 'shift':
        drawing.add('move', drag([partialX(0), 217], [partialX(1), 217]), undefined, '十位上的数乘出来的是几个十');
        break;
      case 'total': drawing.add('result', swipe([451, 235], [715, 235]), undefined, '合并两个部分的积'); break;
      case 'check': drawing.add('result', tap(585, 163), undefined, '换两个乘数的位置验算'); break;
    }
  }
}

export function longProductRevealed(tool: LongProduct, step: number, cells: string[]) {
  const { turns, fields, complete } = longProductWork(tool);
  if (step >= complete) return cells;
  if (!byDigit(tool)) return [];
  const n = Number(tool.paper === 'align');
  const shown = n && turns.slice(0, step).some(t => t.kind === 'shift') ? cells.slice(0, n) : [];
  return shown.concat(cells.slice(n, n + fields.filter(f => f.after <= step).length));
}
