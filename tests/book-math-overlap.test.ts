/** 重叠只扣一次。用十分之一米的所有分段复算水上和水下的长度，并检查叠角的面积。 */
import assert from 'node:assert/strict';
import { overlapTool,overlapProblem } from '../src/schema/legacy-math/overlap-source.ts';
import { overlapNumbers,rodShape,rodLabel,type Overlap } from '../src/schema/legacy-math/overlap.ts';
import { mathDrawing } from '../src/schema/legacy-math/model.ts';

const pole:Overlap={kind:'overlap',mode:'探深',left:24,right:32,overlap:8,above:9,asks:['先合计','合并后','水下']};
const blanks=pole.asks.map(label=>({kind:'expression' as const,label}));
assert.deepEqual(overlapNumbers(pole),{'先合计':56,'重叠':8,'合并后':48,'水下':39});
assert.equal(overlapProblem(pole,blanks,[['5.6'],['4.8'],['3.9','3.90']]),undefined);
assert.ok(overlapProblem(pole,blanks,[['5.6'],['4.8'],['4.7']]));
assert.equal(mathDrawing({tool:pole,blanks,lines:1,prompt:'探水'}).frames.length,4);
const {end,base,left,common,right,unit}=rodShape(pole);
assert.ok(Math.abs(base+left-end-common)<1e-6&&Math.abs((end+right-base)/unit-48)<1e-6);
for(let n=1;n<48;n++){
  const v:Overlap={...pole,above:n};
  assert.ok(overlapTool.safeParse(v).success);
  assert.equal(rodLabel(overlapNumbers(v).水下!),((48-n)/10).toFixed(1));
}
for(const v of [{above:48},{overlap:24},{overlap:0},{above:0}])assert.ok(!overlapTool.safeParse({...pole,...v}).success);
const corners:Overlap={kind:'overlap',mode:'叠角',length:8,width:3,asks:['重叠','合并后']};
assert.ok(overlapTool.safeParse(corners).success);
const area=corners.asks.map(label=>({kind:'digits' as const,label}));
assert.equal(overlapProblem(corners,area,[['9'],['39']]),undefined);
assert.ok(overlapProblem(corners,area,[['9'],['30']]));
assert.equal(mathDrawing({tool:corners,blanks:area,lines:1,prompt:'叠角'}).frames.length,5);
console.log('接长、探深和重叠的面积通过');
