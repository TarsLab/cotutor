/** 对折题只给孩子看原轮廓和可以尝试的折线。答案由编稿端将每个顶点反射后逆序核对。 */
import { z } from 'zod';
import type { MathBlank } from './book-math-lesson.ts';
import type { Point } from './book-lesson-story.ts';
import { foldAt, spin, creaseName, type Mirror } from './book-math-mirror.ts';

const side = z.number().min(-140).max(140);
const outline = z.array(z.tuple([side,side])).min(3).max(100);
const axes = z.array(z.number().min(0).lt(180)).min(1).max(6);
export const mirrorTool = z.strictObject({
  kind:z.literal('mirror'), outline, axes, paper:z.enum(['same','tick','axes']).optional(),
}).refine(t=>new Set(t.axes.map(creaseName)).size===t.axes.length &&
  t.axes.every(a=>{
    const x = t.outline.map(p=>spin(p,-a)[0]);
    return Math.min(...x)<-5 && Math.max(...x)>5;
  }) && t.outline.every(([x,y])=>Math.hypot(x,y)<148), '折线需跨过轮廓，方向不能重复');

export function overlapsExactly(points:Point[], axis:number) {
  const reflected = points.map(p=>foldAt(p,axis,1));
  return points.some((_,i)=>reflected.every(([x,y],k)=>{
    const [u,v] = points[(i-k+points.length)%points.length];
    return Math.hypot(x-u,y-v)<.02;
  }));
}

export function mirrorProblem(t:Mirror, blanks:MathBlank[], keys:string[][]) {
  if (!t.paper) return blanks.length ? '对折作答须指定问题' : undefined;
  const ok = t.axes.filter(a=>overlapsExactly(t.outline,a));
  const answer = t.paper==='axes' ? ok.map(creaseName).join('、') : t.paper==='tick' ? (ok.length?'√':'留空') : (ok.length?'能':'不能');
  const b=blanks[0];
  if (!answer || blanks.length!==1 || b.kind!=='choice' || !!b.many!==(t.paper==='axes') ||
      keys[0]?.length!==1 || keys[0][0]!==answer) return '对折选择和轮廓能否完全重合不符';
  if (t.paper==='tick' && (!b.onPage || b.unmarked!=='留空')) return '打勾时未勾的原格保持空白';
  if (t.paper==='axes' && b.choices.join()!==t.axes.map(creaseName).join()) return '可选轴的方向和示范不符';
}
