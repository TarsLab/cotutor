/** 穷举两位数格子乘法。按斜带还原、跨两位进位、可见格与独立答格分别检查。 */
import assert from 'node:assert/strict';
import { latticeWork,latticeRevealed,type Lattice } from '../src/schema/legacy-math/lattice.ts';
import { latticeProblem } from '../src/schema/legacy-math/lattice-source.ts';
import { mathDrawing, type MathBlank } from '../src/schema/legacy-math/model.ts';
for (let a=10;a<100;a++) for (let b=10;b<100;b++) {
  const {bands}=latticeWork({kind:'lattice',a,b});
  assert.equal(bands.reduce((s,d)=>s+d.value*10**d.pos,0),a*b);
  assert.deepEqual(bands.map(x=>x.list.length),[1,3,3,1]);
  assert.equal(bands[3].carry,0);
}
const t:Lattice={kind:'lattice',a:46,b:75};
const keys='423028200543'.split('').map(s=>[s]);
const blanks:MathBlank[]=keys.map(()=>({kind:'digits',label:'写一位'}));
assert.equal(latticeProblem(t,blanks,['46×75=3450'],keys),undefined);
assert.ok(latticeProblem(t,blanks,['46×75=3450'],keys.slice().reverse()));
const plan=mathDrawing({tool:t,blanks,prompt:'填格子',lines:1});
assert.equal(plan.frames.length,9);
for (const [i,n] of [0,2,4,6,8,9,10,11,12].entries()) assert.equal(latticeRevealed(t,i,keys.flat()).length,n);
console.log('8100组格子乘法的斜线、进位和逐格展示通过');
