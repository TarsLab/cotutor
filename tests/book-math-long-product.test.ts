/** 穷举两行竖式的对位与进位，另测预印行、横式空、尝试对齐和验算前已揭的部分。 */
import assert from 'node:assert/strict';
import { byDigit, longProductWork, longProductRevealed, offsets, type LongProduct } from '../src/schema/legacy-math/long-product.ts';
import { longProductProblem, longProductTool } from '../src/schema/legacy-math/long-product-source.ts';
import { mathDrawing, type MathBlank } from '../src/schema/legacy-math/model.ts';
import { mathGroupLimit, mathPart } from '../src/schema/book-lesson-material.ts';

const tool = (a: number, b: number, options: Partial<LongProduct> = {}): LongProduct =>
  ({ kind: 'longProduct', mode: 'column', paper: 'digits', a, b, ...options });
let count = 0;
for (let a = 10; a <= 9999; a++) for (let b = 11; b < 100; b++) {
  if (!(b % 10)) continue;
  const { entries, turns } = longProductWork(tool(a,b));
  const sums = [0,0,0];
  for (const { row, pos, digit, after } of entries) {
    sums[row] += digit * 10 ** pos;
    assert.ok(after <= turns.length && after > 0 && digit >= 0 && digit <= 9);
  }
  assert.equal(sums[0], a * (b % 10));
  assert.equal(sums[1] * 10, a * (b - b % 10));
  assert.equal(sums[0] + 10 * sums[1], sums[2]);
  assert.equal(sums[2], a * b);
  assert.ok(entries.length + 2 <= mathGroupLimit);
  count++;
}
const digit: MathBlank = { kind: 'digits', label: '数' };
const given = tool(37,48,{ given: true, verify: true });
const work = longProductWork(given);
assert.deepEqual(work.entries.filter(e => e.given).map(e=>e.digit), [6,9,2]);
assert.deepEqual(work.fields.map(e=>e.digit), [8,4,1,6,7,7,1]);
const expected = [...work.fields.map(e=>[String(e.digit)]), ['1776']];
const blanks = expected.map(() => digit), demo = ['37×48=1776', '48×37=1776'];
assert.equal(longProductProblem(given, blanks, demo, expected), undefined);
assert.match(longProductProblem(given, blanks, demo, expected.slice().reverse())!, /部分积/);
assert.match(longProductProblem(given, blanks, demo.slice().reverse(), expected)!, /验算/);
const ids = blanks.map((_, i) => '格'+i);
assert.deepEqual(longProductRevealed(given, 2, ids), []);
assert.deepEqual(longProductRevealed(given, 3, ids), ['格0']);
assert.deepEqual(longProductRevealed(given, work.complete-1, ids), ids.slice(0,3));
assert.deepEqual(longProductRevealed(given, work.complete, ids), ids);
const big = tool(999,99,{ paper:'align' });
const choice: MathBlank = { kind:'choice', label:'末位', choices:offsets };
const { fields,turns } = longProductWork(big);
const group = [choice, ...fields.map(() => digit), digit];
const keys = [['十位'], ...fields.map(e => [String(e.digit)]), ['98901']];
assert.equal(longProductProblem(big, group, ['999×99=98901'], keys),undefined);
assert.match(longProductProblem(big, group, ['999×99=98901'], [['个位'], ...keys.slice(1)])!,/对齐/);
const part = { tool: big, prompt:'列竖式', lines:1, blanks:group };
assert.ok(mathPart.safeParse(part).success && byDigit(big));
assert.equal(mathDrawing(part).frames.length, turns.length+1);
const shift = turns.findIndex(t=>t.kind==='shift');
assert.equal(mathDrawing(part).frames[shift].action?.gesture, 'drag');
assert.equal(longProductRevealed(big,shift,ids).includes(ids[0]),false);
assert.equal(longProductRevealed(big,shift+1,ids).includes(ids[0]),true);
assert.equal(longProductWork(tool(106,63)).partials.join(), '318,636');
assert.equal(longProductWork(tool(160,60,{ mode:'short' })).zeros,2);
assert.equal(longProductProblem(tool(15,10,{ mode:'short',paper:'answer' }),[digit],['15×10=150'],[['150']]),undefined);
assert.match(longProductProblem(tool(20,10),[],[],[])!,/末尾零/);
assert.ok(!longProductTool.safeParse(tool(10000,99)).success && !longProductTool.safeParse(tool(10,100)).success);
const wide=tool(7003,78,{paper:'align'});
const six=longProductWork(wide);
assert.equal(six.result,546234);
assert.equal(six.entries.filter(e=>e.row===2).length,6);
const widest=tool(9999,99,{paper:'align'}),full=longProductWork(widest);
const sixBlanks=[choice,...full.fields.map(()=>digit),digit];
const sixKeys=[['十位'],...full.fields.map(e=>[String(e.digit)]),['989901']];
assert.equal(sixBlanks.length,18);
assert.equal(longProductProblem(widest,sixBlanks,['9999×99=989901'],sixKeys),undefined);
assert.ok(mathPart.safeParse({...part,tool:widest,blanks:sixBlanks}).success);
assert.equal(longProductWork(tool(2005,85)).result,170425);
const array = tool(12,13,{ mode:'array',paper:undefined });
assert.deepEqual(mathDrawing({...part, tool:array,blanks:[]}).frames.map(f=>f.action?.gesture),['swipe','tap','tap','swipe',undefined]);
assert.match(longProductProblem({...array,a:21},[],[],[])!,/点阵/);
console.log(count + ' 道两行竖式、预印部分积、错位、验算和点阵拆分通过');
