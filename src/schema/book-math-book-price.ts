/** 定价来自手边的课本。示范只供跟学，老师按孩子实际写出的元数整行核算，独立作答不带定价。 */
import type {MathTool} from './book-math-lesson.ts';
import {tap} from './book-lesson-story.ts';
import type {layout} from './book-lesson-layout.ts';
import {shiftDecimal} from './book-math-metric.ts';
import {decimalCanonical,decimalKeyValue,decimalKeyLimit} from './book-math-decimal-keys.ts';

export type BookPrice=Extract<MathTool,{kind:'bookPrice'}>;
export const bookCounts=[1,10,100,1000];
export function examplePrices(t:BookPrice){
  const example={语文:'6.35',数学:'5.08',科学:'7.5',英语:'8.00'}[t.subject];
  const keys=bookCounts.map((_,i)=>i?shiftDecimal(example,i):example);
  return {keys,demo:['举例，单价'+example+'元','10本、100本、1000本的总价（元）',keys.slice(1).join('、')]};
}
export function priceMismatches(values:string[]){
  if(values.length!==4)return;
  const unit=decimalCanonical(values[0]);
  if(!decimalKeyValue('等值',values[0])||(unit.split('.')[1]?.length??0)>2||
    shiftDecimal(unit,3).length>decimalKeyLimit)return [0];
  return values.flatMap((v,i)=>decimalKeyValue('等值',v)&&decimalCanonical(v)===shiftDecimal(unit,i)?[]:[i]);
}
export function bookPriceDrawing(t:BookPrice,plan:ReturnType<typeof layout>){
  bookCounts.forEach((n,i)=>plan.add(i===0?'ready':i===3?'result':'move',tap(139+i*174,167),undefined,
    i===0?'翻到'+t.subject+'书的定价处，看看一本多少钱':'用单价乘'+n+'，看看小数点向右移几位'));
}
