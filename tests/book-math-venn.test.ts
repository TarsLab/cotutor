/** 两列姓名可以交叉、换序、全部重合。摆放只核对所属区域，漏放、重复和越界不能算成一幅完整图。 */
import assert from 'node:assert/strict';
import type { Point } from '../src/schema/book-lesson-story.ts';
import { mathMark,mathDrawing } from '../src/schema/legacy-math/model.ts';
import { vennTool,vennProblem } from '../src/schema/legacy-math/venn-source.ts';
import { allNames,byRegion,moveMember,memberKey,memberPlaces,type Venn,type Members } from '../src/schema/legacy-math/venn.ts';

const left=['甲春','甲夏','甲秋','甲冬','甲山','甲水'];
const count={kind:'digits',label:'一共'} as const;
for(let same=0;same<=6;same++){
  const right=left.map((s,i)=>i<same?s:'乙'+s[1]).reverse();
  const b:Members={kind:'members',left,right,label:'摆名字'};
  const t:Venn={kind:'venn',a:'模型',b:'绘画',data:{mode:'名单',left,right}};
  assert.ok(vennTool.safeParse(t).success);
  assert.ok(!vennTool.safeParse({...t,data:{...t.data,left:[left[0],left[0]]}}).success);
  const names=allNames(b),regions=byRegion(b),key=memberKey(regions);
  assert.equal(regions[1].length,same);
  assert.equal(names.length,12-same);
  assert.equal(vennProblem(t,[b],[[key]]),undefined);
  assert.equal(vennProblem(t,[b,count],[[key],[String(names.length)]]),undefined);
  assert.ok(vennProblem(t,[b,count],[[key],['13']]));
  assert.ok(vennProblem(t,[{...b,right:right.slice().reverse()},count],[[key],[String(names.length)]]));
  assert.equal(mathDrawing({tool:t,prompt:'看圈',blanks:[],lines:1}).frames.length,6);
  let ink:Point[][]=[];
  for(const name of names.reverse()){
    assert.equal(mathMark(b,ink),undefined);
    const side=left.includes(name)?right.includes(name)?1:0:2;
    const before=ink;
    ink=moveMember(b,ink,name,side);
    assert.deepEqual(moveMember(b,ink,name,side),before);
  }
  assert.equal(mathMark(b,ink),key);
  assert.equal(mathMark(b,[...ink].reverse()),key);
  assert.deepEqual(memberPlaces(b,ink),regions);
  assert.notEqual(mathMark(b,moveMember(b,ink,left[0],2)),key);
  for(const row of [[[0,1]],[[1,4]],[[1,1],[1,2]],[[1.5,2]],[],ink[0]] as Point[][]){
    assert.equal(mathMark(b,[...ink,row]),undefined);
  }
}
for(let a=1;a<=15;a++)for(let b=1;b<=a;b++)for(let n=1;n<=b;n++){
  const t:Venn={kind:'venn',a:'甲',b:'乙',data:{mode:'个数',left:a,right:b,both:n}};
  assert.ok(vennTool.safeParse(t).success);
  assert.equal(vennProblem(t,[count],[[String(a+b-n)]]),undefined);
  assert.ok(vennProblem(t,[count],[[String(a+b)]]));
  assert.ok(!vennTool.safeParse({...t,data:{...t.data,both:b+1}}).success);
}
console.log('姓名图七种相交情况、移位取回和两组个数的包含重叠核对通过');
