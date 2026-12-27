/**
 * 按大船条数从零起试，剩下的人再坐小船。比较价格时也检查未坐满的租法。
 * 找全租法时核对记下的行。选最省的方案时允许有空座，只核对孩子选中的当前组合。
 */
import type { MathTool,MathBlank } from './book-math-lesson.ts';
import { tap, swipe, type Point } from './book-lesson-story.ts';
import type { layout } from './book-lesson-layout.ts';

export type Rental=Extract<MathTool,{kind:'rental'}>;
export type Fleet=Extract<MathBlank,{kind:'fleet'}>;
export type Boats=[big:number,small:number];
export const seats=(t:Rental,[big,small]:Boats)=>big*t.big+small*t.small;
export const cost=(t:Rental,[big,small]:Boats)=>big*t.fee![0]+small*t.fee![1];
export function trials(t:Rental) {
  return Array.from({length:Math.floor(t.people/t.big)+1},(_,i):Boats=>[i,Math.floor((t.people-i*t.big)/t.small)]);
}
export const rentals=(t:Rental)=>trials(t).filter(p=>seats(t,p)===t.people);
export function cheapest(t:Rental) {
  const possible:Boats[]=[];
  for(let i=0;i<=Math.ceil(t.people/t.big);i++){
    const remaining=Math.max(0,t.people-i*t.big);
    possible.push([i,Math.ceil(remaining/t.small)]);
  }
  const min=Math.min(...possible.map(p=>cost(t,p)));
  return possible.filter(p=>cost(t,p)===min);
}
export const fleetName=([a,b]:Boats)=>'大船'+a+'条，小船'+b+'条';
export function transportName(t:Rental,[a,b]:Boats) {
  return t.compare==='车'?'大车'+a+'辆，小车'+b+'辆':fleetName([a,b]);
}
// 示范只比较几种有代表性的租法，验算仍穷举每种大车数对应的最少小车数。
export function compareRows(t:Rental){
  const n=Math.ceil(t.people/t.big);
  return [...new Set([n,n-1,Math.max(n-2,0),cheapest(t)[0][0],0])].map((a):Boats=>
    [a,Math.max(0,Math.ceil((t.people-a*t.big)/t.small))]);
}
export function fleetDemo(t:Rental) {
  if(!t.fee) return '坐满有'+rentals(t).length+'种租法';
  const best=cheapest(t)[0];
  return transportName(t,best)+'，共'+cost(t,best)+'元';
}
export function rentalDrawing(t:Rental,plan:ReturnType<typeof layout>) {
  if(t.compare){
    for(const _ of compareRows(t))plan.add('group',swipe([206,225],[594,225]),undefined,'先比较人数和座位，再把两笔租金相加');
    return;
  }
  for(const [big] of t.fee?rentals(t):trials(t)){
    if(t.fee) plan.add('group',swipe([213,240],[590,240]),undefined,'把大小船的租金合起来');
    else plan.add('ready',tap(400,147),undefined,big?'再多租一条大船，剩下的人怎样坐':'先从只租小船试起');
  }
}
export function fleetKey(rows:Boats[]) {
  return rows.slice().sort(([a,b],[x,y])=>a-x||b-y).map(p=>p.join('+')).join(',');
}
export function fleetInk(rows:Boats[],draft:Boats=[0,0]):Point[][] {
  const out=rows.map(([a,b]):Point[]=>[[a+1,90],[b+1,91]]);
  if(draft.some(Boolean)) out.push([[draft[0]+1,92],[draft[1]+1,93]]);
  return out;
}
export function readFleet(field:Fleet,ink:Point[][]){
  const rows:Boats[]=[],draft:Boats=[0,0];
  if(ink.length>10)return;
  for(const [i,pair] of ink.entries()){
    if(pair.length!==2) return;
    const [[a,j],[b,k]]=pair;
    if((j!==90 && !(j===92 && i===ink.length-1)) || k!==j+1 || !Number.isInteger(a) || !Number.isInteger(b) ||
      a<1 || b<1 || a+b===2 || a>field.large+1 || b>field.little+1) return;
    if(j===92) { draft[0]=a-1; draft[1]=b-1; }
    else{
      if(rows.length>=9 || rows.some(([x,y])=>x===a-1 && y===b-1)) return;
      rows.push([a-1,b-1]);
    }
  }
  return {rows,draft};
}
export function fleetMark(field:Fleet,ink:Point[][]){
  const data=readFleet(field,ink);
  if(field.current)return data?.draft.some(Boolean)?fleetKey([data.draft]):undefined;
  if(data?.rows.length) return fleetKey(data.rows);
}
