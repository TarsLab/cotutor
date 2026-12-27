/** 以数的身份对齐等式两侧。举例时不预填数字，交换强调换位置，结合强调只挪括号。 */
import type {MathPart,MathTool} from './book-math-lesson.ts';
import {columnWork} from './book-math-decimal-column.ts';
import {decimalCanonical,decimalKeyValue} from './book-math-decimal-keys.ts';
import {swipe,tap} from './book-lesson-story.ts';
import type {layout} from './book-lesson-layout.ts';
export type OperationLaw=Extract<MathTool,{kind:'operationLaw'}>;
export function lawExample({tool}:MathPart){
  return tool.kind==='operationLaw'&&!tool.numbers?tool:undefined;
}
export const lawForm={
  加法交换律:['a+b','b+a'],
  乘法交换律:['a×b','b×a'],
  加法结合律:['(a+b)+c','a+(b+c)'],
  乘法结合律:['(a×b)×c','a×(b×c)'],
  乘法分配律:['(a+b)×c','a×c+b×c'],
  左分配:['a×(b+c)','a×b+a×c'],
  连减:['a−b−c','a−(b+c)'],
  连除:['a÷b÷c','a÷(b×c)']
} as const;
export function lawForms(t:OperationLaw){
  const [a,b]=lawForm[t.law];
  return t.reverse?[b,a]:[a,b];
}
export const lawOrder=(t:OperationLaw)=>lawForms(t).join('').replace(/[^abc]/g,'');
export const lawIndex=(c:string)=>'abc'.indexOf(c);
export function lawWork(t:OperationLaw){
  const forms=lawForms(t),count=forms[0].includes('c')?3:2;
  const example=t.decimal?(count===2?[1.25,.75]:[.6,1.25,.75]):t.law==='连减'?(t.other?[36,9,11]:[20,3,7]):
    t.law==='连除'?(t.other?[240,6,5]:[72,3,4]):(t.other?[8,6,4]:[3,7,5]);
  const numbers=t.numbers??example.slice(0,count);
  const [first,last]=forms.map(s=>s.replace(/[abc]/g,x=>String(numbers[lawIndex(x)])));
  const values=[...lawOrder(t)].map(c=>numbers[lawIndex(c)]);
  return {numbers,values,first,last,count};
}
// 两边都由孩子填写，不能假设一定是左侧抄错或右侧抄错。
export function lawMismatches(t:OperationLaw,values:string[]) {
  const order=lawOrder(t);
  if(t.decimal){
    const n=order.length,terms=values.slice(0,n);
    if(values.length!==n+1)return;
    const invalid=values.flatMap((s,i)=>decimalKeyValue('等值',s)?[]:[i]);
    if(invalid.length)return invalid;
    if(!terms.some(s=>s.includes('.')))return terms.map((_,i)=>i);
    const mismatch=terms.flatMap((v,i)=>terms.some((u,j)=>order[i]===order[j]&&
      decimalCanonical(u)!==decimalCanonical(v))?[i]:[]);
    if(mismatch.length)return mismatch;
    const sum=columnWork({values:terms.slice(0,n/2),sign:'+'}).result;
    return decimalCanonical(values[n])===sum?[]:[n];
  }
  if(values.length!==order.length||values.some(v=>!/^\d+$/.test(v)))return;
  const clean=values.map(v=>v.replace(/^0+(?=\d)/,''));
  const mismatch=clean.flatMap((v,i)=>clean.some((u,j)=>order[i]===order[j]&&u!==v)?[i]:[]);
  if(mismatch.length||!(t.law==='连减'||t.law==='连除'))return mismatch;
  // 四年级只在自然数和整除范围内举例，先检查左右相同的数，再检查运算能否进行。
  if(clean.some(v=>v.length>40))return;
  const [a,b,c]=clean.slice(0,3).map(v=>BigInt(v));
  if(t.law==='连除'&&(!b||!c))return clean.flatMap((v,i)=>order[i]!=='a'&&v==='0'?[i]:[]);
  const good=t.law==='连减'?a>=b+c:a%(b*c)===0n;
  return good?[]:clean.map((_,i)=>i);
}
export function operationLawDrawing(t:OperationLaw,plan:ReturnType<typeof layout>){
  plan.add('ready',tap(400,83),undefined,'从左到右认清每个数');
  if(t.law.endsWith('交换律'))plan.add('move',swipe([305,83],[495,83]),undefined,'让两个数交换位置');
  else if(t.law.endsWith('结合律'))plan.add('move',t.reverse?swipe([491,123],[309,123]):swipe([309,123],[491,123]),undefined,'数不动，移动先算的括号');
  else if(t.law==='连减'||t.law==='连除')plan.add('group',swipe([363,83],[570,83]),undefined,'把后两个数合起来');
  else plan.add('group',swipe([263,213],[537,213]),undefined,'让括号里的两项分别乘同一个数');
  plan.add('result',tap(400,232),undefined,'比较两种写法，看看什么变了');
}
