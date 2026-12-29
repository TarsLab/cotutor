/** 分类不能随位置、读图方向或起点变化。用同一个旋转中心验证两块纸恰好重合。 */
import assert from 'node:assert/strict';
import {quadTool,quadProblem,type Quad} from '../src/schema/legacy-math/quad-source.ts';
import {quadFacts,quadPaths,quadDrawing} from '../src/schema/legacy-math/quad.ts';
import {layout} from '../src/schema/book-lesson-layout.ts';
import type {Point} from '../src/schema/book-lesson-story.ts';
const check=(points:Point[],name:string,pairs:number)=>{
  for(const ps of [points,points.slice().reverse()])for(let i=0;i<4;i++){
    const t=quadTool.parse({kind:'quad',mode:'辨形',points:ps});
    const f=quadFacts(ps);
    assert.equal(f.name,name);assert.equal(f.pairs,pairs);
    const b={kind:'choice' as const,label:'记号',choices:['✓','○','不标']};
    assert.equal(quadProblem(t,[b],[name],[[f.mark]]),undefined);
    assert.ok(quadProblem(t,[b],[name],[['误标']]));
    ps.push(ps.shift()!);
  }
};
check(quadPaths.折腰,'等腰梯形',1);
check([[310,130],[500,50],[500,290],[310,210]],'等腰梯形',1);
check([[280,100],[450,100],[540,250],[280,250]],'直角梯形',1);
check(quadPaths.拼尺,'正方形',2);
check(quadPaths.转半圈,'平行四边形',2);
check([[180,90],[420,110],[490,270],[135,280]],'一般四边形',0);
assert.ok(!quadTool.safeParse({kind:'quad',mode:'辨形',points:[[220,90],[330,210],[250,210],[340,90]]}).success);
for(const mode of Object.keys(quadPaths) as (keyof typeof quadPaths)[]){
  const t:Quad=quadTool.parse({kind:'quad',mode});
  const plan=layout({} as Parameters<typeof layout>[0]);
  quadDrawing(t,plan);
  assert.equal(plan.frames.length,4);
  const [a,b,c,d]=quadPaths[mode];
  if(mode!=='折腰')assert.deepEqual(a.map((x,i)=>x+c[i]-b[i]),d);
}
console.log('四边形的组数、直角、等腰及剪拼位置通过');
