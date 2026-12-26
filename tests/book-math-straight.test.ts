/** 从有名点作图，检验反画线段、反向射线、边界、命名及残笔。 */
import assert from 'node:assert/strict';
import { mathDrawing, mathMark } from '../src/schema/book-math-lesson.ts';
import { straightProblem, straightTool } from '../src/schema/book-math-straight-source.ts';
import { beyond, lineDemo, lineTypes, traceAnswers, traceInk, type Straight, type Trace } from '../src/schema/book-math-straight.ts';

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
console.log('命名、延伸、线段反画、射线方向与误触残笔通过');
