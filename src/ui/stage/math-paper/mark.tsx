/** 把选择落在小数点、配对卡片或名次上。保留原来的选择编码。 */
import type { Row } from './types.ts';
import type { MathBlank } from '../../../schema/book-math-part.ts';
import { mathSelections, toggleChoice } from '../../../schema/book-math-options.ts';
import { Digits } from '../book-math-decimal-digits.tsx';
import { PairCards } from '../book-math-regroup.tsx';
import { RankList } from '../book-math-metric-rank.tsx';

function DotPaper({ choices, selected, id, disabled, choose }: {
  choices: string[]; selected: string[]; id: string; disabled: boolean; choose(i: number): void;
}) {
  const digits = choices[0].replace('.', ''), n = digits.length;
  return <div style={{ width:'100%', maxWidth: 365 }}>
    <svg viewBox={'0 0 ' + n * 60 + ' 61'} style={{ width:'100%', display:'block' }} role="img" aria-label={selected[0] ?? digits}>
      <g textAnchor="middle"><Digits s={selected[0] ?? digits} x={60 * n - 30} y={47} pitch={60} size={46}/></g>
    </svg>
    <div className="bk-math-options" data-paper-cell={id} role="group" aria-label="在数字之间点小数点" style={{ gap:0, flexWrap:'nowrap', paddingInline:(50 / n) + '%' }}>
      {choices.map((v, i) => <button key={v} type="button" aria-pressed={selected.includes(v)} aria-label={v} disabled={disabled}
        style={{ padding:0, minWidth:0, width:(100 / (n - 1)) + '%', flexShrink:0, borderRadius:12 }}
        onClick={() => choose(i)}>•</button>)}
    </div>
  </div>;
}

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
