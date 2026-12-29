/** 验证按数字串读数。几种写法数值相等时，读出来的位数仍应与图上相同。 */
import assert from 'node:assert/strict';
import { nameValue,decimalVoices,nameColumns,type DecimalName } from '../src/schema/legacy-math/decimal-name.ts';
import { decimalNameProblem,decimalNameTool } from '../src/schema/legacy-math/decimal-name-source.ts';
import { mathDrawing } from '../src/schema/legacy-math/model.ts';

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
for(const bad of ['01.1','0.10000','.5','1.','12','-1.5'])assert.equal(decimalNameTool.safeParse(make(bad)).success,false);
console.log('读数和算筹示例，逐个验证一万个两位小数的顺序与数位');
for(const [number,word] of [
  ['0.058','零点零五八'],['340.09','三百四十点零九'],['0.100','零点一零零'],
  ['8848.86','八千八百四十八点八六'],['40075.70','四万零七十五点七零'],['99999.0001','九万九千九百九十九点零零零一'],
]){
  const t=decimalNameTool.parse({kind:'decimalName',value:word,write:true});
  assert.equal(nameValue(t),number);
  assert.equal(decimalVoices(number).join(''),word);
  const cell={kind:'decimalKeys' as const,label:'写数',mode:'原样' as const};
  assert.equal(decimalNameProblem(t,[cell],[[number]],[number]),undefined);
  assert.ok(decimalNameProblem(t,[cell],[[number+'0']],[number]));
  const r=decimalNameTool.parse(make(number));
  assert.equal(decimalNameProblem(r,[{...cell,mode:'读法'}],[[word]],[word]),undefined);
  assert.ok(nameColumns(number).every(c=>c.x>=46&&c.x<=754&&c.width>47));
}
for(const value of ['零点','零点十分','点零二','三点二点六','12.5','十万点零','零点零一一二三'])
  assert.equal(decimalNameTool.safeParse({kind:'decimalName',value,write:true}).success,false);
