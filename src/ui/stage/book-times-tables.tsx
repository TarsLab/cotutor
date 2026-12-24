/**
 * 1～6 的乘法口诀和两张整理表。保留原题的示例与提示字，同一个积的两个乘法算式
 * 和口诀分开写。表格从左到右逐行取格，示例不占用孩子的作答位置。
 */
import { Fragment } from 'react';
import { multiplicationFact, num } from '../../schema/book-lesson-story.ts';
import { rhymeRows } from '../../schema/book-times-material.ts';

const sequence = (n: number) => Array.from({ length: n }, (_, i) => i + 1);
const factors = { one: 1, twos: 2, threes: 3, fours: 4, fives: 5, sixes: 6 };
type Fields = { field(g: number, i: number): React.ReactNode };

function Strips({ k, n }: { k: number; n: number }) {
  return <svg className="bk-times-strips" viewBox="0 0 92 80" aria-label={n + ' 条，每条 ' + k + ' 个点'}>
    {sequence(n).map(i => <g key={i} transform={'translate(' + (46 + (i - (n + 1) / 2) * 17) + ' 40)'}>
      <rect x="-8" y={-7 * k - 3} width="16" height={14 * k + 6} rx="7" fill="#fff7e3" stroke="#69918f"/>
      {sequence(k).map(j => <rect key={j} x="-3.6" y={(j - (k + 1) / 2) * 14 - 3.6} width="7.2" height="7.2" rx="3.6" fill="#1588b5"/>)}
    </g>)}
  </svg>;
}

export function FactRows({ task, field, illustrate }: Fields & {
  task: keyof typeof factors; illustrate(g: number): React.ReactNode;
}) {
  const k = factors[task], first = k === 6 ? 4 : k >= 4 ? k - 1 : 0;
  if (k === 1) return <div className="bk-times-line">1 × 1 ＝ {field(0, 0)}　 一一得{field(1, 0)}</div>;
  return <div className="bk-times bk-times-primer">
    {illustrate(0)}
    {k === 6 ? <div className="bk-times-table bk-times-haw">
      <span>糖葫芦串数</span>{sequence(k).map(n => <span key={n}>{n}</span>)}
      <span>山楂颗数</span>{sequence(k).map(n => <span key={n}>{n <= 2 ? n * k : field(n - 3, 0)}</span>)}
    </div> : first > 0 && <div className="bk-times-line">
      {k}{sequence(first).map(n => <span className="bk-times-pair" key={n}>
        <span className="bk-times-arrow">＋{k}<span>⟶</span></span>{field(n - 1, 0)}
      </span>)}
    </div>}
    <div className="bk-times-rows">
      {sequence(k).map(n => {
        const g = first + n - 1;
        const sample = k === 5 && n <= 2 || (k === 2 || k === 4) && n === 1;
        const given = sample || k === 3 && n === 1;
        const opening = num(n) + num(k) + (n * k < 10 ? '得' : '');
        return <div className="bk-times-row" key={n} data-group={g}>
          {k === 6 ? <span>第 {n} 句</span> : <Strips k={k} n={n}/>}
          <div>{k} × {n} ＝ {sample ? k * n : field(g, 0)}</div>
          <div>{n < k && <>{n} × {k} ＝ {field(g, sample ? 0 : 1)}</>}</div>
          <div className="bk-times-word">
            {given ? multiplicationFact(n, k) : <>{opening}（{field(g, n < k ? 2 : 1)}）</>}
          </div>
        </div>;
      })}
    </div>
  </div>;
}

export function ProductTable({ field }: Fields) {
  return <div className="bk-times-table bk-times-products">
    <span>×</span>{sequence(6).map(n => <span key={n}>{n}</span>)}
    {sequence(6).map(row => <Fragment key={row}>
      <span>{row}</span>
      {sequence(6).map(col => {
        const index = (row - 1) * 6 + col - 1;
        return <span key={col}>{index < 2 || index === 6 ? row * col : field(index - (row === 1 ? 2 : 3), 0)}</span>;
      })}
    </Fragment>)}
  </div>;
}

export function RhymeTable({ field }: Fields) {
  return <>
    <div className="bk-times-table bk-times-stairs">
      {rhymeRows.map((row, r) => row.map((pattern, col) => {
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
