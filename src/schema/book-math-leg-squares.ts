/** 由直角三角形三边向外作正方形。换拼时先挪右下角一片，再沿边滑动两片，运动中也不叠放。 */
import type {MathTool} from './book-math-lesson.ts';
import type {layout} from './book-lesson-layout.ts';
import {tap,swipe,type Point} from './book-lesson-story.ts';
export type LegSquares=Extract<MathTool,{kind:'legSquares'}>;
export const legSets=['3,4,5','6,8,10','5,12,13'] as const;
export function threeSquares(t:LegSquares){
  const [a,b,c]=t.sides.split(',').map(Number);
  const right:Point=[b*b/c,-a*b/c],left:Point=[0,0],end:Point=[c,0];
  function square(u:Point,v:Point):Point[]{
    const off=([x,y]:Point):Point=>[x+v[1]-u[1],y+u[0]-v[0]];
    return [u,v,off(v),off(u)];
  }
  const shapes=[square(right,end),square(left,right),square(end,left)];
  const values=[a*a,b*b,c*c];
  const demo=t.compare?['同一外框减去四个相同的直角三角形','两个小正方形的面积之和等于大正方形的面积']:
    [[a,b,c].map((n,i)=>n+'²＝'+values[i]).join('，'),values[0]+'＋'+values[1]+'＝'+values[2]+'（平方厘米）'];
  return {a,b,c,triangle:[left,right,end],shapes,values,demo,keys:t.compare?['＝']:values.map(String)};
}
export function fourPieces(t:LegSquares,progress:number){
  const {a,b,c}=threeSquares(t),n=a+b,m=Math.min(1,2*progress),k=Math.max(0,2*progress-1);
  const triangles:Point[][]=[
    [[0,0],[a,0],[0,b]],
    [[n,k*b],[n,a+k*b],[a,k*b]],
    [[n-b*m,n-a*m],[b-b*m,n-a*m],[n-b*m,a-a*m]],
    [[a*k,n],[a*k,b],[b+a*k,n]]
  ];
  const yellow:Point[]=[[a,0],[n,a],[b,n],[0,b]];
  const green:Point[]=[[0,b],[a,b],[a,n],[0,n]];
  const blue:Point[]=[[a,0],[n,0],[n,b],[a,b]];
  return {n,a,b,c,triangles,yellow,green,blue};
}
export function legSquaresDrawing(t:LegSquares,plan:ReturnType<typeof layout>){
  if(t.compare){
    plan.add('ready',tap(575,160),undefined,'在大外框的四角，各摆一个相同的直角三角形');
    plan.add('move',swipe([693,284],[565,180]),undefined,'右下角的三角形平移到左上方');
    plan.add('move',swipe([689,57],[689,159]),undefined,'另外两片沿边滑动，拼出第二个长方形');
    plan.add('result',tap(661,97),undefined,'观察外框扣掉相同四片后，留下的两块空地');
    return;
  }
  plan.add('ready',tap(234,137),undefined,'找直角和它对面的长边，分别读出边长');
  plan.add('group',tap(318,76),undefined,'求较短直角边上的正方形面积');
  plan.add('group',tap(160,76),undefined,'在另一条直角边上也作正方形');
  plan.add('group',tap(229,243),undefined,'再求最长边上的正方形面积');
  plan.add('result',swipe([495,109],[495,241]),undefined,'把两块较小的面积之和与最大的一块作比较');
}
