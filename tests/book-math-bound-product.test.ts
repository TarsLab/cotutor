/** 估大、估小、刚好等于界限、只改动一个数及多种估法。独立按实际值检验方向和情境结论。 */
import assert from 'node:assert/strict';
import {boundsFor,type BoundProduct} from '../src/schema/legacy-math/bound-product.ts';
import {boundProductProblem} from '../src/schema/legacy-math/bound-product-source.ts';
import {mathDrawing,type MathBlank} from '../src/schema/legacy-math/model.ts';

const cases:[number,number,number,BoundProduct['scene'],number][]=[
 [108,18,2600,'买东西',2200],[130,18,2600,'买东西',2600],[208,18,2600,'买东西',3600],
 [48,19,1026,'乘车',1000],[293,18,6000,'运货',6000],[105,30,3000,'录入',3000],
 [192,38,8000,'买东西',8000],[108,52,5000,'买东西',5000]
];
for(const [a,b,limit,scene,v] of cases) {
  const t:BoundProduct={kind:'boundProduct',a,b,limit,scene};
  const {keys,options,routes,unit}=boundsFor(t);
  assert.equal(routes[0].v,v);
  const blanks:MathBlank[]=options.map(choices=>choices.length?{kind:'choice',label:'选',choices}:{kind:'digits',label:'估得',suffix:unit});
  assert.equal(boundProductProblem(t,blanks,routes[0].demo,keys,routes.length>1),undefined);
  assert.ok(boundProductProblem(t,blanks,routes[0].demo,keys,routes.length<=1));
  assert.equal(mathDrawing({tool:t,blanks,prompt:'估一估',lines:3}).frames.length,5);
}
let count=0;
for(let a=11;a<=99;a++) for(let b=10;b<52;b++) for(const ratio of [.8,.9,1,1.1,1.2]) {
  const limit=Math.round(a*b*ratio);
  const {routes}=boundsFor({kind:'boundProduct',a,b,limit,scene:'买东西'});
  if(limit===a*b) assert.equal(routes.length,0);
  for(const {x,y,v,high,answer} of routes) {
    assert.equal(v,x*y);
    assert.ok(x!==a||y!==b);
    assert.ok(high?a*b<v&&v<=limit:a*b>v&&v>=limit);
    assert.equal(answer,a*b<limit?'钱够':'钱不够');
    count++;
  }
}
console.log(count,'种有依据的估法通过');
