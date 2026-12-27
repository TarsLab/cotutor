/** 补竖式时横向按数位对齐，点击下一格则按计算顺序。没有印格的题留一块可自由演算的纸。 */
import type { ReactNode } from 'react';
import { divisionWork, type DivisionTool } from '../../schema/book-math-division.ts';
import './book-math-division.css';

export function DivisionPaper({ tool, count, field }: {
  tool: DivisionTool; count: number; field(i: number): ReactNode;
}) {
  const { entries, digits, row, fields } = divisionWork(tool);
  const width = (digits.length + 1) * 60;
  return <div className="bk-ld-work">
    <div className="bk-ld-array" style={{ gridTemplateColumns: 'repeat(' + (digits.length + 1) + ',var(--ld))' }}>
      {Array.from({ length: row + 1 }, (_, r) => Array.from({ length: digits.length + 1 }, (_, i) => {
        const entry = entries.find(e => e.row === r && e.col === i-1);
        return <div key={r + '-' + i} className="bk-ld-place">
          {r === 1 && <svg viewBox="0 0 60 60" preserveAspectRatio="none">
            <path d={i === 0 ? 'M60 0Q60 35 42 56' : 'M0 1H60'} fill="none" stroke="#193f50" strokeWidth="2.5"/>
          </svg>}
          {r === 1 ? i ? digits[i-1] : tool.b : entry && (entry.given ? entry.digit : field(fields.indexOf(entry)))}
          {i === 1 && r > 1 && r % 2 === 0 &&
            <svg className="bk-ld-rule" viewBox={'0 0 ' + width + ' 4'} style={{width:(digits.length+1)*100+'%'}}>
              <path d={'M47 2H' + width} stroke="#193f50" strokeWidth="2.5"/>
            </svg>}
        </div>;
      }))}
    </div>
    {count > fields.length && <div className="bk-ld-total">{tool.a} ÷ {tool.b} ＝ {field(fields.length)}</div>}
  </div>;
}
