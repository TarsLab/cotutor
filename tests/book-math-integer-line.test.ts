/** 大数跨过千万时，数区间、换起点和上下排原格顺序不能混。 */
import assert from 'node:assert/strict';
import { mathDrawing } from '../src/schema/legacy-math/model.ts';
import { integerLineTool,integerLineProblem } from '../src/schema/legacy-math/integer-line-source.ts';
import { lineBase, lineDemo, lineStep, integerLineRevealed, type IntegerLine } from '../src/schema/legacy-math/integer-line.ts';

const t:IntegerLine={kind:'integerLine', known:[[0,9900000],[3,9930000],[7,9970000]],above:[1,5,8,11],below:[10,13]};
assert.ok(integerLineTool.safeParse(t).success);
assert.equal(lineStep(t),10000);
assert.equal(lineBase(t,5),3);
assert.equal(lineBase(t,11),7);
const demo=['9910000、9950000、9980000、10010000','10000000、10030000'];
assert.deepEqual(lineDemo(t),demo);
const a=demo.join('、').split('、'),b=a.map((_,i)=>({kind:'digits' as const,label:String(i)}));
assert.equal(integerLineProblem(t,b,demo,a.map(k=>[k])),undefined);
assert.ok(integerLineProblem(t,b,demo,[...a].reverse().map(k=>[k])));
for(let i=0;i<=6;i++)assert.deepEqual(integerLineRevealed(t,i+1,a),a.slice(0,i));
assert.equal(mathDrawing({tool:t,blanks:b,prompt:'读数',lines:2}).frames.length,8);
for(const bad of [{above:[3,9]},{above:[2,4]},{below:[8]},{below:[13,10]},{known:[[0,100],[3,101]]},
  {known:[[0,10],[3,40],[7,79]]},{known:[[0,10],[0,40]]},{known:[[0,99999991],[3,99999994]]}])
  assert.equal(integerLineTool.safeParse({...t,...bad}).success,false);
console.log('大数数线的步长、进位、原格和手势通过');
