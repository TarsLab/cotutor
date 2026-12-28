/** 变换前后同一个数用同色，换位后再显示运算符和括号。孩子举例时两边都留原格供填写。 */
import type {ReactNode} from 'react';
import {lawIndex,lawForms,type OperationLaw} from '../../schema/book-math-operation-law.ts';
import type {Point} from '../../schema/book-lesson-story.ts';
import {decimalKeysMark} from '../../schema/book-math-decimal-keys.ts';
import {lawDisplay} from './book-math-law-motion.ts';
import './book-math-operation-law.css';

export const OperationLawPicture = { lawDisplay };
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
