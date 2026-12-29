/** 穷举每行最多取一块的所有拼法。拼墙与排大小对取砖的顺序有不同要求。 */
import assert from 'node:assert/strict';
import { mathDrawing, mathMark } from '../src/schema/legacy-math/model.ts';
import { brickInk, readBricks, denominators, units, fullRows, wallDemo, wallSteps, type Wall, type Bricks } from '../src/schema/legacy-math/wall.ts';
import { wallProblem } from '../src/schema/legacy-math/wall-source.ts';

const ns=denominators(9);
const fill:Bricks={kind:'bricks',max:9,mode:'拼满',label:'拼满一行'};
const order:Bricks={...fill,mode:'排大小'};
assert.deepEqual(fullRows(9),[[2,3,6]]);
assert.deepEqual(fullRows(5),[]);
for(let bits=1;bits<256;bits++){
  const ds=ns.filter((_,i)=>bits&(1<<i));
  const complete=ds.reduce((total,n)=>total+2520/n,0)===2520;
  const ink=brickInk(ds);
  assert.deepEqual(readBricks(fill,ink),ds);
  assert.equal(mathMark(fill,ink)==='1/2,1/3,1/6',complete);
  assert.equal(mathMark(fill,ink),mathMark(fill,ink.slice().reverse()));
  if(ds.length>1) assert.notEqual(mathMark(order,ink),mathMark(order,ink.slice().reverse()));
}
for(const d of [[],[1],[10],[2,3,6,2],[1.5],[6,6]])assert.equal(mathMark(fill,brickInk(d)),undefined);
assert.equal(mathMark(fill,[[[2,60]]]),undefined);
for(const mode of ['排大小','数块','拼满'] as const){
  const t:Wall={kind:'wall',mode,max:9};
  const fields=mode==='排大小'?[order]:mode==='拼满'?[fill]:ns.map(n=>({kind:'digits' as const,label:'1/'+n}));
  const keys=mode==='排大小'?[[units(ns.slice().reverse()).join(',')]]:mode==='拼满'?[['1/2,1/3,1/6']]:ns.map(n=>[String(n)]);
  assert.equal(wallProblem(t,fields,[wallDemo(t)],keys),undefined);
  assert.ok(wallProblem(t,fields,[wallDemo(t)],[['1'],...keys.slice(1)]));
  assert.ok(wallProblem(t,fields,['不符合图形'],keys));
  const frames=mathDrawing({tool:t,prompt:'分数墙',lines:1,blanks:fields}).frames;
  assert.equal(frames.length,wallSteps(t).length+1);
  for(const frame of frames.slice(0,-1)){
    const a=frame.action!;
    for(const [x,y] of [a.from,...(a.gesture==='tap'?[]:[a.to])])assert.ok(x>0&&x<800&&y>0&&y<340);
  }
}
console.log('分数墙的255种非空取法、排序、拼一和每行块数通过');
