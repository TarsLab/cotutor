/** 每行同时核验“有时”和“总是”，防止把等边单列后从等腰删除，或把三边相等计入“只有两条”。 */
import assert from 'node:assert/strict';
import {caseWork,triangleRows,triangleColumns} from '../src/schema/legacy-math/triangle-cases.ts';
import {triangleCasesProblem} from '../src/schema/legacy-math/triangle-cases-source.ts';
const lookup=(s:string[])=>s.map(x=>triangleColumns.indexOf(x)+1).join('');
for(const [i,row] of triangleRows.entries()){
  const t={kind:'triangleCases' as const,row};
  const w=caseWork(t);
  assert.equal(w.examples.length,[4,1,3,2,2][i]);
  assert.equal(lookup(w.possible),['12345','15','125','234','24'][i]);
  assert.equal(lookup(w.certain),['','15','5','34','4'][i]);
  for(const e of w.examples){
    assert.ok(e.answers.includes(row));
    assert.ok(e.flags[3]!==e.flags[4]);
    assert.ok(!(e.flags[0]&&e.flags[1]));
  }
  const blanks=[{kind:'choice' as const,many:true as const,choices:triangleColumns,label:row}];
  assert.equal(triangleCasesProblem(t,blanks,w.demo,[[w.possible.join('、')]]),undefined);
  assert.ok(triangleCasesProblem(t,blanks,w.demo,[['一个角是直角']]));
}
