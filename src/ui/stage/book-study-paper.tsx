/**
 * 复习页的独立答卷。保留书上已经印好的条件和分隔线，空位只挂孩子的原笔。
 * 交卷图遍历同一棵 DOM，整张表按行排好，不能只渲染屏幕内的格子。
 */
import type { ReactNode } from 'react';
import type { StudyPlan } from '../../schema/book-activity.ts';
import { multiplicationFact } from '../../schema/book-lesson-story.ts';
import { bandSizes, divisionCell, divisionPrinted, triangleCells } from '../../schema/book-study.ts';
import './book-study-paper.css';

type Field = (group: number, i: number) => ReactNode;
const axis = Array.from({ length: 9 }, (_, i) => i + 1);

function triangle(row: number, col: number, field: Field) {
  const group = triangleCells.findIndex(([r, c]) => r === row && c === col);
  const printed = group < 0;
  return <div key={col} className="bk-study-cell" data-gap={!printed} data-six={col === 6 || row === 6}>
    {printed ? multiplicationFact(row, col)
      : group === 0 ? <>{field(group, 0)}七{field(group, 1)}</>
      : group === 2 ? <>五八{field(group, 0)}</> : field(group, 0)}
  </div>;
}

export function StudyPaper({ plan, field }: { plan: StudyPlan; field: Field }) {
  if (plan.task === 'bands') return <div className="bk-study-paper bk-band-rows">
    {bandSizes.map((size, g) => <div key={g} data-group={g} className="bk-paper-row">
      <div>{field(g, 0)} × {field(g, 1)} ＝ 16</div>
      <div className="bk-study-band">{Array.from({ length: 16 / size }, (_, i) =>
        <span key={i} className="bk-study-cell">{size}</span>)}</div>
      <div>16 ÷ {field(g, 2)} ＝ {size}</div>
    </div>)}
  </div>;
  if (plan.task === 'symbols') return <div className="bk-study-paper bk-symbol-rows">
    {['×', '＋'].map((op, g) => <div key={op} data-group={g} className="bk-paper-row">
      <div>△ {op} {g ? '△ ＝ 18' : '6 ＝ 48'}</div>
      <div>△ {op} □ ＝ {g ? 27 : 56}</div>
      <div>△ ＝ {field(g, 0)}</div><div>□ ＝ {field(g, 1)}</div>
    </div>)}
  </div>;
  const division = plan.task === 'divisionTable';
  return <div className="bk-study-paper bk-study-table" data-division={division}>
    {division && <div className="bk-study-line"><span/>{axis.map(c =>
      <span className="bk-study-cell" key={c}>{c}的口诀</span>)}</div>}
    {axis.map(row => {
      let index = 0;
      return <div key={row} className="bk-study-line bk-paper-row" data-group={division ? row - 1 : undefined}>
        {division ? <>
          <span className="bk-study-cell">{row}的口诀</span>
          {axis.map(col => <div key={col} className="bk-study-cell"
            data-cross={Math.abs(row - 6) + Math.abs(col - 5) <= 1}>
            {divisionPrinted(row, col) ? divisionCell(row, col) : field(row - 1, index++)}
          </div>)}
        </> : axis.slice(0, row).map(col => triangle(row, col, field))}
      </div>;
    })}
  </div>;
}
