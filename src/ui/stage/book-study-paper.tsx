/**
 * 复习页的独立答卷。保留书上已经印好的条件和分隔线，空位只挂孩子的原笔。
 * 交卷图遍历同一棵 DOM，整张表按行排好，不能只渲染屏幕内的格子。
 */
import type { ReactNode } from 'react';
import type { StudyPlan } from '../../schema/book-activity.ts';
import { multiplicationFact, num } from '../../schema/book-lesson-story.ts';
import { divisionCell, divisionPrinted, type Cell } from '../../schema/book-study.ts';
import './book-study-paper.css';

type Field = (group: number, i: number) => ReactNode;
const axis = Array.from({ length: 9 }, (_, i) => i + 1);

function triangle(gaps: Cell[], focus: number, row: number, col: number, field: Field) {
  const group = gaps.findIndex(([r, c]) => r === row && c === col);
  const printed = group < 0;
  return <div key={col} className="bk-study-cell" data-gap={!printed} data-focus-line={col === focus || row === focus}>
    {printed ? multiplicationFact(row, col)
      : group === 0 ? <>{field(group, 0)}{num(row)}{field(group, 1)}</>
      : group === 2 ? <>{num(col)}{num(row)}{field(group, 0)}</> : field(group, 0)}
  </div>;
}

export function StudyPaper({ plan, field }: { plan: StudyPlan; field: Field }) {
  const { task, material: m } = plan;
  if (task === 'bands') return <div className="bk-study-paper bk-band-rows">
    {m.sizes.map((size, g) => <div key={g} data-group={g} className="bk-paper-row">
      <div>{field(g, 0)} × {field(g, 1)} ＝ {m.total}</div>
      <div className="bk-study-band">{Array.from({ length: m.total / size }, (_, i) =>
        <span key={i} className="bk-study-cell">{size}</span>)}</div>
      <div>{m.total} ÷ {field(g, 2)} ＝ {size}</div>
    </div>)}
  </div>;
  if (task === 'symbols') return <div className="bk-study-paper bk-symbol-rows">
    {['×', '＋'].map((op, g) => <div key={op} data-group={g} className="bk-paper-row">
      <div>△ {op} {(g ? '△' : m.factor) + ' ＝ ' + (g ? m.sums[0] : m.products[0])}</div>
      <div>△ {op} □ ＝ {g ? m.sums[1] : m.products[1]}</div>
      <div>△ ＝ {field(g, 0)}</div><div>□ ＝ {field(g, 1)}</div>
    </div>)}
  </div>;
  if (task !== 'triangle' && task !== 'divisionTable') return null;
  const division = task === 'divisionTable';
  return <div className="bk-study-paper bk-study-table" data-division={division}>
    {division && <div className="bk-study-line"><span/>{axis.map(c =>
      <span className="bk-study-cell" key={c}>{c}的口诀</span>)}</div>}
    {axis.map(row => {
      let index = 0;
      return <div key={row} className="bk-study-line bk-paper-row" data-group={division ? row - 1 : undefined}>
        {division ? <>
          <span className="bk-study-cell">{row}的口诀</span>
          {axis.map(col => <div key={col} className="bk-study-cell"
            data-cross={Math.abs(row - m.cross[0]) + Math.abs(col - m.cross[1]) <= 1}>
            {divisionPrinted(m, row, col) ? divisionCell(row, col) : field(row - 1, index++)}
          </div>)}
        </> : axis.slice(0, row).map(col => triangle(m.gaps, m.focus, row, col, field))}
      </div>;
    })}
  </div>;
}
