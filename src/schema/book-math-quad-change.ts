/** 用给定长度和位置重建四边形变化。摆棒按两圆交点求新顶点。纸的交叠按各条边所在的半平面取交集。 */
import {tap,swipe,drag,type Point} from './book-lesson-story.ts';
import type {layout} from './book-lesson-layout.ts';
import {along,between} from './book-math-straight.ts';
import {splitPaper} from './book-math-paper-slice.ts';
import type {QuadChange} from './book-math-quad-change-source.ts';
export type {QuadChange};
export const rods=['四根等长','两长两短','两根长棒'] as const;
export const changes=['双笔画线','揭纸',...rods,'叠长方形','叠三角形','点A向右','拼梯形','拼直角梯形'] as const;
type Mode=typeof changes[number];
export function stickPoints(mode:Mode,k:number,together=false):Point[] {
  if(mode==='两长两短'&&together){
    const h=106+38*k;
    return [[400-Math.sqrt(220**2-h*h),170],[400,170-h],[400+Math.sqrt(154**2-h*h),170],[400,170+h]];
  }
  if(mode==='两根长棒'){
    const a:Point=[327,278],b:Point=[473,278],u=Math.asin(49/220)+k*.25;
    const c:Point=[b[0]-220*Math.sin(u),b[1]-220*Math.cos(u)];
    const n=between(a,c),q=(n*n+220**2-48**2)/(2*n),v=Math.sqrt(220**2-q*q);
    const [x,y]=along(a,c,q/n);
    return [a,b,c,[x+(c[1]-a[1])*v/n,y-(c[0]-a[0])*v/n]];
  }
  const w=220,h=mode==='四根等长'?220:154,dx=h*Math.sin(.72*k),dy=h*Math.cos(.72*k);
  const x=400-(w+dx)/2,y=170-dy/2;
  return [[x+dx,y],[x+dx+w,y],[x+w,y+dy],[x,y+dy]];
}
export const cornersAt=(x:number):Point[]=>[[294,75],[294+x*86,75],[552,264],[208,264]];
export const hiddenAt=(n:number):Point[]=>[[290,91],[590,91],[530,271],[230+n*60,271]];
export const firstTrap=(right:boolean):Point[]=>[[275,110],[375,110],[425,230],[right?275:261,230]];
export const rotateAround=([x,y]:Point,rad:number,[a,b]:Point=[400,170]):Point=>
  [a+(x-a)*Math.cos(rad)-(y-b)*Math.sin(rad),b+(x-a)*Math.sin(rad)+(y-b)*Math.cos(rad)];
export function clipping(first:Point[],second:Point[]){
  let common=first;
  const center=second.reduce(([x,y],[a,b]):Point=>[x+a/second.length,y+b/second.length],[0,0]);
  for(const [i,a]of second.entries()){
    const b=second[(i+1)%second.length];
    const cross=([x,y]:Point)=>(b[0]-a[0])*(y-a[1])-(b[1]-a[1])*(x-a[0]);
    const sign=Math.sign(cross(center));
    const inside=splitPaper(common,[a,b]).find(part=>part.length>=3&&part.every(p=>sign*cross(p)>=-1e-6));
    if(!inside)return [];
    common=inside;
  }
  return common;
}
export function crossing(tri:boolean,deg:number,shift=0) {
  const first:Point[]=tri?[[400,29],[520,307],[280,307]]:[[337,25],[463,25],[463,315],[337,315]];
  const base:Point[]=[[172,120],[628,120],[628,220],[172,220]];
  const second=base.map(p=>rotateAround([p[0],p[1]+shift],deg*Math.PI/180));
  return {first,second,common:clipping(first,second)};
}
export const pencilWindow:Point[]=[[294,95],[459,95],[515,195],[350,195]];
export function quadChangeDrawing({mode}:QuadChange,plan:ReturnType<typeof layout>) {
  if(mode==='点A向右'){
    const pos=(i:number)=>cornersAt(i)[1];
    plan.add('ready',tap(...pos(0)),undefined,'在三角形上找到起点');
    for(const [a,b] of [[0,1],[1,3],[3,4]])plan.add('move',drag(pos(a),pos(b)),undefined,'沿同一行把点向右移');
  }else if(mode==='双笔画线'){
    plan.add('move',swipe([152,95],[645,95]),undefined,'并排的两支笔一起画');
    plan.add('move',swipe([266,45],[406,295]),undefined,'换方向再画一组');
    plan.add('group',tap(400,145),undefined,'找交叉的部分');
    plan.add('result',swipe(pencilWindow[1],pencilWindow[2]),undefined,'检查两组对边');
  }else if(mode==='揭纸'){
    plan.add('ready',tap(590,91),undefined,'沿露出的上边观察');
    plan.add('move',drag([345,175],[135,175]),undefined,'把遮挡的纸向左移');
    plan.add('move',drag([230,271],[350,271]),undefined,'改动被遮住的顶点');
    plan.add('result',tap(530,271),undefined,'再看露出的部分是否相同');
  }else if(mode==='叠长方形'||mode==='叠三角形'){
    plan.add('ready',tap(401,53),undefined,'看下面一张纸的两侧');
    plan.add('move',drag([195,66],[195,170]),undefined,'让两张纸交叉摆放');
    plan.add('group',tap(400,170),undefined,'只看同时被两张纸盖住的部分');
    plan.add('move',drag([605,170],[605,mode==='叠三角形'?249:95]),undefined,'转动上面一张纸比较');
  }else if(mode==='拼梯形'||mode==='拼直角梯形'){
    const [a,b,c]=firstTrap(mode==='拼直角梯形');
    plan.add('ready',tap(...a),undefined,'两张相同的梯形叠在一起');
    plan.add('group',swipe(b,c),undefined,'把一条腰作为公共边');
    plan.add('move',drag(a,rotateAround(a,Math.PI)),undefined,'绕这条腰的中点旋转半圈');
    plan.add('result',tap(...b),undefined,'检查拼成的外边界');
  }else{
    const [a,b,c,d]=stickPoints(mode,0),next=stickPoints(mode,1);
    plan.add('ready',swipe(a,b),undefined,'找到第一根小棒');
    plan.add('move',swipe(b,c),undefined,'顺着相邻的小棒看');
    plan.add('group',tap(...d),undefined,'使四根棒首尾相接');
    plan.add('move',between(a,next[0])>65?drag(a,next[0]):drag([345,167],[464,167]),undefined,'改变夹角，保持每根小棒的长度');
  }
}
