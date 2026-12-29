/** 按分核账，交叉核对月末余额。覆盖按键的小数点、整数借位、重复等号、清空及从上次结果接算。 */
import assert from 'node:assert/strict';
import {cashPress,cashWork,cashSum,columns} from '../src/schema/legacy-math/cash-book.ts';
import {cashBookProblem,cashBookTool} from '../src/schema/legacy-math/cash-book-source.ts';

const press=(s:string,keys:string)=>[...keys].reduce(cashPress,s);
const entries=[88400,-7500,-520,-14580,-13670,-13280,-11530,-13200];
const source={kind:'cashBook',opening:3200,entries};
const blanks=columns.map(label=>({kind:'decimalKeys' as const,mode:'原样' as const,label}));
let display='32';
for(const [i,amount] of [91600,84100,83580,69000,55330,42050,30520,17320,88400,74280,17320].entries()){
  const t=cashBookTool.parse({...source,ask:i<8?i:['收入','支出','结存'][i-8]});
  const {digits,demo}=cashWork(t);
  assert.equal(digits.join(''),String(amount));
  const keys=digits.map(s=>[s]);
  assert.equal(cashBookProblem(t,blanks,demo,keys),undefined);
  assert.ok(cashBookProblem(t,blanks,demo,[['0'],...keys.slice(1)]));
  if(i<8){
    display=press(display,(entries[i]<0?'−':'＋')+String(Math.abs(entries[i])/100)+'＝');
    assert.equal(display.split('＝')[1].replace('.',''),digits.join(''));
  }
}
assert.equal(cashSum('32＋884−742.8'),'173.20');
assert.equal(cashSum('75＋5.20＋145.8＋136.7＋132.80＋115.3＋132'),'742.80');
assert.equal(cashSum('0.10＋0.2'),'0.30');
assert.equal(cashSum('43.543'),undefined);
assert.equal(press('','0.1−.23＝＝＋1＝'),'−0.13＋1＝0.87');
assert.equal(press('','01..703＋＋4＝'),'1.70＋4＝5.70');
assert.equal(cashPress(display,'退格'),'305.20−132');
assert.equal(cashPress(display,'清空'),'');
assert.equal(cashPress(display,'0'),'0');
for(const ask of [-1,8,2.2,'支'])assert.equal(cashBookTool.safeParse({...source,ask}).success,false);
assert.ok(!cashBookTool.safeParse({...source,entries:[-7500,88400],ask:1}).success);
