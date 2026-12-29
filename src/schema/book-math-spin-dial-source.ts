/** 指针的终点和转角只能给一项。对能向两边转的题，必须逐组检查方向和角度。 */
import { sameMathValues } from './book-math-values.ts';
import {z} from 'zod';
import type {MathBlank} from './book-math-lesson.ts';
import {dialWork,petalSpots,type SpinDial} from './book-math-spin-dial.ts';
const clock=z.int().min(1).max(12),quarter=z.int().min(0).max(3);
const task=z.discriminatedUnion('item',[
  z.strictObject({item:z.literal('指针'),from:clock,to:clock.optional(),degrees:z.int().min(30).max(330).multipleOf(30).optional(),full:z.literal(true).optional()}),
  z.strictObject({item:z.literal('车杆')}),
  z.strictObject({item:z.literal('钟摆'),side:z.enum(['左','右'])}),
  z.strictObject({item:z.literal('三角尺')}),
  z.strictObject({item:z.literal('风车'),from:quarter,to:quarter}),
  z.strictObject({item:z.literal('花瓣'),number:z.int().min(1).max(3)}),
  z.strictObject({item:z.literal('重合'),shape:z.enum(['圆','长方形','正方形','等边三角形','正六边形'])})
]).refine(t=>t.item==='指针'?!!t.to!==!!t.degrees&&t.from!==t.to&&(!t.full||!!t.to):t.item!=='风车'||t.from!==t.to);
export const spinDialTool=z.strictObject({kind:z.literal('spinDial'),task});
export function spinDialProblem(t:SpinDial,blanks:MathBlank[],demo:string[],keys:string[][],coupled?:boolean){
  const w=dialWork(t),b=blanks[0];
  if(JSON.stringify(w.keys)!==JSON.stringify(keys)||!sameMathValues(w.demo,demo)||!!coupled!==(w.keys[0].length>1)||
    blanks.length!==w.keys.length||blanks.some((b,i)=>b.kind!==(/^\d+$/.test(w.keys[i][0])?'digits':'choice'))||
    blanks.some(field=>field.kind==='choice'&&!!field.many!==(t.task.item==='重合'))||
    t.task.item==='花瓣'&&t.task.number===1&&(b.kind!=='choice'||!sameMathValues(b.choices,petalSpots)))
    return '核对起点、终点、方向和转角，等效转法的方向与度数须配套';
}
