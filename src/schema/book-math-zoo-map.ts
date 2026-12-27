/** 九个地标之间只走图上的路。共同使用同一份路网作示范和读原笔，允许不同路线、回头和换人自设起终点。 */
import {tap,swipe,type Point} from './book-lesson-story.ts';
import type {layout} from './book-lesson-layout.ts';
import {compassNames} from './book-math-heading-dial.ts';
import type {ZooMap} from './book-math-zoo-map-source.ts';
export type {ZooMap};
export const zoos=['长颈鹿馆','猩猩馆','飞禽馆','象馆','狮虎山','海洋馆','猴山','大门','大熊猫馆'];
export const zooRoads:Point[]=[[0,1],[1,2],[2,5],[5,8],[8,7],[7,6],[6,3],[3,0],...[0,1,2,3,5,6,7,8].map((n):Point=>[4,n])];
export const fromHill=[1,2,5,8,6,3,0];
export const zooPoint=(n:number):Point=>[164+n%3*229,55+Math.floor(n/3)*115];
export const onRoad=(i:number,j:number)=>zooRoads.some(([a,b])=>a===i&&b===j||a===j&&b===i);
export function zooDirection(i:number,j:number){
  const dx=Math.sign(j%3-i%3),dy=Math.sign(Math.floor(j/3)-Math.floor(i/3));
  return compassNames[[7,0,1,6,-1,2,5,4,3][4+3*dy+dx]];
}
export type TripMode=Exclude<ZooMap['mode'],'辨向'>;
export type Trip={path:number[];goal?:number};
export const maxVisits=36;
export const newTrip=(mode:TripMode):Trip=>mode==='互问'?{path:[]}:{path:[7],goal:mode==='小丽'?1:0};
export function zooInk(mode:TripMode,{path,goal}:Trip):Point[][]{
  const visits=mode==='互问'?goal===undefined?path:[path[0],goal,...path.slice(1)]:path.slice(1);
  return visits.map((n,i)=>[[i+1,n+1]]);
}
export function readZoo(mode:TripMode,ink:Point[][]):Trip|undefined{
  if(ink.length>maxVisits+1)return;
  const raw:number[]=[];
  for(const [i,row] of ink.entries()){
    if(row.length!==1||row[0][0]!==i+1)return;
    const n=row[0][1]-1;
    if(!Number.isInteger(n)||n<0||n>8)return;
    raw.push(n);
  }
  const a=newTrip(mode);
  if(mode==='互问'){
    if(!raw.length)return a;
    a.path.push(raw.shift()!);
    if(raw.length)a.goal=raw.shift();
  }
  if(a.path[0]!==undefined&&a.goal===a.path[0])return;
  for(const n of raw){
    const here=a.path.at(-1)!;
    if(here===a.goal||!onRoad(here,n))return;
    a.path.push(n);
  }
  if(a.path.length<=maxVisits)return a;
}
export function zooTripMark(mode:TripMode,ink:Point[][]){
  const a=readZoo(mode,ink);
  if(!a||a.goal===undefined||a.path.length<2)return;
  if(a.path.at(-1)!==a.goal)return '路还没走完';
  if(mode==='小丽'&&a.path[1]!==8)return '首站不同';
  if(mode==='小红'&&a.path.join()==='7,4,0')return '沿用图中的路线';
  return '按约定到达';
}
export function describeZoo({goal,path}:Trip){
  if(!path.length)return '';
  return (goal===undefined?'':'目的地是'+zoos[goal]+'。')+'从'+zoos[path[0]]+'出发'+
    path.slice(1).map((j,i)=>'，向'+zooDirection(path[i],j)+'到'+zoos[j]).join('')+'。';
}
export const zooSample=(mode:ZooMap['mode'])=>mode==='小丽'?[7,8,4,1]:mode==='小红'?[7,6,3,0]:[3,4,2];
export function zooDemo(mode:ZooMap['mode']){
  if(mode==='辨向')return ['北猩猩馆，东北飞禽馆，东海洋馆。','东南大熊猫馆，西南猴山。','西象馆，西北长颈鹿馆。'];
  const path=zooSample(mode);
  return [path.map(n=>zoos[n]).join('→'),path.slice(1).map((n,i)=>zooDirection(path[i],n)).join('→')];
}
export function zooMapDrawing(t:ZooMap,plan:ReturnType<typeof layout>){
  const direction=t.mode==='辨向', path=zooSample(t.mode);
  plan.add('ready',tap(699,58),undefined,'北在图的上方');
  plan.add('ready',tap(...zooPoint(direction?4:path[0])),undefined,'指一指从哪里看');
  for(const [i,j]of (direction?fromHill:path.slice(1)).entries()){
    plan.add('move',swipe(zooPoint(direction?4:path[i]),zooPoint(j)),undefined,direction?'从狮虎山向外看':'沿路前进一段');
  }
  plan.add('result',tap(...zooPoint(direction?4:path.at(-1)!)),undefined,direction?'回到中心核对方向':'说清每一段怎么走');
}
