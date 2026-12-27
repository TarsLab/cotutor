/** 整行写格的自评表必须跟回忆卡同序。不能以自评为名在题图代填，也不能成为交卷格。 */
import assert from 'node:assert/strict';
import { activityProblems, GuideActivitySchema } from '../src/schema/book-activity-source.ts';
import { nestedCells, pageCellNames, printedCells } from '../src/schema/book-reasoning.ts';
import type { Zone } from '../src/schema/zones.ts';

const notes=['表格1','表格2'];
const a={layout:'relations',model:{kind:'reflection',title:'发现',opening:'回想前几天',
  rows:[{label:'同伴',thought:'说给同伴听',y:768},{label:'发现',thought:'我发现什么',y:810}]},
  groups:[],notes,fields:[[],[],[]],sequence:[0],heading:'自己记录',badge:'评'};
const plan=GuideActivitySchema.parse(a);
assert.ok(!GuideActivitySchema.safeParse({...a,notes:['表格1']}).success);
assert.ok(nestedCells(plan));
assert.deepEqual(pageCellNames(plan),notes);
assert.deepEqual(printedCells(plan),[]);
const noTable=GuideActivitySchema.parse({...a,notes:undefined});
assert.ok(!nestedCells(noTable));
assert.deepEqual(pageCellNames(noTable),[]);
const method='回顾',parts=['回想','同伴','发现'].map(hit=>({hit,focus:hit,facts:[hit],needs:'回想',difficulty:'举例',
  misconception:'照抄',evidence:'能举出自己的例子',approaches:[{name:method,method,when:'犹豫',check:'有例子',hint:'想一想',stop:'举出例子'}]}));
const q={kind:'problem',children:[{kind:'table',regions:notes.map((id,i)=>({id,label:id,kind:'write',cell:'table',
  box:[650,750+40*i,870,785+40*i]}))}],teacher:{activity:plan,teaching:{intent:'自己回想',parts},prep:[{method}]},
  explanation:{methods:[{id:method,steps:parts.map(({hit})=>({say:hit,hit}))}]}} as unknown as Zone;
assert.deepEqual(activityProblems(q),[]);
const crossed=structuredClone(q);
crossed.teacher!.activity=GuideActivitySchema.parse({...a,notes:[...notes].reverse()});
assert.ok(activityProblems(crossed).some(s=>s.includes('对齐')));
const filled=structuredClone(q);
filled.explanation!.methods[0].steps[1].write=[{at:notes[0],text:'3'}];
assert.ok(activityProblems(filled).some(s=>s.includes('代填')));
console.log('自评整行原格、回忆卡对齐、代填隔离通过');
