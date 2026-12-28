/** 核对列名、可替换的字母、代入结果以及等式各样本的左右两边。样本不代替通式核对。 */
import {z} from 'zod';
import type {MathBlank} from './book-math-lesson.ts';
import {substitution,trialNames,valueDemo,type TryValues} from './book-math-try-values.ts';
import {readLetter,letterValue} from './book-math-letters.ts';
const scalar=z.number().min(0).max(999999);
const column=z.strictObject({name:z.string().min(1).max(7),letter:z.string().regex(/^[a-zA-Z]$/),samples:z.tuple([scalar,scalar,scalar])});
export const tryValuesTool=z.strictObject({kind:z.literal('tryValues'),name:z.string().min(1).max(12),columns:z.array(column).min(1).max(3),
  given:z.string().max(24).optional(),unit:z.string().min(1).max(6).optional()}).refine(t=>{
  const letters=t.columns.map(c=>c.letter);
  if(new Set(letters).size!==letters.length)return false;
  if(t.given===undefined)return true;
  return !!readLetter(t.given)&&!t.given.includes('=')&&letters.every(c=>t.given!.includes(c))&&
    [0,1,2].every(i=>letterValue(t.given!,Object.fromEntries(t.columns.map(c=>[c.letter,c.samples[i]])))!==undefined);
});
export function tryValuesProblem(t:TryValues,blanks:MathBlank[],demo:string[],keys:string[][]){
  const b=blanks[0],k=keys[0]?.[0];
  if(!k||blanks.length!==1||valueDemo(t,k).join('|')!==demo.join('|'))return '核对试值的示范和格数';
  if(t.given){
    if(b.kind!=='digits'&&b.kind!=='decimalKeys'||b.suffix!==t.unit||
      keys[0].some(v=>v!==substitution(t,0).value))return '代入原题的数据再核对数值与单位';
  }else if(b.kind!=='letterKeys'||b.letters!==trialNames(t)||keys[0].some(key=>
    [0,1,2].some(i=>{
      const {results:r,value}=substitution(t,i,key);
      return !value||!r||r.length===2&&r[0]!==r[1];
    })))return '检查三组数的字母、式子和等号两边';
}
