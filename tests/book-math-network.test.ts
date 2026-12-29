/** 用同长岔路、绕远路和反向配对检查描路线、连线和搭配。点选次序不改变连线的含义。 */
import assert from 'node:assert/strict';
import { mathDrawing, mathMark } from '../src/schema/legacy-math/model.ts';
import { linkProblem, networkDemo } from '../src/schema/legacy-math/network-source.ts';
import { linkWidth, diagramRoutes, shortestRoutes, joinDots, edgeKey, linkInk, readLinks, networkSteps, type Links, type Edge } from '../src/schema/legacy-math/network.ts';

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
const decimals:Links={...match,split:5,equalDecimals:true,dots:points(10).map((p,i)=>({...p,
  name:['2.70','31.0100','72.060','0.0050','4.40','4.400','0.005','2.07','31.01','72.60'][i]}))};
const equalKey='BI,DG,EF';
assert.equal(linkProblem(decimals,[equalKey]),undefined);
assert.equal(mathMark(decimals,linkInk([[6,3],[4,5],[8,1]])),equalKey);
for(const wrong of ['AH,BI,CJ,DG,EF','BI,CJ,DG,EF','BI,DG','BI,EF'])assert.ok(linkProblem(decimals,[wrong]));
assert.ok(linkProblem({...decimals,equalDecimals:undefined},[equalKey]));
assert.ok(linkProblem({...decimals,unique:undefined},[equalKey]));
for(const name of ['2..7','31.010'])assert.ok(linkProblem({...decimals,dots:decimals.dots.map((d,i)=>i?d:{...d,name})},[equalKey]));
const longMatch:Links={...match,split:2,dots:[
  {name:'一千三百零九万零三十四',x:172,y:60},{name:'一千三百九十万九千',x:172,y:195},
  {name:'13909000',x:675,y:60},{name:'13090034',x:675,y:195}]};
assert.equal(linkProblem(longMatch,['AD,BC']),undefined);
assert.ok(linkWidth(longMatch,0)>250);
assert.equal(mathMark(longMatch,linkInk([[2,1],[3,0]])),'AD,BC');
for(const x of [35,495]) assert.match(linkProblem({...longMatch,
  dots:longMatch.dots.map((p,i)=>i===0?{...p,x}:p)},['AD,BC'])!,/空间/);
// 先往右的路有两处分岔。走两段斜线最近，横竖的两种走法同样远。
const school:Links={kind:'links',label:'上学',rule:'path',map:'任意',
  dots:[[151,42],[305,42],[305,132],[485,132],[485,192],[605,192],[151,279],[605,279]]
    .map(([x,y],i)=>({x,y,name:'家甲乙丙丁戊己校'[i]})),
  segments:[[0,1],[1,2],[2,3],[1,3],[3,4],[4,5],[3,5],[5,7],[0,6],[6,7]]};
const names=(g:Links)=>diagramRoutes(g).map(r=>edgeKey(r.edges));
assert.equal(names(school).length,5);
const far:Links={...school,map:'最远'},near:Links={...school,map:'最近'};
assert.deepEqual(names(far),['AB,BC,CD,DE,EF,FH','AG,GH']);
assert.deepEqual(names(near),['AB,BD,DF,FH']);
assert.equal(networkDemo(near),'家→甲→丙→戊→校');
assert.equal(linkProblem(school,names(school)),undefined);
assert.equal(linkProblem(far,names(far)),undefined);
assert.ok(linkProblem(far,[names(far)[0]]));
assert.ok(linkProblem({...far,roads:[[0,6,3]]},names(far)));
assert.ok(linkProblem({...far,segments:undefined},names(far)));
assert.ok(linkProblem({...far,map:undefined},names(far)));
assert.ok(linkProblem({...far,segments:[...far.segments!,[1,0]]},names(far)));
for(const path of diagramRoutes(school)){
  const marks=linkInk(path.edges);
  assert.equal(mathMark(school,marks),edgeKey(path.edges));
  assert.ok(path.edges.every(([a,b])=>b!==0&&a!==7));
}
assert.equal(mathMark(school,linkInk([[0,1],[1,2],[2,3],[3,1]])),undefined);
console.log('描路线、等长远路、连线、两两搭配和配对通过');

const six: Links = { ...match, split: 6, dots: [
  '56×39','123×14','65×84','212×45','332×26','26×47','1722','5460','1222','9540','2184','8632'
].map((name,i) => ({name,x:75+i%6*130,y:i<6?64:274})) };
const pairs: Edge[] = [4,0,1,3,5,2].map((j,i) => [i,j+6]);
const answer = edgeKey(pairs);
assert.equal(linkProblem(six, [answer]), undefined);
assert.equal(mathMark(six, linkInk(pairs.map<Edge>(([a,b])=>[b,a]).reverse())), answer);
assert.equal(joinDots(six,pairs,11,2).length, 5);
assert.ok(linkProblem(six, [answer.replace('L','M')]));
assert.ok(linkProblem({...six,rule:'pairs'}, [answer]));
assert.ok(linkProblem({...six,dots:six.dots.map((p,i)=>i? p : {...p,x:99})}, [answer]));
for (const [i,d] of six.dots.entries()) assert.ok(linkWidth(six,i)<=116 && linkWidth(six,i)>=17*d.name.length);

const boxNames=['蓝蓝红蓝红红','黄黄黄黄黄黄','蓝蓝蓝蓝蓝蓝','蓝红黄蓝红黄','一定摸到黄球','可能摸到黄球','可能摸到红球','不可能摸到红球',
  '一定摸到蓝球','可能摸到蓝球','不可能摸到蓝球','不可能摸到黄球'];
const boxes:Links={kind:'links',label:'摸球连线',rule:'boxes',split:4,
  dots:boxNames.map((name,i)=>({name,x:[400,108,692][Math.floor(i/4)],y:44+i%4*84}))};
const related:Edge[]=[[0,6],[0,9],[0,11],[1,4],[1,7],[1,10],[2,7],[2,8],[2,11],[3,5],[3,6],[3,9]];
assert.deepEqual(networkSteps(boxes).flat(),related);
assert.equal(linkProblem(boxes,[edgeKey(related)]),undefined);
assert.equal(networkDemo(boxes),'3+3+3+3=12');
assert.ok(linkProblem(boxes,[edgeKey(related.slice(1))]));
assert.ok(linkProblem({...boxes,split:5},[edgeKey(related)]));
const reversed=related.map(([i,j]):Edge=>[j,i]).reverse();
assert.equal(mathMark(boxes,linkInk(reversed)),edgeKey(related));
assert.equal(joinDots(boxes,related,6,3).length,11);
assert.equal(joinDots(boxes,related,0,1).length,12);
assert.equal(joinDots(boxes,related,1,5).length,13);
assert.equal(mathMark(boxes,linkInk([[0,5],[5,0]])),undefined);
