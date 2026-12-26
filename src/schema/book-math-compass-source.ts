/** 圆规题的起点、落点与每次移取的距离都可在编稿时复算。 */
import { z } from 'zod';
import type { MathBlank } from './book-math-lesson.ts';
import { between } from './book-math-straight.ts';
import { compassDemo, measurePath, transferDemo, transferKey, transferLimit, type Compass, type Transfer } from './book-math-compass.ts';

const point=z.tuple([z.int().min(48).max(752),z.int().min(42).max(298)]);
const letter=z.string().regex(/^[A-Z]′?$/);
export const compassTool=z.strictObject({
  kind:z.literal('compass'),path:z.array(point).min(2).max(5),other:z.tuple([point,point]),
  names:z.tuple([letter,letter,letter,letter]).optional(),
  decor:z.enum(['箭头','圆环']).optional(),
});
const count=z.union([z.literal(2),z.literal(3)]);
export const transferTool=z.strictObject({
  kind:z.literal('transfer'),source:z.enum(['线段','图尺']),length:z.int().min(6).max(36),count,
});
export const strideShape={kind:z.literal('strides'),limit:z.union([z.literal(60),z.literal(80)]),count};

export function compassProblem(t:Compass|Transfer, blanks:MathBlank[], demo:string[], keys:string[][]) {
  if (t.kind==='transfer') {
    const blank=blanks[0];
    if(t.length*t.count>transferLimit(t) || t.source==='图尺' && t.count!==2) return '图尺装不下这些长度';
    if(demo[0]!==transferDemo(t)) return '移取的段数或长度不符';
    if(blanks.length!==1 || blank.kind!=='strides' || blank.limit!==transferLimit(t) || blank.count!==t.count ||
      keys[0]?.length!==1 || keys[0][0]!==transferKey(t)) return '逐段作图要核对每一段的长度';
    return;
  }
  if(between(...t.other)<65 || t.path.slice(1).some((p,i)=>between(t.path[i],p)<60)) return '圆规的两脚要能分开';
  const {marks,relation,length,cd}=measurePath(t);
  if (relation!=='＝' && Math.abs(length-cd)<10) return '请拉开两落点或校准等长的线段';
  if(marks.some(([x,y],i)=>x<32 || x>768 || y<28 || y>315 || between(t.path[i],marks[i])<55)) return '移取位置须能清楚看出';
  if(t.decor && (t.path.length!==2 || [t.path,t.other].some(([a,b])=>a[1]!==b[1] || a[0]>=b[0])))
    return '装饰只用于水平线段';
  if (demo[0]!==compassDemo(t)) return '比较示范与图中长度不符';
  if(blanks.length && (blanks.length!==1 || !['choice','text'].includes(blanks[0].kind) ||
    keys[0]?.length!==1 || keys[0][0]!==relation)) return '核对的大小关系与圆规落点不符';
}
