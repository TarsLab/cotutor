/**
 * 七巧板辨形、重叠比角、两小块拼角。自己做时可以反复移动板子，
 * 只有跟学会在角上画弧或直角记号。
 */
import { useState } from 'react';
import type { Point } from '../../schema/book-lesson-story.ts';
import { compareTiles, pairTiles, puzzle, type Tangram } from '../../schema/book-math-tangram.ts';
import { arc } from './book-math-angle.tsx';

const colors=['#f78739','#5ac56c','#eb5454','#f68abc','#61cdf4','#ffed25','#9756be'];
const teal='#04564d', ink='#17374d';
function Tile({points,i,faint=false}:{points:Point[];i:number;faint?:boolean}){
  return <polygon points={points.map(p=>p.join(',')).join(' ')} fill={faint?'#f3f3ef':colors[i]}
    stroke={faint?'#becbc9':ink} strokeLinejoin="round" strokeWidth="2.5"/>;
}
function Compare({mid,small,mark}:{mid:number;small:number;mark?:boolean}){
  const parts=compareTiles(mid,small);
  return <>
    {parts.map((p,i)=><Tile key={i} points={p} i={i*2}/>)}
    {mark && <path d={arc(parts[0][0],65,0,45)} fill="none" stroke={teal} strokeWidth="7" strokeLinecap="round"/>}
  </>;
}
function Pair({value,marks=0}:{value:number;marks?:number}){
  const [left,right]=pairTiles(value);
  return <>
    <Tile points={left} i={4}/>
    <Tile points={right} i={3}/>
    {marks>=1 && <path d="M374 91 L400 117 L426 91" fill="none" stroke={teal} strokeWidth="6" strokeLinejoin="round"/>}
    {marks>=2 && <path d={arc(left[0],56,0,45)} fill="none" stroke={teal} strokeWidth="6" strokeLinecap="round"/>}
  </>;
}
export function TangramPicture({tool,step,fraction}:{tool:Tangram;step:number;fraction:number}){
  const progress=step+fraction, f=(i:number)=>Math.max(0,Math.min(1,progress-i));
  if(tool.mode==='比角') return <Compare mid={f(1)} small={f(2)} mark={progress>=1}/>;
  if(tool.mode==='拼板') return <Pair value={f(1)} marks={Math.floor(progress)-2}/>;
  return <>{puzzle.map((p,i)=>{
    const group=i<5?0:i-4;
    return <Tile key={i} i={i} points={p} faint={progress>0&&progress<3 && group!==Math.max(0,Math.ceil(progress)-1)}/>;
  })}</>;
}

export function TangramLab({tool}:{tool:Tangram}){
  const [value,set]=useState(0);
  if(tool.mode==='辨形') return null;
  const compare=tool.mode==='比角', label=compare?'移动红板和蓝板':'移动粉色的板';
  return <div className="bk-net-paper">
    <svg viewBox="0 0 800 340" role="img" aria-label={compare?'三块大小不同的三角形板':'两块一样大的三角形板'}>
      {compare?<Compare mid={Math.min(1,value/50)} small={Math.max(0,value/50-1)}/>:<Pair value={value/100}/>}
    </svg>
    <div className="bk-math-options" data-paper-nav="">
      <button type="button" onClick={()=>set(0)}>分开</button>
      <input type="range" aria-label={label} value={value} min={0} max={100} onChange={e=>set(+e.target.value)}/>
      <button type="button" onClick={()=>set(100)}>{compare?'对齐':'拼好'}</button>
    </div>
  </div>;
}
