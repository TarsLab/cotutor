/** 长边横放、按整分米分块。用同一个分块图核对每块的宽和孩子画出的全部分界线。 */
import { z } from 'zod';
import type { MathBlank } from './book-math-lesson.ts';
import { dividerMark, partitionCuts, type Partition } from './book-math-partition.ts';

const dimensions={width:z.int().min(4).max(20),height:z.int().min(2).max(10)};
export const partitionTool=z.strictObject({kind:z.literal('partition'),...dimensions,
  length:z.int().min(2).max(10),pieces:z.int().min(4).max(16),
}).refine(t=>{
  const cols=t.width/t.length,rows=t.pieces/cols,short=t.height/rows;
  return t.width>=t.height && cols>=2 && cols<=6 && rows>=2 && rows<=4 && short<=t.length &&
    [cols,rows,short].every(Number.isInteger);
},'长边横放，横竖都要切开，每块长宽是整分米');
export const dividersShape={kind:z.literal('dividers'),...dimensions};
export function partitionProblem(t:Partition,blanks:MathBlank[],keys:string[][]){
  const {short,lines}=partitionCuts(t);
  if(blanks.length!==2 || blanks[0]?.kind!=='digits'||keys[0].length!==1||keys[0][0]!==String(short))
    return '先核对每块的宽';
  const b=blanks[1];
  if(b.kind!=='dividers'||b.width!==t.width||b.height!==t.height||
    keys[1].length!==1||keys[1][0]!==dividerMark(b,lines))return '分块画纸、尺寸和示范图必须一致';
}
