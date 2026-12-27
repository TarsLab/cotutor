/** 送餐任务只给餐桌次序。制包先跑一遍示范，核对途经的各桌、终点和最后朝向。 */
import { z } from 'zod';
import { courierDemo, courierTrack, exampleProgram, reportStop, type Courier } from './book-math-courier.ts';
import type { MathBlank } from './book-math-lesson.ts';

export const courierTool=z.strictObject({
  kind:z.literal('courier'),orders:z.array(z.int().min(1).max(5)).min(1).max(5),
}).refine(t=>new Set(t.orders).size===t.orders.length,'按经过的次序列出餐桌，每桌只记一次');
export const commandsShape={kind:z.literal('commands')};
export function courierProblem(t:Courier,blanks:MathBlank[],demo:string[],keys:string[][]) {
  const end=courierTrack(exampleProgram(t)).at(-1)!;
  if(end.x || end.y || end.face || end.edge || end.served.join()!==t.orders.join())
    return '相邻两站要能直接到达且不漏记经过的餐桌';
  if(blanks.length!==1||blanks[0].kind!=='commands'||keys.length!==1||keys[0].length!==1||keys[0][0]!==reportStop(end))
    return '按经过的餐桌、终点和朝向核对送餐任务';
  if(demo.length!==1||demo[0]!==courierDemo(t)) return '示范指令与送餐路线不符';
}
