/** 移位按十进制字符串计算。题目给目标数时，只在演示和校验时反推方向，不把具体移动几位存进题面。 */
import {shiftDecimal,compareDecimals} from './book-math-metric.ts';
import type {MathTool} from './book-math-lesson.ts';
import {tap,drag} from './book-lesson-story.ts';
import type {layout} from './book-lesson-layout.ts';
export type DecimalShift=Extract<MathTool,{kind:'decimalShift'}>;
export function moveBetween(value:string,target:string){
  for(let i=1;i<=4;i++)for(const n of [i,-i])if(!compareDecimals(shiftDecimal(value,n),target))return n;
}
export function dotLane(value:string,move:number){
  const [a,b='']=value.split('.'),start=Math.max(a.length,1-move);
  const n=Math.max(start+move,start+b.length);
  const digits=a.padStart(start,'0')+b.padEnd(n-start,'0');
  const w=Math.min(69,594/n),x=(i:number)=>400+(i-n/2)*w;
  return {n,start,digits,x,w,extra:start-a.length,last:start+b.length};
}
export function shiftedWork(t:DecimalShift){
  const moves=t.moves??[moveBetween(t.value,t.target!)!];
  let current=t.value;
  const rows=moves.map(move=>{
    const before=t.chain?current:t.value;
    current=shiftDecimal(before,move);
    const after=t.target??current,direction=move>0?'右':'左',count=Math.abs(move);
    const factor=String(10**count),op=(move>0?'×':'÷')+factor;
    return {move,before,after,count,factor,op,direction,line:before+op+'＝'+after};
  });
  const {op,direction,count,factor}=rows[0];
  const answers=t.asks?t.asks.map(a=>({'方向':direction,'位数':String(count),'因数':factor,'倍数':factor,
    '除数':factor,'分子':'1','分母':factor,'运算':op})[a]):rows.map(r=>r.after);
  return {rows,answers,demo:rows.map(r=>r.line)};
}
export function decimalShiftDrawing(t:DecimalShift,plan:ReturnType<typeof layout>){
  const {rows}=shiftedWork(t);
  plan.add('ready',tap(400,63),undefined,'在原数中找小数点，整数从个位右边开始');
  for(const {before,move} of rows){
    const {start,x}=dotLane(before,move);
    plan.add('move',drag([x(start),176],[x(start+move),176]),undefined,move>0?'向右每过一位就扩大到十倍':'向左每过一位就缩小到十分之一');
    plan.add('group',tap(400,276),undefined,'不够的数位用零补足，检查起点和移动方向');
  }
}
