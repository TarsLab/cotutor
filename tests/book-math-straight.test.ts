/** 从有名点作图，检验反画线段、反向射线、边界、命名及残笔。 */
import assert from 'node:assert/strict';
import { mathDrawing, mathMark } from '../src/schema/legacy-math/model.ts';
import { straightProblem, straightTool } from '../src/schema/legacy-math/straight-source.ts';
import { beyond, rightAt, lineDemo, lineTypes, traceAnswers, traceInk, type Straight, type Trace } from '../src/schema/legacy-math/straight.ts';

const fixture:Straight={kind:'straight',mode:'射线',through:'DA',letters:'ABCD',points:[[344,98],[461,150],[481,218],[324,245]]};
const field:Trace={kind:'trace',label:'画线',letters:'ABCD'};
for(const [i,mode] of lineTypes.entries()){
  for (const a of fixture.letters) for(const b of fixture.letters){
    if (a===b) continue;
    const t={...fixture,mode,through:a+b};
    assert.deepEqual(straightTool.parse(t),t);
    const keys=traceAnswers(t);
    assert.equal(straightProblem(t,[field],[lineDemo(t)],[keys]),undefined);
    assert.ok(straightProblem(t,[field],[lineDemo(t)],[[...keys,'直线DD']]));
    assert.equal(keys.includes(mode+b+a),mode!=='射线');
    const path=mathDrawing({tool:t,blanks:[field],prompt:'画线',lines:1});
    assert.equal(path.frames.length,4+i);
    const from=t.letters.indexOf(a),to=t.letters.indexOf(b);
    const [x,y]=t.points[from], [u,v]=t.points[to], [p,q]=beyond([x,y],[u,v]);
    assert.ok(Math.abs((x-u)*(y-q)-(y-v)*(x-p))<1e-6);
    assert.ok((p-u)*(u-x)+(q-v)*(v-y)>0);
    assert.ok([p-35,p-765,q-35,q-305].some(f=>Math.abs(f)<1e-7));
    const original=traceInk(mode,[from,to]);
    assert.equal(mathMark(field,original),mode+a+b);
  }
}
for(const ink of [[],[[[1,31]]],[[[1,31],[1,31]]],[[[3,31],[4,32]]],[[[3,32],[5,32]]],[[[1,3],[2,3]]],[[[1.1,31],[2,31]]]] as [number,number][][][])
  assert.equal(mathMark(field,ink),undefined);
for(const patch of [{through:'AA'},{through:'EA'},{letters:'AABD'},{points:fixture.points.slice(1)}])
  assert.ok(straightProblem({...fixture,...patch},[],[lineDemo(fixture)],[]));
assert.ok(straightProblem(fixture,[field],[lineDemo(fixture)],[['射线AD']]));
// 斜边的一头添一个直角。向下竖直画则两处交点一共多出三个直角。
const quad:Straight={kind:'straight',mode:'直线',letters:'ABCDEFG',through:{right:3},
  points:[[190,90],[358,90],[614,250],[485,250],[358,250],[258,250],[190,250]]};
const trace:Trace={...field,letters:quad.letters};
const good=traceAnswers(quad);
assert.deepEqual(straightTool.parse(quad),quad);
assert.deepEqual(good,['直线BF','直线FB']);
assert.equal(straightProblem(quad,[trace],[lineDemo(quad)],[good]),undefined);
assert.equal(rightAt(quad).length,2);
for (const [pair,count] of [['BF',3],['FB',3],['AB',2],['BE',5],['CF',2],['EG',2]] as const)
  assert.equal(rightAt(quad,pair).length,count);
assert.deepEqual(traceAnswers({...quad,points:quad.points.map(([x,y])=>[800-x,y])}),good);
assert.deepEqual(traceAnswers({...quad,points:quad.points.slice().reverse()}),good);
assert.ok(straightProblem(quad,[trace],[lineDemo(quad)],[['直线BE','直线EB']]));
assert.ok(straightProblem({...quad,through:{right:2}},[trace],[lineDemo(quad)],[good]));
assert.ok(straightProblem({...quad,through:{right:10}},[trace],[lineDemo(quad)],[good]));
assert.ok(straightProblem({...quad,points:quad.points.map((p,i)=>i===3?[470,210]:p)},[trace],[lineDemo(quad)],[good]));
assert.equal(mathDrawing({tool:quad,blanks:[trace],prompt:'添一条直线',lines:1}).frames.length,6);
console.log('命名、延伸、线段反画、射线方向与误触残笔通过');
