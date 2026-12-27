/**
 * 竖式板按从右到左的列生成动作。进位先由本列的积拆出，再移到高一列。
 * 末尾有零的简写按整十、整百计算，数位下标始终相对于原数的个位。
 */
import type { MathTool } from './book-math-lesson.ts';
import type { layout } from './book-lesson-layout.ts';
import { drag, swipe, tap } from './book-lesson-story.ts';

export type ProductTool = Extract<MathTool, { kind: 'product' }>;
export const places = ['个', '十', '百', '千', '万', '十万'];
export const placeX = (i: number) => 351 - i * 65;
export const byPlace = (n: number, pos: number) => Math.floor(n / 10 ** pos) % 10;
export const alignment = (n: number) => places.slice(0, String(n).length).map(x => x + '位');
export const trailing = (n: number) => n ? n.toString().match(/0*$/)![0].length : 0;
export const productExpr = ({ a, b, reverse }: ProductTool) => reverse ? b + '×' + a : a + '×' + b;

export function productColumns(a: number, b: number, shift = 0) {
  let carry = 0;
  const columns = [];
  for (let pos = shift; pos < String(a).length; pos++) {
    const last = pos === String(a).length - 1;
    const digit = byPlace(a, pos), value = digit * b + carry;
    const out = last ? 0 : Math.floor(value / 10);
    columns.push({ pos, digit, value, carry, out, written: value % 10, last });
    carry = out;
  }
  return columns;
}

export type ProductAction = { kind: 'multiply' | 'carry' | 'append'; pos: number };
export function productActions(tool: ProductTool) {
  const { a, b, mode } = tool;
  const shift = mode === 'shift' ? trailing(a) : 0;
  const steps: ProductAction[] = [];
  for (const { pos, out } of productColumns(a, b, shift)) {
    if (pos < (tool.prefill ?? 0)) continue;
    steps.push({ kind: 'multiply', pos });
    if (out) steps.push({ kind: 'carry', pos });
  }
  if (shift) steps.push({ kind: 'append', pos: shift });
  return steps;
}

export function mentalParts({ a, b }: ProductTool) {
  const parts = String(a).split('').map((n, i, ns) => {
    const pos = ns.length - 1 - i, value = Number(n) * 10 ** pos;
    return { pos, digit: Number(n), value, subtotal: value * b };
  });
  return parts.filter(p => p.value || a === 0);
}
export const chunkX = (i: number, n: number) => 400 + (i - (n - 1) / 2) * 700 / n;

export function productDrawing(tool: ProductTool, drawing: ReturnType<typeof layout>) {
  const { a, b, mode } = tool;
  if (mode === 'blocks') {
    drawing.add('group', swipe([62, 137], [371, 137]), undefined, '看每行有几个十');
    drawing.add('group', swipe([432, 137], [739, 137]), undefined, '把每行的个位合起来');
    if (a % 10 * b >= 10) drawing.add('move', drag([581, 235], [211, 235]), undefined, '每十个一换一个十');
  } else if (mode === 'mental') {
    const parts = mentalParts(tool);
    parts.forEach(({ pos }, i) => drawing.add('ready', tap(chunkX(i, parts.length), 124), undefined, '按' + places[pos] + '位口算'));
    drawing.add('group', swipe([95, 266], [706, 266]), undefined, '把各部分的积合起来');
  } else {
    productActions(tool).forEach(({ kind, pos }) => {
      const x = placeX(pos);
      if (kind === 'multiply') drawing.add('multiply', tap(x, 83), undefined, '算到' + places[pos] + '位');
      else if (kind === 'carry') drawing.add('move', drag([x, 289], [placeX(pos + 1), 154]), undefined,
        '从' + places[pos] + '位向' + places[pos + 1] + '位进位');
      else drawing.add('move', drag([351, 84], [351, 243]), undefined, '把末尾的零落到积的对应位');
    });
  }
}

/** 只列当前纸面上由孩子补的低位到高位，已印的尾数和横式答数分开。 */
export function blankPlaces({ a, b, prefill = 0 }: ProductTool) {
  return Array.from({ length: String(a * b).length - prefill }, (_, i) => i + prefill);
}

export function productRevealed(tool: ProductTool, step: number, cells: string[]) {
  if (tool.paper === 'setup') return cells.slice(0, 1);
  if (tool.paper !== 'digits') return [];
  const done = productActions(tool).slice(0, step).filter(action => action.kind === 'multiply').map(action => action.pos);
  return cells.slice(0, done.length);
}

/** 进位草记与答格分开。每列至多留一个数字，可以点掉重写。 */
export function carryNotes(ink: [number, number][][], length: number) {
  const notes: (number | undefined)[] = Array.from({ length });
  for (const stroke of ink) {
    if (stroke.length !== 1) continue;
    const [i, n] = stroke[0];
    if (Number.isInteger(i) && i >= 1 && i < length && Number.isInteger(n) && n >= 0 && n <= 9) notes[i] = n;
  }
  return notes;
}

export function carryStrokes(notes: (number | undefined)[]): [number, number][][] {
  return notes.flatMap((n, i) => n === undefined || i === 0 ? [] : [[[i, n] as [number, number]]]);
}
