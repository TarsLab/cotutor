/** 公顷和平方千米用可铺满的正方形表达。行列只表示一大单位，换算另按实际的单位个数计算。 */
import {tap,swipe} from './book-lesson-story.ts';
import type {MathTool} from './book-math-lesson.ts';
import type {layout} from './book-lesson-layout.ts';

export const plotUnits=['平方米','公顷','平方千米','小方块','泳池'] as const;
export type AreaUnits=Extract<MathTool,{kind:'areaUnits'}>;
const sizes={平方米:1,公顷:10000,平方千米:1000000,小方块:100,泳池:1250};
export function tilePlan({from,to,count}:AreaUnits){
  if(from===to||to==='平方米'&&from==='平方千米'||
     (to==='泳池'||to==='小方块')&&(from!=='公顷'||count!==1))return;
  const via=from==='平方米'&&to==='平方千米';
  const large=sizes[from]>sizes[to]?from:to,small=via?'公顷':large===from?to:from;
  const side=large==='平方千米'?1000:100;
  const w=small==='泳池'?50:Math.sqrt(sizes[small]),h=small==='泳池'?25:w;
  const across=side/w,rows=side/h;
  const value=count*sizes[from]/sizes[to],suffix=to==='小方块'||to==='泳池'?'个':to;
  if(!Number.isSafeInteger(value)||value>99999999||rows>100)return;
  const label=small==='小方块'?'个小方块':small==='泳池'?'个泳池':small;
  const equality='1'+large+'='+across*rows+label;
  const work=via?[String(count/10000),String(value)]:[String(value)];
  const demo=via?['10000平方米=1公顷','100公顷=1平方千米',count+'平方米='+count/10000+'公顷='+value+'平方千米']:
    [across+'×'+rows+'='+across*rows,equality,...count===1&&from===large?[]:[count+from+'='+value+to]];
  return {large,small,w,h,side,across,rows,suffix,work,demo};
}
export function areaUnitsDrawing(_t:AreaUnits,plan:ReturnType<typeof layout>){
  plan.add('ready',tap(206,157),undefined,'看大正方形的边长');
  plan.add('group',swipe([83,46],[305,46]),undefined,'沿一排铺小块');
  plan.add('move',swipe([179,49],[179,261]),undefined,'把一排排铺满');
  plan.add('result',tap(567,221),undefined,'同一块地，换个单位来数');
}
