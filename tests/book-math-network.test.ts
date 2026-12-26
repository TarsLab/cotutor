/** 用同长岔路、绕远路和反向配对检查描路线、连线和搭配。点选次序不改变连线的含义。 */
import assert from 'node:assert/strict';
import { mathDrawing, mathMark } from '../src/schema/book-math-lesson.ts';
import { linkProblem, networkDemo } from '../src/schema/book-math-network-source.ts';
import { shortestRoutes, joinDots, edgeKey, linkInk, readLinks, networkSteps, type Links, type Edge } from '../src/schema/book-math-network.ts';

const points = (n:number) => Array.from({length:n},(_,i)=>({name:String(i+1),x:90+i%5*147,y:65+180*Math.floor(i/5)}));
const roads:Links = {kind:'links',rule:'path',label:'从左向右走',dots:points(4),
  roads:[[0,1,400],[1,3,500],[0,2,300],[2,3,600],[1,2,120]]};
const key = ['AB,BD','AC,CD'];
assert.deepEqual(shortestRoutes(roads).map(r=>edgeKey(r.edges)),key);
assert.equal(networkDemo(roads),'400+500=900（米）');
assert.equal(linkProblem(roads,key),undefined);
assert.ok(linkProblem(roads,[key[1]]),'保留同样近的另一条路');
assert.ok(linkProblem({...roads,roads:[[1,3,5]]},key),'走不到终点');
assert.ok(linkProblem({...roads,roads:[...roads.roads!,[1,0,400]]},key));
assert.ok(linkProblem({...roads,roads:[...roads.roads!,[2,2,7]]},key));
assert.ok(linkProblem({...roads,roads:[[0,8,1]]},key));
const a: Edge[] = [[0,2],[2,3]];
assert.equal(mathMark(roads,linkInk(a)),key[1]);
assert.deepEqual(joinDots(roads,a,3,2),[[0,2]]);
assert.deepEqual(joinDots(roads,a,3,1),a,'到了终点不再增加绕路');
assert.equal(mathMark(roads,linkInk([[0,2],[2,1],[1,3]])),'AC,BC,BD');
assert.equal(mathMark(roads,linkInk([[0,2],[1,3]])),undefined,'不相连');
assert.equal(mathMark(roads,linkInk([[0,3]])),undefined,'没有直接连到终点的路');
assert.equal(mathMark(roads,linkInk([[0,1],[1,2],[2,0]])),undefined,'绕圈');
assert.equal(mathMark(roads,linkInk([[2,3],[0,2]])),undefined,'起点不对');
assert.equal(readLinks(roads,[[[1,0],[2,0]]]),undefined);
assert.equal(readLinks(roads,[[[1,4],[2,4],[4,4]]]),undefined);
assert.equal(readLinks(roads,[[[1,4],[2.5,4]]]),undefined);
assert.equal(mathMark(roads,[]),undefined);
const plan = mathDrawing({tool:{kind:'network'},prompt:'走最短的一条路',lines:1,blanks:[roads]});
assert.deepEqual(plan.frames.map(f=>f.action?.gesture),['swipe','swipe',undefined]);
for (let n=2;n<=6;n++) {
  const g:Links = {kind:'links',rule:'pairs',dots:points(n),label:'每两点之间连一条线'};
  const lines = networkSteps(g).flat(), answer = edgeKey(lines);
  assert.equal(lines.length,n*(n-1)/2);
  const reversed = lines.reverse().map(([a,b]):Edge=>[b,a]);
  assert.equal(mathMark(g,linkInk(reversed)),answer);
  assert.equal(linkProblem(g,[answer]),undefined);
  assert.equal(mathMark(g,linkInk([...lines,lines[0]])),undefined);
  assert.equal(joinDots(g,lines,lines[0][1],lines[0][0]).length,lines.length-1);
}
const shirts:Links = {kind:'links',rule:'cross',label:'一件上衣配一件下装',dots:points(5),split:2};
assert.equal(networkDemo(shirts),'3+3=6');
const digits:Links = {...shirts,split:3,distinct:true,dots:points(6).map((p,i)=>({...p,name:'257'[i%3]}))};
assert.equal(networkDemo(digits),'2+2+2=6');
assert.equal(mathMark(digits,linkInk([[1,4]])),undefined);
const match:Links = {...shirts,rule:'match',unique:true};
assert.equal(linkProblem(match,['AD,BE']),undefined);
assert.ok(linkProblem(match,['AD,BD']));
assert.ok(linkProblem(match,['BE,AD']));
assert.ok(linkProblem(match,['AD']));
assert.deepEqual(joinDots(match,[[0,3],[1,4]],4,0),[[0,4]]);
assert.equal(linkProblem({...match,unique:undefined},['AD,BD']),undefined);
console.log('描路线、连线、两两搭配和配对通过');
