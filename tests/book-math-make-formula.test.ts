/** 拼式验收覆盖同值不同解、未完成重开、顺序敏感的图形代入和分母为零。 */
import assert from 'node:assert/strict';
import {formulaInk,formulaKeysMark,formulaMatches,formulaSample,type MakeFormula} from '../src/schema/book-math-make-formula.ts';
import {makeFormulaTool,makeFormulaProblem} from '../src/schema/book-math-make-formula-source.ts';
import {gradeMathBlank} from '../src/runtime/journal/book-math-lesson-grade.ts';
import type {MathLessonPlan} from '../src/schema/book-activity.ts';

const game=makeFormulaTool.parse({kind:'makeFormula',cards:'6234',target:24});
const product=makeFormulaTool.parse({kind:'makeFormula',cards:'△□▲■',ops:'−+×'});
const diff=makeFormulaTool.parse({...product,ops:'×÷−'});
function check(t:MakeFormula,yes:string[],no:string[]){
  const sample=formulaSample(t)!,blanks=[{kind:'formulaKeys' as const,label:'拼式',cards:t.cards}],keys=[[sample.line]];
  const plan={groups:[['式']],fields:[[0]],parts:[{tool:t,blanks}]} as MathLessonPlan;
  assert.equal(makeFormulaProblem(t,blanks,[sample.line+'＝'+(t.target??'◇')],keys),undefined);
  assert.ok(makeFormulaProblem(t,blanks,['不是这个算式'],keys));
  for(const s of [sample.line,...yes,...no]){
    const read=formulaKeysMark(t,formulaInk(t,s));
    assert.equal(read,s);
    assert.equal(formulaMatches(t,s),!no.includes(s),s);
    assert.equal(gradeMathBlank(plan,'式',read,JSON.stringify(keys[0])),no.includes(s)?'retry':'correct',s);
  }
  assert.equal(formulaKeysMark(t,[[[11,5]]]),undefined);
  assert.equal(formulaKeysMark(t,[[[1,4]]]),undefined);
}
check(game,['6×3+2+4','(6×2)+(4×3)','4+6×3+2'],
 ['4×6','6×4+3−3','24+6−3×2','6×(3+2+4','6÷(4−2−2)','6+2+3+4','6×2+','(6)(4)+3−2','6×2+3×4)']);
check(product,['(▲+■)×(△−□)','(△−□)×(■+▲)'],['△−□×▲+■','(□−△)×(▲+■)','(△−□)×▲+■']);
check(diff,['□×△−(▲÷■)','(△×□)−▲÷■'],['▲÷■−△×□','△×□−■÷▲','△×(□−▲)÷■']);
assert.equal(formulaMatches({cards:'1234',target:24},'4÷(1÷(2×3))'),true);
assert.equal(formulaMatches({cards:'1234',target:24},'4÷(3−2−1)'),false);
for(const cards of ['6233','62340','623','△□▲■'])assert.equal(makeFormulaTool.safeParse({...game,cards}).success,false);
console.log('原式回读、图形代入与算二十四的不同解法通过');
