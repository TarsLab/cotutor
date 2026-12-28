/** 圈数格保留所选田字。写字母的题只公开基准位置，不把预期的式子印上表。 */
import {z} from 'zod';
import type {MathBlank} from './book-math-lesson.ts';
import {windowTasks,windowWork,type HundredWindow} from './book-math-hundred-window.ts';
export const hundredWindowTool=z.strictObject({kind:z.literal('hundredWindow'),task:z.enum(windowTasks)});
export const windowNumbersShape={kind:z.literal('windowNumbers')};
export function hundredWindowProblem(t:HundredWindow,blanks:MathBlank[],demo:string[],keys:string[][]){
  const a=windowWork(t);
  if(a.demo.join('|')!==demo.join('|')||a.keys.length!==blanks.length||blanks.some((b,i)=>
    b.kind!==(t.task==='圈田字'?'windowNumbers':'letterKeys')||keys[i].join()!==a.keys[i]))
    return '核对百数表基准位置、另三个格的数和对应的两组和';
}
