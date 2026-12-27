/** 两个数由本局摸到的卡和放置顺序决定，制包只约定比较符号的核对方法。 */
import { z } from 'zod';
import type { MathBlank } from './book-math-lesson.ts';
import { dealDemo, type DigitGame } from './book-math-digit-game.ts';

export const digitGameTool=z.strictObject({kind:z.literal('digitGame')});
export const dealShape={kind:z.literal('deal')};
export function digitGameProblem(_t:DigitGame,blanks:MathBlank[],demo:string[],keys:string[][]) {
  if(blanks.length!==1 || blanks[0].kind!=='deal' || keys.length!==1 || keys[0].length!==1 || keys[0][0]!=='符号相符')
    return '请按实际摸到的两组数核对比较符号';
  if(demo.length!==1 || demo[0]!==dealDemo) return '示范与跟学所摆的数字不一致';
}
