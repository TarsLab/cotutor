/** 小数涂色只核对量，不指定从哪个扇区开始。尺要连续，独立的一整块不能当一小格。 */
import assert from 'node:assert/strict';
import {decimalPaintTool,decimalPaintProblem} from '../src/schema/legacy-math/decimal-paint-source.ts';
import {decimalFillMark,filled,fillInk,paintDemo} from '../src/schema/legacy-math/decimal-paint.ts';
import {mathDrawing,type MathBlank} from '../src/schema/legacy-math/model.ts';
const range=(k:number,n=0)=>Array.from({length:k},(_,i)=>n+i);
for(const [view,value,cells,key] of [['竖条','0.6',range(6,2),'6'],['双条','1.7',range(17,1),'17'],
  ['厘米尺','0.05',range(5),'5'],['圆','0.8',range(8,1),'8'],['百格','0.39',range(39,20),'39'],
  ['整块和百格','1.43',[0,...range(43,58)],'143']] as const){
  const t=decimalPaintTool.parse({kind:'decimalPaint',view,value});
  const blank:MathBlank={kind:'decimalFill',view,label:'涂色'};
  const {line}=paintDemo(t);
  assert.equal(decimalFillMark(view,fillInk([...cells].reverse())),key);
  assert.equal(decimalPaintProblem(t,[blank],[line],[[key]]),undefined);
  assert.ok(decimalPaintProblem(t,[blank],[line],[['1']]));
  assert.equal(mathDrawing({tool:t,blanks:[blank],lines:1,prompt:'涂色'}).frames.length,value[0]==='1'?5:4);
  assert.equal(filled(view,fillInk([1,1])),undefined);
  assert.equal(filled(view,fillInk([-1])),undefined);
}
assert.equal(decimalFillMark('厘米尺',fillInk([1,2,3,4,5])),undefined);
assert.equal(decimalFillMark('整块和百格',fillInk([0])),'100');
assert.equal(decimalFillMark('百格',fillInk([0])),'1');
assert.equal(decimalPaintTool.safeParse({kind:'decimalPaint',view:'整块和百格',value:'0.43'}).success,false);
console.log('小数涂色整块、百格、零起连续厘米尺过关');
