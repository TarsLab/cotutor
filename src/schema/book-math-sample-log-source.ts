/** 试验记录表的格子对应关系。原表两行分别放“正”字记录和次数，实际作答不与示例数作比较。 */
import {z} from 'zod';
import type {MathBlank} from './book-math-lesson.ts';
import {experiments,sampleExample,sampleInfo,type SampleLog} from './book-math-sample-log.ts';
const mode=z.enum(experiments);
export const sampleLogTool=z.strictObject({kind:z.literal('sampleLog'),mode});
export const trialMarksShape={kind:z.literal('trialMarks'),mode,column:z.enum(['过程','记号'])};
export function sampleLogProblem(t:SampleLog,blanks:MathBlank[],demo:string[],keys:string[][]){
  const a=sampleExample(t.mode),{unit}=sampleInfo(t.mode);
  if(a.demo.join('|')!==demo.join('|')||a.keys.length!==blanks.length||blanks.some((b,i)=>{
    const mark=t.mode!=='抛硬币'&&(!i||t.mode==='摸球'&&i%2);
    return a.keys[i]!==keys[i].join()||(mark?
      b.kind!=='trialMarks'||b.mode!==t.mode||b.column!==(i?'记号':'过程'):
      b.kind!=='decimalKeys'||b.mode!=='原样'||b.suffix!==unit);
  }))return '试验表按顺序收集原记录和次数，抛硬币时两项人数之和应等于参与人数';
}
