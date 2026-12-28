/** 实物名称不固定，测量数据重算，底可交换，高不许为零。 */
import assert from 'node:assert/strict';
import {trapMismatch,trapExample} from '../src/schema/book-math-measure-trap.ts';
import {gradeMathRow} from '../src/runtime/journal/book-math-lesson-grade.ts';
import type {MathLessonPlan} from '../src/schema/book-activity.ts';
assert.deepEqual(trapMismatch(trapExample),[]);
assert.deepEqual(trapMismatch(['灯罩','7.5','4.5','3.0','18.00']),[]);
assert.deepEqual(trapMismatch(['卡纸','2.35','8','2.4','12.42']),[]);
assert.deepEqual(trapMismatch(['卡纸','2.35','8','2.4','18']),[4]);
assert.deepEqual(trapMismatch(['卡纸','2.35','8','0.00','18']),[3]);
assert.deepEqual(trapMismatch(['台面','9','9.0','3','27']),[1,2]);
assert.equal(trapMismatch(['?','2','4','1','3']),undefined);
const group=['物','上','下','高','面'];
const plan={groups:[group],parts:[{tool:{kind:'measureTrap'},blanks:group.map((label,i)=>i?
  {kind:'decimalKeys',mode:'等值',label}:{kind:'text',label})}],fields:[[0,1,2,3,4]]} as MathLessonPlan;
const run=(a:string[])=>gradeMathRow(plan,group,a,new Map());
assert.equal(run(['纸袋','10','2','3.1','18.6']).verdict,'correct');
assert.deepEqual(run(['纸袋','10','2','3.1','18']).corrections,['面']);
assert.equal(run(['纸袋','10','2','?','18']).verdict,'unclear');
