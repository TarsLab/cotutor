/** 两枚试掷用颜色区分次序。游戏的胜负、实际频数图和等可能组合分别检查。 */
import {z} from 'zod';
import type {MathBlank} from './book-math-lesson.ts';
import {diceExample,diceModes,rollContents,type DiceTrial} from './book-math-dice-trial.ts';
export const diceTrialTool=z.strictObject({kind:z.literal('diceTrial'),mode:z.enum(diceModes),
  from:z.string().regex(/^\d{1,4}-\d{1,3}(?:\.\d{1,3})*$/).optional()
}).refine(t=>!t.from||t.mode==='画图');
export const rollPaperShape={kind:z.literal('rollPaper'),content:z.enum(rollContents)};
export function diceTrialProblem(t:DiceTrial,blanks:MathBlank[],demo:string[],keys:string[][]){
  const a=diceExample(t.mode);
  if(blanks.length!==a.keys.length||demo.join('|')!==a.demo.join('|')||blanks.some((b,i)=>{
    if(keys[i].join()!==a.keys[i])return true;
    if(t.mode==='自订')return b.kind!=='rollPaper'||b.content!=='规则';
    if(t.mode==='画图'||t.mode==='游戏'&&!i)return b.kind!=='rollPaper'||b.content!==(i?'条形图':'点数');
    if(t.mode==='游戏')return b.kind!=='decimalKeys'||b.mode!=='原样'||b.suffix!=='次';
    if(/^\d+$/.test(a.keys[i])&&!(t.mode==='看组成'&&!i))return b.kind!=='digits';
    return b.kind!=='choice'||a.keys[i].includes('、')&&!b.many;
  }))return '投掷要按两枚的有序组合、游戏范围和各次的真实记录核对';
}
