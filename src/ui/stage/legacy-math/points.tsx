/**
 * 数学作图共用的点按和拖动。先把指尖还原到题图坐标，再吸到最近的点。
 * 有的触屏短按会取消指针后另发 click。只为原地短按补这一次，以免重复落笔。
 */
import { useRef, useState, type PointerEvent, type ReactNode } from 'react';
import type { Point } from '../../../schema/book-lesson-story.ts';
import { capturePencil } from '../pencil.tsx';

interface Props {
  id?: string;
  label:string;
  points:Point[];
  disabled:boolean;
  width?:number;
  height?:number;
  radius?:number;
  children:ReactNode;
  name(i:number):string;
  select(i:number):void;
  join?(a:number,b:number):void;
  preview?(i:number,p:Point):ReactNode;
  pressed?(i:number):boolean|undefined;
}
type Pointer=PointerEvent<SVGSVGElement>;
export function DotBoard({id,label,points,disabled,width=800,height=340,radius=40,children,name,select,join,preview,pressed}:Props) {
  const gesture=useRef<{id:number;from:number;moved:boolean;x:number;y:number}|undefined>(undefined);
  const click=useRef<number|undefined>(undefined);
  const [cursor,aim]=useState<Point>();
  function locate(e:Pick<Pointer,'clientX'|'clientY'|'currentTarget'>) {
    const m=e.currentTarget.getScreenCTM();
    if (!m) return {i:-1};
    const {x,y}=new DOMPoint(e.clientX,e.clientY).matrixTransform(m.inverse());
    let distance=radius, i=-1;
    for(const [k,[u,v]] of points.entries()){
      const d=Math.hypot(x-u,y-v);
      if(d<distance){ distance=d; i=k; }
    }
    return {i,point:[x,y] as Point};
  }
  const cancel=(e:Pointer)=>{
    const p=gesture.current;
    if(p?.id!==e.pointerId) return;
    if(e.pointerType==='touch' && !p.moved) click.current=p.from;
    gesture.current=undefined; aim(undefined);
  };
  return <svg className="bk-dot-board" style={{touchAction:join?"none":undefined}} data-paper-cell={id} viewBox={'0 0 '+width+' '+height} role="group" aria-label={label}
    onPointerDown={e=>{
      click.current=undefined;
      if (disabled || e.button!==0 || gesture.current) return;
      const {i}=locate(e);
      if (i<0) return;
      e.stopPropagation();
      capturePencil(e);
      gesture.current={id:e.pointerId,from:i,moved:false,x:e.clientX,y:e.clientY};
    }}
    onPointerMove={e=>{
      const p=gesture.current;
      if (p?.id!==e.pointerId) return;
      const {i,point}=locate(e);
      if(i!==p.from) p.moved=true;
      if(join && p.moved) aim(i>=0 ? points[i] : point);
    }}
    onPointerUp={e=>{
      const p=gesture.current;
      if(p?.id!==e.pointerId) return;
      gesture.current=undefined; aim(undefined);
      // 放大手写格在抬手的捕获阶段收起，整张答卷可能已经移位。原地轻点按落指时的点算。
      const i=!p.moved && Math.hypot(e.clientX-p.x,e.clientY-p.y)<=4 ? p.from : locate(e).i;
      if (i<0 || disabled) return;
      if(i!==p.from) join?.(p.from,i);
      else if(!p.moved) select(i);
    }}
    onPointerCancel={cancel} onLostPointerCapture={cancel}
    onClick={e=>{
      const i=click.current; click.current=undefined;
      if(!disabled && i!==undefined && i===locate(e).i) select(i);
    }}>
    {children}
    {cursor && gesture.current && (preview ? preview(gesture.current.from,cursor) : <path data-paper-nav="" d={'M'+points[gesture.current.from].join(' ')+'L'+cursor.join(' ')}
      fill="none" stroke="#1763a2" strokeWidth="4" strokeDasharray="8 5"/>)}
    {points.map(([x,y],i)=><circle key={i} cx={x} cy={y} r={radius*.74} data-dot={i} role="button" aria-label={name(i)} aria-pressed={pressed?.(i)}
      fill="transparent" tabIndex={disabled?-1:0} aria-disabled={disabled}
      onKeyDown={e=>{if(!disabled && (e.key==='Enter' || e.key===' ')){e.preventDefault();select(i);}}}/>)}
  </svg>;
}
