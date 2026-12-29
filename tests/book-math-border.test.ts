/** 逐段定位测试覆盖直边和曲边。曲线拉直过程中不能改变绳长，边线不代表面积。 */
import assert from 'node:assert/strict';
import {outlines,edgeParts,edgeInk,edgeLength,paintMark,thread,nearestEdge,readPaint,type Paint} from '../src/schema/legacy-math/border.ts';
import { mathMark,mathDrawing } from '../src/schema/legacy-math/model.ts';
import { borderProblem,borderTool } from '../src/schema/legacy-math/border-source.ts';
import { along,between } from '../src/schema/legacy-math/straight.ts';
for(const shape of outlines){
  const parts=edgeParts(shape),n=parts.length;
  parts.forEach((ps,i)=>{
    const pt=ps.length===2?along(ps[0],ps[1],.5):ps[10];
    assert.equal(nearestEdge(parts,pt,20),i);
    assert.ok(between(ps.at(-1)!,parts[(i+1)%n][0])<1e-8);
  });
  const edge:Paint={kind:'paint',shape,label:'描边'},cover={...edge,surface:true as const};
  const all=parts.map((_,i)=>i).reverse(), tags=edgeInk(all);
  assert.equal(paintMark(edge,tags),'一周');
  assert.equal(mathMark(cover,tags),'只描了一周');
  assert.equal(mathMark(cover,edgeInk([n])),'涂了面，还有边没描');
  assert.equal(mathMark(cover,edgeInk([...all,n])),'一周和面');
  assert.equal(readPaint(edge,edgeInk([...all,n])),undefined);
  assert.equal(readPaint(edge,edgeInk([1,1])),undefined);
  assert.equal(readPaint(edge,[[[1,1]]]),undefined);
  const tool={kind:'border' as const,shape,mode:'涂面' as const};
  assert.equal(borderProblem(tool,[cover],[['一周和面']]),undefined);
  assert.ok(borderProblem(tool,[edge],[['一周']]));
  assert.equal(mathDrawing({tool,lines:1,prompt:'描边涂面',blanks:[cover]}).frames.length,5);
}
for(const name of ['圆','叶片'] as const)for(let i=0;i<=100;i++){
  const rope=thread(name,i/100);
  assert.ok(Math.abs(edgeLength(rope)-510)<1e-7);
  assert.ok(rope.every(([x,y])=>Math.abs(x)<350&&Math.abs(y)<150));
  if(i===100)assert.ok(rope.every(p=>p[1]===0));
}
assert.ok(!borderTool.safeParse({kind:'border',shape:'爱心',mode:'绕线'}).success);
console.log('描一周、区域涂色、弧段吸附与拉直后长度验证通过');
