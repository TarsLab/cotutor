/** 同样的一位小数，改写成百分之一或千分之一时只能改变份数，不能改变数值。 */
import assert from 'node:assert/strict';
import {decimalProofProblem} from '../src/schema/legacy-math/decimal-proof-source.ts';
import {proofRows,type DecimalProof} from '../src/schema/legacy-math/decimal-proof.ts';
import {mathDrawing,type MathBlank} from '../src/schema/legacy-math/model.ts';
for(const meter of [true,false])for(let tenths=1;tenths<=9;tenths++){
  const tool:DecimalProof={kind:'decimalProof',meter,tenths};
  const {rows,line}=proofRows(tool);
  const blanks:MathBlank[]=rows.map(()=>({kind:'digits',label:'几份'}));
  const keys=rows.map(({v,n},i)=>{
    assert.equal(Number(v),tenths/10);assert.equal(n,tenths*10**i);
    return [String(n)];
  });
  keys.push([meter?'一样长':'＝']);blanks.push({kind:'choice',choices:[keys.at(-1)![0],'＜'],label:'比较'});
  assert.equal(decimalProofProblem(tool,blanks,[line],keys),undefined);
  assert.equal(mathDrawing({tool,blanks,lines:1,prompt:'比较'}).frames.length,5);
  keys[1][0]=keys[0][0];
  assert.ok(decimalProofProblem(tool,blanks,[line],keys));
}
console.log('同长度不同单位、同面积不同等分过关');
