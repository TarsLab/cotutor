/** 依原书方向摆节气轮，春分在下、夏至在右。以北纬四十度的正午作示意，简化日影不当作实测值。 */
import type { MathTool } from './book-math-lesson.ts';
import { tap,type Point } from './book-lesson-story.ts';
import type { LessonLayout } from './book-lesson-layout.ts';
export type SolarTerms=Extract<MathTool,{kind:'solarTerms'}>;
export const solarNames=[
  '立春','雨水','惊蛰','春分','清明','谷雨',
  '立夏','小满','芒种','夏至','小暑','大暑',
  '立秋','处暑','白露','秋分','寒露','霜降',
  '立冬','小雪','大雪','冬至','小寒','大寒',
];
const rad=Math.PI/180;
export const longitude=(i:number)=>(i-3)*15*rad;
export function termPoint(i:number,r=111):Point{
  return [175+r*Math.sin(longitude(i)),170+r*Math.cos(longitude(i))];
}
export function noonShade(i:number){
  const declination=Math.asin(Math.sin(23.44*rad)*Math.sin(longitude(i)));
  const zenith=40*rad-declination;
  const height=90,base=265,rod=512;
  // 太阳和表顶的连线与地面相交于影端。同一根表、同一地点和当地正午下比较相对长短。
  return {rod,base,top:base-height,end:rod+height*Math.tan(zenith),
    sunX:rod-121*Math.sin(zenith),sunY:base-height-121*Math.cos(zenith)};
}
export const seasonStops=(t:SolarTerms)=>t.mode==='四季'?[0,6,12,18]:t.mode==='测影'?[3,21,9]:[3,9,15,21];
export function solarTermsDrawing(t:SolarTerms,plan:LessonLayout){
  for(const i of seasonStops(t))plan.frames.push({
    phase:'group',action:tap(...termPoint(i)),note:'在节气轮上找到'+solarNames[i]+(t.mode==='测影'?'，看正午的日影':''),
  });
}
