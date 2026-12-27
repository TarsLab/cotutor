/**
 * 七巧板用一个四等分的正方形定位。比角时三种板只做平移，边长按原板比例。
 * 两块小三角形沿等长的直角边拼合。手势和图形共用每一块板的真实位置。
 */
import type { MathTool } from './book-math-lesson.ts';
import type { layout } from './book-lesson-layout.ts';
import { swipe, tap, type Point } from './book-lesson-story.ts';

export type Tangram = Extract<MathTool,{kind:'tangram'}>;
export const tileNames=['橙','绿','红','粉','蓝','黄','紫'];
export const tangramGrid:Point[][]=[
  [[0,0],[0,4],[2,2]], [[0,0],[4,0],[2,2]], [[4,2],[4,4],[2,4]],
  [[4,0],[4,2],[3,1]], [[1,3],[3,3],[2,2]],
  [[2,2],[3,1],[4,2],[3,3]], [[0,4],[1,3],[3,3],[2,4]],
];
export const puzzle:Point[][]=tangramGrid.map(p=>p.map(([x,y])=>[264+x*68,34+y*68]));
export function compareTiles(mid:number, small:number) {
  function triangle(x:number,n:number):Point[] { return [[x,274],[x+n,274],[x+n,274-n]]; }
  return [triangle(74,222),triangle(74+315*(1-mid),111*Math.SQRT2),triangle(74+535*(1-small),111)];
}
export function pairTiles(t:number):Point[][] {
  const w=400+150*(1-t);
  return [[[190,275],[400,275],[400,65]],[[w,65],[w,275],[w+210,275]]];
}
export function centerOf(points:Point[]):Point {
  const n=points.length;
  return points.reduce<Point>(([u,v],[x,y])=>[u+x/n,v+y/n],[0,0]);
}
export function tangramDrawing(t:Tangram,plan:ReturnType<typeof layout>) {
  if(t.mode==='辨形'){
    for(const [i,tip] of [[0,'同样是三条边的还有几块'],[5,'四条边，看看这四个角'],[6,'还有一块，和上一块有什么不同']] as const)
      plan.add('ready',tap(...centerOf(puzzle[i])),undefined,tip);
  }else if(t.mode==='比角'){
    const start=compareTiles(0,0),end=compareTiles(1,1);
    plan.add('ready',tap(...start[0][0]),undefined,'先选一个锐角作标准');
    for(const i of [1,2]) plan.add('move',swipe(centerOf(start[i]),centerOf(end[i])),undefined,'让两个角的顶点和一条边重合');
    plan.add('ready',tap(...end[0][0]),undefined,'再看另一条边的方向');
  }else {
    plan.add('ready',tap(...centerOf(pairTiles(0)[0])),undefined,'先摆好一块，让一条直角边朝上');
    plan.add('move',swipe(centerOf(pairTiles(0)[1]),centerOf(pairTiles(1)[1])),undefined,'让两条同样长的边紧挨着');
    plan.add('ready',tap(...pairTiles(1)[0][2]),undefined,'只看最外面两条边');
    plan.add('ready',tap(...pairTiles(1)[0][0]),undefined,'指一指拼好后左下的角');
  }
}
