/** 分配律的长条只表示要拆的因数。跟学取一个好口算的拆法，独立作答按孩子实际分界重算。 */
import type {MathTool} from './book-math-lesson.ts';
import type {layout} from './book-lesson-layout.ts';
import {swipe,tap,type Point} from './book-lesson-story.ts';
export type SplitProduct=Extract<MathTool,{kind:'splitProduct'}>;

export const factorInk=(n:number):Point[][]=>[[[n,7]]];
export function factorCutMark({whole}:{whole:number},ink:Point[][]){
  const [n,y]=ink[0]?.[0]??[];
  if(ink.length===1&&ink[0].length===1&&y===7&&Number.isInteger(n)&&n>0&&n<whole)return String(n);
}
export function splitWork(t:SplitProduct,choice?:number){
  const {whole,times,reverse}=t;
  const place=whole>=100?100:10;
  const cut=choice??Math.floor((whole-1)/place)*place;
  const rest=whole-cut;
  const factor=(a:string|number)=>reverse?times+'×'+a:a+'×'+times;
  const first=cut*times,second=rest*times,total=whole*times;
  const demo=[factor('('+cut+'+'+rest+')')+'＝'+factor(cut)+'+'+factor(rest),first+'+'+second+'＝'+total];
  return {cut,rest,first,second,total,demo,factor,keys:[cut,first,second,total].map(String)};
}
export function splitMismatches(t:SplitProduct,values:string[]){
  if(values.length!==4||values.some(v=>!/^\d+$/.test(v)))return;
  const cut=Number(values[0]);
  if(cut<1||cut>=t.whole)return [0];
  const {keys}=splitWork(t,cut);
  return values.flatMap((s,i)=>s.replace(/^0+(?=\d)/,'')===keys[i]?[]:[i]);
}
export function splitProductDrawing(t:SplitProduct,plan:ReturnType<typeof layout>){
  const x=90+620*splitWork(t).cut/t.whole;
  plan.add('ready',tap(400,77),undefined,'认清要拆开的一个因数');
  plan.add('group',swipe([x,52],[x,135]),undefined,'把这个数分成两部分，和保持不变');
  plan.add('move',swipe([400,140],[214,200]),undefined,'左边这一份要乘另一个因数');
  plan.add('move',swipe([400,140],[586,200]),undefined,'右边这一份也要乘同一个因数');
  plan.add('result',tap(400,283),undefined,'把两份的积合起来');
}
