/** 箭头和船固定左上角所在的格点，小动物固定所在格。移动路线保留次序，核对终点时不规定先横后竖。 */
import type {MathTool} from './book-math-lesson.ts';
import {tap,drag,type Point} from './book-lesson-story.ts';
import type {layout} from './book-lesson-layout.ts';
export const shiftItems=['上框','右框','左框','下框','帆船','小狗','松鼠','熊猫'] as const;
export type ShiftBoard=Extract<MathTool,{kind:'shiftBoard'}>;
type Board=Pick<ShiftBoard,'item'>;
const jobs:Record<typeof shiftItems[number],[Point,Point,string]> = {
  上框:[[9,6],[9,1],''],右框:[[9,6],[16,6],''],左框:[[9,6],[3,6],''],下框:[[9,6],[9,11],''],
  帆船:[[7,1],[11,1],''],小狗:[[1,2],[10,6],'骨头'],松鼠:[[12,1],[2,8],'松果'],熊猫:[[11,9],[3,0],'竹子']
};
const journey=(a:Point,b:Point)=>({a,b,dir:b[0]!==a[0]?b[0]>a[0]?'右':'左':b[1]>a[1]?'下':'上',
  count:Math.abs(a[0]-b[0])+Math.abs(a[1]-b[1])});
export function shiftWork({item}:Board){
  const [start,goal,food]=jobs[item],boat=item==='帆船';
  const width=boat?20:food?13:21,height=boat?5:food?11:16,len=food?1:3;
  const scale=boat?32:food?24:16;
  const anchor=([x,y]:Point):Point=>food?[x+.5,y+.5]:[x+1,y+(boat?2:3)];
  const at=(p:Point):Point=>[400+scale*(anchor(p)[0]-width/2),170+scale*(anchor(p)[1]-height/2)];
  const middle:Point=[goal[0],start[1]];
  const steps=food?[journey(start,middle),journey(middle,goal)]:[journey(start,goal)];
  const demo=steps.map(({dir,count})=>'向'+dir+'平移'+count+'格');
  const keys=['移到指定位置',...item==='左框'||item==='下框'?[steps[0].dir,String(steps[0].count)]:[]];
  return {start,goal,food,boat,width,height,len,scale,steps,demo,keys,at,anchor};
}
export function shiftSample(t:Board,vertical=false):Point[][]{
  const {start:[x,y],goal:[u,v]}=shiftWork(t);
  const step=(a:number,b:number,i:number)=>a+Math.sign(b-a)*Math.min(Math.abs(b-a),Math.max(0,i));
  const line=Array.from({length:Math.abs(x-u)+Math.abs(y-v)},(_,i):Point=>[
    step(x,u,i+1-(vertical?Math.abs(y-v):0)),step(y,v,i+1-(vertical?0:Math.abs(x-u)))]);
  return [line];
}
export function shiftInside(t:Board,[x,y]:Point){
  const {width,height,len,boat,start}=shiftWork(t);
  return [x,y].every(Number.isInteger)&&x>=0&&x+len<=width&&y>=0&&y+len<=height&&(!boat||y===start[1]);
}
export function readShift(t:Board,ink:Point[][]){
  if(!ink.length)return [];
  if(ink.length!==1||ink[0].length>120)return;
  const path=ink[0],{start}=shiftWork(t);
  if(!path.some((p,i)=>!shiftInside(t,p)||journey(path[i-1]??start,p).count!==1))return path;
}
export function shiftPathMark(t:Board,ink:Point[][]){
  const p=readShift(t,ink)?.at(-1);
  if(p)return String(p)===String(shiftWork(t).goal)?'移到指定位置':'停在其他位置';
}
export function describeShift(t:Board,ink:Point[][]){
  const path=readShift(t,ink);
  if(!path?.length)return '尚未移动。';
  const {start}=shiftWork(t),moves:{dir:string;count:number}[]=[];
  path.forEach((p,i)=>{
    const {dir}=journey(path[i-1]??start,p),last=moves.at(-1);
    if(last?.dir===dir)last.count++;
    else moves.push({dir,count:1});
  });
  return (moves.length>10?'最近十段':'')+moves.slice(-10).map(({dir,count})=>'向'+dir+count+'格').join('，')+'。';
}
export function shiftBoardDrawing(t:ShiftBoard,plan:ReturnType<typeof layout>){
  const {start,goal,at,steps}=shiftWork(t);
  plan.add('ready',tap(...at(start)),undefined,'定下原图的一个位置，找新图中对应的位置');
  for(const {a,b} of steps)plan.add('move',drag(at(a),at(b)),undefined,'每跨过一格数一次，起点不算一步');
  plan.add('result',tap(...at(goal)),undefined,'换一个位置核对移动的方向和格数');
}
