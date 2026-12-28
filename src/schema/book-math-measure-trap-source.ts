/** 区别写回原格的一组跟学示范和独立作答时由孩子选择的实物。 */
import {z} from 'zod';
import type {MathBlank} from './book-math-lesson.ts';
import {trapDemo,trapExample,trapMismatch,type MeasureTrap} from './book-math-measure-trap.ts';
export const measureTrapTool=z.strictObject({kind:z.literal('measureTrap')});
export function measureTrapProblem(_t:MeasureTrap,blanks:MathBlank[],demo:string[],keys:string[][]){
  if(demo.join('|')!==trapDemo.join('|')||blanks.length!==5||trapMismatch(trapExample)?.length!==0||
    blanks.some((b,i)=>keys[i].join()!==trapExample[i]||(i===0?b.kind!=='text':
      b.kind!=='decimalKeys'||b.mode!=='等值'||b.suffix!==(i===4?'平方厘米':'厘米'))))
    return '核对物体、上底、下底、高、面积五格和测量单位';
}
