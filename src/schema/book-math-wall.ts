/**
 * 分数墙的每行都和 1 一样长。点一行取一块，保留挑选先后。排列任务按顺序核对，
 * 拼满任务按选的分数核对。整除比较用一条能被各行等分的整刻度，避免小数舍入。
 */
import type { MathTool,MathBlank } from './book-math-lesson.ts';
import type { layout } from './book-lesson-layout.ts';
import { swipe,tap,type Point } from './book-lesson-story.ts';

export type Wall=Extract<MathTool,{kind:'wall'}>;
export type Bricks=Extract<MathBlank,{kind:'bricks'}>;
export const denominators=(n:number)=>Array.from({length:n-1},(_,i)=>i+2);
export const units=(ns:number[])=>ns.map(n=>'1/'+n);
export function fullRows(max:number) {
  const sizes=denominators(max), result:number[][]=[];
  const length=sizes.reduce((u,v)=>u*v,1);
  function add(from:number,remain:number,list:number[]){
    if(remain===0) {result.push(list);return;}
    for(const d of sizes) if(d>=from && length/d<=remain) add(d+1,remain-length/d,[...list,d]);
  }
  add(2,length,[]);
  return result;
}
export function wallSteps({mode,max}:Wall) {
  if(mode==='排大小') return [1,max,max-1,2];
  if(mode==='数块') return [2,3,max];
  return fullRows(max)[0]??[];
}
export function wallDemo({mode,max}:Wall) {
  if(mode==='排大小') return units(denominators(max).reverse()).join('＜');
  if(mode==='数块') return '每行有几块，每块就是几分之一';
  return units(fullRows(max)[0]??[]).join('＋')+'＝1';
}
export const whole=728;
export const brickStart=(n:number,max:number):Point=>[36+whole/(2*n),8+(n-.5)*257/max];
export function wallDrawing(t:Wall,plan:ReturnType<typeof layout>) {
  let filled=0;
  for(const n of wallSteps(t)){
    const at=brickStart(n,t.max);
    if(t.mode==='拼满'){
      plan.add('move',swipe(at,[at[0]+whole*filled,305]),undefined,'把这块接在前面选好的砖后面');
      filled+=1/n;
    }else if(t.mode==='数块'){
      plan.add('group',swipe([36,at[1]],[764,at[1]]),undefined,'沿着这一行数一数');
    }else plan.add('ready',tap(...at),undefined,n===1?'把上面的一整行看成一':'和前面的一块比一比');
  }
}

export const brickInk=(ns:number[]):Point[][]=>ns.map(n=>[[n,70]]);
export function readBricks(b:Bricks,ink:Point[][]){
  if(ink.length>b.max-1 || ink.some(r=>r.length!==1 || r[0][1]!==70 ||
    !Number.isInteger(r[0][0]) || r[0][0]<2 || r[0][0]>b.max)) return;
  const ns=ink.map(r=>r[0][0]);
  if(new Set(ns).size===ns.length) return ns;
}
export function brickMark(b:Bricks,ink:Point[][]){
  const ns=readBricks(b,ink);
  if(ns?.length) return units(b.mode==='排大小'?ns:ns.sort((a,b)=>a-b)).join(',');
}
