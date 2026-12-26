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

export function traceAnswers(t:Straight) {
  const {mode,through}=t;
  return mode==='射线' ? [mode+through] : [mode+through,mode+through[1]+through[0]];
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
export function lineDots({letters,points,through}:Straight) {
  return [...through].map(name=>points[letters.indexOf(name)]);
}
export function lineDemo(t:Straight) {
  return traceAnswers(t)[0]+'有'+({'线段':'2','直线':'0','射线':'1'})[t.mode]+'个端点';
}
export function straightDrawing(t:Straight, plan:ReturnType<typeof layout>) {
  const [a,b]=lineDots(t);
  plan.add('ready',tap(...a),undefined,'先找点'+t.through[0]);
  plan.add('group',swipe(a,b),undefined,'沿直的方向连到'+t.through[1]);
  if(t.mode!=='线段') plan.add('move',swipe(b,beyond(a,b)),undefined,'经过第二点继续延伸');
  if(t.mode==='直线') plan.add('move',swipe(a,beyond(b,a)),undefined,'另一头也一直延伸');
  plan.add('ready',tap(...along(a,b,.5)),undefined,'认清两头，数一数端点');
}
