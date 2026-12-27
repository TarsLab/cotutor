/** 日记账按分计算，收入为正、支出为负。上月结存不计入当月收入。手边的加减计算器只读按键，不读题面的数。 */
import type {CashBookSpec} from './book-math-cash-book-source.ts';
import type {layout} from './book-lesson-layout.ts';
import {tap,swipe} from './book-lesson-story.ts';

export type CashBook=CashBookSpec;
export const columns=['百','十','元','角','分'];
export const money=(fen:number)=>(fen<0?'−':'')+Math.floor(Math.abs(fen)/100)+'.'+String(Math.abs(fen)%100).padStart(2,'0');
const sum=(items:number[])=>items.reduce((a,b)=>a+b,0);
export function cashWork({opening,entries,ask}:CashBook){
  const income=sum(entries.filter(n=>n>0)),cost=-sum(entries.filter(n=>n<0));
  const end=opening+income-cost;
  const row=typeof ask==='number',before=opening+sum(entries.slice(0,row?ask:0)),delta=row?entries[ask]:0;
  const label=row?'第'+(ask+1)+'笔结存':ask==='结存'?'月末结存':'本月'+ask+'合计';
  const amount=row?before+delta:ask==='收入'?income:ask==='支出'?cost:end;
  const line=row?money(before)+(delta>0?'＋':'−')+money(Math.abs(delta)):ask==='结存'?
    money(opening)+'＋'+money(income)+'−'+money(cost):ask==='收入'?'只合计收入列':'只合计支出列';
  const demo=[line,label+money(amount)+'元'];
  const digits=[...String(amount).padStart(5,'0')];
  return {amount,delta,before,label,opening,income,cost,end,line,digits,demo};
}
export function cashBookDrawing(t:CashBook,plan:ReturnType<typeof layout>){
  const {label}=cashWork(t);
  plan.add('ready',tap(141,60),undefined,'看清收支方向和要填的栏目');
  plan.add('move',swipe([104,132],[669,132]),undefined,'按加减键试算，等号后核对金额');
  plan.add('result',swipe([232,243],[568,243]),undefined,'按百、十、元、角、分记录'+label);
}

const part='(?:0|[1-9]\\d{0,5})(?:\\.\\d{1,2})?';
const complete=new RegExp('^−?'+part+'(?:[＋−]'+part+'){0,15}$');
export function cashSum(input:string){
  if(!complete.test(input))return;
  let total=0;
  for(const term of input.match(/[＋−]?[0-9.]+/g)??[]){
    const [whole,sub='']=term.replace(/^[＋−]/,'').split('.');
    total+=(term.startsWith('−')?-1:1)*(Number(whole)*100+Number(sub.padEnd(2,'0')));
  }
  return money(total);
}
export function cashPress(display:string,key:string){
  if(key==='清空')return '';
  const [input,result]=display.split('＝');
  if(key==='退格')return result?input:input.slice(0,-1);
  if(key==='＝'){
    const value=cashSum(input);
    return value===undefined?display:input+'＝'+value;
  }
  if(key==='＋'||key==='−'){
    const expr=result??input;
    return complete.test(expr)&&expr.split(/[＋−]/).filter(Boolean).length<16?expr+key:display;
  }
  if(!/^[0-9.]$/.test(key))return display;
  const expr=result?'':input,last=expr.split(/[＋−]/).at(-1)!;
  if(key==='.'&&!last)return expr+'0.';
  if(last==='0'&&key!=='.')return expr.slice(0,-1)+key;
  return /^(?:0|[1-9]\d{0,5})(?:\.\d{0,2})?$/.test(last+key)?expr+key:display;
}
