/** 遍历整块点阵，用最长边与另两边的平方和独立检查角型，也验证闭合与不同画法。 */
import assert from 'node:assert/strict';
import {triangleInfo} from '../src/schema/legacy-math/triangle.ts';
import {outlineMark,boardCols,maxDots,type Outline} from '../src/schema/legacy-math/polygon.ts';
import {polygonProblem} from '../src/schema/legacy-math/polygon-source.ts';
import type {Point} from '../src/schema/book-lesson-story.ts';
const dots:Point[]=Array.from({length:maxDots},(_,i)=>[i%(boardCols+1),Math.floor(i/(boardCols+1))]);
const blank=(task:Outline['task']):Outline=>({kind:'outline',task,label:'作图'});
const closed=(ps:Point[])=>[...ps,ps[0]];
const counts={锐角三角形:0,钝角三角形:0,直角三角形:0};
for(let i=0;i<dots.length;i++)for(let j=0;j<i;j++)for(let k=0;k<j;k++){
  const ps=[dots[i],dots[j],dots[k]],info=triangleInfo(ps);
  const [a,b,c]=ps.map(([x,y],t)=>Math.hypot(x-ps[(t+1)%3][0],y-ps[(t+1)%3][1])).sort((u,v)=>u-v);
  if(Math.abs(a+b-c)<1e-7){assert.equal(info,undefined);continue;}
  const s=a*a+b*b-c*c;
  const kind=Math.abs(s)<1e-7?'直角三角形':s>0?'锐角三角形':'钝角三角形';
  counts[kind]++;
  assert.equal(info?.kind,kind);
  assert.equal(outlineMark(blank(kind),[closed(ps)]),kind);
  assert.equal(outlineMark(blank('锐角等腰三角形'),[closed(ps)])==='锐角等腰三角形',kind==='锐角三角形'&&(a===b||b===c));
  assert.equal(outlineMark(blank('等腰直角三角形'),[closed(ps)])==='等腰直角三角形',kind==='直角三角形'&&a===b);
}
const shape:Point[]=[[0,0],[4,0],[2,2]],other:Point[]=[[0,0],[4,0],[2,3]];
const task='两种三角形',b=blank(task);
assert.equal(outlineMark(b,[closed(shape)]),undefined);
assert.equal(outlineMark(b,[closed(shape),closed([[1,0],[3,2],[1,4]])]),'形状大小相同');
assert.equal(outlineMark(b,[closed(shape),closed(other)]),task);
assert.equal(outlineMark(blank('直角三角形'),[[[0,0],[2,0],[4,0],[2,2],[0,0]]]),'直角三角形');
assert.equal(polygonProblem({kind:'polygon',mode:'点阵',points:shape},[b],[[task]]),undefined);
assert.ok(polygonProblem({kind:'polygon',mode:'方格',points:shape},[blank('锐角三角形')],[['锐角三角形']]));
console.log('方格三角形分类与两种不同画法通过',counts);
