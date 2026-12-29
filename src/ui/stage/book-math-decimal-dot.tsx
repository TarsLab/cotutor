/** 在两个数字中间标点，选择只记录原题中的选项编号。小数位预览只共享数字图元。 */
import { Digits } from './book-math-decimal-digits.tsx';

export function DotPaper({ choices, selected, id, disabled, choose }: {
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
