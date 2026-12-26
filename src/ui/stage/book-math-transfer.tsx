/**
 * 沿一条直线截取等长线段。图尺题先让孩子量好自己的 AB，圆规照取这个开度。
 * 有样线时照样线量取。每次落点都可撤回或微调，左右都能作图，换屏后从原笔恢复。
 */
import { useState } from 'react';
import { ruler } from '../../schema/book-distance-board.ts';
import type { Point } from '../../schema/book-lesson-story.ts';
import { along, between } from '../../schema/book-math-straight.ts';
import { readStrides, stepPoint, strideInk, swing, transferLimit, transferStart, type Span, type Transfer } from '../../schema/book-math-compass.ts';
import { Scale } from './book-distance-lesson.tsx';
import { Legs, pathLine, TickArc } from './book-math-compass.tsx';

const ink='#193f50', green='#087468', blue='#17629a';
function Dot({point:[x,y],name}:{point:Point;name:string}) {
  return <>
    <circle cx={x} cy={y} r="7" fill={ink}/>
    {name && <text x={x} y={y-31} fontSize="28" textAnchor="middle" fill={ink} fontStyle="italic">{name}</text>}
  </>;
}
function Track({tool,points}:{tool:Transfer;points:Point[]}){
  const {given}=transferStart(tool);
  const scale=tool.source==='图尺';
  return <>
    {scale ? <>
      <Scale rule={ruler([70,231],82.5,8)}/>
      <text x="715" y="333" fill={ink} fontSize="20" textAnchor="middle">厘米</text>
    </> : <>
      <path d={pathLine(given)} stroke={ink} strokeWidth="4"/>
      <Dot point={given[0]} name="A"/><Dot point={given[1]} name="B"/>
    </>}
    <path d="M46 204H752" stroke={ink} strokeWidth="3"/>
    <text x="775" y="210" fontStyle="italic" fontSize="29" textAnchor="middle" fill={ink}>l</text>
    {points.map((p,i)=>{
      const name=scale?'ABC'[i]:!i?'C':i===tool.count?'D':'';
      const q=points[i-1];
      return <g key={i}>
        {i>0 && <path d={pathLine([q,p])} stroke={i%2?blue:green} strokeWidth="7" strokeLinecap="round"/>}
        {i>(scale?1:0) && <TickArc pair={[q,p]}/>}
        {scale && <path d={'M'+p[0]+' 204v27'} stroke={green} strokeWidth="2.5" strokeDasharray="4 3"/>}
        <Dot point={p} name={name}/>
      </g>;
    })}
  </>;
}

export function TransferPicture({tool,step,fraction}:{tool:Transfer;step:number;fraction:number}){
  const {targets,given}=transferStart(tool);
  const scale=tool.source==='图尺';
  const initial=scale?1:0;
  const k=step-2+initial;
  const visible=step===0?!fraction?0:initial : step===1?initial:k+1;
  const line=step===1?along(...given,fraction):undefined;
  const source:Span=k===initial?given:[targets[k-1],targets[k]];
  const legs=k>=initial && k<tool.count ? swing(source,[targets[k],targets[k+1]],fraction) : undefined;
  return <>
    <Track tool={tool} points={targets.slice(0,visible)}/>
    {line && <path d={pathLine([given[0],line])} stroke={blue} strokeWidth="7"/>}
    {legs && <Legs pair={legs} full={between(...given)}/>}
    {step===0 && <circle cx={given[0][0]} cy={given[0][1]} r="16" stroke={blue} strokeWidth="4" fill="none"/>}
    {step>1 && <text x="533" y="46" fontSize="26" fill={green} textAnchor="middle">
      {k>=tool.count?'数一数一共画了几段':'开度不变，接着上一段画'}</text>}
  </>;
}

export function StridePaper({tool,id,ink,disabled,onChange}:{
  tool:Transfer;id:string;ink:Point[][];disabled:boolean;onChange(ink:Point[][]):void;
}){
  const [open,take]=useState(false);
  const scale=tool.source==='图尺',limit=transferLimit(tool);
  const points=readStrides({kind:'strides',label:'',limit,count:tool.count},ink)??[];
  const n=points.length, done=n===tool.count+1, at=points.at(-1)??0;
  const size=!scale ? tool.length : n<2 ? 0 : Math.abs(points[1]-points[0]);
  const point=(i:number)=>stepPoint(limit,i);
  const allowed=(i:number)=>!disabled && i>=0 && i<=limit;
  const save=(next:number[])=>{ if(!disabled) onChange(strideInk(next)); };
  function place(i:number) {
    if(!allowed(i) || i===at && n || done) return;
    save([...points,i]);take(false);
  }
  function adjust(i:number) {
    if (!allowed(i) || i===points.at(-2)) return;
    save([...points.slice(0,-1),i]);take(false);
  }
  const hint=done ? '可微调末点或退一步重画': n===0?'在直线上点出起点'+(scale?' A':' C'):
    !size ? '在尺上找到另一端，点出 B':'可以用圆规接着画，也可以直接点下一处';
  const direction=at+size<=limit?1:-1;
  return <div className="bk-net-paper">
    <svg viewBox="0 0 800 340" role="group" aria-label="在直线上截取等长的线段" data-paper-cell={id}
      style={{touchAction:'manipulation'}} onClick={e=>{
        const m=e.currentTarget.getScreenCTM();
        if(!m || disabled) return;
        const {x,y}=new DOMPoint(e.clientX,e.clientY).matrixTransform(m.inverse());
        if(y<153 || y>(scale?316:265) || x<53 || x>747) return;
        place(Math.min(limit,Math.max(0,Math.round((x-70)*limit/660))));
      }}>
      <Track tool={tool} points={points.map(point)}/>
      {open && size>0 && !done && allowed(at+direction*size) && <g data-paper-nav="">
        <Legs pair={[point(at),point(at+direction*size)]} side={direction} full={size*660/limit}/>
      </g>}
    </svg>
    <div className="bk-math-options" data-paper-nav="">
      <span>{hint}</span>
      {n>0 && size>0 && !done && <>
        <button type="button" disabled={disabled} aria-pressed={open} onClick={()=>take(!open)}>{open?'收起圆规':'取 AB 的长'}</button>
        {open && ([-1,1] as const).map(dir=><button key={dir} type="button" disabled={!allowed(at+dir*size)}
          onClick={()=>place(at+dir*size)}>{dir===1?'向右截取':'向左截取'}</button>)}
      </>}
    </div>
    <div className="bk-math-options" data-paper-nav="">
      <button type="button" disabled={!allowed(at-1)||at-1===points.at(-2)} onClick={()=>adjust(at-1)}>左一格</button>
      <button type="button" disabled={!allowed(at+1)||at+1===points.at(-2)} onClick={()=>adjust(at+1)}>右一格</button>
      <button type="button" disabled={disabled || !n} onClick={()=>{take(false);save(points.slice(0,-1));}}>退一步</button>
      <button type="button" disabled={disabled || !n} onClick={()=>{take(false);save([]);}}>重画</button>
    </div>
  </div>;
}
