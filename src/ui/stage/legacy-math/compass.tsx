/**
 * 针脚和笔尖分别落在两个端点，提起时锁住两脚间距。折线路线要接着上一次的落点量，
 * 不能把起点和终点直接连起来。答卷的试量从原图起步，不带跟学中的结论。
 */
import { useState } from 'react';
import type { Point } from '../../../schema/book-lesson-story.ts';
import { along, between } from '../../../schema/legacy-math/straight.ts';
import { measurePath, swing, type Compass, type Span } from '../../../schema/legacy-math/compass.ts';

const blue='#166395', green='#027567', orange='#ba4e14', ink='#193f50';
export const pathLine=(p:Point[])=>'M'+p.map(pt=>pt.join(' ')).join('L');
export function Legs({pair:[a,b],full,side=1}:{pair:Span;full:number;side?:number}){
  const d=between(a,b);
  if (d<1) return <circle cx={a[0]} cy={a[1]} r="10" fill={blue}/>;
  const x=(b[0]-a[0])/d,y=(b[1]-a[1])/d;
  const [u,v]=along(a,b,.5);
  // 两脚等长。张开时手柄相应下降，平移和旋转时不再改变高度。
  const h=Math.sqrt(Math.max(0,(full**2-d**2)/4)+72**2);
  const top:Point=[u+side*y*h,v-side*x*h];
  const stem=along([u,v],top,(h+28)/h);
  const [m,n]=top, [p,q]=stem;
  return <g strokeLinejoin="round">
    <path d={pathLine([top,stem])} stroke={ink} strokeWidth="14" strokeLinecap="round"/>
    {[a,b].map((foot,i)=>{
      const lead=along(foot,top,.18);
      return <g key={i}>
        <path d={pathLine([top,lead])} stroke={i?'#147d72':'#3d8199'} strokeWidth="15" strokeLinecap="round"/>
        <path d={pathLine([along(top,foot,.14),lead])} stroke={i?'#69cbb4':'#84c4d6'} strokeWidth="5" strokeLinecap="round"/>
        <path d={pathLine([lead,foot])} stroke={i?orange:ink} strokeWidth="5" strokeLinecap="round"/>
        <circle cx={foot[0]} cy={foot[1]} r="9" fill="none" stroke={i?orange:ink} strokeWidth="3"/>
      </g>;
    })}
    <circle cx={m} cy={n} r="13" fill="#d8eceb" stroke={ink} strokeWidth="4"/>
    <circle cx={m} cy={n} r="4" fill={ink}/>
    <circle cx={p} cy={q} r="6" fill="#4a7477"/>
  </g>;
}

export function TickArc({pair:[a,b]}:{pair:Span}){
  const size=between(a,b), t=Math.min(.36,24/size);
  const [x,y]=[b[0]-a[0],b[1]-a[1]], c=Math.cos(t), s=Math.sin(t);
  const start=[a[0]+x*c+y*s,a[1]+y*c-x*s], end=[a[0]+x*c-y*s,a[1]+y*c+x*s];
  return <path d={'M'+start.join(' ')+'A'+size+' '+size+' 0 0 1 '+end.join(' ')}
    stroke={orange} strokeWidth="4" fill="none"/>;
}

function Tag({at:[x,y],title,vertical=false}:{at:Point;title:string;vertical?:boolean}){
  const u=vertical?x+36:x;
  const v=vertical ? (y<170?y+10:y+40) : y>266?y-32:y+51;
  return <g>
    <circle cx={x} cy={y} r="6" fill={ink}/>
    <text x={u} y={v} fontStyle="italic" fontSize="28" fill={ink} textAnchor="middle">{title}</text>
  </g>;
}
function Decor({tool}:{tool:Compass}){
  if(!tool.decor) return null;
  return <g fill="none" stroke={ink} strokeWidth="3">
    {[tool.path,tool.other].map((points,i)=>points.map(([x,y],j)=>{
      const sign=i===j ? 1 : -1;
      return tool.decor==='圆环' ? <circle key={j} cx={x+sign*23} cy={y} r="23"/> :
        <path key={j} d={'M'+(x-sign*34)+' '+(y-22)+'L'+x+' '+y+'L'+(x-sign*34)+' '+(y+22)}/>;
    }))}
  </g>;
}

export function CompassPicture({tool,step,fraction}:{tool:Compass;step:number;fraction:number}) {
  const {path,other}=tool, {marks}=measurePath(tool);
  const routes=path.length>2;
  const names=routes ? ['起点','终点','起点','终点'] : tool.names??['A','B','C','D'];
  const n=path.length-1, progress=step+fraction;
  const ii=Math.min(n-1,Math.max(0,Math.floor((step-1)/2)));
  const take:Span=[path[ii],path[ii+1]], put:Span=[marks[ii],marks[ii+1]];
  const turn=Math.min(1,Math.max(0,progress-ii*2-2)), open=Math.min(1,Math.max(0,progress-ii*2-1));
  const pair:Span=turn>0 ? swing(take,put,turn):[take[0],along(...take,open)];
  const startHeight=(take[0][1]+take[1][1])/2;
  const side=startHeight<114 && put[1][1]<215 ? -1:1;
  return <>
    {routes && <g textAnchor="middle" fontSize="35" fill={ink}>
      <text x="78" y={path[0][1]+9}>①</text>
      <text x="78" y={other[0][1]+9}>②</text>
    </g>}
    <Decor tool={tool}/>
    {[path,other].map((p,i)=>{
      const a=p[0], b=p.at(-1)!, up=Math.abs(b[1]-a[1])>Math.abs(b[0]-a[0]);
      return <g key={i}>
        <path d={pathLine(p)} fill="none" stroke={ink} strokeWidth="4" strokeLinejoin="round"/>
        <Tag at={a} title={names[i*2]} vertical={up}/>
        <Tag at={b} title={names[i*2+1]} vertical={up}/>
      </g>;
    })}
    {path.slice(1).map((p,i)=>{
      const k=Math.min(1,Math.max(0,progress-1-i*2)), color=i%2?blue:green;
      if(!k) return null;
      return <g key={i}>
        <path d={pathLine([path[i],along(path[i],p,k)])} stroke={color} strokeWidth="6"/>
        {progress>=3+i*2 && <>
          <path d={pathLine([marks[i],marks[i+1]])} stroke={color} strokeWidth="7"/>
          <TickArc pair={[marks[i],marks[i+1]]}/>
        </>}
      </g>;
    })}
    {step<=n*2 && open===1 && <Legs pair={pair} full={between(...take)} side={side}/>}
    {step<=n*2 && open<1 && <circle cx={pair[0][0]} cy={pair[0][1]} r="10" fill="none" stroke={blue} strokeWidth="4"/>}
  </>;
}

export function CompassLab({tool}:{tool:Compass}){
  const [step,jump]=useState(0);
  const last=(tool.path.length-1)*2;
  return <div className="bk-net-paper" data-paper-nav="">
    <svg viewBox="0 0 800 340" role="img" aria-label="用圆规比较两条线的长度" style={{touchAction:'pan-y',cursor:'auto'}}>
      <CompassPicture tool={tool} step={step===last?last+1:step} fraction={step?1:0}/>
    </svg>
    <div className="bk-math-options">
      <button type="button" onClick={()=>jump(0)}>放回去</button>
      <button type="button" disabled={step===last} onClick={()=>jump(step+1)}>
        {step===last?'移取完了':step%2?'保持开度，移过去':step?'量下一段':'用圆规量第一段'}</button>
    </div>
  </div>;
}
