/** 上底、两种斜底和直角三角形的斜边都要按投影核对，不能把竖线、底边中点或底边上的顶点一律当成高。 */
import assert from 'node:assert/strict';
import {altitudeMark,altitudeDescription,altitudeInk,heightPlot,divisions} from '../src/schema/legacy-math/triangle-height.ts';
import {triangleHeightTool,triangleHeightProblem} from '../src/schema/legacy-math/triangle-height-source.ts';
import {mathDrawing,mathMark} from '../src/schema/legacy-math/model.ts';

for(const points of [[[56,242],[280,242],[198,91]],[[400,243],[603,111],[603,243]],[[0,0],[316,131],[84,131]],
  [[74,131],[350,131],[173,33]],[[452,18],[717,161],[452,161]],[[0,0],[365,0],[91,95]]]){
  const tool=triangleHeightTool.parse({kind:'triangleHeight',points}),b={kind:'altitude' as const,label:'画高',points:tool.points};
  const {ratio,a,end,c,foot}=heightPlot(tool),key='过对顶点且垂直于底';
  assert.ok(Math.abs((end[0]-a[0])*(foot[0]-c[0])+(end[1]-a[1])*(foot[1]-c[1]))<1e-7);
  const ink=altitudeInk(2,Math.round(ratio*divisions));
  assert.equal(mathMark(b,ink),key);
  assert.equal(altitudeMark(b,altitudeInk(2,20)),'落点偏离垂足');
  assert.equal(altitudeMark(b,altitudeInk(2)),undefined);
  assert.match(altitudeDescription(b,ink),/顶点C/);
  const bc={...tool,base:'BC' as const},bcField={...b,base:'BC' as const};
  assert.match(altitudeDescription(bcField,ink),/顶点A.*从B朝C/);
  assert.equal(triangleHeightProblem(bc,[bcField],['从A向底BC作垂线段，标直角。'],[[key]]),undefined);
  assert.ok(triangleHeightProblem(bc,[b],['从A向底BC作垂线段，标直角。'],[[key]]));
  for(let i=0;i<3;i++)for(let j=0;j<=divisions;j++)
    assert.equal(altitudeMark(b,altitudeInk(i,j))===key,i===2&&Math.abs(j-ratio*divisions)<=1.25+1e-9);
  for(const bad of [altitudeInk(1.1,20),altitudeInk(2,-1),altitudeInk(2,41),[...ink,...ink]])
    assert.equal(altitudeMark(b,bad),undefined);
  assert.equal(triangleHeightProblem(tool,[b],['从C向底AB作垂线段，标直角。'],[[key]]),undefined);
  assert.equal(mathDrawing({tool,blanks:[b],lines:1,prompt:'画高'}).frames.length,5);
}
for(const points of [[[0,0],[10,0],[0,10]],[[0,0],[20,0],[21,4]],[[0,1],[4,1],[2,1]]])
  assert.equal(triangleHeightTool.safeParse({kind:'triangleHeight',points}).success,false);
console.log('六个方向画高与底边逐点核对通过');
