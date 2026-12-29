/** 核对读数与续写跨过整格时的起点。错误的箭头次序、步长和漏零都要在编稿时发现。 */
import assert from 'node:assert/strict';
import { tickNumber,tickX,lineJump,type DecimalLine } from '../src/schema/legacy-math/decimal-line.ts';
import { decimalLineTool,decimalLineProblem } from '../src/schema/legacy-math/decimal-line-source.ts';
import { mathDrawing } from '../src/schema/legacy-math/model.ts';

function check(t:DecimalLine){
  const blanks=t.ticks.map(()=>({kind:'expression' as const,label:'读数'}));
  const keys=t.ticks.map(n=>[(n/10).toFixed(1),(n/10).toFixed(2)]);
  assert.ok(decimalLineTool.safeParse(t).success);
  assert.equal(decimalLineProblem(t,blanks,keys),undefined);
  const {frames}=mathDrawing({tool:t,blanks,lines:1,prompt:'数一数'});
  assert.equal(frames.length,t.ticks.length+2);
  for(const [i,n] of t.ticks.entries()){
    assert.equal(tickNumber(n),keys[i][0]);
    const {from,to,size}=lineJump(t,i),action=frames[i+1].action!;
    assert.equal(to,n);
    assert.equal(size,t.known?t.known[1]-t.known[0]:n%10);
    assert.equal((action.gesture==='tap'?action.from:action.to)[0],tickX(t,n));
    if(action.gesture!=='tap')assert.equal(action.from[0],tickX(t,from));
    assert.ok(tickX(t,n)>=54&&tickX(t,n)<=746);
  }
  keys[0].push('3');
  assert.ok(decimalLineProblem(t,blanks,keys));
}
const read:DecimalLine={kind:'decimalLine',start:0,units:3,unit:'米',ticks:[2,8,14,19,26]};
check(read);
check({...read,ticks:[5,12,17,23]});
check({kind:'decimalLine',start:1,units:1,known:[11,12,13,14,15],ticks:[16,17,18]});
const pattern:DecimalLine={kind:'decimalLine',start:0,units:5,known:[6,12,18,24,30],ticks:[36,42,48]};
check(pattern);
for(let i=0;i<=90;i++)check({kind:'decimalLine',start:Math.min(8,Math.floor(i/10)),units:1,ticks:[i]});
for(const ticks of [[36,42,47],[36,30],[35,42,49],[36,42,48,54]])
  assert.ok(!decimalLineTool.safeParse({...pattern,ticks}).success);
assert.ok(!decimalLineTool.safeParse({...read,ticks:[2,3]}).success);
console.log('小数尺读数、整格与跨整格续写通过');
