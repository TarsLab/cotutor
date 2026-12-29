/** 鸡兔表按列分配原格。题目已经给出鸡数的列只留兔数和脚数。 */
import type { ReactNode } from 'react';
import { cageColumns, type CageTable } from '../../schema/book-math-cage.ts';
import './book-math-stat-table.css';

export function CageTablePaper({tool:t,field}:{tool:CageTable;field(i:number):ReactNode}){
  return <div className="bk-stat-fields">
    <div>每列都有 {t.heads} 个头</div>
    <div data-items>{cageColumns(t).map(({c,cells},i,cols)=>{
      const start=cols.slice(0,i).reduce((n,col)=>n+col.cells.length,0);
      const rabbit=start+cells.length-2;
      return <div key={i}>
        {cells.length===2?<span>鸡 {c} 只</span>:<><span>鸡（只）</span>{field(start)}</>}
        <span>兔（只）</span>{field(rabbit)}
        <span>脚（只）</span>{field(rabbit+1)}
      </div>;
    })}</div>
  </div>;
}
