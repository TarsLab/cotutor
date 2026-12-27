/** 方向和距离从相同的两个位置推出，在答卷上独立选择和填写，平移按钮不代填原格。 */
import {z} from 'zod';
import type {MathBlank} from './book-math-lesson.ts';
import {shiftWork,shiftItems,type ShiftBoard} from './book-math-shift-board.ts';
const item=z.enum(shiftItems);
export const shiftPathShape={kind:z.literal('shiftPath'),item};
export const shiftBoardTool=z.strictObject({kind:z.literal('shiftBoard'),item});
export function shiftBoardProblem(t:ShiftBoard,blanks:MathBlank[],demo:string[],keys:string[][]){
  const w=shiftWork(t),b=blanks[0];
  if(b?.kind!=='shiftPath'||b.item!==t.item||blanks.length!==w.keys.length||demo.join('|')!==w.demo.join('|')||
    blanks.some((v,i)=>keys[i].join()!==w.keys[i]||i===1&&(v.kind!=='choice'||v.many)||i===2&&v.kind!=='digits'))
    return '请核对平移的终点、方向和格数';
}
