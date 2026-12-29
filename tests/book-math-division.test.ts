/** 从手写竖式逐列拼回原数。逐题验算首位不够分、简写、预印数位和求助时已经揭示的格。 */
import assert from 'node:assert/strict';
import { mathDrawing, type MathBlank } from '../src/schema/legacy-math/model.ts';
import { mathGroupLimit, mathPart } from '../src/schema/book-lesson-material.ts';
import { BookPracticePositionSchema } from '../src/schema/book-explanation.ts';
import { divisionLengths, divisionRevealed, divisionWork, type DivisionTool } from '../src/schema/legacy-math/division.ts';
import { divisionProblem, divisionTool } from '../src/schema/legacy-math/division-source.ts';

const board = (a: number, b: number, extra: Partial<DivisionTool> = {}): DivisionTool =>
  ({ kind: 'longDivision', a, b, paper: 'digits', ...extra });
const digit: MathBlank = { kind: 'digits', label: '数位' };
for (let a = 10; a <= 999; a++) for (let b = 1; b <= 9; b++) for (const compact of [true, undefined] as const) {
  const tool = board(a, b, { compact });
  const { digits, turns, entries, row, fields } = divisionWork(tool);
  assert.ok(fields.length + 1 <= mathGroupLimit);
  assert.ok(row <= 7);
  assert.equal(new Set(entries.map(e => e.row * 10 + e.col)).size, entries.length);
  const value = (r: number) => Number(entries.filter(e => e.row === r).map(e => e.digit).join(''));
  const q = value(0), rest = value(row);
  assert.equal(q * b + rest, a);
  assert.ok(rest < b);
  let index = Number(digits[0] < b), left = index ? digits[0] : 0;
  for (const { kind, column } of turns) if (kind === 'divide') {
    const { col, quotient, remainder, prefix, times, skipped } = column;
    assert.equal(col, index++);
    assert.equal(prefix, left * 10 + digits[col]);
    assert.equal(times, quotient * b);
    assert.equal(times + remainder, prefix);
    assert.ok(quotient <= 9 && remainder < b);
    assert.equal(skipped, Boolean(compact && !quotient));
    left = remainder;
  }
  assert.equal(index, digits.length);
  assert.equal(divisionProblem(tool, fields.map((): MathBlank => digit), [a + '÷' + b + '=' + q + (rest ? '……' + rest : '')],
    fields.map(f => [String(f.digit)])), undefined);
}

const paper = (t: DivisionTool) => divisionWork(t).fields.map(f => f.digit).join('');
assert.equal(paper(board(68,2)), '368480');
assert.equal(paper(board(42,3)), '13124120');
assert.equal(paper(board(256,2,{ given: true })), '524168160');
assert.equal(paper(board(804,4,{ compact: true })), '2804140');
assert.equal(paper(board(312,3,{ compact: true })), '131024120');
assert.equal(paper(board(245,8,{ compact: true })), '32450');
assert.equal(paper(board(650,5,{ compact: true })), '151531500');
assert.equal(divisionWork(board(522,3)).fields.length, 13);
const t = board(148,6,{ paper:'predict', verify:true });
const follow = mathDrawing({ tool: t, prompt: '分石榴', lines: 2, blanks: [] });
assert.deepEqual(follow.frames.map(f => f.action?.gesture), ['tap','tap','swipe','drag','tap','swipe','tap',undefined]);
const blanks = [{ kind: 'choice' as const, label: '商是', choices: divisionLengths.slice(0,3) }, digit, digit];
const demo = ['148÷6=24……4','24×6+4=148'], answers = [['两位数'],['24'],['4']];
assert.equal(divisionProblem(t, blanks, demo, answers), undefined);
assert.match(divisionProblem(t, blanks, [demo[0],'24×6=144'], answers)!, /验算/);
assert.match(divisionProblem(t, blanks, demo, [['三位数'],...answers.slice(1)])!, /位数/);
assert.match(divisionProblem(t, blanks, demo, [...answers.slice(0,2),['5']])!, /余数/);
assert.match(divisionProblem(board(518, 2, { given:true }), [], ['518÷2=259'], [])!, /预印/);
const ids = ['位数','商','余数'];
for (const [step, n] of [0,1,1,1,1,2,3,3].entries()) assert.deepEqual(divisionRevealed(t, step, ids), ids.slice(0,n));
const byColumn = board(432,2,{ verify:true });
const names = divisionWork(byColumn).fields.map(f => f.label);
assert.deepEqual(divisionRevealed(byColumn,2,names),['商的百位']);
assert.deepEqual(divisionRevealed(byColumn,4,names),['商的百位','分百时积的百位','落下十位']);
const z = { tool: byColumn, prompt:'填竖式', lines:2, blanks:names.map(() => digit) };
assert.ok(mathPart.safeParse(z).success);
assert.ok(!mathPart.safeParse({ ...z, tool:{ kind:'tiles', items:['试商','验算'] } }).success);
assert.ok(!divisionTool.safeParse(board(98,0)).success);
assert.ok(!divisionTool.safeParse(board(10000,5)).success);
assert.match(divisionProblem(board(8160,4), [], [], [])!, /演算区/);
for (const [a,b] of [[8160,4],[9200,8],[9029,9],[6543,6],[9999,1]]) {
  const tool = board(a,b,{ paper:'work' });
  const { quotient, remainder, turns } = divisionWork(tool);
  const result = a + '÷' + b + '=' + quotient + (remainder ? '……' + remainder : '');
  const verify = [quotient, ...(remainder ? [remainder] : [])].map(n=>[String(n)]);
  assert.equal(divisionProblem(tool,verify.map((): MathBlank=>digit),[result],verify),undefined);
  assert.equal(quotient*b + remainder,a);
  assert.equal(turns.filter(t=>t.kind==='divide').length,String(quotient).length);
  for (const f of mathDrawing({tool,lines:1,prompt:'用竖式算',blanks:[]}).frames) {
    const act = f.action;
    if (!act) continue;
    for (const [x,y] of [act.from,...('to' in act ? [act.to] : [])]) assert.ok(x>0 && x<800 && y>0 && y<340);
  }
}
const position = (step: number) => BookPracticePositionSchema.safeParse({
  base:'课本', key:'练习', revision:'ab'.repeat(8), square:{ cell:'商', phase:'move', step },
}).success;
assert.ok(position(mathDrawing(z).frames.length - 1) && position(63) && !position(64));
console.log('8910 道除法的普通竖式和简写、按位填写、预印首步、验算和分步揭示通过');
