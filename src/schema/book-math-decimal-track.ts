/** 数线按百分之一记坐标。粗尺上允许半格，细尺上不再折半，动画与孩子的选点使用相同刻度。 */
import type {MathTool,MathBlank} from './book-math-lesson.ts';
import type {layout} from './book-lesson-layout.ts';
import {swipe,tap,type Point} from './book-lesson-story.ts';
export type DecimalTrack=Extract<MathTool,{kind:'decimalTrack'}>;
export type ScalePoints=Extract<MathBlank,{kind:'scalePoints'}>;
type Line=Pick<ScalePoints,'end'|'values'>;
export function onTrack(v:string){
  const [whole,f='']=v.split('.');
  return Number(whole)*100+Number(f.padEnd(2,'0'));
}
export const trackLabel=(n:number)=>String(n/100);
export const trackPitch=(t:{end:500|40})=>t.end===500?5:1;
export const trackX=(t:Line,n:number)=>66+668*n/t.end;
export function trackInk(points:(number|undefined)[]):Point[][]{
  return points.flatMap((p,i):Point[][]=>p===undefined?[]:[[[i+1,p+1]]]);
}
export function trackPoints(t:Line,ink:Point[][]){
  const points=Array<number|undefined>(t.values.length).fill(undefined);
  for(const row of ink){
    if(row.length!==1)return;
    const [i,n]=row[0];
    if(!Number.isInteger(i)||i<1||i>points.length||points[i-1]!==undefined||
      !Number.isInteger(n)||n<1||n>t.end+1||(n-1)%trackPitch(t))return;
    points[i-1]=n-1;
  }
  return points;
}
export function scalePointsMark(t:Line,ink:Point[][]){
  const points=trackPoints(t,ink);
  if(points&&!points.includes(undefined))return points.map(n=>trackLabel(n!)).join('、');
}
export function scaleDescription(t:Line,ink:Point[][]){
  const points=trackPoints(t,ink);
  return t.values.map((s,i)=>s+' 标在 '+(points?.[i]===undefined?'空位':trackLabel(points[i]))).join('，');
}
export function trackResult(t:DecimalTrack){
  const row=t.values.map(onTrack),key=row.map(trackLabel).join('、');
  const sign=row[0]>row[1]?'＞':'＜';
  return {key,sign,demo:t.compare?t.values.join(sign):[...row].sort((a,b)=>a-b).map(trackLabel).join('＜')};
}
export function decimalTrackDrawing(t:DecimalTrack,plan:ReturnType<typeof layout>){
  const unit=t.end===500?100:10;
  plan.add('ready',swipe([66,174],[trackX(t,unit),174]),undefined,'相邻长刻度中间分了十个间隔，一小格有多大');
  for(const v of t.values){
    const n=onTrack(v),to=trackX(t,n),from=trackX(t,Math.floor(n/unit)*unit);
    plan.add('move',to-from<65?tap(to,174):swipe([from,174],[to,174]),undefined,'从左边的长刻度开始数，不够一小格可以看中点');
  }
  if(t.compare)plan.add('result',tap(400,284),undefined,'哪个点在右边，它表示的数就比较大');
}
