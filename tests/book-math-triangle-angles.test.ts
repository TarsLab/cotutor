/** 从生成的三个点反算图上每个角，覆盖横放、倒放、钝角伸到边外和等腰条件。 */
import assert from 'node:assert/strict';
import {angleWork,type TriangleAngles} from '../src/schema/legacy-math/triangle-angles.ts';
import {triangleAnglesTool,triangleAnglesProblem} from '../src/schema/legacy-math/triangle-angles-source.ts';
import {mathDrawing} from '../src/schema/legacy-math/model.ts';
const test=(form:Omit<TriangleAngles,'kind'>,value?:number[])=>{
  const t=triangleAnglesTool.parse({kind:'triangleAngles',...form});
  const {ps,angles,demo,answers}=angleWork(t);
  if(value)assert.deepEqual(answers,value);
  for(const [i,[x,y]] of ps.entries()){
    const [a,b]=ps[(i+1)%3],[c,d]=ps[(i+2)%3];
    assert.ok(x>=149&&x<=651&&y>60&&y<252);
    const cos=((a-x)*(c-x)+(b-y)*(d-y))/(Math.hypot(a-x,b-y)*Math.hypot(c-x,d-y));
    assert.ok(Math.abs(Math.acos(cos)*180/Math.PI-angles[i])<1e-7);
  }
  const bs=answers.map(()=>({kind:'digits' as const,label:'度数',suffix:'°'}));
  assert.equal(triangleAnglesProblem(t,bs,demo,answers.map(v=>[String(v)])),undefined);
  assert.ok(triangleAnglesProblem(t,bs,demo,answers.map(()=>['7'])));
  assert.equal(mathDrawing({tool:t,prompt:'算角度',lines:2,blanks:bs}).frames.length,4);
};
for(let a=15;a<=145;a+=5)for(let b=15;a+b<=165&&b<=145;b+=5){
  for(const place of [undefined,'右下','左上'] as const)test({mode:'两角',a,b,place},[180-a-b]);
}
test({mode:'两角',a:140,b:25,place:'左上'},[15]);
test({mode:'顶角',a:96,all:true},[42,42,96]);
test({mode:'底角',a:70},[40]);
test({mode:'等边',all:true},[60,60,60]);
for(const [mode,a,b] of [['顶角',95],['底角',90],['等边',95],['两角',78,120]]){
  assert.ok(!triangleAnglesTool.safeParse({kind:'triangleAngles',mode,a,b}).success);
}
console.log('已知两角与等边、等腰三角形的角度和位置通过');
