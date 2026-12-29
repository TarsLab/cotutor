/** 乘法谜覆盖书上两题、歧义、缺位、错位、重复揭示以及答卷不提前出现的数字。 */
import assert from 'node:assert/strict';
import { puzzleSlots, puzzleRevealed } from '../src/schema/legacy-math/division-puzzle.ts';
import { solveProduct, type ProductPuzzle } from '../src/schema/legacy-math/product-puzzle.ts';
import { productPuzzleProblem } from '../src/schema/legacy-math/product-puzzle-source.ts';
import { mathDrawing, type MathBlank } from '../src/schema/legacy-math/model.ts';

const a:ProductPuzzle = {kind:'productPuzzle',rows:['··4□','··□6','·□□0','□□5·','3□□□'],
  order:[[0],[2,3],[1],[4,5],[6,7,8]]};
const b:ProductPuzzle = {kind:'productPuzzle',rows:['·□8□','··□5','·□35','□□4·','4□□□'],
  order:[[0],[1],[3],[2],[4,5],[6,7,8]]};
for (const [tool,result] of [[a,'45×76=3420'],[b,'187×25=4675']] as const) {
  const answer = solveProduct(tool)!;
  assert.equal(answer.result,result);
  const slots = puzzleSlots(tool);
  const blanks:MathBlank[] = slots.map(() => ({kind:'digits',label:'方框'}));
  const keys = slots.map(({row,col}) => [answer.grid[row][col]]);
  assert.equal(productPuzzleProblem(tool,blanks,[result],keys),undefined);
  assert.ok(productPuzzleProblem({...tool,order:[...tool.order,[0]]},blanks,[result],keys));
  assert.ok(productPuzzleProblem(tool,blanks,[result],[['10'],...keys.slice(1)]));
  const ids = slots.map((_,i) => String(i));
  assert.deepEqual(puzzleRevealed(tool,1,ids),['0']);
  assert.deepEqual(puzzleRevealed(tool,tool.order.length,ids),ids);
  assert.equal(mathDrawing({tool,blanks,lines:1,prompt:'补全乘法'}).frames.length,tool.order.length+1);
}
for (const rows of [
  ['··4□','··□6','·□□0','□□50','3□□□'],
  ['··□□','··□□','·□□□','□□□·','□□□□'],
  ['··4□','··□6','·□□1','□□5·','3□□□'],
  ['··4□','··□6','·□□0','□□5·','3□□']
]) assert.equal(solveProduct({...a,rows}),undefined);
console.log('乘法竖式谜的唯一解、逐步揭示和逐位核对通过');
