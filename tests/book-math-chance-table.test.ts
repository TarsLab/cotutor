/** 数字卡允许重复与换序，猜拳允许整列换位，不能把甲乙两人的不同出法合并。 */
import assert from 'node:assert/strict';
import {chanceExample,chanceTableMismatch,plays,readTableCell,tableStroke,tableSymbols} from '../src/schema/book-math-chance-table.ts';
import {chanceTableProblem} from '../src/schema/book-math-chance-table-source.ts';
import {gradeMathRow} from '../src/runtime/journal/book-math-lesson-grade.ts';
import type {MathLessonPlan} from '../src/schema/book-activity.ts';
for(const mode of plays){
  const t={kind:'chanceTable',mode} as const;
  for(const s of tableSymbols(mode))assert.equal(readTableCell(mode,tableStroke(mode,s)),s);
  const {keys,demo}=chanceExample(mode),choices=[...tableSymbols(mode)];
  const blanks=keys.map((_,i)=>({kind:'choice' as const,choices,label:'第'+i+'格',onPage:true as const}));
  assert.equal(chanceTableProblem(t,blanks,demo,keys.map(k=>[k])),undefined);
  const group=keys.map((_,i)=>String(i+1)),ids=group.map(c=>'3.'+c);
  const plan={parts:[{tool:t,blanks}],fields:[keys.map((_,i)=>i)],groups:[group]} as MathLessonPlan;
  const ans=new Map(ids.map((id,i)=>[id,JSON.stringify([keys[i]])]));
  const grade=(s:string)=>gradeMathRow(plan,ids,[...s],ans).verdict;
  assert.equal(grade(keys.join('')),'correct');
  for(const s of mode==='数字卡'?['7137131511','1111333777','1113377522','1111111137']:
     ['△△△□□□○○○○△□○△□○△□','○△□○△□○△□○○○△△△□□□'])
    assert.equal(grade(s),'correct',s);
  for(const s of mode==='数字卡'?['1111111111','1111111357','1111335577','1113335557','7771133555']:
     ['○○○△△△□□□○△□○△□○△△','○○○△△△□□□○○○△△△□□□'])
    assert.equal(grade(s),'retry',s);
  assert.deepEqual(chanceTableMismatch(t,keys),[]);
}
