/** 源稿用一组明确标注的例数检查列序。孩子手边的教材定价不同，不能把这些数限定为唯一答案。 */
import {z} from 'zod';
import type {MathBlank} from './book-math-lesson.ts';
import {type BookPrice,examplePrices} from './book-math-book-price.ts';
export const bookPriceTool=z.strictObject({kind:z.literal('bookPrice'),subject:z.enum(['语文','数学','科学','英语'])});
export function bookPriceProblem(t:BookPrice,blanks:MathBlank[],demo:string[],keys:string[][]){
  const ex=examplePrices(t);
  if(blanks.length!==4||blanks.some((b,i)=>b.kind!=='decimalKeys'||b.mode!=='等值'||b.suffix!=='元'||keys[i].join()!==ex.keys[i])||
    demo.join('|')!==ex.demo.join('|'))return '教科书单价由孩子自填，讲解用同一示例按十倍、百倍、千倍演示';
}
