/** 调查记录没有预设答案。讲稿只核对投票规则和对应图例，班级方案沿用同一道题给出的菜单。 */
import {z} from 'zod';
import type {MathBlank} from './book-math-lesson.ts';
import {mealRules} from './book-math-lunch-tray-source.ts';
import {mealList} from './book-math-lunch-tray.ts';
import type {LunchPoll} from './book-math-lunch-poll.ts';
export const lunchPollTool=z.strictObject({kind:z.literal('lunchPoll'),...mealRules})
  .refine(t=>mealList(t).length>=6,'配餐调查至少要能选出六种不同的搭配');
export function lunchPollProblem(_t:LunchPoll,blanks:MathBlank[],demo:string[],keys:string[][]){
  if(blanks.length!==2||blanks[0].kind!=='digits'||blanks[1].kind!=='choice'||keys[0].join()!=='6'||keys[1].join()!=='男生和女生'||
    demo.join('|')!=='每人选6种不同的方案|每种喜欢人数＝男生人数＋女生人数')return '请核对投票规则和统计分组';
}
