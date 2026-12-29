/** 只给原题能看见的数，检验唯一解、不能补出的竖式、多解、手势顺序和订正依据。 */
import assert from 'node:assert/strict';
import { mathDrawing, type MathBlank } from '../src/schema/legacy-math/model.ts';
import { puzzleRevealed, puzzleSlots, solveDivision, type Puzzle } from '../src/schema/legacy-math/division-puzzle.ts';
import { puzzleProblem, puzzleTool } from '../src/schema/legacy-math/division-puzzle-source.ts';

const a:Puzzle = { kind:'divisionPuzzle', b:6, rows:['□□□','7□8','6··','□□·','□8·','·18','·□□','··0'],
  order:[[0,4],[6,1],[5,3],[2,7,8]] };
const b:Puzzle = { kind:'divisionPuzzle', b:4, rows:['·6□','□□□','□□·','·2□','·□0','··2'],
  order:[[4,5],[1,2],[7,0],[6,3]] };
const keys = (s:string) => [...s].map(v=>[v]);
const blank:MathBlank = {kind:'digits',label:'写数'};
for (const [tool, digits, result] of [[a,'133919118','798÷6=133'],[b,'52622422','262÷4=65……2']] as const) {
  const blanks = [...digits].map(():MathBlank=>blank);
  assert.equal(solveDivision(tool)?.result,result);
  assert.equal(puzzleSlots(tool).length,digits.length);
  assert.equal(puzzleProblem(tool,blanks,[result],keys(digits)),undefined);
  assert.match(puzzleProblem(tool,blanks,[result],keys('0'+digits.slice(1)))!,/数位/);
  assert.match(puzzleProblem(tool,blanks,['0'],keys(digits))!,/示范/);
  assert.match(puzzleProblem({...tool,order:[[0],...tool.order]},blanks,[result],keys(digits))!,/一次/);
  assert.equal(mathDrawing({tool,blanks,prompt:'补数',lines:1}).frames.length,tool.order.length+1);
}
assert.deepEqual(puzzleRevealed(a,1,[...'ABCDEFGHI']),['A','E']);
assert.deepEqual(puzzleRevealed(b,2,[...'ABCDEFGH']),['B','C','E','F']);
assert.equal(solveDivision({...a,rows:a.rows.map(row=>row.replace('6','8'))}),undefined);
assert.equal(solveDivision({...b,rows:b.rows.map(row=>row.replace(/\d/g,'□'))}),undefined);
assert.equal(solveDivision({...b,rows:['□',...b.rows.slice(1)]}),undefined);
assert.ok(!puzzleTool.safeParse({...a,b:0}).success);
console.log('竖式谜只接受唯一解，方框和分步揭示位置通过');
