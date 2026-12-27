/** 逐列读小数。用相对于个位的位次计算计数单位，把“这一位是几”和“共有几个”分开。 */
import type {MathTool} from './book-math-lesson.ts';
import type {layout} from './book-lesson-layout.ts';
import {tap} from './book-lesson-story.ts';
export type DecimalPlace=Extract<MathTool,{kind:'decimalPlace'}>;
export const decimalColumns=['万','千','百','十','个','十分','百分','千分','万分'];
export function columnInfo(value:string,power:number){
  const [a,b]=value.split('.');
  const digit=power>=0?a[a.length-power-1]:b[-power-1];
  const base=decimalColumns[4-power];
  const unit=power===0?'一':power>0?base:base+'之一';
  const amount=(n:string)=>power>=0?n==='0'?'0':n+'0'.repeat(power):'0.'+'0'.repeat(-power-1)+n;
  const represented=digit==='0'?'0':amount(digit);
  const total=String(Number(a+b));
  const note=base+'位上的'+digit+'表示'+digit+'个'+unit;
  return {digit,unit,base,place:base+'位',num:amount('1'),represented,total,note};
}
export function placeExample(t:DecimalPlace,power:number){
  const {digit,unit,place,represented,total,num,note}=columnInfo(t.value,power);
  const line=t.total?t.value+'里有'+total+'个'+num:note;
  const answers=t.asks.map(x=>({'数位':place,'单位':unit,'数字':digit,'表示':represented,'共有':total})[x]);
  return {line,answers};
}
export const decimalColumnX=(p:number)=>365-70*p+(p<0?70:0);
export function decimalPlaceDrawing(t:DecimalPlace,plan:ReturnType<typeof layout>){
  plan.add('ready',tap(435,171),undefined,'找小数点的位置，分清整数部分和小数部分');
  for(const p of t.focus){
    plan.add('group',tap(decimalColumnX(p),172),undefined,'从小数点数到这一位');
    plan.add('result',tap(decimalColumnX(p),235),undefined,t.total?'把前面的每份换成这一位的单位，再合起来':'看这一列的计数单位，再读这个数字表示的量');
  }
}
