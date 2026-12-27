/** 树图由一侧轮廓反射得到。两侧用同一套格点，避免画面比例和数格距离不一致。 */
import type {MathTool} from './book-math-lesson.ts';
import {tap,type Point} from './book-lesson-story.ts';
import type {layout} from './book-lesson-layout.ts';

export type AxisDistance=Extract<MathTool,{kind:'axisDistance'}>;
export const halfTree:Point[]=[[6,1],[4,3],[5,3],[3,5],[5,4],[5,7],[6,7]];
export const treeSpot=([x,y]:Point):Point=>[235+(x-6)*30,35+y*30];
export const treePair=(p:Point):Point=>[12-p[0],p[1]];
export const twigs=['下层枝尖','上层枝尖','树干下端','树顶'] as const;
export function treeWork(t:AxisDistance){
  const a=halfTree[[3,1,5,0][twigs.indexOf(t.site)]],b=treePair(a);
  const distance=6-a[0],mid:Point=[6,a[1]];
  const demo=distance?[t.site+'到轴各'+distance+'格','两点相距'+distance*2+'格，连线与轴垂直']:['树顶在轴上，距离为0'];
  return {a,b,mid,distance,demo,keys:distance?[String(distance),String(distance),String(2*distance),'垂直']:['0']};
}
export function axisDistanceDrawing(t:AxisDistance,plan:ReturnType<typeof layout>){
  const {a,b,mid,distance}=treeWork(t);
  plan.add('ready',tap(...treeSpot(a)),undefined,'看这个点和竖直折线的位置');
  if(distance){
    plan.add('move',tap(...treeSpot(mid)),undefined,'向折线作垂线，数到折线为止');
    plan.add('move',tap(...treeSpot(b)),undefined,'比较对应点离折线有多远');
  }
  plan.add('result',tap(595,174),undefined,'比较点到轴的距离和两点之间的距离');
}
