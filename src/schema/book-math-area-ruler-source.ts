/** 保证尺的刻度与题图共用一份整数毫米尺寸。画在延长线上的高也经过原图的对顶点。 */
import { sameMathValues } from './book-math-values.ts';
import {z} from 'zod';
import type {MathBlank} from './book-math-lesson.ts';
import {rulerNames,rulerAnswers,rulerInfo,type AreaRuler} from './book-math-area-ruler.ts';
const measure=z.int().min(4).max(60);
const dims={name:z.enum(rulerNames),bottom:measure,rise:measure,offset:z.int().min(-35).max(45),top:measure.optional(),vertical:z.literal(true).optional()};
export const areaRulerTool=z.strictObject({kind:z.literal('areaRuler'),...dims,drawOnly:z.literal(true).optional(),identify:z.literal(true).optional()}).refine(t=>{
  const {a,b,u}=rulerInfo(t);
  return (t.name==='梯形')===(t.top!==undefined)&&(!t.drawOnly||t.name==='梯形')&&
    (!t.identify||t.name==='梯形'&&!t.vertical&&!t.drawOnly)&&
    (t.name!=='长方形'||u===0)&&(t.name!=='梯形'||a!==b)&&
    (!a||Math.max(u,0)<=Math.min(u+a,b));
});
export const rulerFootShape={kind:z.literal('rulerFoot'),...dims};
export function areaRulerProblem(t:AreaRuler,blanks:MathBlank[],demo:string[],keys:string[][]){
  const f=blanks[0],w=rulerAnswers(t);
  if(t.identify){
    if(blanks.length!==3||keys.length!==3||demo.join('|')!==w.demo.join('|')||
       blanks.some((b,i)=>b.kind!=='choice'||!!b.many!==(i===0)||
        !sameMathValues(b.choices,i===0?['AB','BC','CD','DA']:['两底','两腰'])||keys[i].join()!==w.keys[i]))
      return '点出两条平行边，再区分梯形的两底和两腰';
    return;
  }
  if(!f||f.kind!=='rulerFoot'||f.name!==t.name||f.bottom!==t.bottom||f.rise!==t.rise||
    f.vertical!==t.vertical||f.offset!==t.offset||f.top!==t.top||blanks.length!==w.keys.length||
    demo.join('|')!==w.demo.join('|')||blanks.some((b,i)=>keys[i].join()!==w.keys[i]||i>0&&
      (b.kind!=='decimalKeys'||b.suffix!==(i===blanks.length-1?'平方厘米':'厘米'))))
    return '核对指定底、图尺和垂足，注意厘米与平方厘米';
}
