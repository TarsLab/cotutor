/**
 * 够分几整份和装完要几份，共用以最小单位计算的分组记录。
 * 计量用量和计数分离，恰好整除时，两种问法都用同一个整数。
 */
import type { MathTool } from './book-math-lesson.ts';
import type { layout } from './book-lesson-layout.ts';
import { swipe,tap } from './book-lesson-story.ts';
import { decimalUnitsOf,writeUnits } from './book-math-decimal-product.ts';
import { decimalCanonical } from './book-math-decimal-keys.ts';
export type WholePortions=Extract<MathTool,{kind:'wholePortions'}>;
export function portionWork(t:WholePortions) {
  const a=decimalUnitsOf(t.total),b=decimalUnitsOf(t.size),places=Math.max(a.places,b.places);
  const all=Number(a.n)*10**(places-a.places),each=Number(b.n)*10**(places-b.places);
  const full=Math.floor(all/each),left=all%each,used=full*each,containers=full+Number(left>0);
  const fmt=(v:number)=>decimalCanonical(writeUnits(BigInt(v),places));
  const display=fmt(left),both=t.goal==='两问';
  const fields=[
    ...t.goal!=='装完'?[{label:'够整份',value:String(full),suffix:t.item}]:[],
    {label:'分完所有整份后余下',value:display,suffix:t.unit},
    ...t.goal!=='整份'?[{label:'全部装下至少要',value:String(containers),suffix:t.item}]:[],
  ];
  const demo=[t.size+'×'+full+'＝'+fmt(used)+'（'+t.unit+'）',
    t.total+'−'+fmt(used)+'＝'+display+'（'+t.unit+'）',
    (t.goal!=='装完'?'够'+full+t.item:'')+(both?'，':'')+(t.goal!=='整份'?'装完需'+containers+t.item:'')];
  return {all,each,full,left,used,containers,display,fields,demo,fmt};
}
export function wholePortionsDrawing(t:WholePortions,plan:ReturnType<typeof layout>){
  plan.add('ready',tap(385,72),undefined,'先确定每一整份要用的量');
  plan.add('move',swipe([70,112],[733,112]),undefined,'按相同的量一份一份分');
  plan.add('group',tap(398,238),undefined,'余下的量能否再凑成完整的一份');
  plan.add('result',tap(408,295),undefined,t.goal==='整份'?'只计够用的整份':'还要把余下的量装完吗');
}
