/** 以分为单位结账。先看原价里有几个完整门槛，再减免。找零与减免不能混作同一个量。 */
import type {MathTool} from './book-math-lesson.ts';
import type {layout} from './book-lesson-layout.ts';
import {tap} from './book-lesson-story.ts';
export type ShoppingSlip=Extract<MathTool,{kind:'shoppingSlip'}>;
type Terms={items:{name:string;price:string}[];offer?:{every:number;off:number};cash?:number;pair?:true};
function cents(price:string){
  const [a,b='']=price.split('.');
  return Number(a)*100+Number(b.padEnd(2,'0'));
}
export const moneyText=(n:number)=>Math.floor(n/100)+'.'+String(n%100).padStart(2,'0');
export function slipWork(t:Terms){
  const {items,pair,offer,cash}=t;
  const ids=items.map((_,i)=>i);
  const sets=pair?ids.flatMap(i=>ids.slice(i+1).map(j=>[i,j])):[ids];
  const all=sets.map(indices=>{
    let amount=0;
    const sums=indices.map(i=>moneyText(amount+=cents(items[i].price)));
    const total=moneyText(amount),picked=indices.map(i=>items[i].name).join('、');
    const times=offer?Math.floor(amount/(100*offer.every)):0;
    const cut=times*(offer?.off??0),due=moneyText(amount-cut*100);
    const change=cash===undefined?0:cash*100-amount;
    const keys=[...pair?[picked]:[],total,...offer?[String(times),String(cut),due]:[moneyText(change)]];
    return {sums,picked,indices,amount,times,cut,total,due,change,keys};
  });
  // 付款题可能有买不起的搭配，讲稿只接受能用手中现金结账的整组。没有可选组合时由编稿检查拦下。
  const rows=pair&&cash?all.filter(r=>r.change>=0):all;
  const sample=rows[0]??all[0];
  const demo=offer?['原价合计'+sample.total+'元',sample.times+'×'+offer.off+'＝'+sample.cut+'元',
    '实付'+sample.due+'元']:['应收'+sample.total+'元',cash+'−'+sample.total+'＝'+moneyText(sample.change)+'元'];
  return {rows,sample,demo};
}
export function shoppingSlipDrawing(t:ShoppingSlip,plan:ReturnType<typeof layout>){
  for(const i of slipWork(t).sample.indices)plan.add('group',tap(235,83+i*62),undefined,'把这一件的金额加到之前的小计上');
  if(t.offer)plan.add('count',tap(590,151),undefined,'原价里有几个满额，每一份能减多少');
  plan.add('result',tap(580,268),undefined,t.offer?'从原价减去所有优惠':'从现金减去应收金额');
}
