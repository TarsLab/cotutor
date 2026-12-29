/** 同名同分不能排唯一名次。所有交换过程保留原四张卡，最后的排序与逐位比较一致。 */
import assert from 'node:assert/strict';
import { decimalOrderTool,decimalOrderProblem } from '../src/schema/legacy-math/decimal-order-source.ts';
import { hundredths,firstDifference,orderAfter,orderSign,type DecimalOrder } from '../src/schema/legacy-math/decimal-order.ts';
import { mathDrawing } from '../src/schema/legacy-math/model.ts';

const raw=['0.88','1.20','0.96','1.10'];
const names=['小明','小刚','小强','小林'];
const items=raw.map((value,i)=>({name:names[i],unit:'米' as const,value}));
const t:DecimalOrder={kind:'decimalOrder',mode:'descending',items};
const values=raw.map(()=>({label:'成绩',kind:'expression' as const}));
assert.ok(decimalOrderTool.safeParse(t).success);
const index=orderAfter(t,4);
assert.deepEqual(index,[1,3,2,0]);
assert.equal(decimalOrderProblem(t,values,index.map(i=>[raw[i],String(+raw[i])])),undefined);
assert.ok(decimalOrderProblem(t,values,raw.map(v=>[v])));
const named={...t,mode:'names' as const};
const picks=names.map(()=>({kind:'choice' as const,choices:names,label:'姓名'}));
assert.equal(decimalOrderProblem(named,picks,index.map(i=>[names[i]])),undefined);
assert.ok(decimalOrderProblem(named,picks,names.map(n=>[n])));
assert.ok(!decimalOrderTool.safeParse({...t,items:[items[0],items[0]]}).success);
for(let i=0;i<4;i++)assert.deepEqual(orderAfter(t,i).slice(0,i),index.slice(0,i));
assert.equal(mathDrawing({tool:t,blanks:values,prompt:'排成绩',lines:1}).frames.length,5);
assert.equal(hundredths({value:'27/100'}),27);
assert.equal(hundredths({value:'2',unit:'分米'}),20);
const signs=['＞','＜','＝'],choice={kind:'choice' as const,choices:signs,label:'填符号'};
for(let n=0;n<=1000;n++){
  const l=(n/100).toFixed(2),r=((n+(n%3-1)*(n?1:0))/100).toFixed(2);
  const v:DecimalOrder={kind:'decimalOrder',mode:'compare',items:[{value:l},{value:r}]};
  const s=Number(l)===Number(r)?'＝':Number(l)>Number(r)?'＞':'＜';
  assert.ok(decimalOrderTool.safeParse(v).success);
  assert.equal(orderSign(v),s);
  assert.equal(firstDifference(v)===-1,s==='＝');
  assert.equal(decimalOrderProblem(v,[choice],[[s]]),undefined);
  assert.ok(decimalOrderProblem(v,[choice],[[s==='＝'?'＜':'＝']]));
}
assert.ok(!decimalOrderTool.safeParse({...t,mode:'compare',items:[{unit:'元',value:'0.9'},{unit:'米',value:'0.90'}]}).success);
console.log('跳高排序和 1001 组相邻百分数逐位比较通过');
