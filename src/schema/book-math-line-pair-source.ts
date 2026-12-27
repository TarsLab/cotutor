/** 自画不限定斜率。固定题图要求所谈的交点确能延长出来，平移直尺要能落在两条线之间。 */
import {z} from 'zod';
import {between,along} from './book-math-straight.ts';
import {extended,intersection,pairDemo,pairType,type LinePair} from './book-math-line-pair.ts';
import type {MathBlank} from './book-math-lesson.ts';
const point=z.tuple([z.int().min(72).max(720),z.int().min(40).max(300)]);
export const pairPlotShape={kind:z.literal('pairPlot')};
export const linePairTool=z.strictObject({kind:z.literal('linePair'),mode:z.enum(['自画','延长','贴尺','纸条']),
  points:z.tuple([point,point,point,point]).optional()}).refine(t=>{
    const ps=t.points;
    if(t.mode==='自画'||t.mode==='纸条')return !ps;
    if(!ps)return false;
    const [a,b,c,d]=ps, hit=intersection(ps);
    if(between(a,b)<65||between(c,d)<65||pairType(ps)==='重合') return false;
    if(t.mode==='贴尺')return between(along(a,b,.5),along(c,d,.5))>=64;
    return between(c,extended(d,c,1))>=48&&(!hit||(hit[0]>=78&&hit[0]<=712&&hit[1]>=38&&hit[1]<=300));
  },'核对直线的方向、延长空间和交点');
export function linePairProblem(t:LinePair,blanks:MathBlank[],demo:string[],keys:string[][]) {
  if(pairDemo(t).join('|')!==demo.join('|'))return '直线演示与实际位置不符';
  if(t.mode==='自画'){
    if(blanks.length!==1||blanks[0].kind!=='pairPlot'||keys[0].join()!=='符合所画直线')return '请按孩子所定四点判断';
  }else if(t.mode==='纸条'){
    if(blanks.length!==2||blanks.some(b=>b.kind!=='digits'||b.suffix!=='°')||keys.flat().join()!=='90,180')
      return '纸条应分别核对直角度数和邻角的和';
  }else if(blanks.length!==1||blanks[0].kind!=='choice'||blanks[0].many||keys[0].join()!==demo[0]||
      blanks[0].choices.length!==2||!['相交','互相平行'].every(s=>blanks[0].kind==='choice'&&blanks[0].choices.includes(s)))
    return '请根据两条直线实际关系选择';
}
