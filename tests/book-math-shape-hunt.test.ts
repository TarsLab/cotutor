/** 边上经过字母可不停。闭合方向、起点和多个图形之间的顺序不影响识别，重复圈不能顶替漏掉的。 */
import assert from 'node:assert/strict';
import {shapeSolutions,huntDemo,sides,maps,shapeLoopsMark,traceInk,loopName,tracedLoops,type ShapeHunt,type ShapeLoops} from '../src/schema/legacy-math/shape-hunt.ts';
import {shapeHuntTool,shapeHuntProblem} from '../src/schema/legacy-math/shape-hunt-source.ts';
const test=(map:ShapeHunt['map'],shape:ShapeHunt['shape'],words:string)=>{
  const t=shapeHuntTool.parse({kind:'shapeHunt',map,shape}),rows=words.split(' ');
  assert.deepEqual(shapeSolutions(t),rows);
  const b:ShapeLoops={kind:'shapeLoops',size:maps[map].ps.length,corners:sides(t),label:'描边'};
  const f={kind:'digits' as const,label:'个数'},answers=[[rows.join('、')],[String(rows.length)]];
  assert.equal(shapeHuntProblem(t,[b,f],huntDemo(t),answers),undefined);
  assert.ok(shapeHuntProblem(t,[b,f],huntDemo(t),[answers[0],['0']]));
  for(const s of rows)for(let i=0;i<s.length;i++){
    const r=s.slice(i)+s.slice(0,i),other=[...r].reverse().join('');
    assert.equal(loopName(other),s);assert.equal(loopName(r),s);
    assert.equal(tracedLoops(b,traceInk([r,other])),undefined);
  }
  const moved=rows.map(s=>[...s].reverse().join('')).reverse();
  assert.equal(shapeLoopsMark(b,traceInk(moved)),answers[0][0]);
  assert.equal(shapeLoopsMark(b,traceInk(moved,'A')),undefined);
  assert.equal(tracedLoops(b,[[[1,0],[1,0]]]),undefined);
  assert.equal(tracedLoops(b,[[[b.size+1,0]]]),undefined);
};
test('两平行线','梯形','ABED ACFD BCFE');
test('两方格','三角形','ABF AFG CDE');
test('两方格','长方形','ABFG ACEG BCEF');
test('两方格','梯形','ACDG ACEF BCDF');
test('两方格','平行四边形','ABFG ACDF ACEG BCEF');
test('斜线网','平行四边形','ABGH BCGH BDFH CDFG DEFG');
test('斜线网','梯形','ACGH ADFH ADGH AEFH BDFG BDGH BEFG BEFH CEFG');
assert.ok(!shapeHuntTool.safeParse({kind:'shapeHunt',map:'斜线网',shape:'正方形'}).success);
console.log('完整线网、长边跨点、重复绕行和遗漏通过');
