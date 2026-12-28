/** 把选择落在小数点、配对卡片或名次上。保留原来的选择编码。 */
import type { Row } from './types.ts';
import type { MathBlank } from '../../../schema/book-math-part.ts';
import { mathSelections, toggleChoice } from '../../../schema/book-math-options.ts';
import { DotPaper } from '../book-math-decimal-product.tsx';
import { PairCards } from '../book-math-regroup.tsx';
import { RankList } from '../book-math-metric-rank.tsx';

export function cell({ ids, input: { at, change, disabled } }: Row, index: number, blank: MathBlank) {
  const id = ids[index];
  if (blank.kind === 'rankCards') return <RankList id={id} names={blank.names} labels={blank.names} ascending={false}
    title={blank.label} ink={at(id)} disabled={disabled} onChange={ink => change(id, ink)}/>;
}
export function control({ part: { tool }, input: { at, change, disabled } }: Row, id: string, blank: MathBlank) {
  if (blank.kind !== 'choice') return;
  if (tool.kind === 'regroup') return <PairCards tool={tool} {...{ id, disabled }} field={blank}
    ink={at(id)} onChange={ink => change(id, ink)}/>;
  if (tool.kind === 'decimalProduct' && tool.mode === '点位') return <DotPaper choices={blank.choices}
    selected={mathSelections(at(id), blank.choices, blank.many)} {...{ id, disabled }}
    choose={i => change(id, toggleChoice(blank, at(id), i))}/>;
}
