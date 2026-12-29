/** 不只验角度和。取连续平面内的点，逐一查所属拼片，兼顾斜移、一般三角形与不同形状的四边形。 */
import assert from 'node:assert/strict';
import {tileForms,testTiles,tileAnswers} from '../src/schema/legacy-math/tile-probe.ts';
import {pointPlace} from '../src/schema/legacy-math/lattice-area.ts';
import {tileProbeProblem} from '../src/schema/legacy-math/tile-probe-source.ts';
for(const name of tileForms){
  const t={kind:'tileProbe' as const,name},a=tileAnswers(t);
  const blanks=a.keys.map(v=>/^\d+$/.test(v)?{kind:'digits' as const,label:'数'}:
    {kind:'choice' as const,label:'选',choices:[v,'另一种']});
  assert.ok(!tileProbeProblem(t,blanks,a.demo,a.keys.map(s=>[s])));
  assert.ok(tileProbeProblem(t,blanks,a.demo,a.keys.map(()=>['180'])));
  for(const skew of [-1,-.3,0,.5,1]){
    const tiles=testTiles(name,skew),around=tiles.filter(p=>p.vertex>=0);
    if(name==='圆'){
      const center=tiles.map(p=>p.ps[0]);
      assert.ok(center.every(([x,y],i)=>center.slice(i+1).every(([u,v])=>Math.hypot(u-x,v-y)>.999999)));
      continue;
    }
    if(name==='正五边形'){
      assert.ok(around.every(p=>Math.abs(p.angle-108)<1e-8));
      assert.equal(pointPlace(around[3].ps,[.12,.03]),'内部');
      assert.equal(pointPlace(around[0].ps,[.12,.03]),'内部');
      continue;
    }
    assert.equal(around.length,Number(a.keys[0]));
    assert.ok(Math.abs(around.reduce((n,p)=>n+p.angle,0)-360)<1e-8);
    if(name==='三角形')assert.deepEqual(around.map(p=>p.vertex).sort(),[0,0,1,1,2,2]);
    if(name.endsWith('四边形')||name==='梯形')assert.deepEqual(around.map(p=>p.vertex).sort(),[0,1,2,3]);
    for(let i=-8;i<9;i++)for(let j=-8;j<9;j++){
      const hits=tiles.filter(p=>pointPlace(p.ps,[i*.2071+.0075,j*.1913+.0184])==='内部');
      assert.equal(hits.length,1,[name,skew,i,j].join('/'));
    }
  }
}
