/** 穷举边上可选的分割线，检查总面积、反向画和两刀次序，验证另一块纸允许出现的不同形状。 */
import assert from 'node:assert/strict';
import type {Point} from '../src/schema/book-lesson-story.ts';
import {cutCount,cutDemo,cutExamples,cutInk,paperShapes,readPaperCuts,sliceLinesMark,sliceTasks} from '../src/schema/book-math-paper-slice.ts';
import {outlineMark} from '../src/schema/book-math-polygon.ts';
import {paperSliceProblem} from '../src/schema/book-math-paper-slice-source.ts';
const area=(ps:Point[])=>Math.abs(ps.reduce((s,[x,y],i)=>s+x*ps[(i+1)%ps.length][1]-y*ps[(i+1)%ps.length][0],0))/2;
let cases=0;
for(const task of sliceTasks){
  const {ps,points}=paperShapes[task];
  const all=points.flatMap((_,i)=>points.slice(i+1).map((_,j)=>[i,i+j+1]));
  const samples=cutCount(task)===1?all.map(r=>[r]):all.flatMap((r,i)=>all.slice(i+1).map(q=>[r,q]));
  let valid=0;
  for(const s of samples){
    const ink=cutInk(s),v=readPaperCuts(task,ink)!;
    assert.ok(v.pieces.every(p=>area(p)>0));
    assert.ok(Math.abs(v.pieces.reduce((sum,p)=>sum+area(p),0)-area(ps))<.0001);
    const pass=sliceLinesMark(task,ink)===task;
    const rev=cutInk(s.map(r=>r.slice().reverse()).reverse());
    assert.equal(pass,sliceLinesMark(task,rev)===task);
    if(pass)valid++;
    cases++;
  }
  if(task==='剪正方形')assert.equal(valid,1); // 长边恰好是短边的两倍，只有中线能一刀剪出正方形。
  else assert.ok(valid>=2&&valid<samples.length);
  assert.equal(paperSliceProblem({kind:'paperSlice',task},[{kind:'sliceLines',label:'剪一剪',task}],cutDemo(task),[[task]]),undefined);
  assert.equal(sliceLinesMark(task,cutInk([[0]])),undefined);
  assert.equal(readPaperCuts(task,cutInk([[1,1]])),undefined);
  assert.equal(readPaperCuts(task,cutInk([[0,points.length]])),undefined);
}
assert.equal(sliceLinesMark('剪出平行四边形',cutInk(cutExamples.还剩梯形)),'剪出平行四边形');
assert.equal(readPaperCuts('六边形分图',cutInk([[0,3],[1,4]]))?.pieces.length,4);
assert.notEqual(sliceLinesMark('剪两个梯形',cutInk([[0,13]])),'剪两个梯形');
const sample:Point[]=[[0,0],[3,0],[6,4],[0,4]];
const copy={kind:'outline' as const,task:'照画' as const,label:'照画',sample};
assert.equal(outlineMark(copy,[[[1,4],[7,4],[4,0],[1,0],[1,4]]]),'照画');
assert.equal(outlineMark(copy,[[[8,0],[5,0],[2,4],[8,4],[8,0]]]),'照画');
assert.notEqual(outlineMark(copy,[[[0,0],[2,0],[6,4],[0,4],[0,0]]]),'照画');
assert.notEqual(outlineMark(copy,[[[0,0],[3,0],[6,3],[0,3],[0,0]]]),'照画');
const cuts=paperShapes.分直角梯形.points.flatMap((_,i,ps)=>ps.slice(i+1).flatMap((_,k)=>{
  const j=i+k+1;
  return sliceLinesMark('分直角梯形',cutInk([[i,j]]))==='分直角梯形'?[[i,j]]:[];
}));
assert.deepEqual(cuts,[[0,5],[2,5]]);
console.log(cases+' 种切法的面积、分类与端点约束通过');
