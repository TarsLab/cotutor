/** 跟学的长、宽或份数必须与图相符。周长按线段相加，不能借用面积的计算。 */
import {z} from 'zod';
import type {MathBlank} from './book-math-lesson.ts';
import {movePieceWork,slideShapes,type MovePiece} from './book-math-move-piece.ts';
export const movePieceTool=z.strictObject({kind:z.literal('movePiece'),shape:z.enum(slideShapes)});
export function movePieceProblem(t:MovePiece,blanks:MathBlank[],demo:string[],keys:string[][]){
  const w=movePieceWork(t);
  if(blanks.length!==w.keys.length||demo.join('|')!==w.demo.join('|')||
    blanks.some((b,i)=>b.kind!=='digits'||keys[i].join()!==w.keys[i]))
    return '请分别核对移拼后的图形和所求的面积、周长或涂色占比';
}
