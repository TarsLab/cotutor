/** 试点方格或边，保留自己数过的记号。最终答格由孩子填写，试点不代填数值。 */
import { useState } from 'react';
import { gridSquares,type AreaGrid } from '../../schema/book-math-area-grid.ts';
import { along } from '../../schema/book-math-straight.ts';
import { DotBoard } from './book-math-points.tsx';
import './book-math-paper-cut.css';
const grid='#39768a',mark='#a93921';
type Drawing=ReturnType<typeof gridSquares>;
function Tiles({plot,filled,segments}:{plot:Drawing;filled:number[];segments:number[]}){
  return <>
    {plot.tiles.map(({points,center:[x,y]},i)=><g key={i}>
      <polygon points={points.map(p=>p.join()).join(' ')} fill={filled.includes(i)?'#95dbc6':'#f2faf5'} stroke={grid} strokeWidth="3"/>
      {filled.includes(i)&&<circle cx={x} cy={y} r="5" fill="#006452"/>}
    </g>)}
    {segments.map(i=>{
      const {a,b}=plot.edges[i];
      return <path key={i} d={'M'+along(a,b,.06).join()+'L'+along(a,b,.94).join()} stroke={mark} strokeWidth="7"/>;
    })}
  </>;
}
export function AreaGridPicture({tool:t,step,fraction}:{tool:AreaGrid;step:number;fraction:number}){
  const plot=gridSquares(t),{rows,ring}=plot;
  const active=rows[step]??[];
  const filled=[...rows.slice(0,step).flat(),...active.slice(0,Math.floor(fraction*active.length))];
  const count=step>rows.length?ring.length:step===rows.length?Math.floor(fraction*ring.length):0;
  return <>
    <Tiles plot={plot} filled={filled} segments={t.outline?ring.slice(0,count).map(e=>plot.edges.indexOf(e)):[]}/>
    {t.outline&&step>=rows.length&&<circle cx={ring[0].a[0]} cy={ring[0].a[1]} r="8" fill={mark}/>}
  </>;
}
const toggle=(list:number[],i:number)=>list.includes(i)?list.filter(n=>n!==i):[...list,i];
export function AreaGridLab({tool:t}:{tool:AreaGrid}){
  const [filled,fill]=useState<number[]>([]),[segments,trace]=useState<number[]>([]),[line,mode]=useState(false);
  const plot=gridSquares(t);
  return <div className="bk-cutout bk-area-grid" data-paper-nav="">
    <DotBoard label={line?'点一段边作记号':'点一个方格作记号'} disabled={false} radius={plot.side*(line?.39:.62)}
      points={line?plot.edges.map(e=>e.mid):plot.tiles.map(c=>c.center)}
      pressed={i=>(line?segments:filled).includes(i)}
      select={i=>line?trace(toggle(segments,i)):fill(toggle(filled,i))}
      name={i=>(line?'小边':'小方格')+(i+1)}>
      <Tiles plot={plot} filled={filled} segments={segments}/>
    </DotBoard>
    <div>
      {t.outline?<button type="button" onClick={()=>mode(!line)}>{line?'改数方格':'改数边长'}</button>:<span>数一个点一个</span>}
      <button type="button" onClick={()=>{fill([]);trace([]);mode(false);}}>清空记号</button>
    </div>
  </div>;
}
