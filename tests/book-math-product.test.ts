/** 把逐位计算的记录拼回原积。覆盖内部零、末尾零、进位后的零、最高位多一位和已印的尾数。 */
import assert from 'node:assert/strict';
import { mathDrawing, type MathBlank } from '../src/schema/legacy-math/model.ts';
import {
  alignment, byPlace, carryNotes, carryStrokes, mentalParts, productActions, productColumns, productRevealed,
  trailing, type ProductTool,
} from '../src/schema/legacy-math/product.ts';
import { productProblem, productTool } from '../src/schema/legacy-math/product-source.ts';

for (let a = 10; a <= 9999; a++) for (let b = 1; b <= 9; b++) {
  for (const shift of trailing(a) ? [0, trailing(a)] : [0]) {
    const columns = productColumns(a, b, shift);
    let sum = 0;
    for (const [i, { pos, digit, value, carry, written, last, out }] of columns.entries()) {
      assert.equal(carry, columns[i - 1]?.out ?? 0);
      assert.equal(digit * b + carry, value);
      assert.equal(written, byPlace(a * b, pos));
      assert.equal(out, last ? 0 : Math.floor(value / 10));
      sum += (last ? value : written) * 10 ** pos;
    }
    assert.equal(sum, a * b);
  }
}
const follow = (tool: ProductTool) => mathDrawing({ tool, lines: 1, blanks: [], prompt: '试一试' }).frames;
const column: ProductTool = { kind: 'product', mode: 'column', a: 326, b: 8, prefill: 1, paper: 'digits' };
const cells = ['十', '百', '千', '合计'];
assert.deepEqual(productColumns(326, 8).map(c => [c.carry, c.written]), [[0, 8], [4, 0], [2, 6]]);
assert.deepEqual(productActions(column).map(a => a.kind + a.pos), ['multiply1', 'carry1', 'multiply2']);
assert.deepEqual(follow(column).map(f => f.action?.gesture), ['tap', 'drag', 'tap', undefined]);
assert.deepEqual(productRevealed(column, 0, cells), []);
assert.deepEqual(productRevealed(column, 2, cells), ['十']);
const digits: MathBlank = { kind: 'digits', label: '写数' };
const keys = [['0'], ['6'], ['2'], ['2608']];
assert.equal(productProblem(column, cells.map(() => digits), ['326×8=2608'], keys), undefined);
assert.match(productProblem(column, cells.map(() => digits), ['326×8=2608'], keys.slice().reverse())!, /数位/);
assert.match(productProblem(column, cells.map(() => digits), ['326×8=268'], keys)!, /示范/);
assert.match(productProblem({ ...column, prefill: 3 }, [], [], [])!, /预印/);
assert.ok(!productTool.safeParse({ ...column, b: 10 }).success);
const withZero: ProductTool = { kind: 'product', mode: 'column', a: 604, b: 8, paper: 'setup' };
const blanks: MathBlank[] = [{ kind: 'choice', label: '对齐', choices: alignment(604) }, digits];
assert.equal(productProblem(withZero, blanks, ['604×8=4832'], [['个位'], ['4832']]), undefined);
assert.match(productProblem(withZero, blanks, ['604×8=4832'], [['十位'], ['4832']])!, /对齐/);
assert.deepEqual(productColumns(604, 8).map(c => c.written), [2, 3, 8]);
assert.deepEqual(productRevealed(withZero, 0, ['位置', '积']), ['位置']);
const shifted: ProductTool = { ...withZero, mode: 'shift', a: 280, b: 3 };
assert.equal(productProblem(shifted, blanks, ['280×3=840'], [['十位'], ['840']]), undefined);
assert.match(productProblem({ ...withZero, mode: 'shift' }, blanks, [], [])!, /简写/);
assert.deepEqual(productActions(shifted).map(n => n.kind), ['multiply', 'carry', 'multiply', 'append']);
const oral: ProductTool = { kind: 'product', mode: 'mental', a: 300, b: 4, reverse: true };
assert.equal(productProblem(oral, [digits], ['4×300=1200'], [['1200']]), undefined);
assert.deepEqual(mentalParts(oral), [{ pos: 2, digit: 3, value: 300, subtotal: 1200 }]);
assert.deepEqual(mentalParts({ ...oral, a: 21 }).map(x => x.subtotal), [80, 4]);
const blocks: ProductTool = { kind: 'product', mode: 'blocks', a: 16, b: 3 };
assert.deepEqual(follow(blocks).map(f => f.action?.gesture), ['swipe', 'swipe', 'drag', undefined]);
assert.equal(follow({ ...blocks, a: 12 }).length, 3);
assert.match(productProblem({ ...blocks, b: 8 }, [], [], [])!, /小棒/);
const ink = carryStrokes([undefined, 4, 2]);
assert.deepEqual(carryNotes([...ink, [[0, 9]], [[2, 1.5]], [[3, 10]], [[2, 8], [2, 1]]], 3), [undefined, 4, 2]);
console.log('89910 道整数笔算、数位与进位、竖式定位、口算拆分通过');
