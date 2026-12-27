/** 比较的是统一单位后的量，保存的是卡号。名字、原量和换算结果始终在同一行，避免只排对数字。 */
import type {MathTool,MathBlank} from './book-math-lesson.ts';
import {compareDecimals,convertedAmount,type Measure,type MetricUnit} from './book-math-metric.ts';
import type {layout} from './book-lesson-layout.ts';
import {drag,tap,type Point} from './book-lesson-story.ts';
export type MetricRank=Extract<MathTool,{kind:'metricRank'}>;
export type RankCards=Extract<MathBlank,{kind:'rankCards'}>;
type Item=Measure&{cm?:number;name:string};
export const rankLabel=(v:Item)=>v.value+v.unit+(v.cm?v.cm+'厘米':'');
export function rankValue(v:Item,to:MetricUnit){
  const value=v.cm?v.value+'.'+String(v.cm).padStart(2,'0'):v.value;
  return convertedAmount({value,unit:v.unit},to);
}
export function rankWork(t:MetricRank){
  const values=t.items.map(i=>rankValue(i,t.to)!);
  const original=t.items.map((_,i)=>i);
  const order=original.slice().sort((i,j)=>compareDecimals(values[i],values[j])*(t.ascending?1:-1));
  const line=order.map(i=>t.items[i].name).join(t.ascending?'＜':'＞');
  const rows=(k:number)=>[...order.slice(0,k),...original.filter(i=>order.indexOf(i)>=k)];
  const mixed=t.items.some(v=>v.unit!==t.to||v.cm!==undefined);
  const y=(i:number)=>36+(i+.5)*280/order.length;
  return {values,order,line,rows,mixed,y};
}
export const rankInk=(order:number[]):Point[][]=>order.map(i=>[[i+1,7]]);
export function rankOrder({names}:Pick<RankCards,'names'>,ink:Point[][]){
  const list:number[]=[];
  for(const row of ink){
    if(row.length!==1)return;
    const [k,y]=row[0];
    if(!Number.isInteger(k)||k<1||k>names.length||y!==7||list.includes(k-1))return;
    list.push(k-1);
  }
  return list;
}
export function rankCardsMark(t:RankCards,ink:Point[][]){
  const list=rankOrder(t,ink);
  if(list?.length===t.names.length)return list.map(i=>t.names[i]).join('、');
}
export function rankDescription(t:RankCards,ink:Point[][]){
  const s=rankOrder(t,ink)?.map(i=>t.names[i]).join('、');
  return s?'依次排了'+s:'还没开始排';
}
export function metricRankDrawing(t:MetricRank,plan:ReturnType<typeof layout>){
  const {order,mixed,rows,y}=rankWork(t);
  if(mixed)plan.add('ready',tap(547,y(0)),undefined,'找出不同的单位，先想用哪一个共同的单位');
  for(const [k,id] of order.entries()){
    const from=rows(k).indexOf(id);
    plan.add('move',from===k?tap(365,y(k)):drag([365,y(from)],[365,y(k)]),undefined,'只看没排好的卡，选出下一张放到位');
  }
}
