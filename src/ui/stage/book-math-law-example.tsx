/** 举例验证运算律时按等号两侧原序铺手写格，不加载填小数后的联动预览。 */
import type { ReactNode } from 'react';
import { lawIndex, lawForms, type OperationLaw } from '../../schema/book-math-operation-law.ts';
import './book-math-operation-law.css';

export function LawExamplePaper({tool,field}:{tool:OperationLaw;field(i:number):ReactNode}){
  let n=0;
  return <div className="bk-law-example">{lawForms(tool).map((s,i)=>
    <div key={i}>{i===1?'＝':''}{[...s].map((c,j)=>lawIndex(c)===-1?c:<span key={j}>{field(n++)}</span>)}</div>)}</div>;
}
