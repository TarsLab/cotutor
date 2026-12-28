/** 年历示范只使用题中的年份。试排用设备当前年，一年十二张草稿分别记，退出这一讲即清空。 */
import type { MathPanel } from './book-math-pen.ts';
import { useState } from 'react';
import { almanacList,knuckleSteps,sheetDays,trialMonth,type Almanac } from '../../schema/book-math-almanac.ts';
import { monthLength,monthCells,weekLabels } from '../../schema/book-math-calendar.ts';
import './book-math-almanac.css';

const ink='#153e52',green='#116959',amber='#99551b';
export function AlmanacPicture({ pen, tool: {view: v}, step, fraction }: MathPanel<Almanac>) {
  const s=step+fraction;
  if(v.mode==='knuckles')return pen(0, {
    green,
    content: [0,7].map((first,k)=>{
        const section=knuckleSteps.slice(first,k?12:7);
        const vertices=section.map(({x,y})=>x+','+y).join(' ');
        return pen(1, { first, points: (section[0].x-30)+',236 '+vertices+' '+(section.at(-1)!.x+30)+',236', vertices });
      }),
    content2: knuckleSteps.map(({x,y,peak},i)=>{
        const visible=i===0?s>=1:i<7?s>=2:i===7?s>=3:s>=4;
        return pen(2, {
          i, content: v.month===i+1&&pen(3, { x }), x, y, fill: visible?(peak?green:i===1?amber:'#276a90'):'#e3ebee',
          x2: x, y2: y, fill2: visible?'white':ink, content2: i+1,
          content3: visible&&pen(4, { x, fill: peak?green:i===1?amber:'#276a90', content: i===1?'＊':peak?31:30 }),
        });
      }),
    content3: s>=2&&pen(5, { amber }),
  });
  if(v.mode==='arrange'){
    const cells=sheetDays(v.year,v.month);
    return pen(6, {
      green, year: v.year, month: v.month,
      content: weekLabels.map((day,i)=>pen(7, { i, x: 400+(i-3)*88, fill: i>4?amber:ink, day })),
      content2: Array.from({length:42},(_,i)=>pen(8, { i, x: 400+(i%7-3)*88-42, y: 86+40*Math.floor(i/7) })),
      content3: cells.map(({x,y,day})=>pen(9, {
          day, content: s>=4&&day===v.day&&pen(10, { x, y, amber }),
          content2: s>=(day===1?1:day<=7?2:3)&&pen(11, { x, y, fill: day===1?green:ink, day }),
        })),
    });
  }
  const yr=v.mode==='year';
  return pen(12, {
    green, content: yr?v.year+'年':'各年二月的最后一天',
    content2: almanacList(yr?12:v.years.length).map(({x,y,w,h},i)=>{
        const length=yr?monthLength(v.year,i+1):monthLength(v.years[i],2);
        const show=yr?s>=(length===31?2:length===30?3:4):s>=Math.min(3,i+1);
        const color=length===31||length===29?green:length===30?'#176995':amber;
        const font=h>145?42:30;
        return pen(13, {
          i, x: x-w/2+4, y: y-h/2+4, width: w-8, height: h-8, fill: show?color:'#edf3f5', x2: x, y2: y-font*.2,
          fill2: show?'white':ink, font, content: yr?(i+1)+'月':v.years[i]+'年', y3: y+font, content2: show?length+'天':'？',
        });
      }),
  });
}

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
