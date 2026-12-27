/** 两个整数圈用答卷中已经选的数画图。合起来时中间只放共有的数，孩子改动原圈后跟着更新。 */
import { useState } from 'react';
import { inside,integerRows,optionsIn,readRing,ringZones,toggleInteger,
  type Span,type Integers,type IntegerRings } from '../../schema/book-math-integer-rings.ts';
import { along } from '../../schema/book-math-straight.ts';
import type { Point } from '../../schema/book-lesson-story.ts';
import { VennFrame } from './book-math-venn.tsx';
import './book-math-integer-rings.css';

const ink='#16445b',blue='#175e9d',warm='#a5491a',jade='#0d7165';
const clamp=(n:number)=>Math.min(1,Math.max(0,n));
function tag([x,y]:Point,text:string|number,color:string,size=28){
  return <text x={x} y={y+size*.35} textAnchor="middle" fill={color} fontSize={size}>{text}</text>;
}
function points(ns:number[],cx:number,cols:number,dx:number,dy:number,cy=177){
  const rows=Math.ceil(ns.length/cols),out=new Map<number,Point>();
  ns.forEach((n,i)=>{
    const r=Math.floor(i/cols),width=Math.min(cols,ns.length-r*cols);
    out.set(n,[cx+(i%cols-(width-1)/2)*dx,cy+(r-(rows-1)/2)*dy]);
  });
  return out;
}
function Circle({ns,v=1}:{ns:number[];v?:number}){
  const rows=integerRows(ns);
  return <>
    <ellipse cx="400" cy="174" rx="340" ry="108" fill="#e4f6ee" stroke={jade} strokeWidth="4"/>
    {rows.flatMap((row,i)=>row.map((n,j)=><g key={n} opacity={ns.indexOf(n)<v*ns.length?1:0}>
      {tag([400+(j-(row.length-1)/2)*82,174+(i-(rows.length-1)/2)*52],n,ink,38)}
    </g>))}
  </>;
}
function Together({a,b,u,v,f}:{a:number[];b:number[];u:string;v:string;f:number}){
  const groups=ringZones(a,b),to=groups.map((g,k)=>points(g,[153,400,647][k],3,56,31));
  return <>
    {f<1&&<g opacity={1-f}><VennFrame a={u} b={v} apart/></g>}
    {f>0&&<g opacity={f}><VennFrame a={u} b={v}/></g>}
    {[a,b].map((row,k)=>{
      const from=points(row,k?602:198,5,48,39);
      return row.map(n=>{
        const shared=to[1].has(n);
        if(k&&shared&&f===1)return null;
        const q=to[shared?1:k*2].get(n)!;
        return <g key={k+'-'+n}>{tag(along(from.get(n)!,q,f),n,shared&&f>0?warm:k?jade:blue,26)}</g>;
      });
    })}
  </>;
}
const range=(s:Span)=>'大于'+s.lo+'小于'+s.hi;
export function IntegerRingsPicture({tool:t,step,fraction}:{tool:IntegerRings;step:number;fraction:number}){
  const s=step+fraction;
  if(t.other)return <Together a={inside(t)} b={inside(t.other)} u={range(t)} v={range(t.other)} f={clamp(s-2)}/>;
  return <>
    {tag([219,36],'大于 '+t.lo,s<1?warm:ink,29)}
    {tag([581,36],'小于 '+t.hi,s>=1&&s<2?warm:ink,29)}
    <Circle ns={inside(t)} v={clamp(s-2)}/>
    {s>=1&&tag([219,309],'最小 '+(t.lo+1),jade,25)}
    {s>=2&&tag([581,309],'最大 '+(t.hi-1),jade,25)}
  </>;
}

export function IntegersPaper({blank,id,ink,disabled,onChange}:{blank:Integers;id:string;ink:Point[][];
  disabled:boolean;onChange(p:Point[][]):void}){
  const ns=readRing(blank,ink)??[];
  return <div className="bk-integer-rings">
    <div className="bk-math-options" role="group" aria-label={blank.label} data-paper-nav="">
      {optionsIn(blank).map(n=><button key={n} type="button" aria-pressed={ns.includes(n)}
        disabled={disabled} onClick={()=>onChange(toggleInteger(blank,ink,n))}>{n}</button>)}
    </div>
    <svg role="img" aria-label={blank.label+'已填'+ns.join('、')} data-paper-cell={id} viewBox="0 40 800 268">
      <Circle ns={ns}/>
    </svg>
    <div className="bk-math-options" data-paper-nav="">
      <button type="button" disabled={disabled||!ink.length} onClick={()=>onChange([])}>清空这一圈</button>
    </div>
  </div>;
}
export function JoinedRings({left,right,a,b}:{left:Span;right:Span;a:Point[][];b:Point[][]}){
  const [joined,toggle]=useState(false);
  const xs=readRing(left,a)??[],ys=readRing(right,b)??[];
  return <div className="bk-integer-rings">
    <div className="bk-math-options" data-paper-nav="">
      <button type="button" aria-pressed={joined} onClick={()=>toggle(!joined)}>{joined?'分开看':'把我的两圈合起来'}</button>
    </div>
    <svg role="img" aria-label={joined?'两圈重叠':'两个独立的圈'} viewBox="0 0 800 326">
      <Together a={xs} b={ys} u={range(left)} v={range(right)} f={joined?1:0}/>
    </svg>
    {joined&&<div className="bk-integer-names" data-paper-nav="">
      {ringZones(xs,ys).map((row,i)=><div key={i}>{['只在左圈','两圈都有','只在右圈'][i]}　{row.join('、')||'空'}</div>)}
    </div>}
  </div>;
}
