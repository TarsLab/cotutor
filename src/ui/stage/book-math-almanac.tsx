/** 年历示范只使用题中的年份。试排用设备当前年，一年十二张草稿分别记，退出这一讲即清空。 */
import { useState } from 'react';
import { almanacList, knuckleSteps, sheetDays, trialMonth } from '../../schema/book-math-almanac.ts';
import { monthLength,monthCells,weekLabels } from '../../schema/book-math-calendar.ts';
import './book-math-almanac.css';

export const AlmanacPicture = { knuckleSteps, sheetDays, weekLabels, almanacList, monthLength };

type Draft={first?:number;length?:number;marks?:number[]};
export function MonthDesigner({when}:{when:'今年'|'明年'}){
  const [year]=useState(()=>new Date().getFullYear()+(when==='明年'?1:0));
  const [month,setMonth]=useState(1);
  const [drafts,write]=useState<Record<number,Draft>>({});
  const [check,setCheck]=useState(false);
  const draft=drafts[month]??{},marks=draft.marks??[];
  const cells=check?monthCells(year,month):draft.first===undefined?[]:trialMonth(draft.first,draft.length??1);
  function patch(changes:Draft){
    write(old=>({...old,[month]:{...old[month],...changes}}));
    setCheck(false);
  }
  return <div className="bk-arrange">
    <div className="bk-arrange-select">
      <strong>{year}年</strong>
      <select aria-label="月份" value={month} onChange={e=>{setMonth(Number(e.target.value));setCheck(false);}}>
        {Array.from({length:12},(_,i)=><option key={i} value={i+1}>{i+1}月</option>)}
      </select>
      <button type="button" aria-pressed={check} onClick={()=>setCheck(!check)}>{check?'看我的':'看年历'}</button>
    </div>
    <div>
      <div>1号是星期几？</div>
      <div className="bk-arrange-first">{weekLabels.map((name,i)=>
        <button key={name} type="button" aria-label={'星期'+name} aria-pressed={!check&&draft.first===i}
          onClick={()=>patch({first:i})}>{name}</button>)}</div>
      <div>这个月有多少天？</div>
      <div className="bk-arrange-size">{[28,29,30,31].map(n=>
        <button key={n} type="button" aria-pressed={!check&&draft.length===n}
          onClick={()=>patch({length:n,marks:marks.filter(d=>d<=n)})}>{n}天</button>)}</div>
    </div>
    <div className="bk-arrange-grid" aria-label={check?'公历':'我的月历'}>
      {weekLabels.map((name,i)=><span key={i} data-end={i>=5}>{name}</span>)}
      {cells.map(({col,row,day})=><button key={day} type="button"
        style={{gridColumn:col+1,gridRow:row+2}} disabled={check} aria-pressed={!check&&marks.includes(day)}
        onClick={()=>patch({marks:marks.includes(day)?marks.filter(d=>d!==day):[...marks,day]})}>{day}</button>)}
    </div>
    <div className="bk-arrange-hint">{check?'这是实际年历，可以和自己的比一比。':'点日期画圈，再点取消。退出本讲后清空。'}</div>
  </div>;
}
