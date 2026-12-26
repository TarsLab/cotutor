/**
 * 点名按题图给，画线先选线的种类，再依次取两个有名字的点。直线和线段可调换两点，
 * 射线第一个字母是端点。两端画到视窗边缘只是延伸的示意，不能据此再多算端点。
 */
import type { MathBlank, MathTool } from './book-math-lesson.ts';
import type { layout } from './book-lesson-layout.ts';
import { swipe, tap, type Point } from './book-lesson-story.ts';

export type Straight = Extract<MathTool,{kind:'straight'}>;
export type Trace = Extract<MathBlank,{kind:'trace'}>;
export const lineTypes = ['线段','射线','直线'] as const;
export type LineType = typeof lineTypes[number];
type Ink = Point[][];
export const along = ([x,y]:Point,[u,v]:Point,t:number):Point => [x+(u-x)*t, y+(v-y)*t];
export const between = ([x,y]:Point,[u,v]:Point) => Math.hypot(u-x,v-y);

/** 沿 a 到 b 的方向继续走，取先遇到的一条边。 */
export function beyond(a:Point,b:Point):Point {
  const times = b.map((x,i) => x === a[i] ? Infinity : ((x < a[i] ? 35 : i ? 305 : 765)-a[i])/(x-a[i]));
  const t = Math.min(...times);
  return Number.isFinite(t) ? along(a,b,t) : b;
}

/** 添直线的题沿凸多边形外框依次给点，允许边上有几个可选的落点。 */
const area=([x,y]:Point,[u,v]:Point,[s,t]:Point)=>(u-x)*(t-y)-(v-y)*(s-x);
export function convexOrder(points:Point[]) {
  const signs=new Set<number>();
  for(const [i,p] of points.entries()){
    const next=points[(i+1)%points.length];
    for(const q of points){
      const a=area(p,next,q);
      if(a) signs.add(Math.sign(a));
    }
  }
  return signs.size===1;
}
export function rightAt(t:Straight, pair?:string) {
  const ps=t.points,n=ps.length;
  return ps.flatMap((v,i)=>{
    const a=ps[(i+n-1)%n], b=ps[(i+1)%n];
    const pairs=[[a,b]];
    if(pair?.includes(t.letters[i])){
      const k=t.letters.indexOf(pair[1-pair.indexOf(t.letters[i])]),c=ps[k];
      if(c && area(v,a,c) && area(v,b,c)) pairs.push([a,c],[c,b]);
    }
    return pairs.flatMap(([p,q])=>(p[0]-v[0])*(q[0]-v[0])+(p[1]-v[1])*(q[1]-v[1])===0 ? [{v,p,q}] : []);
  });
}
export function traceAnswers(t:Straight) {
  const {mode,through,letters}=t;
  if(typeof through==='string') return mode==='射线' ? [mode+through] : [mode+through,mode+through[1]+through[0]];
  return [...letters].flatMap((a,i)=>[...letters.slice(i+1)].flatMap(b=>
    rightAt(t,a+b).length===through.right?[mode+a+b,mode+b+a]:[]));
}
export function traceInk(mode:LineType, indices:number[]):Ink {
  return [indices.map(i=>[i+1,31+lineTypes.indexOf(mode)])];
}

export function readTrace(letters:string, ink:Ink) {
  const row=ink[0];
  if (ink.length!==1 || row.length!==2 || row[0][0]===row[1][0] ||
    row.some(([x,y])=>y!==row[0][1] || !Number.isInteger(x) || x<1 || x>letters.length)) return;
  const mode=lineTypes[row[0][1]-31];
  if(mode) return {mode, indices:row.map(([i])=>i-1)};
}

export function traceMark(field:Trace, ink:Ink) {
  const item=readTrace(field.letters,ink);
  if (item) return item.mode + item.indices.map(i=>field.letters[i]).join('');
}
export function lineDots(t:Straight) {
  const pair=typeof t.through==='string'?t.through:traceAnswers(t)[0]?.slice(2)??t.letters.slice(0,2);
  return [...pair].map(name=>t.points[t.letters.indexOf(name)]);
}
export function lineDemo(t:Straight) {
  if(typeof t.through!=='string') return '添一条直线后有'+t.through.right+'个直角';
  return traceAnswers(t)[0]+'有'+({'线段':'2','直线':'0','射线':'1'})[t.mode]+'个端点';
}
export function straightDrawing(t:Straight, plan:ReturnType<typeof layout>) {
  const [a,b]=lineDots(t);
  plan.add('ready',tap(...a),undefined,'先找点'+t.letters[t.points.indexOf(a)]);
  plan.add('group',swipe(a,b),undefined,'沿直的方向连到'+t.letters[t.points.indexOf(b)]);
  if(t.mode!=='线段') plan.add('move',swipe(b,beyond(a,b)),undefined,'经过第二点继续延伸');
  if(t.mode==='直线') plan.add('move',swipe(a,beyond(b,a)),undefined,'另一头也一直延伸');
  plan.add('ready',tap(...along(a,b,.5)),undefined,typeof t.through==='string'?'认清两头，数一数端点':'数一数图形内的直角');
}
