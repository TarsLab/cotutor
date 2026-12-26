/**
 * 沿正方形的周界顺时针编号，每边三等分。切口和选中的一边决定实际留下的多边形。
 * 两块纸分别沿着切口法线分开，示范手势和答卷用同一套几何关系。
 */
import type { MathTool } from './book-math-lesson.ts';
import type { layout } from './book-lesson-layout.ts';
import { swipe, tap, type Point } from './book-lesson-story.ts';

export type Snip = Extract<MathTool,{kind:'snip'}>;
export const cutModes=['两个顶点','一个顶点','不经过顶点'] as const;
export const rim:Point[] = [
  [274,44],[358,44],[442,44],[526,44],[526,128],[526,212],
  [526,296],[442,296],[358,296],[274,296],[274,212],[274,128],
];
export const square=[0,3,6,9].map(i=>rim[i]);

function piece(a:number,b:number){
  const out=[rim[a]];
  for(let i=(a+1)%12;i!==b;i=(i+1)%12) if(i%3===0) out.push(rim[i]);
  return [...out,rim[b]];
}
export function dividePaper(a:number,b:number) {
  if(a===b || !rim[a] || !rim[b]) return;
  const parts=[piece(a,b),piece(b,a)];
  if(parts.some(p=>p.length<3)) return;
  const dx=rim[b][0]-rim[a][0],dy=rim[b][1]-rim[a][1];
  const k=25/Math.hypot(dx,dy);
  const shift:Point[]=[[dy*k,-dx*k],[-dy*k,dx*k]];
  const mode=cutModes[Number(a%3!==0)+Number(b%3!==0)];
  return {parts,shift,mode};
}
export const slidePiece=(points:Point[],[x,y]:Point,t=1):Point[]=>points.map(([u,v])=>[u+x*t,v+y*t]);
export const middle=(p:Point[]):Point=>p.reduce(([x,y],[u,v])=>[x+u/p.length,y+v/p.length] as Point,[0,0] as Point);
export function sampleCut(t:Snip) {
  const a=[0,0,2][cutModes.indexOf(t.mode)],b=t.mode===cutModes[0]?6:4;
  const {parts,shift}=dividePaper(a,b)!;
  return {a,b,parts,shift,kept:parts[1]};
}
export function snipDrawing(t:Snip, plan:ReturnType<typeof layout>) {
  const {a,b,kept,shift}=sampleCut(t);
  plan.add('group',swipe(rim[a],rim[b]),undefined,'从纸边上的一点直直剪到另一点');
  plan.add('ready',tap(...middle(slidePiece(kept,shift[1]))),undefined,'选中要留下的那一块');
  plan.add('ready',tap(...kept[0]),undefined,'从剪口的一端出发，沿外边数一圈');
}

export function cutInk(points:number[]):Point[][] {
  return points.map((n,i)=>[[n+1,60+i]]);
}
export function readCut(ink:Point[][]) {
  if(ink.length>3 || ink.some((r,i)=>r.length!==1 || r[0][1]!==60+i || !Number.isInteger(r[0][0]) ||
    r[0][0]<1 || r[0][0]>(i===2?2:12))) return;
  const [a,b]=ink.map(row=>row[0][0]-1);
  const side=ink.length===3?ink[2][0][0]-1:undefined;
  if(b===undefined) return {a};
  const cut=dividePaper(a,b);
  if(cut) return {a,b,side,cut};
}
export function cutMark(ink:Point[][]) {
  const s=readCut(ink);
  if(!s?.cut || s.side===undefined) return;
  return s.cut.parts[1-s.side].length===3 ? s.cut.mode : '剪下了四边形';
}
