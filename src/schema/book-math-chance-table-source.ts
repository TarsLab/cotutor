/** 原书数字卡、双人猜拳表按原格排列。讲稿保留一种示例，学生可以另排。 */
import {z} from 'zod';
import type {MathBlank} from './book-math-lesson.ts';
import {chanceExample,plays,tableSymbols,type ChanceTable} from './book-math-chance-table.ts';
export const chanceTableTool=z.strictObject({kind:z.literal('chanceTable'),mode:z.enum(plays)});
export function chanceTableProblem(t:ChanceTable,blanks:MathBlank[],demo:string[],keys:string[][]){
  const a=chanceExample(t.mode);
  if(blanks.length!==a.keys.length||demo.join('|')!==a.demo.join('|')||blanks.some((b,i)=>
    b.kind!=='choice'||!b.onPage||b.many||b.unmarked||b.choices.join('')!==tableSymbols(t.mode)||
    b.choices.some(c=>c.length!==1)||keys[i].join()!==a.keys[i]))return '按原表保留每个位置和可用的数字或手势';
}
