/** 逐边核对整厘米数；用圆规移取长度的作图题按图尺毫米格核对。 */
import { z } from 'zod';
import { vertices } from './book-math-polygon.ts';
import { edgeSizes, loopLength, perimeterPlot, isReading, type Perimeter } from './book-math-perimeter.ts';
import type { MathBlank } from './book-math-lesson.ts';
const n=z.number().min(0).max(120);
const path=z.array(z.tuple([n,n])).min(3).max(8).refine(p=>vertices(p)?.length===p.length,'边线要围成一圈');
export const perimeterTool=z.strictObject({
  kind:z.literal('perimeter'),mode:z.enum(['量边','周长','移取','比较','示范']),
  limit:z.int().min(4).max(12),points:path,other:path.optional(),
}).refine(t=>(t.mode==='比较')===!!t.other,'比较两图需要两圈边线');
export function perimeterProblem(t:Perimeter,blanks:MathBlank[],keys:string[][]) {
  const {legs}=perimeterPlot(t);
  if(legs.some(s=>s.to[1][0]>730.001||s.to[1][0]-s.to[0][0]<32||s.from.some(([x,y])=>
      x<42||x>758||y<20||y>(t.other?182:205) || t.other&&(s.index===0?x>=374:x<=426))))
    return '量周长请给每条边、两幅图与图尺留出位置';
  const sizes=edgeSizes(t.points);
  if(isReading(t)){
    const cm=sizes.map(mm=>Math.round(mm/10));
    const expected=[...(t.mode==='量边'?cm:[]),cm.reduce((a,b)=>a+b,0)];
    if(sizes.some((len,i)=>Math.abs(cm[i]*10-len)>.8) || expected.length!==blanks.length||
      blanks.some((b,i)=>b.kind!=='digits'||keys[i].length!==1||keys[i][0]!==String(expected[i])))
      return '量边题须能按整厘米读出各边再相加';
  }else if(t.mode==='移取'){
    const b=blanks[0], mm=Math.round(loopLength(t.points)), k=keys[0];
    if(blanks.length!==1||b.kind!=='segment'||b.limit!==t.limit||!k||k[0]!==String(mm)||
       k.some(v=>!/^\d+$/.test(v)||Math.abs(Number(v)-mm)>1 || Number(v)>t.limit*10))return '移取的总长按最近的毫米，最多相差一小格';
  }else if(t.other){
    const diff=loopLength(t.points)-loopLength(t.other);
    const expected=Math.abs(diff)<1e-6?'一样长':diff>0?'左图长':'右图长';
    if(Math.abs(diff)>1e-6&&Math.abs(diff)<2 || blanks.length!==1||blanks[0].kind!=='choice'||
       keys[0]?.length!==1||keys[0][0]!==expected)return '两图要按同一比例比较，各边相接后再看终点';
  }else if(blanks.length)return '示范移取长度只作观察';
}
