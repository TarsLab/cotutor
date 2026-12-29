/** 把循环和逐条编排还原到第一次经过每桌的先后，换指令、到边界和末次转向分别检查。 */
import assert from 'node:assert/strict';
import { commandsInk, courierDemo, courierTrack, exampleProgram, readCommands, type Courier, type Program } from '../src/schema/legacy-math/courier.ts';
import { courierProblem, courierTool } from '../src/schema/legacy-math/courier-source.ts';
import { mathDrawing, mathMark } from '../src/schema/legacy-math/model.ts';

const field={kind:'commands' as const,label:'送餐指令'};
const mark=(codes:number[],repeat=1)=>mathMark(field,commandsInk({codes,repeat}));
const examples:[number[],Program][]=[
  [[1],{codes:[3,8],repeat:2}],
  [[1,4,5],{codes:[3,7],repeat:4}],
  [[1,2,3,4,5],{codes:[3,3,7,3,7],repeat:2}],
];
for(const [orders,p] of examples){
  const t:Courier={kind:'courier',orders};
  const key=orders.join('→')+'，取餐口，朝右';
  assert.ok(courierTool.safeParse(t).success);
  assert.deepEqual(exampleProgram(t),p);
  assert.deepEqual(readCommands(commandsInk(p)),p);
  assert.equal(mark(p.codes,p.repeat),key);
  assert.equal(mark(Array(p.repeat).fill(p.codes).flat()),key);
  assert.equal(courierProblem(t,[field],[courierDemo(t)],[[key]]),undefined);
  assert.match(courierProblem(t,[field],['直行3格'],[[key]])!,/示范/);
  assert.match(courierProblem(t,[field],[courierDemo(t)],[['取餐口']])!,/朝向/);
  const {frames}=mathDrawing({prompt:'送餐',tool:t,blanks:[field],lines:1});
  assert.equal(frames.length,2+p.codes.length*p.repeat);
  assert.equal(frames.filter(f=>f.action?.gesture==='swipe').length,orders.length+1);
}
assert.equal(mark([1,2,7,7],2),mark([3,8],2));
assert.equal(mark([6,7,3,7],2),mark([3,3,7,3,7],2));
assert.equal(mark([3,8,3]),'1，取餐口，朝左');
assert.equal(mark([6,1]),'1→2，到图边，朝右');
assert.equal(mark([9,1,8,3]),'暂未送餐，到图边，朝下');
assert.equal(mark([6,8,6,8]),'1→2，取餐口，朝右');
assert.equal(mark([],3),undefined);
const many={codes:Array(16).fill(7),repeat:4};
assert.equal(courierTrack(many).length,65);
for(const bad of [[],[[[1,41],[0,42]]],[[[1,41],[7,41]]],[[[1,41],[1.1,42]]],[[[1,41],[10,42]]],
  [[[5,41],[1,42]]],[[[1,41]],[[1,42]]],commandsInk({...many,codes:many.codes.concat(1)})])
  assert.equal(mathMark(field,bad as [number,number][][]),undefined);
for(const orders of [[1,1],[6],[],[2.5]]) assert.ok(!courierTool.safeParse({kind:'courier',orders}).success);
for(const orders of [[2],[4],[3,4]]) assert.match(courierProblem({kind:'courier',orders},[],[],[])!,/相邻/);
console.log('指令循环、替代路线、逐格经过餐桌、边界与原朝向通过');
