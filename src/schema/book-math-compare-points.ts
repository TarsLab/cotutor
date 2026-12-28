/** 数的是点与轴之间的格距，平移数同一顶点经过的格距。跟学与独立操作用同一组端点。 */
import type { MathTool } from './book-math-lesson.ts';
import type { layout } from './book-lesson-layout.ts';
import { tap,swipe,type Point } from './book-lesson-story.ts';
export type ComparePoints=Extract<MathTool,{kind:'comparePoints'}>;
export const pairScenes=['树枝','树梢','心形','梯形','屋顶'] as const;
type Scene={w:number;h:number;axis?:number;contour:Point[];a:Point;b:Point;names:string[]};
const tree:Point[]=[[6,1],[4,3],[5,3],[3,5],[5,4],[5,7],[7,7],[7,4],[9,5],[7,3],[8,3],[6,1]];
const scenes:Record<typeof pairScenes[number],Scene>={
  树枝:{w:12,h:9,axis:6,contour:tree,a:[3,5],b:[9,5],names:['A','A′']},
  树梢:{w:12,h:9,axis:6,contour:tree,a:[4,3],b:[8,3],names:['B','B′']},
  心形:{w:10,h:9,axis:5,contour:[[5,2],[4,1],[2,1],[1,2],[1,4],[5,8],[9,4],[9,2],[8,1],[6,1],[5,2]],a:[2,1],b:[8,1],names:['A','B']},
  梯形:{w:14,h:9,axis:6,contour:[[2,1],[11,1],[8,7],[4,7],[2,1]],a:[2,1],b:[11,1],names:['A','B']},
  屋顶:{w:26,h:9,contour:[[7,2],[5,4],[5,7],[9,7],[9,4],[7,2]],a:[7,2],b:[16,2],names:['A','A′']}
};
export function comparison({scene}:ComparePoints){
  const s=scenes[scene],{a,b,w,h,axis,names:[u,v]}=s;
  const scale=Math.min(28,694/w),gap=b[0]-a[0],l=(axis??b[0])-a[0],r=gap-l;
  const place=([x,y]:Point):Point=>[Math.round(400+(x-w/2)*scale),Math.round(167+(y-h/2)*scale)];
  const demo=axis?[u+'到虚线'+l+'格，'+v+'到虚线'+r+'格',l===r?'沿虚线对折后完全重合':'两点到虚线距离不同，不能重合']:
    ['对应点都向右平移'+gap+'格','形状、大小和朝向不变'];
  const keys=axis?[String(l),String(r),...s.names[1]==='B'?[l===r?'是':'否']:[]]:[String(gap)];
  return {...s,place,scale,gap,l,r,keys,demo};
}
export function comparePointsDrawing(t:ComparePoints,plan:ReturnType<typeof layout>){
  const {a,b,axis,place,contour,gap}=comparison(t);
  plan.add('ready',tap(...place(a)),undefined,'先看两个点的位置，判断沿哪条格线量');
  const mid:Point=[axis??b[0],a[1]];
  plan.add('move',swipe(place(a),place(mid)),undefined,'跨过一格再数一次');
  const left=contour[2];
  plan.add('move',axis?swipe(place(b),place(mid)):swipe(place(left),place([left[0]+gap,left[1]])),undefined,
    axis?'从另一端数向虚线':'换个角再量一次');
  plan.add('result',tap(...place(mid)),undefined,axis?'把整幅图沿虚线翻折，再查其他角':'核对整幅图的方向和距离');
}
