/** 跟学和试摆使用相同折痕与边长。试摆可以倒回任意位置，交卷图不保留试摆状态。 */
import { useState } from 'react';
import type { Point } from '../../schema/book-lesson-story.ts';
import { craftActions,paperOutline,pinches,rulers,tucked,type Craft } from '../../schema/book-math-paper-craft.ts';
import { along } from '../../schema/book-math-straight.ts';
import './book-math-paper-cut.css';

const edge='#1f657e',light='#c5e9ed',dark='#72cfc9',orange='#bd4b2d';
const clamp=(x:number)=>Math.min(1,Math.max(0,x));
const points=(ps:Point[])=>ps.map(p=>p.join()).join(' ');
const Folded=({ps,fill=light}:{ps:Point[];fill?:string})=>
  <polygon points={points(ps)} fill={fill} stroke={edge} strokeWidth="3.5" strokeLinejoin="round"/>;
function Corners({stage}:{stage:number}){
  return <>
    <Folded ps={paperOutline(stage)}/>
    {pinches.map((p,i)=>{
      const q=tucked(p,1),a:Point=[p[0],q[1]],b:Point=[q[0],p[1]];
      return <g key={i}>
        {stage>i && <Folded ps={[a,tucked(p,clamp(stage-i)),b]} fill={dark}/>}
        {stage>=i&&stage<i+1 && <path d={'M'+a.join()+'L'+b.join()} stroke={orange} strokeWidth="4" strokeDasharray="6 5"/>}
      </g>;
    })}
  </>;
}
function Square({stage}:{stage:number}){
  const folded=clamp(stage)-clamp(stage-2);
  const corner=along([220,52],[456,288],(1-Math.cos(Math.PI*folded))/2);
  const right=456+122*Math.cos(Math.PI*clamp(stage-1));
  const band=<Folded ps={[[456,52],[right,52],[right,288],[456,288]]} fill="#fbe3a1"/>;
  return <>
    {stage>1.5 && band}
    <Folded ps={[[220,288],[456,52],[456,288]]}/>
    <Folded ps={[[220,288],corner,[456,52]]} fill={folded>.5?dark:light}/>
    {stage<=1.5 && band}
    <path d="M220 288L456 52" fill="none" stroke={orange} strokeWidth="4" strokeDasharray="8 6"/>
    <path d={'M220 288L'+corner.join()} stroke="#2361ac" strokeWidth="7" strokeLinecap="round"/>
    {stage>=3&&<path d="M220 52H456V288H220Z" fill="none" stroke={edge} strokeWidth="6"/>}
  </>;
}
function Envelope({stage}:{stage:number}){
  const open=clamp(stage-1)-clamp(stage-2)+clamp(stage-3);
  return <>
    <Folded ps={[[stage<=3?307:370,98],[586,98],[586,232],[307,232]]} fill="#84cdeb"/>
    <g transform={'translate('+(-210*open)+' 0)'}>
      <rect x="236" y="65" width="265" height="200" fill="#ffdeb1" stroke="#946a35" strokeWidth="3"/>
      <path d="M236 65L368 175L501 65M236 265L344 156M501 265L392 156" fill="none" stroke="#b87c43" strokeWidth="3"/>
    </g>
  </>;
}
function Rulers({t,stage}:{t:Craft;stage:number}){
  const {a,b}=rulers(t,clamp(stage-1));
  const [x,y]=a[0],[u,v]=a[2];
  return <>
    {[a,b].map((ps,i)=>{
      const mid=ps.reduce<Point>(([x,y],[u,v])=>[x+u/3,y+v/3],[0,0]);
      return <g key={i}>
        <Folded ps={ps} fill={i?'#ffe0a6':light}/>
        <Folded ps={ps.map(p=>along(mid,p,.48))} fill="#fff"/>
      </g>;
    })}
    <path d={'M'+a[0].join()+'L'+a[2].join()} fill="none" stroke={orange} strokeWidth="4" strokeDasharray="8 6"/>
    {stage>=2 && <g opacity={clamp(stage-2)}>{[[x,y,1,1],[u,y,-1,1],[u,v,-1,-1],[x,v,1,-1]].map(([a,b,i,j],k)=>
      <path key={k} d={'M'+(a+i*26)+' '+b+'v'+j*26+'h'+(-i*26)} fill="none" stroke={orange} strokeWidth="5"/>)}</g>}
  </>;
}
export function CraftPicture({tool,step,fraction}:{tool:Craft;step:number;fraction:number}){
  const stage=step+fraction;
  if(tool.model==='折角')return <Corners stage={stage}/>;
  if(tool.model==='折方形')return <Square stage={stage}/>;
  if(tool.model==='信封')return <Envelope stage={stage}/>;
  return <Rulers t={tool} stage={stage}/>;
}
export function CraftLab({tool}:{tool:Craft}){
  const [value,set]=useState(0),frames=craftActions(tool);
  const step=Math.floor(value/100),last=frames.length;
  return <div data-paper-nav="" className="bk-cutout">
    <svg viewBox="0 0 800 340" role="img" aria-label={tool.model}><CraftPicture tool={tool} step={step} fraction={value/100-step}/></svg>
    <div>
      <button type="button" onClick={()=>set(0)}>重试</button>
      <input type="range" min="0" max={last*100} aria-label="前后试一试" value={value} onChange={e=>set(+e.currentTarget.value)}/>
      <button type="button" disabled={step>=last} onClick={()=>set((step+1)*100)}>{frames[step]?.text??'摆好了'}</button>
    </div>
  </div>;
}
