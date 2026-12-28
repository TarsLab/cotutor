/** 核对简写的两个上点、保留的末尾零和循环小数比较时的印刷格。 */
import {z} from 'zod';
import type {MathBlank} from './book-math-lesson.ts';
import {cycleWork,type CycleStrip} from './book-math-cycle-strip.ts';
export const cycleStripTool=z.strictObject({kind:z.literal('cycleStrip'),a:z.string().max(16),b:z.string().max(16).optional(),
  mode:z.enum(['简写','讲解','近似','比较']),places:z.union([z.literal(1),z.literal(2),z.literal(3)]).optional(),
}).refine((t):boolean=>!!cycleWork(t),'题面要给出完整循环节，比较时给出两个可按数位展开的小数');
export function cycleStripProblem(t:CycleStrip,blanks:MathBlank[],demo:string[],keys:string[][]){
  const w=cycleWork(t)!;
  if(w.demo.join('|')!==demo.join('|')||blanks.length!==(t.mode==='讲解'?0:1))return '核对循环节位置和展示的数位';
  if(!blanks.length)return;
  const b=blanks[0];
  if(keys[0].join()!==w.expected||(w.b?b.kind!=='choice'||b.many||[...b.choices].sort().join()!=='＜,＝,＞':
    b.kind!=='decimalKeys'||b.mode!==(t.mode==='近似'?'原样':'循环')))return '核对简写、原商取舍或最先出现差别的数位';
}
