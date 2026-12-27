/** 制稿时检查竖式谜的行宽、唯一解、提示顺序和每个方框的教师答案。 */
import { z } from 'zod';
import { puzzleSlots, solveDivision, type Puzzle } from './book-math-division-puzzle.ts';
import type { MathBlank } from './book-math-lesson.ts';
import { mathText } from './book-math-order.ts';

export const puzzleTool = z.strictObject({
  kind:z.literal('divisionPuzzle'), b:z.int().min(1).max(9),
  rows:z.array(z.string().regex(/^[0-9·□]{2,3}$/)).min(4).max(8),
  order:z.array(z.array(z.int().min(0).max(14)).min(1).max(6)).min(1).max(15),
});
export function puzzleProblem(tool:Puzzle, blanks:MathBlank[], demo:string[], keys:string[][]) {
  const slots = puzzleSlots(tool), order = tool.order.flat().sort((a,b)=>a-b);
  if (!slots.length || slots.length !== blanks.length || slots.length !== order.length || order.some((v,i)=>v!==i))
    return '竖式谜须逐格填写，每个方框只揭示一次';
  const answer = solveDivision(tool);
  if (!answer) return '竖式谜的已知数字不能确定唯一解';
  if (demo.length!==1 || mathText(demo[0])!==mathText(answer.result)) return '竖式谜的示范算式不符';
  if (slots.some(({row,col},i)=>blanks[i].kind!=='digits' || keys[i].length!==1 || keys[i][0]!==answer.grid[row][col]))
    return '竖式谜的方框与数位不符';
}
