/** 自报牌价的两种换算与日期。检查同一行改单价会同时使两笔金额重新核算。 */
import assert from 'node:assert/strict';
import {exchangeMismatch,exchangeExample,conversion,exchangeUnits} from '../src/schema/book-math-exchange-sheet.ts';
import {exchangeSheetTool,exchangeSheetProblem} from '../src/schema/book-math-exchange-sheet-source.ts';
import {gradeMathRow,gradeMathBlank} from '../src/runtime/journal/book-math-lesson-grade.ts';
import type {MathLessonPlan} from '../src/schema/book-activity.ts';

const t=exchangeSheetTool.parse({kind:'exchangeSheet',dollars:'2.8',yuan:'100'});
const {values,demo}=exchangeExample(t);
assert.deepEqual(values.slice(6),['20.188','20.19','13.87']);
const blanks=values.map((_,i)=>({kind:'decimalKeys' as const,mode:i===6?'等值' as const:'原样' as const,
  label:'第'+i+'格',suffix:exchangeUnits[i]}));
const group=values.map((_,i)=>'格'+i);
const plan={groups:[group],fields:[values.map((_,i)=>i)],parts:[{tool:t,blanks}]} as MathLessonPlan;
assert.equal(exchangeSheetProblem(t,blanks,demo,values.map(v=>[v])),undefined);
assert.ok(exchangeSheetProblem(t,blanks,demo,values.map(()=>['42'])));
const grade=(v:string[])=>gradeMathRow(plan,group,v,new Map());
assert.equal(gradeMathBlank(plan,group[3],'7.21','["7.21"]'),'unclear');
assert.equal(grade(values).verdict,'correct');
const actual=['2024','02','29','7.00','7.50','5.50','19.60','19.60','14.29'];
const changed=(i:number,value:string)=>actual.map((v,j)=>j===i?value:v);
assert.equal(grade(actual).verdict,'correct');
assert.deepEqual(grade(changed(3,'8.00')).corrections,group.slice(6));
assert.deepEqual(grade(changed(0,'1900')).corrections,[group[2]]);
assert.deepEqual(grade(changed(5,'5.5')).corrections,[group[5]]);
assert.deepEqual(grade(changed(7,'19.6')).corrections,[group[7]]);
assert.deepEqual(grade(changed(3,'0.00')).corrections,[group[3]]);
for(let c=1;c<=2000;c++){
  const rate=(c/100).toFixed(2),r=conversion(t,rate);
  assert.equal(Number(r[1].replace('.','')),Math.floor((28*c+5)/10));
  assert.equal(Number(r[2].replace('.','')),Math.floor((2_000_000+c)/(2*c)));
  assert.deepEqual(exchangeMismatch(t,[...changed(3,rate).slice(0,6),...r]),[]);
}
console.log('日期、双向换算、输入位数与改动牌价重算通过');
