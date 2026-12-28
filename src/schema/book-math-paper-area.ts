/** 折叠和剪去一角的面积。演示、独立操作与计算共用图形顶点，方格上的辅助线仅作草图。 */
import type {MathTool} from './book-math-lesson.ts';
import type {layout} from './book-lesson-layout.ts';
import {tap,swipe,type Point} from './book-lesson-story.ts';
import {outlineArea} from './book-math-area-parts.ts';
import {foldAt} from './book-math-mirror.ts';
import {readGridLines} from './book-math-grid-motion.ts';
import type {GridSpec} from './book-math-grid-motion-source.ts';

export type PaperArea=Extract<MathTool,{kind:'paperArea'}>;
export const areaTasks=['剪去一角','格点六边形','折回一角'] as const;
export const sixCorners:Point[]=[[1,3],[3,1],[8,3],[9,7],[8,8],[3,8]];
export const sixGrid:GridSpec={width:10,height:10,paths:[[...sixCorners,sixCorners[0]]]};
export const partsOfSix:Point[][]=[
  [[3,3],[8,3],[8,8],[3,8]],[[1,3],[3,1],[8,3]],[[1,3],[3,3],[3,8]],[[8,3],[9,7],[8,8]]
];
export function areaNotes(ink:Point[][]){
  const lines=readGridLines(sixGrid,ink);
  return lines?.length?'孩子从方格左上角向右、向下数，最近画的辅助线有'+
    lines.slice(-8).map(([a,b])=>'（'+a+'）到（'+b+'）').join('、')+'。按孩子的分法讨论。':'';
}
export const corner:Point[]=[[4,2],[4,4],[2,4]];
export const cutOutline:Point[]=[[0,0],[4,0],[4,2],[2,4],[0,4]];
export const oldFlap:Point[]=[[7.5,0],[7.5,5],[6,5]];
export function flapAt(t:number){
  const [a,b,c]=oldFlap;
  const [x,y]=foldAt([b[0]-a[0],b[1]-a[1]],Math.atan((a[0]-c[0])/(c[1]-a[1]))*180/Math.PI,t);
  return [a,[x+a[0],y+a[1]] as Point,c];
}
export function paperAreaWork(task:PaperArea['task']){
  if(task==='格点六边形'){
    const whole=outlineArea(sixCorners),pieces=partsOfSix.map(outlineArea);
    return {keys:[String(whole)],demo:['中间正方形与旁边的三个三角形',pieces.join('+')+'＝'+whole+'（平方厘米）']};
  }
  const cut=task==='剪去一角';
  const all=cut?16:37.5,triangle=outlineArea(cut?corner:oldFlap),left=all-triangle*(cut?1:2);
  return {keys:[all,triangle,left].map(String),demo:cut?['4×4＝16，2×2÷2＝2','16−2＝14（平方厘米）']:
    ['折起的三角形面积是3.75平方厘米','37.5−3.75×2＝30（平方厘米）']};
}
export function paperAreaDrawing(t:PaperArea,plan:ReturnType<typeof layout>){
  const grid=t.task==='格点六边形',cut=t.task==='剪去一角';
  plan.add('ready',tap(278,158),undefined,grid?'先读每条边的端点':'找到原来的整张纸');
  plan.add('group',swipe([135,87],[344,87]),undefined,grid?'连接同一行的两个顶点':cut?'找相邻两边的中点':'用两条底的差找出三角形的底');
  plan.add('move',swipe([418,232],[298,211]),undefined,grid?'把中间的正方形分出来':cut?'拿走直角三角形':'沿折痕翻回来');
  plan.add('result',tap(604,207),undefined,grid?'各块合在一起，不能重复':'核对还看得见的面积');
}
