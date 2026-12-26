/** 观察位置是相对题图的左、前、右等方向。数方块只给题图能直接看到的三个数，其他面由相对两面之和推得。 */
import { z } from 'zod';
import type { MathBlank } from './book-math-lesson.ts';
import { observeDemo, shapeOutline, dieValue, type Observe } from './book-math-observe.ts';

const position=z.number().min(-16).max(16);
const size=z.number().min(.1).max(16);
const at=z.tuple([position,position,position]);
const paint=z.enum(['木','红','绿','蓝','米','薄荷']);
const num=z.int().min(1).max(6);
const view=z.enum(['前','右','后','左','上','下']);
const objects=z.discriminatedUnion('shape',[
  z.strictObject({shape:z.literal('方块'),at,paint,size:z.tuple([size,size,size])}),
  z.strictObject({shape:z.literal('圆柱'),at,paint,radius:size,height:size}),
  z.strictObject({shape:z.literal('球'),at,paint,radius:size}),
  z.strictObject({shape:z.literal('数字块'),at,known:z.tuple([num,num,num])}),
  z.strictObject({shape:z.enum(['熊猫','茶壶','杯子','房子']),at}),
]);
export const observeTool=z.strictObject({
  kind:z.literal('observe'), objects:z.array(objects).min(1).max(4), view,
  // 从桌边俯视可指定从哪一侧探身。转纸时保留斜视角，只在眼前转整张纸。
  from:z.enum(['前','右','后','左']).optional(),
  turn:z.int().min(-180).max(180).optional(),
});

export function observeProblem(t:Observe, blanks:MathBlank[], demo:string[], keys:string[][]) {
  if (t.from && t.view!=='上' && t.view!=='下' || t.turn!==undefined && (t.turn===0 || t.view!=='上' && t.view!=='下'))
    return '俯仰的起点或转纸角度不符';
  if (t.objects.some(p=>p.shape==='数字块' && (new Set(p.known.flatMap(n=>[n,7-n])).size!==6 || t.objects.length>1)))
    return '数字块的前、右、上三面与相对面不符';
  if (demo[0]!==observeDemo(t)) return '观察方向与示范不符';
  const first=t.objects[0];
  if (first.shape==='数字块' && blanks.length && (blanks.length!==1 || blanks[0].kind!=='digits' ||
        keys[0]?.length!==1 || keys[0][0]!==String(dieValue(first.known,t.view)))) return '从该面看到的数与作答依据不符';
  const outline=shapeOutline(t);
  if (outline && blanks.length && (blanks.length!==1 || blanks[0].kind!=='choice' ||
        keys[0]?.length!==1 || keys[0][0]!==outline)) return '看到的形状与教具不符';
}
