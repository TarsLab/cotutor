/** 试算和交卷分开。纯长数格不加载试算器，竖式验算也不加载长数键盘。 */
import type { Row } from './types.ts';
import type { MathBlank } from '../../../schema/book-math-part.ts';
import { paperFeatures } from '../book-paper-features.ts';

const modules = {
  calculator: () => import('../book-math-calculator.tsx'),
  digits: () => import('../book-math-long-digits.tsx'),
};
type Kind = keyof typeof modules;
type Board<K extends Kind> = Awaited<ReturnType<(typeof modules)[K]>>;
const boards = paperFeatures<Kind, Board<Kind>>(modules, ({ blanks, calculator }) => {
  const names: Kind[] = [];
  if (blanks.length && calculator) names.push('calculator');
  if (blanks.some(b => b.kind === 'longDigits')) names.push('digits');
  return names;
});
export const { ready, preload } = boards;

export function after({ part, input: { disabled, zone } }: Row) {
  const mode = part.answer?.views.find(v => v.kind === 'calculator')?.mode ?? part.calculator;
  if (!mode || disabled) return;
  const { Calculator } = boards.loaded.get('calculator') as Board<'calculator'>;
  return <Calculator key={zone} mode={mode}/>;
}
export function control({ input: { at, change, disabled } }: Row, id: string, blank: MathBlank) {
  if (blank.kind !== 'longDigits') return;
  const { LongDigits } = boards.loaded.get('digits') as Board<'digits'>;
  return <LongDigits {...{ id, disabled }} label={blank.label} ink={at(id)} onChange={ink => change(id, ink)}/>;
}
