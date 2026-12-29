/** 每十分之一都检查点位与比较，防止把长度比和差额混用。 */
import assert from 'node:assert/strict';
import { rateStripTool,rateStripProblem } from '../src/schema/legacy-math/rate-strip-source.ts';
import { rateWork,rateExtent,rateTicks } from '../src/schema/legacy-math/rate-strip.ts';
for(let i=1;i<=30;i++){
  const t=rateStripTool.parse({kind:'rateStrip',mode:'比较',base:'3.9',factor:String(i/10)});
  const b={kind:'choice' as const,label:'比较',choices:['＞','＜','＝']};
  const w=rateWork(t),sign=i<10?'＜':i===10?'＝':'＞';
  assert.equal(w.sign,sign);
  assert.equal(w.value,String(i*39/100));
  assert.equal(rateTicks(t),i);
  assert.ok(rateExtent(t)>=Math.max(i,10));
  assert.equal(rateStripProblem(t,[b],w.demo,[[sign]]),undefined);
  assert.ok(rateStripProblem(t,[b],w.demo,[[sign==='＞'?'＜':'＞']]));
  for(const mode of ['产量','彩带'] as const){
    const u={...t,mode},field={kind:'decimalKeys' as const,mode:'等值' as const,suffix:mode==='产量'?'千克':'元',label:'积'};
    assert.equal(rateStripProblem(u,[field],rateWork(u).demo,[[w.value]]),undefined);
    assert.equal(!rateStripProblem(u,[field],w.demo,[[w.value]]),i===10);
  }
}
for(const change of [{base:'0.0'},{factor:'0'},{factor:'1.01'},{base:'0.00'},{factor:'3.1'}])
  assert.ok(!rateStripTool.safeParse({kind:'rateStrip',mode:'比较',base:'3.9',factor:'0.8',...change}).success);
console.log('一份量、彩带价格和积的大小比较通过');
