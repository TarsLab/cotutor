/** 气温小记保留孩子自己的输入。七天记齐、自己填完平均值后才可以展开计算作比较。 */
import {useState} from 'react';
import type {Point} from '../../schema/book-lesson-story.ts';
import {type LocalWeek,daysOfWeek,weekEntry,weekInk,readWeek,weekCalculation} from '../../schema/book-math-local-week.ts';
const labels=['最高','最低'];
export function LocalWeekPicture({step,fraction}:{tool:LocalWeek;step:number;fraction:number}){
  const p=step+fraction;
  return <g textAnchor="middle" fontSize="26" fill="#195573">
    <text x="91" y="77">气温/℃</text>
    {daysOfWeek.map((day,i)=><text key={day} x={191+i*83} y="77">{day}</text>)}
    {labels.map((s,i)=><g key={s}>
      <text x="90" y={145+i*65}>{s}</text>
      {daysOfWeek.map((d,j)=><rect key={d} x={151+j*83} y={109+i*65} width="80" height="53"
        stroke="#527d95" fill={p>=i+1+(j+1)/7?i?'#c4e6fc':'#ffe2bb':'white'}/>)}
    </g>)}
    {p>=4&&<text x="400" y="288">每行分别相加，再除以 7</text>}
  </g>;
}
export function LocalWeekLab({ink,onChange,disabled}:{ink:Point[][];onChange(v:Point[][]):void;disabled:boolean}){
  const [index,choose]=useState<number>(),[show,compare]=useState(false);
  const row=readWeek(ink)??Array<string>(16).fill(''),enabled=index!==undefined&&!disabled;
  const input=(c:string)=>{
    if(!enabled)return;
    const v=row[index];
    const next=c==='退格'?v.slice(0,-1):c==='正负'?v.startsWith('-')?v.slice(1):'-'+v:v+c;
    if(weekEntry(next)){row[index]=next;onChange(weekInk(row));compare(false);}
  };
  const keypad=<div className="bk-math-options" style={{margin:6}}>
    {[...'1234567890.','正负','退格','收起'].map(c=><button type="button" key={c} onClick={()=>c==='收起'?choose(undefined):input(c)}>{c}</button>)}
  </div>;
  const can=labels.every((_,i)=>weekCalculation(row,i)&&/\d$/.test(row[i+14]));
  return <div data-paper-nav style={{width:'100%',maxWidth:512}}>
    <p>有本地记录再填，单位是摄氏度。没有记录的格子先空着。</p>
    {[...daysOfWeek,'平均'].map((d,i)=>{
      const pos=i===7?[14,15]:[i,7+i];
      return <div key={d}>
        <div className="bk-math-options" style={{margin:'5px auto'}}>
          {d}
          {pos.map((k,j)=><button key={j} type="button" disabled={disabled} aria-label={d+labels[j]+'气温'} aria-pressed={enabled&&index===k}
            onClick={()=>choose(k===index?undefined:k)} style={{fontSize:'max(16px,.85em)',minWidth:82,padding:'0 3px'}}>
            {labels[j]} {row[k]||'＿'}</button>)}
        </div>
        {enabled&&pos.includes(index)&&keypad}
      </div>;
    })}
    {can&&<div className="bk-math-options"><button type="button" aria-pressed={show} onClick={()=>compare(!show)}>用记录核算</button></div>}
    {can&&show&&labels.map((s,i)=><p key={s}>{s}气温　{weekCalculation(row,i)}</p>)}
  </div>;
}
