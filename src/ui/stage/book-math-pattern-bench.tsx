/** 拼图和创作台共用可撤回的格点板。选择同一块即可重新定位，在花边中允许重复取图和翻折。 */
import type { MathPanel } from './book-math-pen.ts';
import {useState} from 'react';
import type {Point} from '../../schema/book-lesson-story.ts';
import {patternBoard,patternRead,patternWork,piecePath,tileInk,type PatternBench,type Stamp} from '../../schema/book-math-pattern-bench.ts';
import {DotBoard} from './book-math-points.tsx';
const blue='#244969',palette=['#ffe386','#ee8270','#f7c2bb','#a8dcb9','#f1cc80','#fd8464','#a1c8e8'];
type Kit=PatternBench['kit'];
type Plot={kit:Kit;at(p:Point):Point};
function Shape({kit,at,stamp,opacity=1}:{stamp:Stamp;opacity?:number}&Plot){
  return <polygon points={piecePath(kit,stamp).map(at).join(' ')} fill={palette[stamp[0]]}
    stroke={blue} strokeWidth="2.3" strokeLinejoin="round" opacity={opacity}/>;
}
function Board({kit,at,placed}:Plot&{placed:Stamp[]}){
  const {width,height}=patternBoard(kit);
  return <>
    <g stroke="#a0bece" strokeWidth="1.3">
      {Array.from({length:width+1},(_,x)=><path key={x} d={'M'+at([x,0])+'L'+at([x,height])}/>)}
      {Array.from({length:height+1},(_,y)=><path key={y} d={'M'+at([0,y])+'L'+at([width,y])}/>)}
    </g>
    {placed.map((stamp,i)=><Shape key={i} {...{kit,at,stamp}}/>)}
  </>;
}
export function PatternBenchPicture({ pen, tool, step, fraction }: MathPanel<PatternBench>) {
  const {kit}=tool,{stamps,at}=patternWork(tool),s=stamps[step],{names}=patternBoard(kit);
  const ps=s?piecePath(kit,s):[];
  const [x,y]=ps.reduce(([x,y],p):Point=>[x+at(p)[0]/ps.length,y+at(p)[1]/ps.length],[0,0]);
  return <>
    <Board kit={kit} at={at} placed={stamps.slice(0,step)}/>
    {s&&pen(0, {
      transform: 'translate('+[(114-x)*(1-fraction),(170-y)*(1-fraction)]+')',
      content: <Shape kit={kit} at={at} stamp={s}/>,
    })}
    {pen(1, { blue, content: s?names[s[0]]:'看一看接缝' })}
  </>;
}
function Small({kit,part,r=0,mark=false}:{kit:Kit;part:number;r?:number;mark?:boolean}){
  const s:Stamp=[part,r,0,0],p=piecePath(kit,s);
  const w=Math.max(...p.map(a=>a[0])),h=Math.max(...p.map(a=>a[1])),scale=84/Math.max(w,h);
  const at=([x,y]:Point):Point=>[55+(x-w/2)*scale,55+(y-h/2)*scale];
  return <svg viewBox="0 0 110 110" aria-hidden="true">
    <Shape kit={kit} at={at} stamp={s}/>
    {mark&&<>
      <rect x={at([0,0])[0]} y={at([0,0])[1]} width={w*scale} height={h*scale} fill="none" stroke={blue} strokeDasharray="6 4" strokeWidth="2"/>
      <circle cx={at([.5,.5])[0]} cy={at([.5,.5])[1]} r="6" fill={blue} stroke="white" strokeWidth="2"/>
    </>}
  </svg>;
}
export function PatternBenchLab({tool:{kit},disabled,id,ink,onChange}:{tool:PatternBench;id:string;disabled:boolean;ink:Point[][];onChange(v:Point[][]):void}){
  const {width,height,trim,count,names}=patternBoard(kit),placed=patternRead(kit,ink)??[];
  const [[part,r],select]=useState([0,0]);
  const sample=piecePath(kit,[part,r,0,0]);
  const allowed=([x,y]:Point)=>sample.every(([u,v])=>x+u<=width&&y+v<=height);
  const pts:Point[]=Array.from({length:width*height},(_,i)=>[i%width,Math.floor(i/width)]);
  const at=([x,y]:Point):Point=>[6+x*60,6+y*60];
  const active=(i:number)=>placed.find(s=>s[0]===i);
  const point=([x,y]:Point)=>at([x+.5,y+.5]);
  const set=(i:number)=>{
    if(!allowed(pts[i])||trim&&placed.length===count)return;
    const next:Stamp[]=[...placed.filter(s=>trim||s[0]!==part),[part,r,...pts[i]]];
    onChange(tileInk(next));
    const missing=names.findIndex((_,j)=>!next.some(p=>p[0]===j));
    if(!trim&&missing!==-1)select([missing,0]);
  };
  return <div className="bk-mosaic">
    <div className="bk-mosaic-tools" data-paper-nav>
      <div className="bk-mosaic-tray">
        {names.map((n,i)=><button type="button" key={i} disabled={disabled} aria-label={n+'拼片'} aria-pressed={part===i}
          onClick={()=>select([i,trim?0:active(i)?.[1]??0])}>
          <Small kit={kit} part={i}/>{n}{!trim&&active(i)?'·已放':''}
        </button>)}
      </div>
      <div className="bk-mosaic-turn">
        <Small kit={kit} part={part} r={r} mark/>
        <div className="bk-math-options">
          <button type="button" disabled={disabled} onClick={()=>select([part,(r+1)%4+(r&4)])}>顺转90°</button>
          {trim&&<button type="button" disabled={disabled} onClick={()=>select([part,(8-r)%4+(r<4?4:0)])}>左右翻折</button>}
        </div>
      </div>
      <p>点方格放下黑点，黑点在外框左上格。{trim?'同一张可反复用。':'选已放的板可改位置。'}</p>
      <div className="bk-math-options">
        <span>{placed.length} / {count} 块</span>
        <button type="button" disabled={disabled||!placed.length} onClick={()=>{
          const last=placed.at(-1)!;select([last[0],last[1]]);onChange(tileInk(placed.slice(0,-1)));
        }}>取回一块</button>
        <button type="button" disabled={disabled||!placed.length} onClick={()=>{select([0,0]);onChange([]);}}>重摆</button>
      </div>
    </div>
    <DotBoard id={id} label={kit+'设计方格'} width={width*60+12} height={height*60+12} points={pts.map(point)}
      disabled={disabled||trim&&placed.length>=count} radius={41} name={i=>'第'+(pts[i][1]+1)+'行第'+(pts[i][0]+1)+'列'} select={set}>
      <Board kit={kit} at={at} placed={placed}/>
      {!disabled&&<g data-paper-nav>{pts.map((p,i)=>allowed(p)&&<circle key={i} cx={point(p)[0]} cy={point(p)[1]} r="3.9" stroke="#fff" strokeWidth="1.6" fill={blue}/>)}</g>}
    </DotBoard>
  </div>;
}
