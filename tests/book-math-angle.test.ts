/** 在全点阵上核对角的分类和大小不变量，包括三只同类不同大的角和不按示范方向作图。 */
import assert from 'node:assert/strict';
import { mathDrawing, mathMark } from '../src/schema/legacy-math/model.ts';
import { angleProblem, angleTool } from '../src/schema/legacy-math/angle-source.ts';
import {
  angleDots, angleDiagram, angleInk, angleMark, angleDemo, gridCenter, directionSize, gridOpening, readAngles, distinctAngles,
  type Angles, type Angle, type RayPair,
} from '../src/schema/legacy-math/angle.ts';
import type { Point } from '../src/schema/book-lesson-story.ts';

const field:Angles={kind:'angles',count:1,label:'任意画角'};
const three:Angles={...field,count:3};
const fixed:Angles={...field,vertex:'A'};
const N=angleDots.length;
let n=0;
const dist2=(a:Point,b:Point)=>(a[0]-b[0])**2+(a[1]-b[1])**2;
for(let i=0;i<N;i++) for(let j=0;j<N;j++) for(let k=0;k<j;k++){
  if(k===i || j===i) continue;
  const row=[i,j,k], c=angleDots[i],a=angleDots[j],b=angleDots[k];
  const actual=gridOpening(row);
  assert.deepEqual(gridOpening([i,k,j]),actual);
  assert.deepEqual(directionSize(c,a,b),actual);
  const point=([x,y]:Point):Point=>[y-61,52-x];
  assert.deepEqual(directionSize(point(c),point(a),point(b)),actual);
  const longer:Point=[a[0]*3-2*c[0],a[1]*3-2*c[1]];
  assert.deepEqual(directionSize(c,longer,b),actual);
  if(!actual) continue;
  const delta=dist2(a,c)+dist2(b,c)-dist2(a,b);
  assert.equal(actual.name,delta===0?'直角':delta>0?'锐角':'钝角');
  assert.equal(angleMark(field,angleInk([{dots:row}])),actual.name);
  n++;
}
const rows:RayPair[]=[25,15,5].map(k=>({dots:[31,35,k],name:'锐角'}));
assert.deepEqual(readAngles(three,angleInk(rows)),rows);
assert.equal(mathMark(three,angleInk(rows)),distinctAngles);
assert.equal(mathMark(three,angleInk([rows[2],rows[0],rows[1]])),distinctAngles);
assert.equal(mathMark(three,angleInk([rows[0],rows[1],{dots:[31,34,21],name:'钝角'}])),distinctAngles);
assert.equal(mathMark(three,angleInk([rows[0],rows[1],{dots:[31,33,23],name:'锐角'}])),'有一样大的角');
assert.equal(mathMark(three,angleInk([rows[0],rows[1],{...rows[2],name:'直角'}])),'角的名称与画法不符');
assert.equal(mathMark(three,angleInk(rows.slice(1))),undefined);
assert.equal(mathMark(three,angleInk([{dots:[31,35,25]},...rows.slice(1)])),undefined);
assert.equal(mathMark(field,angleInk([{dots:[0,1,2]}])),'两边在同一直线上');
assert.equal(mathMark(fixed,angleInk([{dots:[gridCenter,21,23]}])),'直角');
assert.equal(mathMark(fixed,angleInk([{dots:[5,1,2]}])),undefined);
for(const ink of [[[[1,40],[1,40],[2,40]]],[[[1,40],[2,40],[2,40]]],[[[1,40],[2,40],[64,40]]],
  [[[1,41],[2,41],[3,41]]],[[[1,40],[2,40],[3,41]]],[[[1,40],[2,40],[3,40],[1,43]]]] as Point[][][])
  assert.equal(mathMark(field,ink),undefined);
for(const mode of ['画角','比角','画直角','开扇','拼角','折角'] as const){
  for(const start of [0,180,270]) for(const clockwise of [undefined,true] as const) for(const opening of [35,65,90,120,165]){
    const t:Angle={kind:'angle',mode,start,clockwise,opening,...(mode==='拼角'?{split:30}:{})};
    const error=angleProblem(t,[],[angleDemo(t)],[]);
    if((mode==='画直角'||mode==='折角')&&opening!==90 || mode==='拼角'&&(opening<45||opening>120)){assert.ok(error);continue;}
    assert.equal(error,undefined);
    assert.deepEqual(angleTool.parse(t),t);
    const v=angleDiagram(t);
    const frames=mathDrawing({tool:t,lines:1,prompt:'画角',blanks:[]}).frames;
    for (const p of [v.center,v.first,v.last,...frames.flatMap(f=>f.action?[f.action.from,...('to' in f.action?[f.action.to]:[])]:[])])
      assert.ok(p[0]>=24 && p[0]<=776 && p[1]>=24 && p[1]<=316, String(p));
  }
}
const tool:Angle={kind:'angle',mode:'画角',opening:75};
assert.equal(angleProblem(tool,[field],[angleDemo(tool)],[['锐角','直角','钝角']]),undefined);
assert.ok(angleProblem(tool,[fixed],[angleDemo(tool)],[['锐角']]));
assert.ok(angleProblem(tool,[field],[angleDemo(tool)],[['直角']]));
console.log(n+' 个非共线格点组合、指定顶点和三个同类不同角核对通过');
