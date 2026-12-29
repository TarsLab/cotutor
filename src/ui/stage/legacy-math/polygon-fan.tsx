/** 凸多边形的分割。只在跟学时展示一种剖分和分块编号，独立作答可以从任意顶点连线。 */
import {useState} from 'react';
import {diagonalInk,readDiagonals,fanPoints,fanWork,type PolygonFan} from '../../../schema/legacy-math/polygon-fan.ts';
import type {Point} from '../../../schema/book-lesson-story.ts';
import {along} from '../../../schema/legacy-math/straight.ts';
import {DotBoard} from './points.tsx';
const blue='#175682',green='#007165',gold='#a14610';
const label=(i:number)=>'ABCDEFGH'[i];
function Boundary({ps,marked}:{ps:Point[];marked?:number}){
  return <>
    <polygon points={ps.join(' ')} fill="none" stroke={blue} strokeWidth="4" strokeLinejoin="round"/>
    {ps.map(([x,y],i)=>{
      const angle=Math.atan2(y-170,x-400);
      return <g key={i}>
        <circle cx={x} cy={y} r={i===marked?12:7} fill={i===marked?gold:blue}/>
        <text x={x+27*Math.cos(angle)} y={y+23*Math.sin(angle)+9} fontSize="25" textAnchor="middle" fill={blue}>{label(i)}</text>
      </g>;
    })}
  </>;
}
export const PolygonFanPicture = { fanPoints, fanWork, along, Boundary };
export function PolygonFanLab({tool,ink,id,disabled,onChange}:{
  tool:PolygonFan;ink:Point[][];id:string;disabled:boolean;onChange(x:Point[][]):void
}){
  const [start,choose]=useState<number>(),ps=fanPoints(tool);
  const edges=readDiagonals(tool.sides,ink)??[];
  const connect=(a:number,b:number)=>{
    choose(undefined);if(a===b)return;
    const j=edges.findIndex(([x,y])=>x===Math.min(a,b)&&y===Math.max(a,b));
    onChange(diagonalInk(j<0?[...edges,[a,b]]:edges.filter((_,i)=>i!==j)));
  };
  const width=tool.sides===4?660:tool.sides===5?482:365;
  const positions=ps.map(([x,y]):Point=>[x-400+width/2,y+13]);
  return <div style={{width:'100%',maxWidth:tool.sides===4?585:426}}>
    <p data-paper-nav>点两个顶点或拖动连线。再连一次可撤掉这条线。</p>
    <DotBoard label="把图形分成三角形" id={id} points={positions} width={width} height={366}
      radius={43} name={i=>'顶点'+label(i)} disabled={disabled} join={connect} pressed={i=>start===i}
      select={i=>start===undefined?choose(i):connect(start,i)}>
      <g transform={'translate('+(width/2-400)+' 13)'}>
        <Boundary ps={ps} marked={start}/>
        {edges.map(([a,b],i)=><path key={i} d={'M'+ps[a]+'L'+ps[b]} stroke={green} strokeDasharray="9 6" strokeWidth="5"/>)}
      </g>
    </DotBoard>
    <div className="bk-math-options" data-paper-nav>
      <button type="button" disabled={disabled||!edges.length&&start===undefined}
        onClick={()=>start===undefined?onChange(diagonalInk(edges.slice(0,-1))):choose(undefined)}>退一步</button>
      <button type="button" disabled={disabled||!edges.length&&start===undefined}
        onClick={()=>{choose(undefined);onChange([]);}}>重新画</button>
    </div>
  </div>;
}
