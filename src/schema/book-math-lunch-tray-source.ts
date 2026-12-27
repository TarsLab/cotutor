/** 教材菜名和数据由讲稿提供。读表与配餐使用同一行次；只在配餐活动中引入题设的上下限。 */
import {z} from 'zod';
import type {MathBlank} from './book-math-lesson.ts';
import {fitsMeal,mealAmounts,type LunchTray} from './book-math-lunch-tray.ts';

const grams=z.int().min(0).max(99);
export const dishes=z.array(z.tuple([z.string().trim().min(1).max(8),z.int().min(1).max(9999),grams,grams])).length(9)
  .refine(rows=>new Set(rows.map(r=>r[0])).size===9);
export const mealRules={dishes,minHeat:z.int().min(1).max(9999),maxFat:z.int().min(1).max(99)};
export const lunchCodesShape={kind:z.literal('lunchCodes'),...mealRules};
export const lunchTrayTool=z.discriminatedUnion('mode',[
  z.strictObject({kind:z.literal('lunchTray'),dishes,mode:z.literal('选菜')}),
  z.strictObject({kind:z.literal('lunchTray'),...mealRules,mode:z.literal('配餐')})
]);
export function lunchTrayProblem(t:LunchTray,blanks:MathBlank[],demo:string[],keys:string[][]){
  if(t.mode==='选菜'){
    const [name,a,b,c]=t.dishes[1];
    if(blanks.length!==3||blanks.some((f,i)=>f.kind!=='digits'||keys[i].join()!==String(t.dishes[1][i+1]))||
      demo.join('|')!=='2号 '+name+'|热量'+a+'千焦，脂肪'+b+'克，蛋白质'+c+'克')return '请按二号菜的三列内容读表';
    return;
  }
  const f=blanks[0],{heat,fat,protein}=mealAmounts(t,'123');
  if(blanks.length!==1||f.kind!=='lunchCodes'||f.minHeat!==t.minHeat||f.maxFat!==t.maxFat||
    JSON.stringify(f.dishes)!==JSON.stringify(t.dishes)||keys[0].join()!=='兼顾两项'||!fitsMeal(t,'123')||
    demo.join('|')!=='例如1、2、3号|热量'+heat+'千焦，脂肪'+fat+'克，蛋白质'+protein+'克')return '请核对配餐示范、菜表和题给条件';
}
