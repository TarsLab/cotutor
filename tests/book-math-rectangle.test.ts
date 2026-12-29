/** 长宽从真实纸片的边长计算。换排法不增加纸片，图形的朝向也不改变长度。 */
import assert from 'node:assert/strict';
import { rectMeasures,rectPlot,type Rectangle } from '../src/schema/legacy-math/rectangle.ts';
import { rectangleProblem,rectangleTool } from '../src/schema/legacy-math/rectangle-source.ts';
import { between } from '../src/schema/legacy-math/straight.ts';
import { mathDrawing } from '../src/schema/legacy-math/model.ts';
const t:Rectangle={kind:'rectangle',mode:'拼摆',lab:'试排',unit:'厘米',cols:3,rows:2,side:2,asks:['周长','面积']};
const b={kind:'digits' as const,label:'周长',suffix:'厘米'},a={...b,label:'面积',suffix:'平方厘米'};
assert.ok(rectangleTool.safeParse(t).success);
assert.equal(rectangleProblem(t,[b,a],[['20'],['24']]),undefined);
assert.ok(rectangleProblem(t,[a,b],[['20'],['24']]));
assert.ok(rectangleProblem(t,[b,a],[['10'],['6']]));
assert.equal(rectMeasures(t)['沿墙三边'],14);
assert.equal(rectMeasures(t)['正方形面积'],16);
assert.equal(rectMeasures(t)['正方形周长'],16);
assert.equal(rectMeasures(t)['块数'],6);
assert.ok(!rectangleTool.safeParse({...t,cols:7,rows:8}).success);
assert.ok(!rectangleTool.safeParse({...t,cols:50,rows:2}).success);
for(let cols=1;cols<=36;cols++)for(let rows=1;rows<=cols;rows++)for(const turn of [-25,-20,0,17,25]){
  const p={...t,cols,rows,turn};
  const {pitch,vertices}=rectPlot(p);
  const m=rectMeasures(p);
  assert.ok(vertices.every(([x,y])=>x>=137-1e-9&&x<=663+1e-9&&y>=67-1e-9&&y<=277+1e-9));
  assert.ok(Math.abs(between(vertices[1],vertices[2])/pitch*2-m['宽'])<1e-7);
  assert.ok(Math.abs(between(vertices[0],vertices[1])/pitch*2-m['长'])<1e-7);
  assert.equal(m['面积'],cols*rows*4);
  assert.equal(m['周长'],4*cols+4*rows);
}
for(const mode of ['周长','面积','面积和周长','靠墙','拼摆','剪方形'] as const){
  const fs=mathDrawing({tool:{...t,mode,lab:undefined},prompt:'试一试',lines:1,blanks:[b,a]}).frames;
  assert.equal(fs.length,mode==='面积和周长'?7:mode==='面积'||mode==='剪方形'?4:5);
}
console.log('长方形排法、周长、面积和一面靠墙的三条边验证通过');
