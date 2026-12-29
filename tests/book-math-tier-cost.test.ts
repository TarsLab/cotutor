/** 枚举零头、分界和免费一小时的前后，用整段逐次累加独立核对。 */
import assert from 'node:assert/strict';
import { tierWork } from '../src/schema/legacy-math/tier-cost.ts';
import { tierCostProblem,tierCostTool } from '../src/schema/legacy-math/tier-cost-source.ts';
for(const scene of ['里程','停车','用水'] as const)for(const spent of scene==='停车'?[125,199,200,212]:[undefined]){
  for(let i=1;i<=(scene==='用水'?24:100);i++){
    const t=tierCostTool.parse({kind:'tierCost',scene,spent,amount:scene==='用水'?i*10:i});
    const w=tierWork(t);
    const count=scene==='用水'?i:Math.max(0,Math.ceil(i/10)-Number((spent??0)>=200));
    let amount=0;
    for(let n=1;n<=count;n++)amount+=scene==='用水'?(n<=12?25:38):scene==='里程'?(n===1?80:n<=3?0:15):n===1?50:25;
    assert.equal(w.price,amount/10);
    const blanks=w.labels.map((label,j)=>({kind:'decimalKeys' as const,label,suffix:w.units[j],mode:'等值' as const}));
    assert.equal(tierCostProblem(t,blanks,w.demo,w.values.map(v=>[v])),undefined);
    assert.ok(tierCostProblem(t,blanks,w.demo,w.values.map(()=>['99'])));
  }
}
assert.deepEqual(tierWork({kind:'tierCost',scene:'里程',amount:63}).values,['3.3','4','6','14']);
assert.deepEqual(tierWork({kind:'tierCost',scene:'用水',amount:170}).values,['30','5','19','49']);
assert.deepEqual(tierWork({kind:'tierCost',scene:'停车',amount:32,spent:212}).values,['1','2.2','3','10']);
console.log('起步段、超出部分和不足整段收费通过');
