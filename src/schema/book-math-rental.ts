/**
 * 按大船条数从零起试，剩下的人再坐小船。比较价格时也检查未坐满的租法。
 * 作答时保存草稿和已经记下的方案，只核对记下的船数，记录顺序不影响结果。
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
export function fleetDemo(t:Rental) {
  if(!t.fee) return '坐满有'+rentals(t).length+'种租法';
  const best=cheapest(t)[0];
  return fleetName(best)+'，共'+cost(t,best)+'元';
}
export function rentalDrawing(t:Rental,plan:ReturnType<typeof layout>) {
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
  if(data?.rows.length) return fleetKey(data.rows);
}
