/** 变换前后同一个数用同色，括号和数字分别移动。孩子举例时两边都留原格供填写。 */
import type {ReactNode} from 'react';
import {lawIndex,lawForms,lawWork,type OperationLaw} from '../../schema/book-math-operation-law.ts';
import type {Point} from '../../schema/book-lesson-story.ts';
import {decimalKeysMark} from '../../schema/book-math-decimal-keys.ts';
import {lerp} from '../../schema/book-math-space.ts';
import './book-math-operation-law.css';
const colors=['#14629e','#995114','#00766a'];
function positions(form:string,values:number[]){
  const tokens=[...form].map(c=>{
    const index=lawIndex(c),value=index<0?c:String(values[index]);
    return {c,index,value,width:index<0?('()'.includes(c)?33:58):Math.max(82,value.length*29+18)};
  });
  const total=tokens.reduce((s,x)=>s+x.width,0),scale=Math.min(1,704/total);
  let edge=400-total*scale/2;
  return tokens.map(t=>{
    const x=edge+t.width*scale/2;
    edge+=t.width*scale;
    return {...t,x,scale};
  });
}
export function OperationLawPicture({tool,step,fraction}:{tool:OperationLaw;step:number;fraction:number}){
  const {numbers}=lawWork(tool),[a,b]=lawForms(tool).map(s=>positions(s,numbers));
  const move=step===0?0:step===1?fraction:1;
  function row(tokens:typeof a,lower:boolean){
    return tokens.map(({c,index,value,x,width,scale},i)=>{
      const origin=lower?a.find(t=>t.c===c):undefined;
      const cx=origin?lerp(origin.x,x,move):x;
      const y=lower?lerp(83,232,move):83;
      return <g key={i} opacity={lower&&!origin?move:1} transform={'translate('+cx+' '+y+') scale('+scale+')'}>
        {index>=0&&<rect x={4-width/2} y="-39" width={width-8} height="78" rx="14" fill={colors[index]} opacity=".12"/>}
        <text y="16" fontSize="48" fontWeight={index>=0?600:400} fill={index>=0?colors[index]:'#293f4e'}>{value}</text>
      </g>;
    });
  }
  return <g textAnchor="middle">
    {row(a,false)}
    {step>=1&&row(b,true)}
    {step>=2&&<text x="400" y="174" fontSize="40" fill="#276156">＝</text>}
    {step>=3&&<text x="400" y="321" fontSize="30" fill="#24546a">{tool.law==='左分配'?'乘法分配律':tool.law}</text>}
  </g>;
}
export function LawExamplePaper({tool,field}:{tool:OperationLaw;field(i:number):ReactNode}){
  let n=0;
  return <div className="bk-law-example">{lawForms(tool).map((s,i)=>
    <div key={i}>{i===1?'＝':''}{[...s].map((c,j)=>lawIndex(c)===-1?c:<span key={j}>{field(n++)}</span>)}</div>)}</div>;
}

// 题面只显示手边正在填的数。算式按原来的顺序和括号排，不替学生交换数字或相加。
export function DecimalExamplePreview({tool,inks}:{tool:OperationLaw;inks:Point[][][]}){
  const values=inks.map(s=>decimalKeysMark('等值',s));
  let n=0;
  const next=()=>values[n]||'①②③④⑤⑥'[n];
  const rows=lawForms(tool).map(line=>line.replace(/[abc]/g,()=>{const v=next();n++;return v;}));
  return <div style={{textAlign:'center',overflowWrap:'anywhere',lineHeight:1.5,fontVariantNumeric:'tabular-nums'}} aria-live="polite">
    {rows[0]}<wbr/>＝{rows[1]}<wbr/>＝{values[n]||'？'}</div>;
}
