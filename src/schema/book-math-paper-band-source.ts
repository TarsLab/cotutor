/** 粘合问扭转角度，涂色问面数，剪开问环数。数量从过缝方式验算。 */
import {z} from 'zod';
import type {MathBlank} from './book-math-lesson.ts';
import {bandAnswer,bandDemo,bandSteps} from './book-math-paper-band.ts';
export const paperBandTool=z.strictObject({kind:z.literal('paperBand'),mode:z.enum(bandSteps)});
export type PaperBand=z.infer<typeof paperBandTool>;
export function paperBandProblem(t:PaperBand,blanks:MathBlank[],demo:string[],keys:string[][]){
  if(!blanks.length||blanks[0].kind!=='digits'||keys[0].join()!==String(bandAnswer(t.mode)))return '按粘合、涂色或剪开的要求核对数量';
  if(demo.join('|')!==bandDemo(t.mode).join('|'))return '纸环实验示范与观察结果不符';
}
