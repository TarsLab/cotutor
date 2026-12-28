/** 四张方卡的相对方位和转角由图案确定。按题设的旋转中心核对分步结果。 */
import {z} from 'zod';
import type {MathBlank} from './book-math-lesson.ts';
import {cardWork,type CardMover} from './book-math-card-mover.ts';
export const cardMoverTool=z.strictObject({kind:z.literal('cardMover'),picture:z.enum(['花鸟','熊猫']),index:z.int().min(1).max(4)});
export function cardMoverProblem(t:CardMover,blanks:MathBlank[],demo:string[],keys:string[][]){
  const w=cardWork(t);
  if(demo.join('|')!==w.demo.join('|')||blanks.length!==4||
    blanks.some((b,i)=>b.kind!==(i===2?'digits':'choice')||keys[i].join()!==w.keys[i]))
    return '请按卡片的标号、支点和格距核对落格与转向';
}
