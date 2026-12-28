/** 跟学按日点亮日期，独立试数可正着圈、倒着圈。试数时不替孩子算出天数。 */
import type { MathPanel } from './book-math-pen.ts';
import { useState } from 'react';
import { monthCells,weekLabels } from '../../schema/book-math-calendar.ts';
import { spanRange,spanSheets,type DateSpan } from '../../schema/book-math-date-span.ts';
import './book-math-date-span.css';
const green='#076c61',ink='#16445e';
export function DateSpanPicture({ pen, tool: t, step, fraction }: MathPanel<DateSpan>) {
  const sheets=spanSheets(t),{first,last}=spanRange(t);
  const s=step+fraction,shift=t.days&&s>2?1:0;
  const start=first+shift;
  const until=start+Math.ceil((t.days??0)*Math.max(0,Math.min(1,s-shift-1)))-1;
  return pen(0, {
    content: sheets.map(({year,month,center,width,stride,cells,selected},i)=>{
        const through=selected[0].serial+Math.ceil(selected.length*Math.max(0,Math.min(1,s-i-1)))-1;
        const font=Math.min(29,stride*.69);
        return pen(1, {
          i, x: center-width/2, width, center, green, year, month,
          content: weekLabels.map((day,j)=>pen(2, { j, x: center+(j-3)*stride, font, fill: j>4?'#a5522c':ink, day })),
          content2: cells.map(({x,y,serial,day})=>{
              const mark=serial>=start&&serial<=(t.days?until:through);
              const end=serial===first||t.stop&&serial===last;
              return pen(3, {
                day, x: x-stride*.47, y, width: stride*.94, stroke: end?green:'none',
                fill: mark?(shift?'#ffe195':'#a4dfd3'):'none', x2: x, y2: y+font*.34, font, ink, day2: day,
              });
            }),
        });
      }),
  });
}

export function MonthButtons({year,month,select,marked,given}:{
  year:number;month:number;select(n:number):void;marked(n:number):boolean;given?(n:number):boolean;
}){
  return <div className="bk-month" role="group" aria-label={year+'年'+month+'月'}>
    <div>{year}年{month}月</div>
    {weekLabels.map((d,i)=><span key={d} data-weekend={i>=5}>{d}</span>)}
    {monthCells(year,month).map(({day,serial,col})=><button key={day} type="button"
      style={{gridColumn:col+1}} data-given={given?.(serial)} aria-label={month+'月'+day+'日'}
      aria-pressed={marked(serial)} onClick={()=>select(serial)}>{day}</button>)}
  </div>;
}
export function DateSpanLab({tool:t}:{tool:DateSpan}){
  const [picked,set]=useState<number[]>([]);
  const {first,last}=spanRange(t);
  return <div className="bk-date-span" data-paper-nav="">
    <div>{picked.length===1?'再点最后一天':picked.length?'可以重新选第一天':'点第一天和最后一天，试着数一数'}
      <button type="button" disabled={!picked.length} onClick={()=>set([])}>重选</button></div>
    <div>{spanSheets(t).map(({year,month})=>
      <MonthButtons key={month} year={year} month={month} given={v=>v===first||!!t.stop&&v===last}
        select={n=>set(prev=>prev.length===1?[Math.min(prev[0],n),Math.max(prev[0],n)]:[n])}
        marked={n=>n>=picked[0]&&n<=(picked[1]??picked[0])}/>)}</div>
  </div>;
}
