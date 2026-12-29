/** 用轮廓逐边累加并对照顶点算出的面积，验证教材里不同位置的剪口和凸台。 */
import assert from 'node:assert/strict';
import { between } from '../src/schema/legacy-math/straight.ts';
import { stepPlot,stepResults,stepActions,type StepShape } from '../src/schema/legacy-math/step-shape.ts';
import { stepShapeTool,stepShapeProblem } from '../src/schema/legacy-math/step-shape-source.ts';

const c:StepShape={kind:'stepShape',mode:'剪去一块',shape:'缺角',width:5,height:5,span:3,depth:2,asks:['面积','周长']};
const field={kind:'digits' as const,label:'作答'};
assert.equal(stepShapeProblem(c,[field,field],[['19'],['20']]),undefined);
assert.ok(stepShapeProblem(c,[field,field],[['20'],['19']]));
assert.equal(stepResults({...c,shape:'凹口'}).周长,24);
assert.equal(stepResults({...c,shape:'凹口',span:2,depth:3}).周长,26);
assert.equal(stepResults({...c,shape:'凹口',width:69,height:40,depth:10}).周长,238);
assert.equal(stepResults({...c,shape:'凸台',width:41,height:21,depth:11}).周长,146);
assert.ok(!stepShapeTool.safeParse({...c,shape:'凸台'}).success);
assert.ok(!stepShapeTool.safeParse({...c,span:5}).success);
assert.ok(!stepShapeTool.safeParse({...c,mode:'比一比'}).success);
for(const shape of ['缺角','凹口','凸台'] as const)for(const right of shape==='缺角'?[true,undefined] as const:[undefined]){
  for(let span=1;span<10;span++)for(let depth=1;depth<8;depth++){
    const t:StepShape={...c,width:10,height:8,span,depth,right,shape,mode:'算周长'};
    assert.ok(stepShapeTool.safeParse(t).success);
    const {points,m}=stepPlot(t);
    let len=0,s=0;
    points.forEach((p,i)=>{
      const q=points[(i+1)%points.length];
      len+=between(p,q);
      s+=p[0]*q[1]-p[1]*q[0];
    });
    assert.ok(Math.abs(len/m-stepResults(t).周长)<1e-7);
    assert.ok(Math.abs(Math.abs(s)/(2*m*m)-stepResults(t).面积)<1e-7);
    assert.equal(stepActions(t).length,3);
  }
}
assert.equal(stepActions(c).length,5);
console.log('缺角、凹口和凸台的周长、面积与轮廓一致');
