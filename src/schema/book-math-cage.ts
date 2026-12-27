/** 同一个头下两条腿是鸡，四条是兔。原笔逐个记位置，核对时只数鸡兔各几只，不要求与示范站位相同。 */
import {tap,swipe,type Point} from './book-lesson-story.ts';
import type {layout} from './book-lesson-layout.ts';
import type {Cage,CageTable} from './book-math-cage-source.ts';
export type {Cage,CageTable};
type Setup=Pick<Cage,'heads'|'mode'>;
export type Flock={rabbits:boolean[];half:boolean};
export const solveCage=(t:Cage)=>t.feet/2-t.heads;
export const groundFeet=(heads:number,rabbits:number,half:boolean)=>(heads+rabbits)*(half?1:2);
export const cageValue=(n:number,r:number,half:boolean)=>'鸡'+(n-r)+'只，兔'+r+'只，'+(half?'留':'共')+groundFeet(n,r,half)+'只脚';
export const cageStart=(t:Setup)=>t.mode==='添脚'?1:t.mode==='全兔'?t.heads:0;
export function putRabbits(n:number,r:number,half=false):Flock {
  return {rabbits:Array.from({length:n},(_,i)=>i<r),half};
}
export function cageInk(f:Flock):Point[][]{
  return [[[f.rabbits.length,f.half?2:1],...f.rabbits.map((rabbit,i):Point=>[i+1,rabbit?2:1])]];
}
export function readCage(t:Setup,ink:Point[][]):Flock|undefined{
  if(ink.length!==1||ink[0].length!==t.heads+1)return;
  const [[n,a],...locations]=ink[0];
  if(n!==t.heads||!(a===1||t.mode==='抬脚'&&a===2)||
    locations.some(([x,y],i)=>x!==i+1||y!==1&&y!==2)||t.mode==='添脚'&&locations[0][1]!==2)return;
  return {rabbits:locations.map(p=>p[1]===2),half:a===2};
}
export function legPairsMark(t:Setup,ink:Point[][]) {
  const f=readCage(t,ink);
  if(!f||t.mode==='抬脚'&&!f.half)return;
  return cageValue(t.heads,f.rabbits.filter(Boolean).length,f.half);
}
export function describeCage(t:Setup,ink:Point[][]){
  const f=readCage(t,ink);
  if(!f)return '';
  const positions=f.rabbits.flatMap((b,i)=>b?[i+1]:[]);
  return cageValue(t.heads,positions.length,f.half)+'。'+(t.mode==='抬脚'?(f.half?'已抬脚。':'尚未抬脚。'):'')+
    (positions.length?'兔在第'+positions.join('、')+'个位置。':'');
}
export function cageDemo(t:Cage) {
  const {heads:n,feet:f,mode}=t,r=solveCage(t),c=n-r;
  const finish=cageValue(n,r,false);
  if(mode==='抬脚')return [f+'÷2＝'+f/2+'（只）',f/2+'−'+n+'＝'+r+'（只兔）',finish];
  if(mode==='全兔')return [n+'×4−'+f+'＝'+(c*2)+'（只脚）',c*2+'÷2＝'+c+'（只鸡）',finish];
  return [f+'−'+n+'×2＝'+(r*2)+'（只脚）',r*2+'÷2＝'+r+'（只兔）',finish];
}
export function cagePlace(n:number,i:number){
  const cols=n<=8?n:Math.ceil(n/Math.ceil(n/8)),rows=Math.ceil(n/cols);
  const w=Math.min(102,660/cols),h=Math.min(118,231/rows);
  const x=400+(i%cols-(cols-1)/2)*w,y=168+(Math.floor(i/cols)-(rows-1)/2)*h;
  return {x,y,size:Math.min(w*.92,h*.98)};
}
export function cageDrawing(t:Cage,plan:ReturnType<typeof layout>){
  const first=cagePlace(t.heads,0),last=cagePlace(t.heads,t.heads-1);
  const next=cagePlace(t.heads,t.mode==='全兔'?t.heads-1:t.mode==='添脚'?1:0);
  const lift=t.mode==='抬脚';
  plan.add('ready',tap(first.x,first.y),undefined,'先数头，一个头代表一只动物');
  plan.add('move',lift?swipe([first.x,first.y+27],[first.x,first.y-21]):tap(next.x,next.y+12),
    undefined,lift?'每只动物抬起一半的脚':t.mode==='全兔'?'少两只脚':'添两只脚');
  plan.add('group',tap(last.x,last.y),undefined,lift?'先给每个头配一只脚':'头数不变，再调整脚数');
  plan.add('result',tap(410,308),undefined,lift?'只数每只兔多出的一只脚':'核对头和脚两个条件');
}

export function cageColumns(t:CageTable){
  return Array.from({length:t.columns},(_,i)=>{
    const c=t.first-i,r=t.heads-c;
    const feet=groundFeet(t.heads,r,false);
    return {c,r,feet,cells:r<(t.chickensGiven??t.heads+1)?[r,feet]:[c,r,feet]};
  });
}
export function cageTableDemo(t:CageTable){
  const a=cageColumns(t);
  return ['鸡 '+a.map(v=>v.c).join('、'),'兔 '+a.map(v=>v.r).join('、'),'脚 '+a.map(v=>v.feet).join('、')];
}
export const columnX=(n:number,k:number)=>400+(k-(n-1)/2)*(680/(n+2));
export function cageTableDrawing(t:CageTable,plan:ReturnType<typeof layout>){
  const x=(k:number)=>columnX(t.heads,k);
  plan.add('ready',tap(x(t.heads-t.first-1),165),undefined,'先对照左边填过的列');
  for(const {c} of cageColumns(t)){
    const at=x(t.heads-c);
    plan.add('move',swipe([at,85],[at,250]),undefined,'有'+c+'只鸡，先补足头数，再算脚');
  }
  plan.add('group',swipe([x(t.heads-t.first-1),250],[x(t.heads-t.first+t.columns-1),250]),undefined,'从左往右看脚数的变化');
}
