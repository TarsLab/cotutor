/**
 * 用图尺读每一条边，或把各段依次移到同一直线上。独立作答可以自己操作圆规，
 * 只有孩子在下方图尺上画的那一段才交卷。
 */
import { useState } from 'react';
import type { Point } from '../../schema/book-lesson-story.ts';
import type { Span } from '../../schema/book-math-compass.ts';
import { edgeColor, isReading, middle, perimeterPlot, transport, type Perimeter } from '../../schema/book-math-perimeter.ts';
import { RulerPaper } from './book-math-ruler.tsx';
import './book-math-paper-cut.css';

const ink='#214d63',red='#bc4c1c';
const stroke=([a,b]:Span)=>'M'+a.join(' ')+'L'+b.join(' ');
function Rule({limit}:{limit:number}){
  return <g>
    <rect x="54" y="252" width="692" height="76" rx="7" stroke="#a2884d" strokeWidth="2.5" fill="#fff3cb"/>
    {Array.from({length:limit*10+1},(_,i)=>{
      const x=70+i*66/limit;
      return <g key={i}>
        <path d={'M'+x+' 252v'+(i%10===0?33:i%5===0?22:13)} stroke={ink} strokeWidth={i%5?1.4:2.5}/>
        {i%10===0&&<text x={x} y="315" fill={ink} fontSize="25" textAnchor="middle">{i/10}</text>}
      </g>;
    })}
    <text x="774" y="274" fill={ink} textAnchor="middle" fontSize="20">厘米</text>
  </g>;
}
function Pins({span}:{span:Span}) {
  const [[x,y],[u,v]]=span;
  const [a,b]=middle(span);
  const h=Math.hypot(x-u,y-v),s=Math.min(90,Math.max(50,h*.62));
  const hub:Point=[a+s*(v-y)/h,b-s*(u-x)/h];
  if(hub[1]<16)hub[1]=16;
  return <>
    <path d={'M'+x+' '+y+'L'+hub.join(' ')+'L'+u+' '+v} stroke="#348b87" strokeWidth="6" fill="none" strokeLinecap="round"/>
    <circle cx={hub[0]} cy={hub[1]} r="8" stroke={ink} strokeWidth="3" fill="#f7de96"/>
  </>;
}
export function PerimeterPicture({tool:t,step,fraction,reading=false}:{tool:Perimeter;step:number;fraction:number;reading?:boolean}){
  const {paths,legs}=perimeterPlot(t),measure=isReading(t),both=!!t.other;
  const k=Math.min(step-1,legs.length-1),active=legs[k],complete=step>legs.length;
  const stand=active&&transport(active,complete?1:fraction);
  return <>
    {paths.map((ps,i)=><polygon key={i} points={ps.map(p=>p.join()).join(' ')} fill="#edf7f8" stroke={ink} strokeWidth="3"/>)}
    {legs.map((leg,i)=><g key={i}>
      {i<=k&&<path d={stroke(leg.from)} stroke={edgeColor(leg.side)} strokeWidth={k===i?8:5} strokeLinecap="round" fill="none"/>}
      {!measure&&i<k&&<path d={stroke(leg.to)} stroke={edgeColor(leg.side)} strokeWidth="8" fill="none"/>}
      {!measure&&i<k&&<circle cx={leg.to[0][0]} cy={leg.to[0][1]} r="5" fill={ink}/>}
    </g>)}
    {both?<g>
      <path d="M70 204V306M70 220H730M70 288H730" stroke="#748a92" strokeWidth="2" fill="none" strokeDasharray="6 7"/>
      {[220,288].map((y,i)=><text key={y} x="32" y={y+9} textAnchor="middle" fill={ink} fontSize="24">{i?'右图':'左图'}</text>)}
    </g>:t.mode==='示范'?<path d="M70 243H730" stroke="#8eaaaf" strokeWidth="3"/>:<Rule limit={t.limit}/>}
    {measure&&!reading&&legs.map((leg,i)=>{
      if(!complete&&i>=k)return null;
      const [x,y]=middle(leg.from);
      const n=Math.round((leg.to[1][0]-leg.to[0][0])*t.limit/660);
      return <g key={i}>
        <circle cx={x} cy={y} r="16" fill="white" stroke={edgeColor(i)} strokeWidth="2.5"/>
        <text x={x} y={y+8} fontSize="24" fontWeight="bold" textAnchor="middle" fill={ink}>{n}</text>
      </g>;
    })}
    {step===0&&<circle cx={paths[0][0][0]} cy={paths[0][0][1]} r="9" fill={red}/>}
    {stand && !(measure&&complete&&!reading) && <>
      {!measure&&!complete&&<Pins span={stand}/>}
      <path d={stroke(stand)} stroke={edgeColor(active.side)} strokeWidth="8" strokeLinecap="round" fill="none"/>
      {stand.map(([x,y],i)=><circle key={i} cx={x} cy={y} r="6" fill={ink}/>)}
    </>}
    {!both && <text x="105" y="102" fontSize="26" fill={ink} textAnchor="middle">
      {complete?(t.mode==='量面积'?'长 × 宽':measure?'合起来':'一周'):step?'第 '+step+' 条':'起点'}
    </text>}
    {both&&complete&&<path d={'M'+stand[1][0]+' 201V305'} stroke={red} strokeDasharray="6 6" strokeWidth="2.5"/>}
  </>;
}
export function PerimeterLab({tool,id,ink,disabled,onChange}:{tool:Perimeter;id?:string;ink:Point[][];disabled:boolean;onChange(p:Point[][]):void}){
  const [x,set]=useState(0),n=perimeterPlot(tool).legs.length,k=Math.floor(x/100);
  const measure=isReading(tool);
  return <>
    <div className="bk-cutout" data-paper-nav="">
      <svg viewBox="0 0 800 340" role="img" aria-label={measure?'逐边量长度':'移取各边的长度'}>
        <PerimeterPicture tool={tool} reading step={x===n*100?n+1:Math.ceil(x/100)} fraction={x>0&&x%100===0?1:x/100-k}/>
      </svg>
      <div>
        <button type="button" onClick={()=>set(0)}>从头量</button>
        <input type="range" aria-label="移动量得的边" min="0" max={n*100} value={x} onChange={e=>set(+e.currentTarget.value)}/>
        <button type="button" disabled={k>=n} onClick={()=>set(100*(k+1))}>{k>=n?'量完了':
          tool.mode==='量面积'?(k===0?'量长':'量宽'):(measure?'量':'接')+(tool.other?(k<tool.points.length?'左图':'右图'):'')+'第'+(k>=tool.points.length?k-tool.points.length+1:k+1)+'条'}</button>
      </div>
    </div>
    {tool.mode==='移取'&&id&&<RulerPaper tool={{kind:'empty',limit:tool.limit}} {...{id,ink,disabled,onChange}}/>}
  </>;
}
