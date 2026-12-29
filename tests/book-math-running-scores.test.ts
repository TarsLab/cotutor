/** 每轮最高分与累计第一名可能不同。分别核对两个次序，并用只差百分之一分与并列的样例检查边界。 */
import assert from 'node:assert/strict';
import {scoreWork} from '../src/schema/legacy-math/running-scores.ts';
import {runningScoresTool,runningScoresProblem} from '../src/schema/legacy-math/running-scores-source.ts';
import {mathDrawing} from '../src/schema/legacy-math/model.ts';
const names=['甲','乙','丙'],kind='runningScores';
const lists=[['10.05','1.21','9'],['6.5','4.75','5'],['5.03','4','12.25']];
for(let i=1;i<=3;i++){
  const t=runningScoresTool.parse({kind,names,scores:lists.map(s=>s.slice(0,i))});
  const w=scoreWork(t);
  if(i===2){
    assert.equal(w.single,'乙、丙、甲');assert.equal(w.total,'甲、乙、丙');
    assert.deepEqual(w.amounts,['11.26','11.25','9.03']);
  }
  if(i===3)assert.equal(w.total,'丙、甲、乙');
  const blanks=w.keys.map((_,j)=>j===0||j===4?{kind:'rankCards' as const,names,label:'排名'}:
    {kind:'decimalKeys' as const,mode:'等值' as const,label:'总分'});
  const keys=w.keys.map(s=>[s]);
  assert.equal(runningScoresProblem(t,blanks,w.demo,keys),undefined);
  assert.ok(runningScoresProblem(t,blanks,w.demo,keys.map(()=>['0'])));
  assert.equal(mathDrawing({tool:t,prompt:'计分',blanks,lines:w.demo.length}).frames.length,i===1?2:6);
}
for(const scores of [[['1'],['1'],['3']],[['0.1','0.2'],['0.3','0'],['1','1']],[['1'],['2'],['3','4']],[]])
  assert.ok(!runningScoresTool.safeParse({kind,names,scores}).success);
console.log('按单轮与累计分开排序及并列检查通过');
