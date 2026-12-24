/**
 * 1～6 的乘法口诀和两张整理表。保留原题的示例与提示字，同一个积的两个乘法算式
 * 和口诀分开写。表格从左到右逐行取格，示例不占用孩子的作答位置。
 */
import { Fragment } from 'react';
import { multiplicationFact, num } from '../../schema/book-lesson-story.ts';
import { primerRows, printedProduct, sequence } from '../../schema/book-times-material.ts';
import type { TimesMaterial } from '../../schema/book-times-source.ts';
import { timesLayouts } from '../../schema/book-times-tasks.ts';

type Primer = 'twos' | 'threes' | 'fours' | 'fives' | 'sixes';
type Fields = { field(g: number, i: number): React.ReactNode };

function Strips({ k, n }: { k: number; n: number }) {
  return <svg className="bk-times-strips" viewBox="-7 -6 106 92" aria-label={n + ' 条，每条 ' + k + ' 个点'}>
    {sequence(n).map(i => <g key={i} transform={'translate(' + (46 + (i - (n + 1) / 2) * 17) + ' 40)'}>
      <rect x="-8" y={-7 * k - 3} width="16" height={14 * k + 6} rx="7" fill="#fff7e3" stroke="#69918f"/>
      {sequence(k).map(j => <rect key={j} x="-3.6" y={(j - (k + 1) / 2) * 14 - 3.6} width="7.2" height="7.2" rx="3.6" fill="#1588b5"/>)}
    </g>)}
  </svg>;
}

export function FactRows({ task, material, field, illustrate }: Fields & {
  task: Primer; material: TimesMaterial[Primer]; illustrate(g: number): React.ReactNode;
}) {
  const { factor: k, counts } = material, blanks = counts.filter(n => n > 1);
  const numbers = blanks.length ? sequence(blanks.at(-1)!) : [];
  return <div className="bk-times bk-times-primer">
    {illustrate(0)}
    {task === 'sixes' ? <div className="bk-times-table bk-times-haw">
      <span>糖葫芦串数</span>{numbers.map((n, i) => <span key={i}>{n}</span>)}
      <span>山楂颗数</span>{numbers.map((n, i) => <span key={i}>{i < numbers.length - blanks.length ? n * k : field(i - numbers.length + blanks.length, 0)}</span>)}
    </div> : !!blanks.length && <div className="bk-times-line">
      {k * (blanks[0] - 1)}{blanks.map((_, i) => <span className="bk-times-pair" key={i}>
        <span className="bk-times-arrow">＋{k}<span>⟶</span></span>{field(i, 0)}
      </span>)}
    </div>}
    <div className="bk-times-rows">
      {primerRows(material).map(({ n, g, square }) => {
        const row = timesLayouts[task].rows[g];
        const sample = !square && row.length === 1;
        const given = !row.includes('fact');
        const opening = num(n) + num(k) + (n * k < 10 ? '得' : '');
        return <div className="bk-times-row" key={n} data-group={g}>
          {task === 'sixes' ? <span>第 {n} 句</span> : <Strips k={k} n={n}/>}
          <div>{k} × {n} ＝ {sample ? k * n : field(g, 0)}</div>
          <div>{n < k && <>{n} × {k} ＝ {field(g, sample ? 0 : 1)}</>}</div>
          <div className="bk-times-word">
            {given ? multiplicationFact(n, k) : <>{opening}（{field(g, row.length - 1)}）</>}
          </div>
        </div>;
      })}
    </div>
  </div>;
}

export function ProductTable({ field, printed }: Fields & TimesMaterial['table']) {
  let index = 0;
  return <div className="bk-times-table bk-times-products">
    <span>×</span>{sequence(6).map(n => <span key={n}>{n}</span>)}
    {sequence(6).map(row => <Fragment key={row}>
      <span>{row}</span>
      {sequence(6).map(col => <span key={col}>
        {printedProduct(printed, row, col) ? row * col : field(index++, 0)}
      </span>)}
    </Fragment>)}
  </div>;
}

export function RhymeTable({ field, masks }: Fields & TimesMaterial['rhymes']) {
  return <>
    <div className="bk-times-table bk-times-stairs">
      {masks.map((row, r) => row.map((pattern, col) => {
        const g = r * (r + 1) / 2 + col;
        return <span key={g} data-full={pattern === '_'} style={{ gridRow: r + 1, gridColumn: col + 1 }}>
          {pattern.split('_').map((text, i) => <Fragment key={i}>{i > 0 && field(g, i - 1)}{text}</Fragment>)}
        </span>;
      }))}
    </div>
    <div>任意指一句口诀，说说用它计算的乘法算式。</div>
    <div>再把 1～6 的乘法算式整理成表。两张表有什么区别和联系？</div>
  </>;
}
