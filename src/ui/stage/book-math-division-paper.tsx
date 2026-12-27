/** 补竖式时横向按数位对齐，点击下一格则按计算顺序。没有印格的题留一块可自由演算的纸。 */
import type { ReactNode } from 'react';
import { puzzleSlots, type Puzzle } from '../../schema/book-math-division-puzzle.ts';
import { divisionWork, type DivisionTool } from '../../schema/book-math-division.ts';
import './book-math-division.css';

export function DivisionPaper({ tool, count, field }: {
  tool: DivisionTool; count: number; field(i: number): ReactNode;
}) {
  const { entries, digits, row, fields } = divisionWork(tool);
  return <div className="bk-ld-work">
    <DivisionGrid divisor={tool.b} rows={row+1} cols={digits.length} at={(r,c)=>{
      if (r === 1) return digits[c];
      const entry = entries.find(e=>e.row===r && e.col===c);
      return entry && (entry.given ? entry.digit : field(fields.indexOf(entry)));
    }}/>
    {count > fields.length && <div className="bk-ld-total">{tool.a} ÷ {tool.b} ＝ {field(fields.length)}</div>}
  </div>;
}

export function PuzzlePaper({tool,field}:{tool:Puzzle; field(i:number):ReactNode}) {
  const slots = puzzleSlots(tool);
  return <DivisionGrid divisor={tool.b} rows={tool.rows.length} cols={tool.rows[1].length} at={(r,c)=>{
    const v = tool.rows[r][c];
    return v === '□' ? field(slots.findIndex(f=>f.row===r && f.col===c)) : v === '·' ? null : v;
  }}/>;
}

function DivisionGrid({divisor,rows,cols,at}:{
  divisor:number; rows:number; cols:number; at(r:number,c:number):ReactNode;
}) {
  const width = (cols + 1) * 60;
  return <div className="bk-ld-work">
    <div className="bk-ld-array" style={{ gridTemplateColumns: 'repeat(' + (cols + 1) + ',var(--ld))' }}>
      {Array.from({ length: rows }, (_, r) => Array.from({ length: cols + 1 }, (_, i) => {
        return <div key={r + '-' + i} className="bk-ld-place">
          {r === 1 && <svg viewBox="0 0 60 60" preserveAspectRatio="none">
            <path d={i === 0 ? 'M60 0Q60 35 42 56' : 'M0 1H60'} fill="none" stroke="#193f50" strokeWidth="2.5"/>
          </svg>}
          {i ? at(r,i-1) : r===1 && divisor}
          {i === 1 && r > 1 && r % 2 === 0 &&
            <svg className="bk-ld-rule" viewBox={'0 0 ' + width + ' 4'} style={{width:(cols+1)*100+'%'}}>
              <path d={'M47 2H' + width} stroke="#193f50" strokeWidth="2.5"/>
            </svg>}
        </div>;
      }))}
    </div>
  </div>;
}
