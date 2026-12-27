/** 跟学按笔顺书写或扫过一行。独立作答可以逐个点亮记号防止漏数，不代孩子填入合计。 */
import { useState } from 'react';
import { tallyLines,tallyStrokes,type Tally } from '../../schema/book-math-tally.ts';
import { MathTrial } from './book-math-trial.tsx';
import './book-math-tally.css';
const ink='#214758',active='#086d65';
function Glyph({mark,progress=5}:{mark:string;progress?:number}){
  return <g fill="none" stroke="currentColor" strokeWidth="21" strokeLinejoin="round" strokeLinecap="round">
    {mark==='√'?<path d="M281 155L362 247L517 77"/>:
      mark==='○'?<circle cx="400" cy="170" r="120"/>:
      tallyStrokes.slice(0,mark==='正'?5:Number(mark)).map(([[x,y],[u,v]],i)=>{
        const p=Math.min(1,progress-i);
        return p>0&&<path key={i} d={'M'+x+' '+y+'L'+(x+(u-x)*p)+' '+(y+(v-y)*p)}/>;
      })}
  </g>;
}
export function TallyPicture({tool,step,fraction}:{tool:Tally;step:number;fraction:number}){
  if(tool.ask==='笔画')return <g color={active}>
    <rect x="235" y="5" width="330" height="330" fill="#f6fbf8" stroke="#a1c6b8" strokeWidth="3" rx="9"/>
    <path d="M400 6V334M236 170H564" stroke="#c5ddd4" strokeWidth="2" strokeDasharray="8 8"/>
    <Glyph mark="正" progress={step+fraction}/>
  </g>;
  return <g textAnchor="middle">{tallyLines(tool).map(({name,y,symbols,scale,pitch},i)=>
    <g key={i}>
      <rect x="28" y={y-pitch/2+3} rx="12" width="744" height={pitch-6} fill={step===i?'#e4f3f0':'#f0f5f7'}/>
      <text x="112" y={y+11} fill={ink} fontSize="33">{name}</text>
      {symbols.map(({mark,x},j)=>{
        const on=step>i||step===i&&fraction>0&&j<Math.ceil(fraction*symbols.length);
        return <g key={j} color={on?active:ink}>
          {on&&<rect x={x-scale/2} y={y-scale/2} rx="7" width={scale} height={scale} fill="#ffe2a1"/>}
          <g transform={'translate('+x+' '+y+') scale('+scale/340+') translate(-400 -170)'}><Glyph mark={mark}/></g>
        </g>;
      })}
    </g>)}
  </g>;
}
export function TallyLab({tool}:{tool:Tally}){
  const [seen,set]=useState<string[]>([]);
  if(tool.ask==='笔画')return <MathTrial label="写正字" moves={tallyStrokes.map(()=>'再写一笔')}>
    {(step,fraction)=><TallyPicture tool={tool} step={step} fraction={fraction}/>}
  </MathTrial>;
  return <div className="bk-tally" data-paper-nav="">
    <div><span>点一下，标出数过的记号</span><button type="button" onClick={()=>set([])}>清除标记</button></div>
    {tool.rows.map(({name,marks},i)=><div key={i} role="group" aria-label={name}>
      <span>{name}</span>
      <div>{Array.from(marks,(mark,j)=>{
        const id=i+'-'+j;
        return <button key={id} type="button" aria-pressed={seen.includes(id)}
          aria-label={name+'第'+(j+1)+'个记号，'+(Number(mark)?'没写完的正字':mark)}
          onClick={()=>set(s=>s.includes(id)?s.filter(v=>v!==id):[...s,id])}>
          <svg viewBox="230 0 340 340" aria-hidden="true"><Glyph mark={mark}/></svg>
        </button>;
      })}</div>
    </div>)}
  </div>;
}
