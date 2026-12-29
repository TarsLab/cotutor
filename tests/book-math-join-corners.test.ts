/** 按原图两边夹出的角检验拼角，三类三角形的名字和几何性质都要吻合。 */
import assert from 'node:assert/strict';
import {cornerShapes,joinWork,type JoinCorners} from '../src/schema/legacy-math/join-corners.ts';
import {joinCornersProblem} from '../src/schema/legacy-math/join-corners-source.ts';
import {mathDrawing} from '../src/schema/legacy-math/model.ts';
for(const shape of cornerShapes){
  const t:JoinCorners={kind:'joinCorners',shape};
  const {ps,pieces,total,kind,line}=joinWork(t);
  const cs=pieces.map(v=>v.sweep*180/Math.PI);
  assert.ok(cs.every(x=>x>0&&x<180));
  assert.ok(Math.abs(cs.reduce((a,b)=>a+b)-total)<1e-7);
  if(shape==='锐角三角形')assert.ok(Math.max(...cs)<90);
  if(shape==='直角三角形')assert.ok(Math.abs(Math.max(...cs)-90)<1e-7);
  if(shape==='钝角三角形')assert.ok(Math.max(...cs)>90);
  assert.equal(total,(ps.length-2)*180);
  const bs=[{kind:'choice' as const,label:'拼成',choices:['平角','周角']},{kind:'digits' as const,label:'内角和',suffix:'°'}];
  assert.equal(joinCornersProblem(t,bs,[line],[[kind],[String(total)]]),undefined);
  assert.ok(joinCornersProblem(t,bs,[line],[[kind],['90']]));
  assert.equal(mathDrawing({tool:t,prompt:'拼角',blanks:bs,lines:1}).frames.length,pieces.length+3);
}
console.log('三角形与四边形按实际内角拼合通过');
