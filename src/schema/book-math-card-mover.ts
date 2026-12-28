/**
 * 右图与左图相隔一列。卡片先绕所给的点转，再平移，按两个中心之间的位移数格。
 * 另换支点会得到不同的平移量，所以只在题设约定的支点下核对数值。
 */
import type {MathTool} from './book-math-lesson.ts';
import {tap,drag,type Point} from './book-lesson-story.ts';
import type {layout} from './book-lesson-layout.ts';
export type CardMover=Extract<MathTool,{kind:'cardMover'}>;
export const cardPositions=['左上','右上','左下','右下'];
export const cardTurns=['不旋转','顺时针90°','旋转180°','逆时针90°'];
// 每个小格存它在整幅图中的位置和从整图剪下后顺时针转过的直角数。
export const scraps={花鸟:[[2,3],[3,0],[1,0],[0,1]],熊猫:[[0,3],[3,1],[2,0],[1,1]]};
export function cardWork(t:CardMover){
  const i=t.index-1,[dest,rot]=scraps[t.picture][i],corner=t.picture==='花鸟'&&i===0;
  const start:Point=[i%2,Math.floor(i/2)],goal:Point=[dest%2+3,Math.floor(dest/2)];
  const stop:Point=[start[0]+Number(corner),start[1]];
  const delta=(rot===3?1:-rot)*90,dx=goal[0]-stop[0],dy=goal[1]-stop[1];
  const turn=cardTurns[(4-rot)%4],rise=dy===1?'向下1格':dy===-1?'向上1格':'不用上下移';
  const keys=[cardPositions[dest],turn,String(dx),rise];
  const demo=[t.index+'号在右图的'+keys[0]+'角',delta?'绕'+(corner?'右下角':'卡片中心')+turn:turn,
    '向右'+dx+'格'+(dy?'，再'+rise:'')];
  return {i,dest,rot,start,stop,goal,corner,delta,dx,dy,keys,demo};
}
export function cardPosition(t:CardMover,p:number){
  const {start:[x,y],delta,dx,dy,corner}=cardWork(t);
  const ramp=(n:number)=>Math.max(0,Math.min(1,n)),a=delta*ramp(p-1),b=a*Math.PI/180;
  const u=a===90&&corner?1:corner?(1-Math.cos(b)+Math.sin(b))/2:0;
  const v=a===90?0:corner?(1-Math.cos(b)-Math.sin(b))/2:0;
  return {x:x+u+dx*ramp(p-2),y:y+v+dy*ramp(p-3),a};
}
export function cardMoverDrawing(t:CardMover,plan:ReturnType<typeof layout>){
  const {start,stop,goal,corner,dy}=cardWork(t);
  const at=([x,y]:Point):Point=>[168+x*116,112+y*116];
  plan.add('ready',tap(...at(start)),undefined,'从小图中找到有特点的一角');
  plan.add('group',tap(...at(corner?[.5,.5]:start)),undefined,'比较朝向，看看是否需要旋转');
  const mid:Point=[goal[0],stop[1]];
  plan.add('move',drag(at(stop),at(mid)),undefined,'从转动后所在的格子开始算');
  plan.add('result',dy?drag(at(mid),at(goal)):tap(...at(goal)),undefined,'检查是否还需上下移动，比较接缝');
}
