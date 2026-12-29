/** 检查转动全过程的棒长，区分能围成、平铺和两端够不着。六根棒按可用根数取，重复的组合只算一次。 */
import assert from 'node:assert/strict';
import {between} from '../src/schema/legacy-math/straight.ts';
import {rodPose,stickWork} from '../src/schema/legacy-math/stick-triangle.ts';
import {stickTriangleProblem,stickTriangleTool} from '../src/schema/legacy-math/stick-triangle-source.ts';
import {mathDrawing} from '../src/schema/legacy-math/model.ts';
for(let i=1;i<=12;i++)for(let j=1;j<=12;j++)for(let k=1;k<=12;k++)for(let s=0;s<=10;s++){
  const {a,b,c,start,end,left,right,can,scale}=rodPose([i,j,k],s/10);
  assert.equal(can,i+j>k&&j+k>i&&k+i>j);
  for(const [len,n]of [[between(start,end),c],[between(start,left),a],[between(end,right),b]])assert.ok(Math.abs(len-n*scale)<1e-7);
  if(s===10){
    assert.ok(between(right,rodPose([i,j,k],0).right)>60);
    assert.equal(between(left,right)<1e-7,a+b>=c);
    assert.equal(left[1]<253.99,can);
  }
}
for(const [lengths,result] of [[[3,4],'2厘米、3厘米、4厘米、5厘米、6厘米'],[[2,2,5,6,6,6],'2，5，6、2，6，6、5，6，6、6，6，6'],
  [[4,7],'4厘米、5厘米、6厘米、7厘米、8厘米、9厘米、10厘米'],[[4,5,9],'不能围成'],[[3,6,10],'不能围成'],[[6,7,8],'能围成'],[[8,11,11],'能围成']] as const){
  const t=stickTriangleTool.parse({kind:'stickTriangle',lengths}),{demo,choices,key,count,free,single,rows}=stickWork(t);
  assert.equal(key,result);
  const blanks=[{kind:'choice' as const,choices,label:'选棒',many:single?undefined:true as const},
    ...(!single&&!free?[{kind:'digits' as const,label:'几种'}]:[])];
  const answers=blanks.map((_,i)=>[i?String(count):key]);
  assert.equal(stickTriangleProblem(t,blanks,demo,answers),undefined);
  assert.ok(stickTriangleProblem(t,blanks,demo,[['不能确定'],['0']]));
  const frames=mathDrawing({tool:t,blanks,lines:demo.length,prompt:'围三角形'}).frames;
  assert.equal(frames.length,rows.length+3);
  for(const {action} of frames.slice(1,1+rows.length))
    assert.ok(action?.gesture==='drag'&&between(action.from,action.to)>90);
}
console.log('转动小棒、第三边与多种取法通过');
