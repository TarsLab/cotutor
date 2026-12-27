/** 制包时核对过隧道的两个时刻。学生独立观察时不下发起止选择。 */
import {z} from 'zod';
import {trainDemo,trainMoments} from './book-math-tunnel.ts';
import type {MathBlank} from './book-math-lesson.ts';
export const tunnelTool=z.strictObject({kind:z.literal('tunnel')});
export function tunnelProblem(_t:z.infer<typeof tunnelTool>,blanks:MathBlank[],demo:string[],keys:string[][]){
  if(blanks.length!==2||blanks.some((b,i)=>b.kind!=='choice'||b.many||b.choices.length!==4||
      trainMoments.some(m=>!b.choices.includes(m))||keys[i].join()!==trainMoments[i*3])){
    return '过隧道时应能分别选择车头进洞和车尾出洞两个时刻';
  }
  if(trainDemo.join('|')!==demo.join('|'))return '示范要跟踪同一个点走的两段路程';
}
