/** 估算教具必须带有可见的方格轮廓，空白画板留给实测手掌和自己设计花坛。 */
import {z} from 'zod';
import type {MathBlank} from './book-math-lesson.ts';
import {paintModes,paintWork,type AreaPaint} from './book-math-area-paint.ts';
const extent=z.int().min(3).max(18),num=z.number().min(0).max(18);
const dims={width:extent,height:extent,mode:z.enum(paintModes),
  outlines:z.array(z.array(z.tuple([num,num])).min(3).max(100)).min(1).max(3).optional()};
export const areaPaintTool=z.strictObject({kind:z.literal('areaPaint'),...dims,unit:z.enum(['平方厘米','平方米'])})
  .refine((t):boolean=>{
    if(t.mode==='种植')return t.width===6&&t.height===9&&t.unit==='平方米'&&!t.outlines;
    if(t.mode==='手掌')return t.width===12&&t.height===16&&t.unit==='平方厘米'&&!t.outlines;
    return !!t.outlines&&t.outlines.flat().every(([x,y])=>x<=t.width&&y<=t.height)&&!!paintWork(t);
  });
export const paintedAreaShape={kind:z.literal('paintedArea'),...dims};
export function areaPaintProblem(t:AreaPaint,blanks:MathBlank[],demo:string[],keys:string[][]){
  const a=paintWork(t),b=blanks[0];
  if(!a||blanks.length!==4||b.kind!=='paintedArea'||b.width!==t.width||b.height!==t.height||
    b.mode!==t.mode||JSON.stringify(b.outlines)!==JSON.stringify(t.outlines)||a.demo.join('|')!==demo.join('|')||
    blanks.some((f,i)=>keys[i].join()!==a.keys[i]||i>0&&(f.kind!=='decimalKeys'||f.mode!=='等值'||
      f.suffix!==(i===3||t.mode==='种植'?t.unit:'个'))))return '核对每格的面积、轮廓、涂法与示例';
}
