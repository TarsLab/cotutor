/** 拼式只给四张不同的牌及目标或三道关系，示范不限制孩子的合法运算次序。 */
import {z} from 'zod';
import {formulaMatches,formulaSample,type MakeFormula} from './book-math-make-formula.ts';
import type {MathBlank} from './book-math-lesson.ts';
const cards=z.string().regex(/^(?:△□▲■|[1-9]{4})$/).refine(x=>new Set(x).size===4);
export const formulaKeysShape={kind:z.literal('formulaKeys'),cards};
export const makeFormulaTool=z.strictObject({kind:z.literal('makeFormula'),cards,target:z.int().min(1).max(99).optional(),
  ops:z.enum(['−+×','×÷−']).optional()}).refine(t=>
    !!t.target!==!!t.ops&&!!t.ops===(t.cards==='△□▲■')&&!!formulaSample(t),'图形请提供运算关系，数字牌需能两两组合达到目标');
export function makeFormulaProblem(t:MakeFormula,blanks:MathBlank[],demo:string[],keys:string[][]){
  const [b]=blanks,sample=formulaSample(t);
  if(blanks.length!==1||b.kind!=='formulaKeys'||b.cards!==t.cards||!sample||keys[0].join()!==sample.line||
    !formulaMatches(t,sample.line)||demo.join('|')!==sample.line+'＝'+(t.target??'◇'))return '请核对四张牌和合并后的算式';
}
