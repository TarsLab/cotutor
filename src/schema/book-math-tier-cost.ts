/**
 * 五上分段计费。里程与时间按十分之一单位计，价款按角计。先扣免费时间，
 * 再判断起步段和不足一段的零头。水量按实足吨数逐段计，不沿用进一法。
 */
import type { MathTool } from './book-math-lesson.ts';
import type { layout } from './book-lesson-layout.ts';
import { tap,swipe } from './book-lesson-story.ts';
export type TierCost=Extract<MathTool,{kind:'tierCost'}>;
export function tierWork(t:TierCost, amount=t.amount) {
  const water=t.scene==='用水',car=t.scene==='停车';
  const free=car&&(t.spent??0)>=200?Math.min(amount,10):0;
  const limit=water?120:car?10:30, paid=amount-free;
  const first=Math.min(paid,limit),over=paid-first,steps=Math.ceil(over/10);
  const base=first===0?0:water?first/10*25:car?50:80;
  const extra=steps*(water?38:car?25:15);
  const price=(base+extra)/10, unit=water?'吨':car?'小时':'千米';
  const labels=water?over?['前12吨水费','超出的吨数','超出部分水费','总水费']:['水费']:
    car?['免费时间','剩余时间','剩余时间按几小时计','停车费']:
    over?['超出里程','超出部分计费里程','超出部分车费','总车费']:['车费'];
  const units=water?over?['元',unit,'元','元']:['元']:car?[unit,unit,unit,'元']:over?[unit,unit,'元','元']:['元'];
  const values=(water?over?[base/10,steps,extra/10,price]:[price]:car?
    [free/10,paid/10,Math.ceil(paid/10),price]:over?[over/10,steps,extra/10,price]:[price]).map(String);
  const line=water?(first/10)+'×2.5':String(base/10);
  const demo=[...(car?['免费'+free/10+'小时，余下按'+Math.ceil(paid/10)+'小时计']:
    !water&&over?['超出'+over/10+'千米，按'+steps+'千米计']:[]),
    line+(steps?'＋'+steps+'×'+(water?'3.8':car?'2.5':'1.5'):'')+(water||steps?'＝'+price:'')+'（元）'];
  return {water,car,limit,free,paid,first,over,steps,base,extra,price,unit,labels,units,values,demo};
}
export function tierCostDrawing(t:TierCost,plan:ReturnType<typeof layout>){
  if(t.scene==='停车')plan.add('ready',tap(400,53),undefined,'先根据购物金额找能免费停的时间');
  plan.add('move',swipe([69,162],[736,162]),undefined,'量出实际使用的数量');
  plan.add('group',tap(387,158),undefined,'按计费标准把两段分开');
  plan.add('result',tap(399,258),undefined,t.scene==='用水'?'每段按自己的单价算':'看看未满一段的部分怎么算');
}
