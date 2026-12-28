/** 长数字键盘和可选验算器。验算器收起时不保留试算结果。 */
import type { Row } from './types.ts';
import type { MathBlank } from '../../../schema/book-math-part.ts';
import { Calculator, LongDigits } from '../book-math-calculator.tsx';

export function after({ part, input: { disabled, zone } }: Row) {
  return part.calculator && !disabled && <Calculator key={zone} mode={part.calculator}/>;
}
export function control({ input: { at, change, disabled } }: Row, id: string, blank: MathBlank) {
  if (blank.kind === 'longDigits') return <LongDigits {...{ id, disabled }} label={blank.label}
    ink={at(id)} onChange={ink => change(id, ink)}/>;
}
