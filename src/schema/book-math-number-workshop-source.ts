/** 逐位印刷格只记原表位置。互读和换单位在独立操作区做，不能把跟学例子当作唯一答案。 */
import {z} from 'zod';
import type {MathBlank} from './book-math-lesson.ts';
import {units} from './book-math-place-value.ts';
import {tableKeys,tableSample,workshopDemo} from './book-math-number-workshop.ts';
const mode=z.enum(['举数','互读','换单位']);
export const numberWorkshopTool=z.strictObject({kind:z.literal('numberWorkshop'),mode});
export type NumberWorkshop=z.infer<typeof numberWorkshopTool>;
export const ownNumberShape={kind:z.literal('ownNumber'),mode:z.enum(['互读','换单位'])};
export function numberWorkshopProblem(t:NumberWorkshop,blanks:MathBlank[],demo:string[],keys:string[][]){
  if(demo.join('|')!==workshopDemo(t.mode).join('|'))return '示范的大数或计数单位不符';
  if(t.mode==='举数'){
    if(blanks.length!==12||blanks.some((b,i)=>b.kind!=='choice'||!b.onPage||b.many||b.unmarked!=='空'||
      b.label!==units[11-i]+'位'||b.choices.join('|')!==tableKeys.join('|')||
      keys[i].join()!==(tableSample[i].trim()||'空')))return '请按千亿位至个位保留原表十二个位置和举例';
  } else {
    const b=blanks[0];
    if(blanks.length!==1||b.kind!=='ownNumber'||b.mode!==t.mode||keys[0].join()!==(t.mode==='互读'?'两次相同':'改写相符'))
      return '同伴互读和改写用独立格记录';
  }
}
