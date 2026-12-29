/** 箭头题每次接着上一步走，分别扩大则每次回到原数。两端已知时不限制只向右或只移动三位。 */
import assert from 'node:assert/strict';
import {moveBetween,dotLane,shiftedWork} from '../src/schema/legacy-math/decimal-shift.ts';
import {decimalShiftProblem,decimalShiftTool} from '../src/schema/legacy-math/decimal-shift-source.ts';
import {mathDrawing,type MathBlank} from '../src/schema/legacy-math/model.ts';
import {shiftDecimal} from '../src/schema/legacy-math/metric.ts';
for(const [value,moves,chain,row] of [['4.35',[1,-2,3],true,['43.5','0.435','435']],
  ['0.08',[2,-1,1],true,['8','0.8','8']],['0.67',[3,-2,-1],true,['670','6.7','0.67']],
  ['0.07',[1,2,3],undefined,['0.7','7','70']],['3.2',[-1,-2,-3],undefined,['0.32','0.032','0.0032']],
  ['500',[-1,-2,-3],undefined,['50','5','0.5']]] as const){
  const t=decimalShiftTool.parse({kind:'decimalShift',value,moves,chain});
  const {answers,demo}=shiftedWork(t);
  assert.deepEqual(answers,row);
  const blanks:MathBlank[]=answers.map(()=>({kind:'decimalKeys',label:'结果',mode:'等值'}));
  assert.equal(decimalShiftProblem(t,blanks,demo,row.map(v=>[v])),undefined);
  assert.ok(decimalShiftProblem(t,blanks,demo,row.map(()=>['0'])));
  assert.equal(mathDrawing({tool:t,blanks,prompt:'移动',lines:3}).frames.length,8);
}
for(const value of ['0.03','7.29','0.372','0.009','42','506','0.001','4999','5.00']){
  for(let move=-4;move<=4;move++){
    const {start,digits}=dotLane(value,move),to=start+move;
    assert.ok(to>=1&&to<=digits.length);
    const shifted=shiftDecimal(value,move);
    assert.equal(Number(digits.slice(0,to)+'.'+digits.slice(to)),Number(shifted));
    assert.equal(moveBetween(value,shifted),move||undefined);
  }
}
const t={kind:'decimalShift',value:'42',target:'0.042',asks:['分子','分母']};
assert.deepEqual(shiftedWork(decimalShiftTool.parse(t)).answers,['1','1000']);
for(const now of [{target:'0.04'},{asks:['倍数']},{moves:[1]},{chain:true},{target:'42'}])
  assert.equal(decimalShiftTool.safeParse({...t,...now}).success,false);
console.log('沿箭头接算、分别移位与从两数倒推过关');
