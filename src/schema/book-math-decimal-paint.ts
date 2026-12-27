/** 课本里相同大小的两块可能一块不分格，一块分成百格。按实际份额计数，完整的一块抵一百格。 */
import type {MathTool} from './book-math-lesson.ts';
import type {layout} from './book-lesson-layout.ts';
import {tap,swipe,type Point} from './book-lesson-story.ts';
export type DecimalPaint=Extract<MathTool,{kind:'decimalPaint'}>;
type View=DecimalPaint['view'];
export function paintScale(view:View){
  const double=view==='双条',square=view==='整块和百格',grid=square||view==='百格',cm=view==='厘米尺';
  const count=grid?square?101:100:double?20:10,den=grid||cm?100:10;
  return {double,square,grid,cm,count,den};
}
export const fillInk=(cells:number[]):Point[][]=>cells.map(i=>[[i+1,1]]);
export function filled(view:View,ink:Point[][]){
  const {count,cm,square}=paintScale(view);
  const cells=new Set<number>();
  for(const row of ink){
    if(row.length!==1)return;
    const [x,y]=row[0];
    if(!Number.isInteger(x)||x<1||x>count||y!==1||cells.has(x-1))return;
    cells.add(x-1);
  }
  if(cm&&[...cells].some(i=>i>=cells.size))return;
  const whole=square&&cells.has(0),amount=cells.size+(whole?99:0);
  return {cells,whole,amount};
}
export function decimalFillMark(view:View,ink:Point[][]){
  const n=filled(view,ink)?.amount;
  return n?String(n):undefined;
}
export function fillDescription(view:View,ink:Point[][]){
  const data=filled(view,ink);
  if(!data?.amount)return '留空';
  const {den,cm}=paintScale(view);
  return cm?'从零到'+data.amount+'厘米':(data.whole?'整块和':'')+(data.amount-(data.whole?100:0))+'个'+(den===10?'十分之一':'百分之一');
}
export function paintDemo(t:DecimalPaint){
  const {den,cm}=paintScale(t.view);
  const total=Number(t.value.replace('.',''));
  const line=cm?t.value+'米＝'+total+'厘米':t.value+'＝'+total+'个'+(den===10?'0.1':'0.01');
  return {total,line};
}
export function decimalPaintDrawing(t:DecimalPaint,plan:ReturnType<typeof layout>){
  const {double,square,cm,grid}=paintScale(t.view);
  plan.add('ready',tap(square||double?180:cm?82:383,139),undefined,'一整个图表示多少，分成了多少份');
  if(double||square)plan.add('group',tap(209,113),undefined,'整数部分先涂满一个整体');
  plan.add('move',grid?swipe([square?458:287,46],[square?653:487,46]):tap(double?540:cm?398:413,141),
    undefined,'小数部分需要几个同样大的小份');
  plan.add('result',tap(400,297),undefined,'把涂的份数和每份的大小合起来读');
}
