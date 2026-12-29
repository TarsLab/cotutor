/** 两个验算式可以对调次序，但不能把同一算式算两次或把结果填串。用百分位整数逐个重算所有接受的式子。 */
import assert from 'node:assert/strict';
import {checkWork} from '../src/schema/legacy-math/double-check.ts';
import {doubleCheckProblem,doubleCheckTool} from '../src/schema/legacy-math/double-check-source.ts';
const cases=['419+387','2.84+3.76','16.32−7.95','100−74.5','80×64','105×28','884÷26','1435÷35'];
for(const [i,s]of cases.entries()){
  const [a,sign,b]=s.split(/([+−×÷])/);
  const t=doubleCheckTool.parse({kind:'doubleCheck',a,sign,b});
  const {result,ways,demo,attempts}=checkWork(t);
  assert.equal(result,['806','6.6','8.37','25.5','5120','2940','34','41'][i]);
  assert.equal(ways.length,['+','×'].includes(sign)?6:2);
  for(const [v,p,x,q,y]of ways){
    assert.notEqual(p,q);
    for(const [expr,value]of [[p,x],[q,y]]){
      const [m,op,n]=expr.replace('□',v).split(/([＋−×÷])/);
      const u=Math.round(+m*100),r=Math.round(+n*100);
      assert.equal(op==='＋'?u+r:op==='−'?u-r:op==='×'?u*r/100:u/r*100,Math.round(+value*100));
    }
  }
  const blanks=ways[0].map((label,j)=>j%2?{kind:'choice' as const,label,choices:attempts.map(r=>r[0])}:
    {kind:'decimalKeys' as const,mode:'等值' as const,label});
  const keys=ways[0].map((_,j)=>ways.map(row=>row[j]));
  assert.equal(doubleCheckProblem(t,blanks,demo,keys,true),undefined);
  assert.ok(doubleCheckProblem(t,blanks,demo,keys,false));
  keys[3][0]=keys[1][0];
  assert.ok(doubleCheckProblem(t,blanks,demo,keys,true));
}
for(const b of ['0','12','3.5','7','012'])assert.equal(doubleCheckTool.safeParse({kind:'doubleCheck',a:'12',b,sign:'÷'}).success,false);
