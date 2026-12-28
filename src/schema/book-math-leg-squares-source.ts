/** 边长的顺序始终从短到长。面积分三格交，换拼的比较单独交，不能把单位或答案换到另一个图。 */
import {z} from 'zod';
import type {MathBlank} from './book-math-lesson.ts';
import {legSets,threeSquares,type LegSquares} from './book-math-leg-squares.ts';
export const legSquaresTool=z.strictObject({
  kind:z.literal('legSquares'),sides:z.enum(legSets),compare:z.literal(true).optional()
});
export function legSquaresProblem(t:LegSquares,blanks:MathBlank[],demo:string[],keys:string[][]){
  const w=threeSquares(t);
  if(blanks.length!==w.keys.length||w.demo.join()!==demo.join()||blanks.some((b,i)=>
    keys[i].join()!==w.keys[i]||(t.compare?b.kind!=='choice'||!!b.many||b.choices.join()!=='＜,＝,＞':
    b.kind!=='decimalKeys'||b.mode!=='等值'||b.suffix!=='平方厘米')))
    return '按从短到长的边长核对三个正方形的面积或两种拼法的比较';
}
