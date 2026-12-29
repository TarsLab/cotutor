/** 逐种测试两边同算与只动一边。作答校验逆运算的选择、非零除数和有限小数解。 */
import assert from 'node:assert/strict';
import {equalPanWork,panState,panActions,type EqualPan} from '../src/schema/legacy-math/equal-pan.ts';
import {equalPanTool,equalPanProblem} from '../src/schema/legacy-math/equal-pan-source.ts';
for(const [op,n,total,v] of [['+','25','37','12'],['−','25','37','62'],['×','6','9','1.5'],['÷','6','9','54']] as const){
  const t:EqualPan={kind:'equalPan',letter:'m',op,n,total},w=equalPanWork(t);
  assert.equal(w.value,v);
  assert.ok(equalPanTool.safeParse(t).success);
  const b=[{kind:'choice' as const,label:'两边同时',choices:[...panActions]},{kind:'decimalKeys' as const,mode:'等值' as const,label:'结果'}];
  assert.equal(equalPanProblem(t,b,w.demo,w.keys.map(k=>[k])),undefined);
  assert.ok(equalPanProblem(t,b,w.demo,[[op],[v]]));
  for(const action of panActions){
    assert.equal(panState(t,action,action).tilt,0);
    assert.notEqual(panState(t,action).tilt,0);
  }
}
const base:EqualPan={kind:'equalPan',n:'5',op:'÷',total:'25'};
assert.equal(equalPanWork(base).demo[1],'(17+8)÷5=25÷5');
assert.equal(equalPanTool.safeParse({...base,n:'0'}).success,false);
assert.equal(equalPanTool.safeParse({...base,n:'3'}).success,false);
assert.equal(equalPanTool.safeParse({...base,letter:'m',op:'×',total:'0'}).success,false);
