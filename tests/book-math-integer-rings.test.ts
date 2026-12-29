/** 整数逐个放进原圈。首尾、漏项、回填行宽以及两个范围中同时出现的数都独立检查。 */
import assert from 'node:assert/strict';
import { mathDrawing,mathMark,type MathPart } from '../src/schema/legacy-math/model.ts';
import { integerRingsProblem,integerRingsTool } from '../src/schema/legacy-math/integer-rings-source.ts';
import { integerRows,inside,readRing,ringZones,toggleInteger,type IntegerRings,type Integers } from '../src/schema/legacy-math/integer-rings.ts';
import type { Point } from '../src/schema/book-lesson-story.ts';

const part=(lo:number,hi:number):MathPart=>({prompt:'列整数',lines:2,tool:{kind:'integerRings',lo,hi},blanks:[{kind:'integers',lo,hi,label:'放进圈里'}]});
const t:IntegerRings={kind:'integerRings',lo:50,hi:70},b:Integers={kind:'integers',lo:50,hi:70,label:'这里'};
const right={lo:60,hi:80},both={...t,other:right};
const d={kind:'digits' as const,label:'共有'};
const list=[part(50,70),part(60,80)];
assert.ok(integerRingsTool.safeParse(both).success);
assert.ok(!integerRingsTool.safeParse({...both,other:{lo:69,hi:80}}).success);
assert.ok(!integerRingsTool.safeParse({...t,hi:71}).success);
assert.deepEqual(ringZones(inside(t),inside(right)).map(g=>g.length),[10,9,10]);
assert.equal(integerRingsProblem(t,[b],[['51～69']],[]),undefined);
assert.ok(integerRingsProblem(t,[b],[['50～70']],[]));
assert.equal(integerRingsProblem(both,[d],[['9']],list),undefined);
assert.ok(integerRingsProblem(both,[d],[['10']],list));
assert.ok(integerRingsProblem(both,[d],[['9']],list.slice().reverse()));
assert.deepEqual(integerRows(inside(t)).map(r=>r.length),[6,7,6]);
assert.equal(mathDrawing(part(50,70)).frames.length,4);
let ink:Point[][]=[];
for(const n of inside(t).reverse())ink=toggleInteger(b,ink,n);
assert.equal(mathMark(b,ink),'51～69');
assert.equal(mathMark(b,toggleInteger(b,ink,60)),'51～59、61～69');
assert.equal(mathMark(b,toggleInteger(b,ink,50)),'50～69');
assert.equal(mathMark(b,toggleInteger(b,ink,70)),'51～70');
for(const row of [[[51,0]],[[100,0]],[[49,0]],[[56,2]],[[56.5,0]],[[51,0],[52,0]],[]] as Point[][]){
  assert.equal(mathMark(b,[...ink,row]),undefined);
}
for(let i=1;i<=21;i++){
  const values=Array.from({length:i},(_,n)=>50+n);
  const rows=integerRows(values);
  assert.ok(rows.length<=3&&rows.every(r=>r.length<=7));
  assert.deepEqual(rows.flat(),values);
  assert.deepEqual(readRing(t,values.slice().reverse().map(n=>[[n,0]])),values);
}
for(let lo=1;lo<=79;lo++)for(let gap=3;gap<=20;gap++){
  const span={lo,hi:lo+gap},values=inside(span);
  const a:Point[][]=values.map(n=>[[n,0]]);
  assert.equal(mathMark({...b,...span},a),(lo+1)+'～'+(lo+gap-1));
  for(const n of values)assert.notEqual(mathMark({...b,...span},toggleInteger(span,a,n)),mathMark({...b,...span},a));
}
console.log('严格界限、逐个去掉任意整数和两圈图核对通过');
