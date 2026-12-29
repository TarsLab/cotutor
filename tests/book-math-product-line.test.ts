/** 枚举十分位的所有合规取值，积在较小因数左边。核对原格选项、演示和错误示例。 */
import assert from 'node:assert/strict';
import {atUnit,lineValues,type ProductLine} from '../src/schema/legacy-math/product-line.ts';
import {productLineTool,productLineProblem} from '../src/schema/legacy-math/product-line-source.ts';
for(let a=0;a<=10;a++)for(let b=0;b<=10;b++){
  const t:ProductLine={kind:'productLine',a,b};
  const r=lineValues(a,b);
  assert.equal(!!r,a>0&&a<b&&b<10);
  assert.equal(productLineTool.safeParse(t).success,!!r);
  if(!r)continue;
  assert.ok(0<r.z&&r.z<r.x&&r.x<r.y&&r.y<1);
  assert.equal(Math.round(100*r.z),a*b);
  assert.ok(atUnit(r.z)<atUnit(r.x));
  const q={kind:'choice' as const,label:'数轴图',choices:[...'ABCD'],onPage:true as const};
  assert.equal(productLineProblem(t,[q],r.demo,[['C']]),undefined);
  assert.ok(productLineProblem(t,[q],r.demo,[['B']]));
  assert.ok(productLineProblem(t,[q],['0.1×0.2＝2'],[['C']]));
}
assert.equal(lineValues(2.5,6),undefined);
assert.deepEqual(lineValues(3,7)?.demo,['0.3×0.7＝0.21','0＜z＜x＜y＜1，选C']);
