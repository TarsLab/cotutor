/** 过直线上点、线外点、斜线与平行线。检查可重复定位、选边以及自由落笔时的重合。 */
import assert from 'node:assert/strict';
import {between} from '../src/schema/legacy-math/straight.ts';
import {setSquareTool,setSquareProblem} from '../src/schema/legacy-math/set-square-source.ts';
import {readSquare,setLineMark,squareDemo,squareInk,squareModel,squareResult,traceLeg,type SetSquare} from '../src/schema/legacy-math/set-square.ts';

const cases:SetSquare[]=[
  {kind:'setSquare',mode:'垂线',base:[[250,50],[510,300]],point:[475,80]},
  {kind:'setSquare',mode:'垂线',base:[[400,50],[400,290]],point:[400,120]},
  {kind:'setSquare',mode:'最短',base:[[130,72],[670,72]],point:[350,272]},
  {kind:'setSquare',mode:'平行线',base:[[242,128],[598,264]],point:[413,73]},
  {kind:'setSquare',mode:'两垂线',base:[[400,50],[400,290]]},
  {kind:'setSquare',mode:'同距',base:[[130,70],[670,70]],point:[400,268]},
  {kind:'setSquare',mode:'两平行线',base:[[180,170],[620,170]]}
];
for(const t of cases){
  const valid=setSquareTool.safeParse(t);
  assert.ok(valid.success,JSON.stringify(t));
  const g=squareModel(t),leg=traceLeg(t.mode);
  const expected=squareResult(t.mode);
  const rows=g.examples.map(at=>({at,leg}));
  const raw=squareInk(0,rows);
  assert.deepEqual(readSquare(raw),{value:0,rows});
  assert.equal(setLineMark(t.mode,raw),expected);
  assert.equal(setLineMark(t.mode,squareInk(0,[])),undefined);
  assert.notEqual(setLineMark(t.mode,squareInk(0,rows.map(r=>({...r,leg:5-leg})))),expected);
  assert.equal(setSquareProblem(t,[{kind:'setLine',label:'作图',mode:t.mode}],squareDemo(t),[[expected]]),undefined);
  for(let n=g.low;n<=g.high;n++){
    const [a,b]=g.segment(n,leg);
    assert.equal(g.position(g.location(n)),n);
    if(t.mode==='最短')assert.equal(Math.abs(between(a,b)-g.h)<.00001,n===0);
    if(t.mode==='同距')assert.ok(Math.abs(between(a,b)-g.h)<1e-7);
    if(t.mode==='垂线'||t.mode==='平行线'){
      const u=t.mode==='垂线'?g.v:g.u,len=between(a,b);
      assert.ok(Math.abs(Math.abs(u[0]*(b[0]-a[0])+u[1]*(b[1]-a[1]))-len)<1e-6);
      assert.equal(setLineMark(t.mode,squareInk(n,[{at:n,leg}]))===expected,n===0);
    }
  }
}
assert.equal(setLineMark('两垂线',squareInk(0,[{at:8,leg:3},{at:8,leg:3}])),'两次落笔重合');
assert.equal(setLineMark('两平行线',squareInk(0,[{at:0,leg:2},{at:8,leg:2}])),'和原线重合');
assert.equal(readSquare([[[1,1]]]),undefined);
assert.equal(readSquare([[[401,1]],[[404,8]]]),undefined);
assert.equal(setSquareTool.safeParse({...cases[0],point:undefined}).success,false);
console.log('直线内外的点、斜放三角尺、选择尺边和比较距离通过');
