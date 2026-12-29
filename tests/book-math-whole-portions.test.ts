/** 逐次扣掉一份，独立核对有余量、恰好分完和一份也不够时的两种问法。 */
import assert from 'node:assert/strict';
import {portionWork} from '../src/schema/legacy-math/whole-portions.ts';
import {wholePortionsProblem,wholePortionsTool} from '../src/schema/legacy-math/whole-portions-source.ts';
const base={kind:'wholePortions',unit:'千克',item:'瓶',goal:'两问'};
for(const size of [1,5,8,15,185,200])for(let x=1;x<=Math.min(1100,32*size);x++){
  const t=wholePortionsTool.parse({...base,total:String(x/10),size:String(size/10)});
  let left=x,count=0;
  while(left>=size){count++;left-=size;}
  const w=portionWork(t);
  assert.equal(w.full,count);
  assert.equal(w.containers,count+Number(left>0));
  assert.equal(w.display,String(left/10));
  const fields=w.fields.map(f=>({kind:'decimalKeys' as const,mode:'等值' as const,label:f.label,suffix:f.suffix}));
  assert.equal(wholePortionsProblem(t,fields,w.demo,w.fields.map(f=>[f.value])),undefined);
  assert.ok(wholePortionsProblem(t,fields,w.demo,[['20'],['60'],['30']]));
}
const test=(total:string,size:string)=>portionWork(wholePortionsTool.parse({...base,total,size})).fields.map(f=>f.value);
assert.deepEqual(test('2.7','0.8'),['3','0.3','4']);
assert.deepEqual(test('25','1.5'),['16','1','17']);
assert.deepEqual(test('100','18.5'),['5','7.5','6']);
assert.deepEqual(test('1.1','0.1'),['11','0','11']);
for(const size of ['0','0.00','a','0.001'])assert.ok(!wholePortionsTool.safeParse({...base,total:'2',size}).success);
console.log('整份、余量与装完两种取整方式通过');
