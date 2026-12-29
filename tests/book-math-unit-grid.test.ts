/** 面积比较时不能因单独缩放某个图形而得出错误结论。核对图的比例、三个动作和答卷。 */
import assert from 'node:assert/strict';
import { surfacePair,unitGridActions,type UnitGrid } from '../src/schema/legacy-math/unit-grid.ts';
import { unitGridProblem,unitGridTool } from '../src/schema/legacy-math/unit-grid-source.ts';
import { mathDrawing } from '../src/schema/legacy-math/model.ts';
const a:UnitGrid={kind:'unitGrid',mode:'重叠',left:[5,2],right:[4,3]};
const b:UnitGrid={...a,mode:'同一单位'};
const c:UnitGrid={...a,mode:'换单位',left:[3,4],right:[6,8]};
const num={kind:'digits' as const,label:'格数'};
const choice={kind:'choice' as const,label:'比较',choices:['1','2']};
for(const t of [a,b,c]){
  assert.ok(unitGridTool.safeParse(t).success);
  const {left:l,right:r}=surfacePair(t);
  assert.equal(l.size/r.size,t===c?2:1);
  assert.equal(l.w===r.w&&l.h===r.h,t===c);
  assert.equal(mathDrawing({tool:t,prompt:'量一量',lines:1,blanks:[]}).frames.length,4);
  for(const [action] of unitGridActions(t))
    for(const [x,y] of 'to'in action?[action.from,action.to]:[action.from])
      assert.ok(x>20&&x<780&&y>20&&y<320);
}
for(const t of [{...c,right:[3,8]},{...a,left:[2,2]},{...b,right:[2,5]}])
  assert.equal(unitGridTool.safeParse(t).success,false);
assert.equal(unitGridProblem(a,[],[]),undefined);
assert.equal(unitGridProblem(b,[num,num,choice,num],[['10'],['12'],['2'],['2']]),undefined);
assert.ok(unitGridProblem(b,[num,num,choice,num],[['10'],['12'],['1'],['2']]));
const paper=[num,num,num,{...choice,choices:['变大','没变','变小']}];
assert.equal(unitGridProblem(c,paper,[['12'],['48'],['4'],['没变']]),undefined);
assert.ok(unitGridProblem(c,paper,[['12'],['48'],['2'],['没变']]));
console.log('叠纸露出两边，用同一单位看多出的格，换单位时一个大格盖住四个小格');
