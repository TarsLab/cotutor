/** 枚举摆法，核对每个位置的实物数与字母式。末端、底面、第一幅的偏移都要算进去。 */
import assert from 'node:assert/strict';
import {growthAnswers,growthTasks,rowPieces,type GrowthRows} from '../src/schema/legacy-math/growth-rows.ts';
import {growthRowsProblem} from '../src/schema/legacy-math/growth-rows-source.ts';
import {letterValue} from '../src/schema/legacy-math/letters.ts';
for(const task of growthTasks){
  const tool:GrowthRows={kind:'growthRows',task};
  const {demo,keys}=growthAnswers(tool);
  const b=keys.map(v=>/^\d+$/.test(v)?{kind:'digits' as const,label:'数'}:{kind:'letterKeys' as const,label:'式子',letters:'mn',mode:'等值' as const});
  assert.ok(!growthRowsProblem(tool,b,demo,keys.map(v=>[v])));
  assert.ok(growthRowsProblem(tool,b,demo,keys.map(v=>[v+'1'])));
  for(let n=1;n<=15;n++){
    const {total,black}=rowPieces(task,n);
    if(black){
      assert.equal(black,Array.from({length:n+1},(_,i)=>i+1).reduce((x,y)=>x+y));
      assert.equal(black*2,total);
    }
    if(task==='垒方块')assert.equal(total,n*6-2*(n-1)-1);
    if(task==='接桌'||task==='拼桌')assert.equal(total,n*4-2*(n-1));
    if(task==='长桌')assert.equal(total,n*6-2*(n-1));
    for(const k of keys)if(/[mn]/.test(k))
      assert.equal(letterValue(k.replace('n=',''),{n,m:n}),task==='棋数'&&k.includes('÷')?black:total);
  }
}
assert.equal(rowPieces('连加',99).black,5050);
