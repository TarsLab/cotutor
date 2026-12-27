/** 金额跨过整百恰好一次和两次的边界必须按分比较，换一组商品不能保留原来的优惠和总价。 */
import assert from 'node:assert/strict';
import {slipWork} from '../src/schema/book-math-shopping-slip.ts';
import {shoppingSlipProblem,shoppingSlipTool} from '../src/schema/book-math-shopping-slip-source.ts';
import {mathDrawing} from '../src/schema/book-math-lesson.ts';
const offer={every:100,off:20},kind='shoppingSlip';
const items=(xs:string[])=>xs.map((price,i)=>({name:'甲乙丙丁'[i],price}));
const names=['甲','乙','丙','丁'];
for(const [price,want] of [['49.99',0],['50.00',1],['149.99',1],['150.00',2],['251.27',3]] as const){
  const w=slipWork({items:items(['50',price]),offer}).sample;
  assert.equal(w.times,want);
}
for(const f of [{items:items(['149','52']),offer},{items:items(['69.80','52','149','78.99']),offer,pair:true},
  {items:items(['4.75','0.95','2.05']),cash:10},{items:items(['39.50','12.70','20.05','10.30']),cash:100}]){
  const t=shoppingSlipTool.parse({kind,...f}),w=slipWork(t);
  const keys=w.sample.keys.map((_,i)=>w.rows.map(r=>r.keys[i]));
  const blanks=keys.map((_,i)=>t.pair&&!i?{kind:'choice' as const,many:true as const,choices:names,label:'挑两件'}:
    t.offer&&i===1+Number(!!t.pair)?{kind:'digits' as const,label:'几次'}:
    {kind:'decimalKeys' as const,mode:'等值' as const,label:'金额'});
  if(t.pair)assert.equal(keys[0].length,6);
  if(t.offer)assert.equal(w.rows.find(r=>r.total==='201.00')!.due,'161.00');
  else assert.equal(w.sample.change,t.cash===10?225:1745);
  assert.equal(shoppingSlipProblem(t,blanks,w.demo,keys,!!t.pair),undefined);
  assert.ok(shoppingSlipProblem(t,blanks,w.demo,[['0'],...keys.slice(1)],!!t.pair));
  assert.equal(mathDrawing({tool:t,prompt:'结账',blanks,lines:w.demo.length}).frames.length,w.sample.indices.length+2+Number(!!t.offer));
}
for(const extra of [{cash:1},{cash:10,offer},{offer,pair:true},{offer:{every:10,off:50}},{}])
  assert.ok(!shoppingSlipTool.safeParse({kind,items:items(['2','3']),...extra}).success);
console.log('每满减免、六种搭配、小票金额和找零通过');
