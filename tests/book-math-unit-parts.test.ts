/** 分母按整米计。零刻度不算一份，超过十毫米后仍用三位小数，不得当成新的一米。 */
import assert from 'node:assert/strict';
import {partWork} from '../src/schema/legacy-math/unit-parts.ts';
import {unitPartsProblem,unitPartsTool} from '../src/schema/legacy-math/unit-parts-source.ts';
import {mathDrawing,type MathBlank} from '../src/schema/legacy-math/model.ts';
for(const [view,parts,amount,v] of [['米尺',10,7,'0.7'],['米尺',100,4,'0.04'],['米尺',1000,13,'0.013'],
  ['米尺',1000,6,'0.006'],['线段',10,6,'0.6'],['十条',10,7,'0.7'],['百格',100,32,'0.32']] as const){
  const t=unitPartsTool.parse({kind:'unitParts',view,parts,amount,asks:['份数','分数','小数']});
  const {line,decimal,x}=partWork(t);
  assert.equal(decimal,v);
  assert.equal(x(0),85);
  const blanks:MathBlank[]=[{kind:'digits',label:'格数'},{kind:'fraction',label:'分数'},{kind:'decimalKeys',label:'小数',mode:'原样'}];
  const keys=[[String(amount)],[amount+'/'+parts],[v]];
  assert.equal(unitPartsProblem(t,blanks,[line],keys),undefined);
  assert.ok(unitPartsProblem(t,blanks,[line],[keys[0],[amount+'/10'],['0']]));
  assert.equal(mathDrawing({tool:t,blanks,lines:1,prompt:'填一填'}).frames.length,5+Number(view==='米尺'&&parts>10));
}
console.log('从米尺到千分之一和百格分数过关');
