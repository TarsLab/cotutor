/** 学生实测以七天最高、七天最低、两次平均值的次序暂存。横线与小数点也保存，不能把输入到一半的值当作零。 */
import {tap,swipe,type Point} from './book-lesson-story.ts';
import type {MathTool} from './book-math-lesson.ts';
import type {layout} from './book-lesson-layout.ts';
export type LocalWeek=Extract<MathTool,{kind:'localWeek'}>;
export const daysOfWeek=['周一','周二','周三','周四','周五','周六','周日'];
const alphabet='0123456789-.';
export const weekEntry=(s:string)=>/^-?(?:\d{1,2}(?:\.\d{0,2})?)?$/.test(s);
const recorded=(s:string)=>/^-?\d{1,2}(?:\.\d{1,2})?$/.test(s);
export const weekInk=(values:string[]):Point[][]=>values.flatMap((s,i)=>s?[Array.from(s,(c):Point=>[i+1,alphabet.indexOf(c)+1])]:[]);
export function readWeek(ink:Point[][]){
  const row:string[]=Array(16).fill('');
  for(const stroke of ink){
    const col=stroke[0]?.[0]-1;
    if(!Number.isInteger(col)||col<0||col>15||row[col]||stroke.length>6)return;
    if(stroke.some(([x,y])=>x!==col+1||!Number.isInteger(y)||y<1||y>alphabet.length))return;
    const v=stroke.map(([,y])=>alphabet[y-1]).join('');
    if(!weekEntry(v))return;
    row[col]=v;
  }
  return row;
}
export function weekCalculation(row:string[],i:number){
  const data=row.slice(i*7,i*7+7);
  if(data.length!==7||!data.every(recorded))return;
  const sum=data.reduce((n,v)=>n+Math.round(Number(v)*100),0);
  return (sum/100)+'÷7'+(sum%7?'≈':'＝')+(Math.round(sum/7)/100)+'℃';
}
export function weekSummary(ink:Point[][]){
  const row=readWeek(ink);
  if(!row?.some(Boolean))return '还没有本地实测记录，不能用题表替代。';
  return ['最高','最低'].map((s,i)=>'本地'+s+'气温按周一到周日为'+row.slice(i*7,i*7+7).map(v=>v||'空').join('、')+
    '，孩子记的平均数为'+(row[14+i]||'空')+'。'+(weekCalculation(row,i)??'')).join('。')+'。按自己的记录讨论。';
}
export function localWeekDrawing(_t:LocalWeek,plan:ReturnType<typeof layout>){
  plan.add('ready',tap(194,69),undefined,'每天分别记录最高温与最低温');
  plan.add('move',swipe([186,136],[679,136]),undefined,'沿同一行读七天的最高温');
  plan.add('move',swipe([186,201],[679,201]),undefined,'另求七天最低温的平均数');
  plan.add('result',tap(399,283),undefined,'总和除以实际记录的天数。未记录和零摄氏度不同');
}
