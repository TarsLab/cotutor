/** 钟面跨越十二的整点以及两个相反的转向，转角和答卷只共享题面。 */
import assert from 'node:assert/strict';
import { turnAngle, handEnd, turnFocus, positiveTurn, type TurnSeries } from '../src/schema/legacy-math/turn-series.ts';
import { turnTool, turnProblem } from '../src/schema/legacy-math/turn-series-source.ts';
import { mathDrawing, mathMark, toggleChoice } from '../src/schema/legacy-math/model.ts';
const clock:TurnSeries={kind:'turnSeries',item:'clock',given:[0,90,180]};
const b={kind:'choice' as const,label:'时针',choices:Array.from({length:12},(_,i)=>String(i+1))};
assert.equal(turnProblem(clock,[b],[['9']]),undefined);
assert.ok(turnProblem(clock,[b],[['3']]));
assert.ok(!turnTool.safeParse({...clock,given:[0,90,270]}).success);
assert.ok(!turnTool.safeParse({...clock,given:[0,20,40]}).success);
assert.ok(!turnTool.safeParse({...clock,options:[90,180,0]}).success);
assert.ok(turnTool.safeParse(clock).success);
assert.deepEqual(handEnd(90,100),[500,170]);
assert.equal(mathDrawing({tool:clock,prompt:'补上时针',lines:1,blanks:[b]}).frames.length,5);
for(let h=0;h<12;h++)for(let d=1;d<12;d++){
  const angle=(n:number)=>(h+d*n)%12*30;
  const t:TurnSeries={...clock,given:[angle(0),angle(1),angle(2)]};
  assert.ok(turnTool.safeParse(t).success);
  const j=(angle(3)/30+11)%12;
  const strokes=toggleChoice(b,[],j);
  assert.equal(mathMark(b,strokes),String(j+1));
  assert.equal(turnProblem(t,[b],[[String(j+1)]]),undefined);
  assert.deepEqual(toggleChoice(b,strokes,j),[]);
}
const triangle:TurnSeries={kind:'turnSeries',item:'triangle',given:[0,90,180],options:[0,270,135]};
const quarter:TurnSeries={kind:'turnSeries',item:'quarter',given:[0,270,180],options:[0,90,180]};
const shape={...b,choices:['左边','中间','右边']};
for(const t of [triangle,quarter]){
  assert.ok(turnTool.safeParse(t).success);
  assert.equal(positiveTurn(turnAngle(t,4,1)),t.options![1]);
  assert.equal(turnProblem(t,[shape],[['中间']]),undefined);
  assert.ok(turnProblem(t,[shape],[['左边']]));
  assert.ok(!turnTool.safeParse({...t,options:[0,0,180]}).success);
}
const sign=(p:number[])=>p.map(Math.sign);
assert.deepEqual(sign(turnFocus(quarter,0,[0,0])),[-1,-1]);
assert.deepEqual(sign(turnFocus(triangle,0,[0,0])),[-1,1]);
assert.deepEqual(sign(turnFocus(triangle,270,[0,0])),[1,1]);
assert.equal(turnAngle(quarter,2,.5),-135);
assert.equal(turnAngle(triangle,2,.5),135);
console.log('补画时针和圈出旋转图形通过');
