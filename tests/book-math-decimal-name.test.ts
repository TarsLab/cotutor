/** 验证按数字串读数。几种写法数值相等时，读出来的位数仍应与图上相同。 */
import assert from 'node:assert/strict';
import { decimalVoices,nameColumns,type DecimalName } from '../src/schema/book-math-decimal-name.ts';
import { decimalNameProblem,decimalNameTool } from '../src/schema/book-math-decimal-name-source.ts';
import { mathDrawing } from '../src/schema/book-math-lesson.ts';

const make=(value:string):DecimalName=>({kind:'decimalName',value});
for(const [value,name] of [['3.45','三点四五'],['2.60','二点六零'],['36.6','三十六点六'],['0.03','零点零三'],['10.00','十点零零']]){
  const t=make(value),blank={kind:'choice' as const,choices:[name,'零'],label:'读作'};
  assert.equal(decimalVoices(value).join(''),name);
  assert.equal(decimalNameProblem(t,[blank],[[name]],[name]),undefined);
  assert.ok(decimalNameProblem(t,[blank],[['零']],[name]));
  assert.ok(decimalNameProblem(t,[],[],[value]));
  assert.equal(mathDrawing({tool:t,prompt:'读一读',blanks:[blank],lines:1}).frames.length,3+value.split('.')[1].length);
}
for(let i=0;i<10000;i++){
  const value=(i/100).toFixed(2);
  const cells=nameColumns(value);
  assert.equal(cells.length,4);assert.equal(cells.map(c=>c.digit).join(''),value);
  assert.ok(cells.every(c=>c.x>40&&c.x<760&&c.spoken.length<=3));
}
assert.equal(decimalNameTool.safeParse({...make('3.12'),rods:true}).success,true);
assert.equal(decimalNameTool.safeParse({...make('3.02'),rods:true}).success,false);
for(const bad of ['01.1','0.100','.5','1.','12','-1.5'])assert.equal(decimalNameTool.safeParse(make(bad)).success,false);
console.log('读数和算筹示例，逐个验证一万个两位小数的顺序与数位');
