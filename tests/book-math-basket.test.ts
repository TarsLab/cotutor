/** 逐份、整箱、混买、不可重复和恰好用完预算。未选试算及半途暂停的份数不参与核对。 */
import assert from 'node:assert/strict';
import {basketInk,baskets,basketPrice,basketCode,basketMark,readBaskets,basketDemo,type Basket} from '../src/schema/legacy-math/basket.ts';
import {basketProblem} from '../src/schema/legacy-math/basket-source.ts';
import {mathDrawing} from '../src/schema/legacy-math/model.ts';

const items=(cost:number[],sizes?:number[])=>cost.map((price,i)=>({name:'商品'+i,price,size:sizes?.[i]??1}));
const books:Basket={kind:'basket',unit:'本',need:3,limit:100,distinct:true,items:items([34,21,49,26])};
const meals:Basket={kind:'basket',unit:'份',need:3,limit:60,items:items([21,18])};
const milk:Basket={kind:'basket',unit:'盒',need:20,items:items([24,16,5],[8,4,1])};
for (const [t,sums,count] of [[books,[81,96],4],[meals,[54,57,60],4],[milk,[64],12]] as const) {
  const n=t.items.length, {rows,fits,groups}=baskets(t);
  assert.equal(rows.length,count);
  assert.deepEqual(fits.map(s=>basketPrice(t,s)).sort((a,b)=>a-b),sums);
  const blanks=[{kind:'baskets' as const,label:'选择',columns:n}], code=basketCode(fits);
  assert.equal(basketProblem(t,blanks,basketDemo(t),[[code]]),undefined);
  assert.ok(basketProblem(t,blanks,basketDemo(t),[['A']]));
  assert.equal(mathDrawing({tool:t,blanks,prompt:'选',lines:fits.length}).frames.length,groups.length+3);
  const state={draft:rows[0].map((_,i)=>i===0?1:0),rows:rows.map(counts=>({counts,chosen:fits.includes(counts)})).reverse()};
  const ink=basketInk(state);
  assert.deepEqual(readBaskets(n,ink),state);
  assert.equal(basketMark(n,ink),code);
  assert.equal(basketMark(n,[ink[0]]),undefined);
  assert.equal(readBaskets(n,[...ink,ink[1]]),undefined);
  assert.equal(readBaskets(n,[[[1,2]]]),undefined);
}
assert.deepEqual(baskets(milk).fits,[[2,1,0]]);
assert.deepEqual(baskets({...meals,limit:59}).fits,[[1,2],[0,3]]);
console.log('四选三、三份套餐、十二种牛奶买法和预算相等通过');
