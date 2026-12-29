/** 六种前后段都可走，每次独立验证总长。最短路线必须同时选对两段，和不由图上曲线长短决定。 */
import assert from 'node:assert/strict';
import {routeWork,routeCurve} from '../src/schema/legacy-math/ride-routes.ts';
import {rideRoutesTool,rideRoutesProblem} from '../src/schema/legacy-math/ride-routes-source.ts';
import {mathDrawing} from '../src/schema/legacy-math/model.ts';
import type {MathLessonPlan} from '../src/schema/book-activity.ts';
import {gradeMathRow,gradeMathBlank} from '../src/runtime/journal/legacy-math/grade.ts';
const base={kind:'rideRoutes',first:['1.80','1.55'],second:['2.76','2.30','2.65']};
for(const shortest of [true,undefined]){
  const tool=rideRoutesTool.parse({...base,shortest}),w=routeWork(tool);
  assert.deepEqual(w.all.map(r=>r.total),['4.56','4.1','4.45','4.31','3.85','4.2']);
  assert.deepEqual(w.best.keys,['1.55','2.30','3.85']);
  const blanks=[{kind:'choice' as const,choices:tool.first,label:'前段'},
    {kind:'choice' as const,choices:tool.second,label:'后段'},{kind:'decimalKeys' as const,mode:'等值' as const,suffix:'千米',label:'全程'}];
  const keys=blanks.map((_,i)=>w.rows.map(v=>v.keys[i]));
  assert.equal(rideRoutesProblem(tool,blanks,w.demo,keys,!shortest),undefined);
  assert.ok(rideRoutesProblem(tool,blanks,w.demo,keys,!!shortest));
  const group=['路一','路二','长度'];
  const plan={groups:[group],parts:[{tool,blanks,coupled:!shortest}],fields:[[0,1,2]]} as MathLessonPlan;
  const map=new Map(group.map((v,i)=>[v,JSON.stringify(keys[i])]));
  for(const {i,j,a,b,total} of w.all){
    assert.deepEqual(routeCurve(0,i).end,routeCurve(1,j).start);
    for(const v of w.all){
      const answers=[a,b,v.total];
      const correct=shortest?group.every((s,i)=>gradeMathBlank(plan,s,answers[i],map.get(s)!)==='correct'):
        gradeMathRow(plan,group,answers,map).verdict==='correct';
      assert.equal(correct,(!shortest||total==='3.85')&&total===v.total);
    }
  }
  assert.equal(mathDrawing({tool,blanks,prompt:'描线',lines:1}).frames.length,4);
}
assert.ok(!rideRoutesTool.safeParse({...base,first:['1.8','1.80']}).success);
console.log('六种骑行路线与总长、最短路线及交叉搭配校验通过');
