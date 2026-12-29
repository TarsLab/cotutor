/** 检查换底后三个积不变、延长线上的高和逆向求邻边的单位。 */
import assert from 'node:assert/strict';
import {basePlan,baseWork,baseShapes,type BaseHeights} from '../src/schema/legacy-math/base-heights.ts';
import {baseHeightsTool,baseHeightsProblem} from '../src/schema/legacy-math/base-heights-source.ts';
const t:BaseHeights={kind:'baseHeights',name:'平行四边形',high:'18',other:'22.5',half:'270'};
for(const name of baseShapes){
  const shape:BaseHeights=name===t.name?t:{kind:'baseHeights',name};
  assert.ok(baseHeightsTool.safeParse(shape).success);
  const {ps,heights}=basePlan(shape);
  const gap=(a:number[],b:number[])=>Math.hypot(a[0]-b[0],a[1]-b[1]);
  for(const {i,j,k,foot} of heights){
    const area=gap(ps[i],ps[j])*gap(ps[k],foot);
    assert.ok(Math.abs(area-(name===t.name?540:32))<1e-8);
  }
  if(name==='钝角三角形')assert.equal(heights.filter(p=>p.ratio>1||p.ratio<0).length,2);
}
const a=baseWork(t)!;
assert.deepEqual(a.keys,['30','24','108']);
const boxes=a.keys.map(()=>({kind:'decimalKeys' as const,label:'边长',mode:'等值' as const,suffix:'米'}));
assert.ok(!baseHeightsProblem(t,boxes,a.demo,a.keys.map(k=>[k])));
assert.ok(baseHeightsProblem(t,boxes,a.demo,[['24'],['30'],['108']]));
for(const changes of [{half:'100'},{other:'0'},{other:'17'},{name:'直角三角形'},{high:undefined}])
  assert.ok(!baseHeightsTool.safeParse({...t,...changes}).success);
