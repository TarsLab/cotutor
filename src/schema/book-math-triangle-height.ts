/** 高要垂直于指定底边，跟学、独立作图和老师所见共用投影。原笔记底边上的相对位置，转屏后仍对准原图。 */
import type {MathTool,MathBlank} from './book-math-lesson.ts';
import {tap,drag,type Point} from './book-lesson-story.ts';
import {along,between} from './book-math-straight.ts';
import type {layout} from './book-lesson-layout.ts';

export type TriangleHeight=Extract<MathTool,{kind:'triangleHeight'}>;
export type Altitude=Extract<MathBlank,{kind:'altitude'}>;
type Shape={points:[Point,Point,Point];base?:'BC'|'CA'};
export const heightNames=(base?:Shape['base'])=>base==='BC'?'BCA':base==='CA'?'CAB':'ABC';
export function heightExample(t:Shape){
  const [a,b,c]=heightNames(t.base);
  return '从'+c+'向底'+a+b+'作垂线段，标直角。';
}
export const divisions=40;
export function heightPlot(t:Shape){
  const xs=t.points.map(p=>p[0]),ys=t.points.map(p=>p[1]);
  const l=Math.min(...xs),r=Math.max(...xs),u=Math.min(...ys),b=Math.max(...ys);
  const scale=Math.min(540/(r-l),220/(b-u));
  const points:Point[]=t.points.map(([x,y])=>[400+scale*(x-(l+r)/2),170+scale*(y-(u+b)/2)]);
  const [a,end,c]=points,length=between(a,end);
  const axis:Point=[(end[0]-a[0])/length,(end[1]-a[1])/length];
  const ratio=((c[0]-a[0])*axis[0]+(c[1]-a[1])*axis[1])/length;
  const foot=along(a,end,ratio),height=between(c,foot);
  const normal:Point=[(c[0]-foot[0])/height,(c[1]-foot[1])/height];
  const at=(k:number)=>along(a,end,k/divisions);
  const dots=points.concat(Array.from({length:divisions-1},(_,i)=>at(i+1)));
  const snaps=(k:number)=>Math.abs(k-ratio*divisions)<=1.25+1e-9;
  return {names:heightNames(t.base),points,a,end,c,length,axis,normal,ratio,height,foot,at,dots,snaps};
}
export const altitudeInk=(from:number,at?:number):Point[][]=>[[[from+1,1],...(at===undefined?[]:[[at,2] as Point])]];
export function altitudeRead(ink:Point[][]){
  if(ink.length!==1||ink[0].length<1||ink[0].length>2)return;
  const [[i,y],landing]=ink[0];
  if(!Number.isInteger(i)||i<1||i>3||y!==1)return;
  if(landing&&(!Number.isInteger(landing[0])||landing[0]<0||landing[0]>divisions||landing[1]!==2))return;
  return {from:i-1,k:landing?.[0]};
}
export function altitudeMark(t:Shape,ink:Point[][]){
  const value=altitudeRead(ink);
  if(value?.k===undefined)return;
  if(value.from!==2)return '起点在底边上';
  return heightPlot(t).snaps(value.k)?'过对顶点且垂直于底':'落点偏离垂足';
}
export function altitudeDescription(t:Shape,ink:Point[][]){
  const value=altitudeRead(ink);
  if(!value)return '还没有标出起点。';
  const names=heightNames(t.base),start='从顶点'+names[value.from]+'出发，';
  return start+(value.k===undefined?'还未落到底上。':'底边落点从'+names[0]+'朝'+names[1]+'约走了全长的'+Math.round(value.k*100/divisions)+'%，'+altitudeMark(t,ink)+'。');
}
export function triangleHeightDrawing(t:TriangleHeight,plan:ReturnType<typeof layout>){
  const {a,end,c,foot,ratio}=heightPlot(t);
  plan.add('ready',tap(...along(a,end,.5)),undefined,'先找指定的底边');
  plan.add('group',tap(...c),undefined,'再找不在底边上的对顶点');
  plan.add('move',drag(along(a,end,ratio<.5?.75:.25),foot),undefined,'直角尺一边贴底，沿底边滑到另一边经过对顶点');
  plan.add('result',drag(c,foot),undefined,'从对顶点向底画垂线段，标出直角');
}
