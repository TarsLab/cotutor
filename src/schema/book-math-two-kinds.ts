/** 把鸡兔同笼迁移到两种单位量。始终固定物品个数，扣分以减少量计算，跟学与独立试换共用同一合计方法。 */
import type {MathTool} from './book-math-lesson.ts';
import {tap,swipe,type Point} from './book-lesson-story.ts';
import type {layout} from './book-lesson-layout.ts';
export type TwoKinds=Extract<MathTool,{kind:'twoKinds'}>;

export function exchangeWork(t:TwoKinds){
  const {count,values:[a,b],start,total,names,unit,piece}=t;
  const from=start==='多'?1:0,into=1-from;
  const first=count*t.values[from],delta=b-a,amount=Math.abs(total-first);
  const times=amount/delta,high=(total-count*a)/delta,low=count-high;
  const change=a<0?b+'＋'+(-a):b+'−'+a;
  const gap=from?first+'−'+total:total+'−'+first;
  const keys=[first,delta,low,high].map(String);
  const demo=[count+'×'+t.values[from]+'＝'+first+'（'+unit+'）',
    '（'+gap+'）÷（'+change+'）＝'+times+'（'+piece+'）',
    names[0]+low+piece+'，'+names[1]+high+piece];
  return {from,into,first,delta,amount,times,high,low,keys,demo};
}
export function exchangeNow(t:TwoKinds,high:number){
  const low=t.count-high,a=t.values[0]*low,b=t.values[1]*high;
  return {low,high,a,b,sum:a+b};
}
export function exchangeInk(swapped:number[]):Point[][]{
  return swapped.map(k=>[[k+1,1]]);
}
export function readExchange(t:TwoKinds,ink:Point[][]){
  if(ink.length>t.count)return;
  const swapped=new Set<number>();
  for(const s of ink){
    if(s.length!==1)return;
    const [x,y]=s[0];
    if(!Number.isInteger(x)||x<1||x>t.count||y!==1||swapped.has(x-1))return;
    swapped.add(x-1);
  }
  return {swapped,...exchangeNow(t,t.start==='多'?t.count-swapped.size:swapped.size)};
}
export function exchangeSummary(t:TwoKinds,ink:Point[][]){
  const s=readExchange(t,ink);
  if(!s?.swapped.size)return '还没有留下换过的摆法。';
  return '孩子试着换了'+s.swapped.size+t.piece+'，现在有'+t.names[0]+s.low+t.piece+'、'+t.names[1]+s.high+t.piece+
    '，合计'+s.sum+t.unit+'。让孩子解释怎样用每次变化的数量决定换几次。';
}
export function exchangeCell(n:number,i:number){
  const cols=n<11?n:Math.ceil(n/Math.ceil(n/10)),rows=Math.ceil(n/cols);
  const w=Math.min(90,638/cols),h=Math.min(65,166/rows);
  return {x:400+(i%cols-(cols-1)/2)*w,y:140+(Math.floor(i/cols)-(rows-1)/2)*h,w,h};
}
export function twoKindsDrawing(t:TwoKinds,plan:ReturnType<typeof layout>){
  const {x,y}=exchangeCell(t.count,0);
  plan.add('ready',tap(393,40),undefined,'对准两类和各自的单位量');
  plan.add('move',tap(397,249),undefined,'从一种物品占全部开始计算');
  plan.add('move',tap(x,y),undefined,'只换一个，看总量怎样变');
  plan.add('group',swipe([238,295],[565,295]),undefined,'初始总量与题设的差里有几个这样的变化');
  plan.add('result',tap(402,246),undefined,'分别核对总个数和总量');
}
