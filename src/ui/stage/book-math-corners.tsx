/**
 * 逐对突出组成角的边。标角答卷上不预画弧线，点在两条边之间才添标记。
 * 同一顶点的两侧可各自落笔。曲线连接处也能圈，不能靠按钮是否可点判断答案。
 */
import { useState } from 'react';
import type { Point } from '../../schema/book-lesson-story.ts';
import { kinds, polar } from '../../schema/book-math-angle.ts';
import { cornerList, cornerSteps, tagInk, readTags, noCorners, choseNone, type Corners, type Tags, type Wedge } from '../../schema/book-math-corners.ts';
import { DotBoard } from './book-math-points.tsx';
import { arc } from './book-math-angle.tsx';

const ink='#214454',teal='#087264',blue='#1963a2',brown='#a15118',purple='#774ab1';
const palette=[blue,teal,purple,brown];

function Diagram({tool:t}:{tool:Corners}) {
  const p=(i:number)=>t.points[i].join(' ');
  return <>
    {t.edges.map(([a,b],i)=><path key={i} d={'M'+p(a)+'L'+p(b)} fill="none" stroke={ink} strokeWidth="4" strokeLinecap="round"/>)}
    {t.curves?.map(([a,s,r,b],i)=><path key={i} d={'M'+p(a)+'C'+s.join(' ')+' '+r.join(' ')+' '+p(b)}
      fill="none" stroke={ink} strokeWidth="4" strokeLinecap="round"/>)}
  </>;
}

function Mark({t,w,color,letter,square}:{t:Corners;w:Wedge;color:string;letter?:string;square?:boolean}) {
  const c=t.points[w.v];
  if (!w.type) return <circle cx={c[0]} cy={c[1]} r="20" stroke={color} strokeWidth="5" fill="none"/>;
  const right=square && w.type==='直角';
  const point=(r:number)=>polar(c,r,w.start+w.turn/2);
  const r=right?w.radius*.79:w.radius;
  const l=point(w.radius+21);
  const a=polar(c,r,w.start), b=polar(c,r,w.start+w.turn);
  const path=right ? 'M'+a.join(' ')+'L'+[a[0]+b[0]-c[0],a[1]+b[1]-c[1]].join(' ')+'L'+b.join(' '):
    arc(c,r,w.start,w.turn);
  return <>
    <path d={path} fill="none" stroke={color} strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round"/>
    {letter && <g>
      <circle cx={l[0]} cy={l[1]} r="17" fill="#fffdf7" stroke={color} strokeWidth="1.8"/>
      <text x={l[0]} y={l[1]+8} fontSize="23" textAnchor="middle" fill={color}>{letter}</text>
    </g>}
  </>;
}

export function CornersPicture({tool:t,step,fraction}:{tool:Corners;step:number;fraction:number}) {
  const list=cornerList(t),order=cornerSteps(t);
  const index=order[step], here=list[index], right=t.mode==='数直角'||t.mode==='标直角';
  const done=order.slice(0,step+Number(fraction>=1));
  const marked=done.filter(i=>list[i].type && (!right || list[i].type==='直角'));
  return <>
    <Diagram tool={t}/>
    {here?.type && <>
      <path d={'M'+t.points[here.a].join(' ')+'L'+t.points[here.v].join(' ')+'L'+t.points[here.b].join(' ')}
        fill="none" stroke={teal} strokeWidth="8" strokeLinejoin="round" strokeLinecap="round"/>
      <circle cx={t.points[here.v][0]} cy={t.points[here.v][1]} r="8" fill={brown}/>
    </>}
    {here && !here.type && <circle cx={here.at[0]} cy={here.at[1]} r="24" fill="none" stroke={brown} strokeWidth="3" strokeDasharray="6 5"/>}
    {marked.map((k,i)=>{
      const w=list[k],type=t.mode==='分类'?w.type:undefined;
      return <Mark key={k} t={t} w={w} color={type?palette[kinds.indexOf(type)+1]:palette[1+i%3]}
        square={right||!!type} letter={type?.[0]}/>;
    })}
    {(t.mode==='数角'||t.mode==='数直角') && marked.length>0 && <g fill={teal} textAnchor="middle">
      <text x="703" y="136" fontSize="25">{right?'直角':'已找到'}</text>
      <text x="703" y="199" fontSize="45">{marked.length} 个</text>
    </g>}
  </>;
}

export function TagsPaper({tool:t,field,id,ink:strokes,disabled,onChange}:{
  tool:Corners;field:Tags;id:string;ink:Point[][];disabled:boolean;onChange(ink:Point[][]):void;
}){
  const list=cornerList(t);
  const selected=readTags(field,strokes)??new Map<number,number>();
  const classify=field.mode==='分类', none=choseNone(strokes);
  const [color,pick]=useState(classify?1:0);
  const empty=field.mode==='标直角'?'没有直角':'没有角';
  const select=(i:number)=>{
    if(disabled) return;
    const next=new Map(selected);
    if(color===next.get(i)) next.delete(i);
    else {
      if(field.mode==='指角') next.clear();
      next.set(i,color);
    }
    onChange(tagInk(next));
  };
  return <div className="bk-net-paper">
    {classify && <div className="bk-math-options" data-paper-nav="">
      {kinds.map((s,i)=><button type="button" key={s} aria-pressed={color===i+1} disabled={disabled}
        onClick={()=>pick(i+1)} style={{color:palette[i+1]}}>{s}</button>)}
    </div>}
    <DotBoard id={id} label={field.label} points={list.map(w=>w.at)} name={i=>'图中位置'+(i+1)}
      disabled={disabled} radius={58} select={select}>
      <Diagram tool={t}/>
      {[...selected].map(([i,k])=><Mark key={i} t={t} w={list[i]} color={palette[k]}
        letter={k?kinds[k-1][0]:undefined}/>)}
      {none && <text x="704" y="180" fill={blue} textAnchor="middle" fontSize="29">{empty}</text>}
    </DotBoard>
    <div className="bk-math-options" data-paper-nav="">
      <span>{classify?'先选名称，再点角的里面':'点角的里面作标记，再点一次取消'}</span>
      {(field.mode==='标角'||field.mode==='标直角') &&
        <button type="button" aria-pressed={none} disabled={disabled} onClick={()=>onChange(none?[]:noCorners)}>{empty}</button>}
      <button type="button" disabled={disabled || !strokes.length} onClick={()=>onChange([])}>重来</button>
    </div>
  </div>;
}
