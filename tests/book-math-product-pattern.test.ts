/** 完整覆盖连续数字的位数及所有十位相同、个位和为十的两位数对，另验不满足条件的近似式。 */
import assert from 'node:assert/strict';
import { patternParts,type ProductPattern } from '../src/schema/legacy-math/product-pattern.ts';
import { productPatternProblem } from '../src/schema/legacy-math/product-pattern-source.ts';
import { mathDrawing } from '../src/schema/legacy-math/model.ts';

let count=0;
const pattern=(a:number,b:number):ProductPattern=>({kind:'productPattern',a,b});
function check(a:number,b:number) {
  const t=pattern(a,b), expected=String(BigInt(a)*BigInt(b));
  const blanks=[{kind:'longDigits' as const,label:'积'}];
  assert.equal(patternParts(t)?.result,expected);
  assert.equal(productPatternProblem(t,blanks,[expected],[[expected]]),undefined);
  assert.ok(productPatternProblem(t,blanks,[expected],[['0'+expected]]));
  assert.equal(mathDrawing({tool:t,blanks,prompt:'写出积',lines:1}).frames.length,4);
  count++;
}
for (let i=1;i<=9;i++) {
  const n=(s:string)=>Number(s.repeat(i));
  check(n('3'),n('3')+1);
  check(n('6'),n('6')+1);
  check(n('9'),n('9'));
  if (i>1) {check(n('1'),n('1'));check(n('9'),25);}
  for(let j=1;j<=9;j++) check(i*10+j,i*10+10-j);
}
for(const [a,b] of [[1111111111,1111111111],[11111,111],[336,337],[34,35],[25,35],[9,25],[89,25]])
  assert.equal(patternParts(pattern(a,b)),undefined);
console.log(count,'组积的规律和边界通过');
