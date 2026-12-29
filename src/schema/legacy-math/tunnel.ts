/** 火车过隧道的四个对齐位置。时间只用来排序，洞内的示意距离不表示真实的速度和长度比。 */
import type {layout} from '../book-lesson-layout.ts';
import {swipe,tap} from '../book-lesson-story.ts';
export const trainLength=126,entrance=182,exit=564;
export const trainMoments=['车头到入口','车尾到入口','车头到出口','车尾到出口'];
const noses=[entrance,entrance+trainLength,exit,exit+trainLength];
export const trainDemo=['开始时，车头到入口','结束时，车尾到出口','车头走的路程＝隧道长＋车长'];
export function trainPosition(at:number) {
  const i=Math.min(3,Math.max(0,at)),a=Math.floor(i),b=Math.ceil(i);
  const nose=noses[a]+(noses[b]-noses[a])*(i-a);
  return {nose,tail:nose-trainLength};
}
export function tunnelDrawing(_t:{kind:'tunnel'},plan:ReturnType<typeof layout>){
  plan.add('ready',tap(entrance,160),undefined,'车头刚到入口');
  for(let i=1;i<4;i++)plan.add('move',swipe([noses[i-1],160],[noses[i],160]),undefined,trainMoments[i]);
  plan.add('group',swipe([entrance,245],[exit,245]),undefined,'沿着车头的轨迹找到隧道那一段');
  plan.add('result',swipe([exit,245],[exit+trainLength,245]),undefined,'从洞口到车头还有一段车长');
}
