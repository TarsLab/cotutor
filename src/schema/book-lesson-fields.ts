/** 逐问答格只按格序取笔迹。普通选择与随书记录都能直接回显，不依赖旧题型。 */
import type { MathBlank, MathPart } from './book-lesson-part.ts';
export type { MathBlank, MathPart } from './book-lesson-part.ts';

/** 选项只保存从一开始的序号，手写笔迹必须走识图，不能被误当作点选。 */
type Option = Extract<MathBlank, { kind:'choice' }>;
export function mathSelections(ink: [number, number][][], choices: string[], many = false) {
  if (ink.length > (many ? choices.length : 1)) return [];
  const selected = new Set<number>();
  for (const stroke of ink) {
    if (stroke.length !== 1) return [];
    const [i, y] = stroke[0];
    if (!Number.isInteger(i) || y !== 0 || i < 1 || i > choices.length || selected.has(i)) return [];
    selected.add(i);
  }
  return choices.filter((_, index) => selected.has(index + 1));
}
export function mathChoice(ink: [number, number][][], choices: string[], many = false) {
  return mathSelections(ink, choices, many).join('、') || undefined;
}
// 按题面顺序保存多选，先点哪个都可以。再点同一项只撤回这一项。
export function toggleChoice(blank: Option, ink: [number, number][][], index: number): [number, number][][] {
  const selected = mathSelections(ink, blank.choices, blank.many);
  return blank.choices.flatMap((label, i) =>
    (i === index ? !selected.includes(label) : blank.many && selected.includes(label)) ? [[[i + 1, 0] as [number, number]]] : []);
}

export function mathRows(parts: MathPart[]) {
  return parts.filter(part => part.blanks.length);
}
export { localMathBlank } from './book-lesson-ink.ts';

/** 原页、讲解示范和核对共用随书记录声明的字尾。 */
export function sheetPrintedText(blank: MathBlank, value: string) {
  return blank.kind === 'record' && blank.append ? value + blank.append : value;
}
