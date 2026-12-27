/** 近似数的末尾零表示精确到哪一位。按十进制数位直接进位，不能先取更多位的近似数再连续取舍。 */
import type {MathTool} from './book-math-lesson.ts';
import {tap} from './book-lesson-story.ts';
import type {layout} from './book-lesson-layout.ts';
import {shiftDecimal} from './book-math-metric.ts';
export type DecimalApprox=Extract<MathTool,{kind:'decimalApprox'}>;

export function approxWork(t:DecimalApprox){
  const {value,unit,places,between}=t;
  const move=unit==='万'?4:unit==='亿'?8:0;
  const exact=move?shiftDecimal(value,-move):value;
  const [a,b='']=exact.split('.'),n=places??0;
  const rounded=places!==undefined,retained=b.padEnd(n,'0').slice(0,n);
  const next=b[n],up=Number(next)>=5;
  const digits=String(BigInt(a+retained)+(up?1n:0n)).padStart(n+1,'0');
  const result=!rounded?exact:n?digits.slice(0,-n)+'.'+digits.slice(-n):digits;
  const low=a,high=String(Number(a)+1);
  const line=unit?value+'＝'+exact+unit:'';
  const demo=[...(line?[line]:[]),...(between?[low+'＜'+value+'＜'+high]:[]),
    ...(rounded?[exact+(unit??'')+'≈'+result+(unit??'')]:[])];
  const keys=[...(between?[low,high]:[]),result];
  return {move,exact,low,high,rounded,n,retained,next,up,result,demo,keys};
}
export function decimalApproxDrawing(t:DecimalApprox,plan:ReturnType<typeof layout>){
  const {move,rounded,n}=approxWork(t);
  if(t.unit){
    plan.add('ready',tap(405,58),undefined,'先找'+t.unit+'位，辨认这个单位里有几个一');
    plan.add('move',tap(400,119),undefined,'小数点向左移'+move+'位，在数的后面标上'+t.unit);
  }
  if(t.between)plan.add('ready',tap(330,99),undefined,'放在两个相邻整数之间，找一找中点');
  if(rounded){
    plan.add(t.between||move?'group':'ready',tap(359,172),undefined,'保留到'+['个位','十分位','百分位'][n]);
    plan.add('group',tap(455,186),undefined,'看保留位右边的第一位，想想是否要进一');
    plan.add('result',tap(406,291),undefined,'写出近似数，核对小数点后的位数');
  }
}
