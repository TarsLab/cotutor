/**
 * 合成题验证制稿、版本选择和家庭批改。图上允许两条等长路线，编号保留首零，长数超出安全整数范围。
 * 带涂色和竖式的行只增加排版，必须能继续读取单视图旧题。
 */
import assert from 'node:assert/strict';
import { withBookActivities } from '../src/memory/textbook-activities.ts';
import { practiceSummary, squareRule } from '../src/runtime/journal/book-grade-rules.ts';
import { checkGuideRelease } from '../src/runtime/journal/book-guide-check.ts';
import { gradeMathRow } from '../src/runtime/journal/legacy-math/grade.ts';
import { mathLessonPlan } from '../src/schema/book-activity.ts';
import { AnswerCheckSchema, AnswerSchema, answerMinimum, packAnswerMinimum } from '../src/schema/book-answer.ts';
import { mathPart, mathLessonKeys } from '../src/schema/book-lesson-material.ts';
import { networkDemo } from '../src/schema/legacy-math/network-source.ts';
import { linkInk, markedLinks, type Links } from '../src/schema/legacy-math/network.ts';
import { fractionDemo, type FractionTool } from '../src/schema/legacy-math/fraction.ts';
import { longDigits } from '../src/schema/legacy-math/calculator.ts';
import { serialInk, serialRead } from '../src/schema/legacy-math/code.ts';
import type { ZonePage } from '../src/schema/index.ts';
import { compile, sha256, source, stage, zone } from './_book-teaching-tool.ts';

const instrument = { id: 'observe', api: 2, slot: 'main', stateVersion: 1, params: {}, modes: ['guide'] };
const graph: Links = { kind:'links', rule:'path', label:'连路线',
  dots:[{x:80,y:120,name:'甲'},{x:400,y:70,name:'乙'},{x:400,y:240,name:'丙'},{x:720,y:120,name:'丁'}],
  roads:[[0,1,50],[1,3,60],[0,2,40],[2,3,70]] };
const fraction: FractionTool = {kind:'fraction', mode:'read', view:'strip', top:2, bottom:3, asks:['top','bottom']};
const fractionFields = ['分子', '分母'].map(label => ({kind:'digits',label}));
const code = {kind:'code', bands:[{name:'小组',places:2,value:3},{name:'序号',places:2,value:7}]};
const product = {kind:'productPattern', a:999999999, b:999999999};
const exact = '999999998000000001';
const examples = {
  network: {tool:{kind:'network'}, fields:[graph,{kind:'digits',label:'距离'}], op:'networkValues',
    values:[['AB,BD','AC,CD'],['110']], demo:networkDemo(graph)},
  pairs: {tool:fraction, fields:fractionFields, op:'pairValues', values:[['2'],['3']], demo:fractionDemo(fraction)},
  calculator: {tool:product, fields:[{kind:'longDigits',label:'积'}], op:'calculatorValues', values:[[exact]], demo:exact},
  numbers: {tool:code, fields:[{kind:'serial',label:'编号',places:4}], op:'numberValues', values:[['0307']], demo:'03 07'},
};

function sample(kind: keyof typeof examples) {
  const { tool, fields, op, values, demo } = examples[kind];
  const codec = kind === 'network' ? 'links@2' : kind + '@1';
  const slots = fields.map(({kind:entry, label}, i) => ({name:'s' + i, codec, entry, label}));
  const bind = slots.map(s => s.name);
  const view = {kind, layout:tool.kind, bind, ...(kind === 'pairs' && {stacks:[bind]}),
    ...(kind === 'calculator' && {mode:'验算'})};
  const answer = {version:1, slots, views:[view]};
  const part = structuredClone({tool, blanks:fields, instrument, answer, prompt:'试一试', lines:1,
    ...(kind === 'calculator' && {calculator:'验算'})});
  const check = structuredClone({version:1, rules:[{op, bind, values}]});
  const q = structuredClone(source), s = structuredClone(stage), cells = fields.map((_,i) => '格' + (i+1));
  Object.assign(q.activity.parts[1],part);
  Object.assign(q.activity, {answerChecks:[null,check,null],groups:[cells],fields:[[],fields.map((_,i) => i),[]]});
  Reflect.deleteProperty(q.activity, 'keys');
  Object.assign(q.explanation.follow.entries[1].frames[2], {demo:[demo]});
  const entry = s.questions[0].entries[1];
  Object.assign(entry.picture, {tool:part.tool, instrument:part.instrument, ...(kind === 'network' && {graph})});
  entry.beats[2].revealed = cells.map(c => '7.' + c);
  return { q, s, part, check };
}

for (const kind of ['network','pairs','numbers','calculator'] as const) {
  const {q,s,part,check} = sample(kind), {slots,views} = part.answer, rule = check.rules[0];
  const parsed = mathPart.parse(part), verified = AnswerCheckSchema.parse(check);
  assert.deepEqual(mathLessonKeys({parts:[parsed],answerChecks:[verified],groups:[],printed:[]}),rule.values);
  for (const conflict of [{coupled:true},{form:['□']},{instrument:undefined},
    {instrument:{...instrument,modes:['guide','paper']}},{calculator:'计算'}])
    assert.ok(!mathPart.safeParse({...part,...conflict}).success);
  assert.ok(!AnswerSchema.safeParse({...part.answer,views:[{...views[0],values:rule.values}]}).success);
  assert.ok(!AnswerSchema.safeParse({...part.answer,slots:[...slots,slots[0]]}).success);
  for (const first of [[], ['?'], Array(33).fill('0')])
    assert.ok(!AnswerCheckSchema.safeParse({...check,rules:[{...rule,values:[first,...rule.values.slice(1)]}]}).success);
  const compiled = compile(q,s);
  assert.equal(checkGuideRelease(compiled),'0.6.31');
  assert.throws(() => checkGuideRelease(compiled,'0.6.30'),/低估/);
  for (const packs of [[compiled,compile()],[compile(),compiled]]) assert.equal(packAnswerMinimum(packs),'0.6.31');
  const pages = compiled.content.pages as ZonePage[], summary = practiceSummary(pages,sha256);
  assert.doesNotMatch(JSON.stringify(summary),/"answerChecks"|"keys"|"teacher"|"networkValues"|"numberValues"|"pairValues"|"calculatorValues"|"0307"|"AB,BD"|"999999998000000001"/);
  await withBookActivities(summary.activities,async () => {
    const grading = squareRule(pages[0],zone)!, plan = mathLessonPlan(zone)!, ids = [...grading.answers.keys()];
    const grade = (text: string | undefined, i = 0) => gradeMathRow(plan,[ids[i]],[text],grading.answers);
    assert.equal(grade('?').verdict,'unclear');
    if (kind === 'network') {
      assert.equal(markedLinks(graph,linkInk([[1,3],[1,0]])),undefined);
      assert.equal(grade(markedLinks(graph,linkInk([[0,1],[1,3]]))).verdict,'correct');
      assert.equal(grade(markedLinks(graph,linkInk([[0,2],[2,3]]))).verdict,'correct');
      assert.equal(grade(markedLinks(graph,linkInk([[0,2]]))).verdict,'retry');
      assert.equal(markedLinks(graph,linkInk([[0,3]])),undefined);
      assert.equal(grade('110',1).verdict,'correct');
    } else if (kind === 'pairs') {
      assert.equal(grade('2').verdict,'correct');
      assert.deepEqual(grade('2',1),{verdict:'retry',corrections:[ids[1]]});
    } else if (kind === 'numbers') {
      assert.equal(grade(serialRead(4,serialInk([...'0307']))).verdict,'correct');
      assert.equal(serialRead(4,serialInk([...'307'])),undefined);
      assert.equal(grade('307').verdict,'retry');
    } else {
      assert.equal(grade(longDigits(serialInk([...exact]))).verdict,'correct');
      assert.equal(grade(String(Number(exact))).verdict,'retry');
    }
  });
  function reject(change: (x: ReturnType<typeof sample>) => void) {
    const x = sample(kind);
    change(x);
    assert.throws(() => compile(x.q,x.s));
  }
  reject(x => { x.check.rules[0].op = kind === 'numbers' ? 'pairValues' : 'numberValues'; });
  reject(x => { x.check.rules[0].bind[0] = 'other'; });
  reject(x => { x.part.answer.slots[0].label = '另一格'; });
  reject(x => { x.check.rules[0].values[0][0] = '0'; });
  if (kind === 'network') {
    reject(x => { x.check.rules[0].values[0].pop(); });
    reject(x => { x.check.rules[0].values[1].push('100'); });
    for (const edges of ['AA','AB,AB','AB,BD,DF','AC,BD']) reject(x => { x.check.rules[0].values[0][0] = edges; });
  }
}

const shape = {tool:{...fraction,asks:['shade','top','bottom']}, instrument, prompt:'涂一涂', lines:1,
  blanks:[{kind:'shade',label:'涂色',shape:'strip',count:3},...fractionFields]};
const column = {tool:{kind:'longProduct',a:312,b:13,mode:'column',paper:'work'},instrument,prompt:'算一算',lines:1,
  blanks:[{kind:'digits',label:'积'}],calculator:'验算'};
for (const [part,kind,min,extra] of [
  [shape,'shapes','0.6.24',{kind:'pairs',layout:'fraction',bind:['a','b','c'],stacks:[['b','c']]}],
  [column,'columns','0.6.22',{kind:'calculator',mode:'验算',bind:[]}],
] as const) {
  const slots = part.blanks.map(({kind:entry,label},i) => ({entry,label,name:'abc'[i],codec:kind+'@1'}));
  const view = {kind,layout:part.tool.kind,bind:slots.map(s=>s.name)};
  const answer = {version:1, slots, views:[view]};
  assert.equal(answerMinimum(mathPart.parse({...part,answer}).answer!),min);
  const withExtra = (v: object) => ({...part,answer:{...answer,views:[view,v]}});
  assert.equal(answerMinimum(mathPart.parse(withExtra(extra)).answer!),'0.6.31');
  assert.ok(!mathPart.safeParse({...withExtra(extra),calculator:'计算'}).success);
  assert.ok(!mathPart.safeParse(withExtra({...extra,bind:['a']})).success);
  if (kind === 'shapes') {
    for (const stacks of [[],[['a','b']],[['c','b']],[['b','c'],['b','c']]])
      assert.ok(!mathPart.safeParse(withExtra({...extra,stacks})).success);
    assert.ok(!mathPart.safeParse({...withExtra(extra),tool:{...shape.tool,asks:['shade','free','bottom']}}).success);
  } else assert.ok(!mathPart.safeParse({...withExtra(extra),calculator:undefined}).success);
}
