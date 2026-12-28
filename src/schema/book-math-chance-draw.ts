/** 摸取的总体按实物展开，每次从当前剩下的实物里等可能地选一个。整轮重来才补回同取的几枚。 */
import type {MathTool} from './book-math-lesson.ts';
import type {layout} from './book-lesson-layout.ts';
import {tap,swipe} from './book-lesson-story.ts';
export type ChanceDraw=Extract<MathTool,{kind:'chanceDraw'}>;
export type Lot=Array<{name:string;count:number}>;
export const ballColors={红:'#df4860',黄:'#ffd65d',蓝:'#53acdf',绿:'#4bc694',白:'#fff'};
export const drawModes=['抽签','最多','比多少','一定','可能','不可能','更容易','同取'] as const;
export function wholeLot(lot:Lot):string[]{
  return lot.flatMap(({name,count})=>Array<string>(count).fill(name));
}
export function leftInLot(lot:Lot,taken:string[]){
  const pool=wholeLot(lot);
  for(const name of taken){
    const i=pool.indexOf(name);
    if(i<0)return;
    pool.splice(i,1);
  }
  return pool;
}
/** 不依赖数组排序的随机比较。抽签预先洗好整副，同取三枚也只洗一次。 */
export function pickFromLot(pool:string[],howMany:number,random=Math.random){
  const copy=pool.slice(),values:string[]=[];
  for(let i=0;i<howMany&&copy.length;i++)
    values.push(copy.splice(Math.floor(random()*copy.length),1)[0]);
  return values;
}
export function sortLot(lot:Lot,names:string[]){
  const order=lot.map(g=>g.name);
  return names.slice().sort((a,b)=>order.indexOf(a)-order.indexOf(b)).join('');
}
export function triples(lot:Lot){
  const result:string[]=[];
  for(const [i,a] of lot.entries())for(const b of lot.slice(i))for(const c of lot.slice(lot.indexOf(b)))
    result.push(a.name+b.name+c.name);
  return result;
}
export function chanceDrawDrawing(t:ChanceDraw,plan:ReturnType<typeof layout>){
  plan.add('ready',tap(t.right?205:400,104),undefined,t.ask==='抽签'?'查看桌上的节目卡':'看清实物的种类和数量');
  plan.add('group',swipe([135,197],[665,197]),undefined,t.right?'并排对照两个盒子':t.ask==='抽签'?'移开已抽走的节目卡':'按种类聚到一起');
  plan.add('result',tap(400,277),undefined,t.ask==='同取'?'按第一种棋子的枚数整理':'根据还有哪些可以摸到作判断');
}
