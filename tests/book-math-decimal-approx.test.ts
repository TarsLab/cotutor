/** 以整数字符串核对四舍五入的边界，全体三位小数都直接按原数取舍，末尾零和连续进位都要保留。 */
import assert from 'node:assert/strict';
import {decimalApproxProblem,decimalApproxTool} from '../src/schema/legacy-math/decimal-approx-source.ts';
import {approxWork} from '../src/schema/legacy-math/decimal-approx.ts';
import {mathDrawing} from '../src/schema/legacy-math/model.ts';

for(const [value,places,unit,result,between] of [
  ['1.995',2,undefined,'2.00'],['0.984',1,undefined,'1.0'],['9.956',1,undefined,'10.0'],
  ['5.28',0,undefined,'5',true],['0.905',2,undefined,'0.91'],['6.449',1,undefined,'6.4'],
  ['1443497378',1,'亿','14.4'],['13010000000',undefined,'亿','130.1'],['89921000',undefined,'万','8992.1'],
  ['35990',2,'万','3.60'],['33900',2,'万','3.39'],['999999999999',2,'亿','10000.00']] as const){
  const t=decimalApproxTool.parse({kind:'decimalApprox',value,places,unit,between});
  const w=approxWork(t);
  assert.equal(w.result,result);
  const blanks=w.keys.map((_,i)=>i===w.keys.length-1?
    {kind:'decimalKeys' as const,label:'结果',mode:w.rounded?'原样' as const:'等值' as const}:{kind:'digits' as const,label:'整数'});
  assert.equal(decimalApproxProblem(t,blanks,w.demo,w.keys.map(v=>[v])),undefined);
  assert.ok(decimalApproxProblem(t,blanks,w.demo,w.keys.map(v=>[v+'0'])));
  assert.equal(mathDrawing({tool:t,blanks,prompt:'写一写',lines:w.demo.length}).frames.length,1+Number(!!unit)*2+Number(!!between)+Number(w.rounded)*3);
}
for(let i=0;i<15000;i++)for(const places of [0,1,2]){
  const value=(i/1000).toFixed(3),scale=10**(3-places);
  assert.equal(approxWork({kind:'decimalApprox',value,places}).result,(Math.floor((i+scale/2)/scale)/10**places).toFixed(places));
}
for(const bad of [{value:'1234'},{value:'1.00',between:true,places:0},{value:'1.1',unit:'亿'},{value:'1.2',places:1,between:true}]){
  assert.ok(!decimalApproxTool.safeParse({kind:'decimalApprox',...bad}).success);
}
console.log('相邻整数、改写和指定精度的近似数通过');
