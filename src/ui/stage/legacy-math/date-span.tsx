/** 跟学按日点亮日期，独立试数可正着圈、倒着圈。试数时不替孩子算出天数。 */
import { useState } from 'react';
import { monthCells,weekLabels } from '../../../schema/legacy-math/calendar.ts';
import { spanRange,spanSheets,type DateSpan } from '../../../schema/legacy-math/date-span.ts';

export const DateSpanPicture = { spanSheets, spanRange, weekLabels };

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
