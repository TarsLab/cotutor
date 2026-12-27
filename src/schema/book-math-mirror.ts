/**
 * 以纸片中心为原点，折线从竖直方向顺时针量角。把轮廓转到折线坐标系，
 * 只有折起一侧到折线的距离随角度变化，另一侧和折线上的点不动。
 */
import type { MathTool } from './book-math-lesson.ts';
import type { Point } from './book-lesson-story.ts';
import type { LessonLayout } from './book-lesson-layout.ts';
import { swipe, drag } from './book-lesson-story.ts';

export type Mirror = Extract<MathTool,{kind:'mirror'}>;
export const creaseName = (angle:number) => angle === 0 ? '竖直' : angle === 90 ? '水平' :
  angle === 135 ? '左上到右下' : angle === 45 ? '右上到左下' : angle < 90 ? '右斜' : '左斜';
export function spin([x,y]:Point, degrees:number):Point {
  const rad = degrees * Math.PI / 180, s = Math.sin(rad), c = Math.cos(rad);
  return [x*c-y*s, x*s+y*c];
}
export function foldAt(point:Point, angle:number, t:number):Point {
  const [x,y] = spin(point,-angle);
  return spin([x * Math.cos(Math.PI*t),y],angle);
}

export function overlapsExactly(points:Point[], axis:number) {
  const reflected = points.map(p=>foldAt(p,axis,1));
  return points.some((_,i)=>reflected.every(([x,y],k)=>{
    const [u,v] = points[(i-k+points.length)%points.length];
    return Math.hypot(x-u,y-v)<.02;
  }));
}

// 在每条过折线的边上插入交点。凹多边形的一侧可能有几块，沿折线连接处面积为零。
export function foldPieces(outline:Point[], angle:number, t:number) {
  const flat = outline.map(p=>spin(p,-angle));
  const fixed:Point[] = [], lifted:Point[] = [];
  flat.forEach(([x,y],i)=>{
    const [u,v] = flat[(i+1)%flat.length];
    if (x >= 0) fixed.push(outline[i]);
    if (x <= 0) lifted.push(foldAt(outline[i],angle,t));
    if (x*u < 0) {
      const q = spin([0,y + (v-y)*x/(x-u)],angle);
      fixed.push(q);
      lifted.push(q);
    }
  });
  return {fixed,lifted};
}

export function mirrorDrawing(t:Mirror, plan:LessonLayout) {
  for (const angle of t.axes) {
    const pos = (x:number,y:number):Point => {
      const [a,b] = spin([x,y],angle);
      return [Math.round(249+a),Math.round(170+b)];
    };
    plan.frames.push({phase:'ready',action:swipe(pos(0,-134),pos(0,134)),note:'找一条' + creaseName(angle) + '的折线'});
    plan.frames.push({phase:'move',action:drag(pos(-72,0),pos(72,0)),note:'沿折线对折，检查轮廓能否完全重合'});
  }
}
