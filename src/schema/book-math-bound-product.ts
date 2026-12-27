/**
 * 选择两端容易算的数，构造能作出判断的界限。一个乘数向上另一个向下时，
 * 单凭估算方向无法推出积的关系，题目先约定只往同一方向估。
 */
import type { MathTool } from './book-math-lesson.ts';
import type { layout } from './book-lesson-layout.ts';
import { tap, swipe } from './book-lesson-story.ts';
export type BoundProduct=Extract<MathTool,{kind:'boundProduct'}>;

export const situations = {
  买东西: {unit:'元',big:false,answers:['钱够','钱不够']},
  运货: {unit:'千克',big:false,answers:['能运走','不能运走']},
  乘车: {unit:'人',big:true,answers:['坐得下','坐不下']},
  录入: {unit:'个字',big:true,answers:['能录完','不能录完']},
};
export const roundedOptions=(n:number) => [(Math.ceil(n/10)-1)*10,n,(Math.floor(n/10)+1)*10].filter(x=>x>0);
export function boundsFor(t:BoundProduct) {
  const {a,b,limit}=t, {big,answers,unit}=situations[t.scene];
  const options=[roundedOptions(a).map(String),roundedOptions(b).map(String),[],
    ['实际积更小','实际积更大'],answers];
  const routes=roundedOptions(a).flatMap(x=>roundedOptions(b).flatMap(y=>{
    if(x===a&&y===b) return [];
    const v=x*y, high=x>=a&&y>=b&&v<=limit, low=x<=a&&y<=b&&v>=limit;
    if(!high&&!low) return [];
    const answer=answers[big===low?0:1];
    const demo=[x+'×'+y+'＝'+v, a+'×'+b+(high?'＜':'＞')+v+(v===limit?'':high?'＜'+limit:'＞'+limit),answer];
    const keys=[String(x),String(y),String(v),options[3][high?0:1],answer];
    return [{x,y,v,high,answer,keys,demo}];
  })).sort((l,r)=>l.high?r.v-l.v:l.v-r.v);
  return {routes,unit,options,keys:options.map((_,i)=>routes.map(r=>r.keys[i]))};
}
export function boundProductDrawing(_t:BoundProduct, plan:ReturnType<typeof layout>) {
  plan.add('ready',tap(226,62),undefined,'先决定第一个乘数往哪边估');
  plan.add('group',tap(571,62),undefined,'另一个乘数保持或朝同一边估');
  plan.add('multiply',swipe([191,191],[617,191]),undefined,'算出估计的积');
  plan.add('result',tap(410,287),undefined,'看估计值跟题目给的数谁大，再推实际情况');
}
