/** 沿任意方向的底边滑动直角尺。独立作图记录孩子选的顶点和底上落点，微调时可查看垂直底边的辅助线。 */
import {useState} from 'react';
import type {Point} from '../../../schema/book-lesson-story.ts';
import {along} from '../../../schema/legacy-math/straight.ts';
import {altitudeInk,altitudeRead,divisions,heightPlot,type TriangleHeight} from '../../../schema/legacy-math/triangle-height.ts';
import {DotBoard} from './points.tsx';

const blue='#235578',orange='#a5490b',green='#007669';
type Plot=ReturnType<typeof heightPlot>;
function Shape({plot,base,vertex}:{plot:Plot;base:boolean;vertex?:number}){
  const {names,points,a,end}=plot;
  const mid=along(along(a,end,.5),points[2],1/3);
  return <>
    <polygon points={points.join(' ')} stroke={blue} fill="#eef6ff" strokeWidth="4" strokeLinejoin="round"/>
    {base&&<path d={'M'+a+'L'+end} stroke={orange} strokeWidth="8" strokeLinecap="round"/>}
    {points.map(([x,y],i)=>{
      const theta=Math.atan2(y-mid[1],x-mid[0]);
      return <g key={i}>
        <circle cx={x} cy={y} r={vertex===i?12:7} fill={vertex===i?green:blue}/>
        <text x={x+33*Math.cos(theta)} y={y+32*Math.sin(theta)+10} fontSize="34" fill={blue} textAnchor="middle">{names[i]}</text>
      </g>;
    })}
  </>;
}
function Square({plot,f,guide=false}:{plot:Plot;f:number;guide?:boolean}){
  const {axis:[x,y],normal:[u,v],height,a,end}=plot;
  const [px,py]=along(a,end,f);
  const s=plot.ratio<.5?1:-1;
  const room=(p:number,d:number,max:number)=>d>0?(max-p-7)/d:d<0?(7-p)/d:Infinity;
  const leg=Math.min(height,room(px,u,800),room(py,v,340));
  const base=Math.min(100,room(px,s*x,800),room(py,s*y,340));
  return <g transform={'matrix('+[s*x,s*y,u,v,px,py].join(' ')+')'}>
    {guide&&<path d={'M0 0V'+leg+'L'+base+' 0Z'} fill="#60bea137" stroke={green} strokeWidth="3"/>}
    <path d="M0 21H21V0" fill="none" stroke={green} strokeWidth="4"/>
  </g>;
}
export function TriangleHeightPicture({tool,step,fraction}:{tool:TriangleHeight;step:number;fraction:number}){
  const plot=heightPlot(tool),{c,foot,ratio}=plot,start=ratio<.5?.75:.25;
  const pos=start+(ratio-start)*(step===2?fraction:1);
  return <>
    <Shape plot={plot} base={step+fraction>=1} vertex={step+fraction>=2?2:undefined}/>
    {step>=2&&step<4&&<Square plot={plot} f={pos} guide/>}
    {step>=3&&<path d={'M'+c+'L'+along(c,foot,step===3?fraction:1)} stroke={green} strokeWidth="6" strokeDasharray="12 6"/>}
    {step+fraction>=4&&<Square plot={plot} f={ratio}/>}
  </>;
}
export function TriangleHeightLab({tool,ink,disabled,id,onChange}:{
  tool:TriangleHeight;ink:Point[][];disabled:boolean;id:string;onChange(x:Point[][]):void
}){
  const [guide,show]=useState(false);
  const plot=heightPlot(tool),{names,points,dots,at,foot,ratio,snaps}=plot;
  const state=altitudeRead(ink),from=state?.from,k=state?.k;
  const land=k===undefined?undefined:snaps(k)?foot:at(k);
  const place=(i:number)=>i<2?i*divisions:i-2;
  const draw=(i:number,j:number)=>{
    if(i<3&&j!==2)onChange(altitudeInk(i,place(j)));
    else if(j<3&&i!==2)onChange(altitudeInk(j,place(i)));
  };
  const adjust=(n:number)=>{
    if(from===undefined||k===undefined)return;
    onChange(altitudeInk(from,Math.min(divisions,Math.max(0,k+n))));
  };
  return <div style={{width:'100%',maxWidth:630}}>
    <p data-paper-nav>橙色的 {names.slice(0,2)} 是底。从一个顶点拖到底上，也可以先点顶点再点底边。</p>
    <DotBoard label="向底边画高" id={id} points={dots} disabled={disabled} join={draw} radius={48}
      select={i=>{
        if(i<3&&(from===undefined||state?.k!==undefined||i===2))onChange(altitudeInk(i));
        else if(from!==undefined)draw(from,i);
      }}
      name={i=>i<3?'顶点'+names[i]:'从'+names[0]+'向'+names[1]+'第'+place(i)+'格'} pressed={i=>i<3?from===i:k===place(i)}>
      <Shape plot={plot} base vertex={from}/>
      {guide&&k!==undefined&&<Square plot={plot} f={snaps(k)?ratio:k/divisions} guide/>}
      {land&&from!==undefined&&<>
        <path d={'M'+points[from]+'L'+land} stroke={blue} strokeWidth="6"/>
        <circle cx={land[0]} cy={land[1]} r="9" fill={green}/>
      </>}
    </DotBoard>
    <div className="bk-math-options" data-paper-nav>
      <button type="button" disabled={disabled||k===undefined||!k} onClick={()=>adjust(-1)}>向 {names[0]} 移</button>
      <button type="button" disabled={disabled||k===undefined||k===divisions} onClick={()=>adjust(1)}>向 {names[1]} 移</button>
      <button type="button" disabled={disabled||k===undefined} onClick={()=>show(!guide)}>{guide?'收起直角尺':'放上直角尺'}</button>
      <button type="button" disabled={disabled||!state} onClick={()=>onChange([])}>重新画</button>
    </div>
  </div>;
}
