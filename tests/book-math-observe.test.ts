/** 用真实的轴向和相对位置核对观察图，不把左看、右看和从右侧俯视混在一起。 */
import assert from 'node:assert/strict';
import { houseFaces } from '../src/schema/legacy-math/house.ts';
import { mathDrawing } from '../src/schema/legacy-math/model.ts';
import { observeProblem } from '../src/schema/legacy-math/observe-source.ts';
import { dieValue, looking, observeDemo, shapeOutline, sight, type Observe, type Place } from '../src/schema/legacy-math/observe.ts';
import { dot, viewAxes, projection, front, right, down, type Vec } from '../src/schema/legacy-math/space.ts';

const nearly=(x:number,y:number)=>Math.abs(x-y)<1e-7;
const places:Place[]=['前','右','后','左','上','下'];
for(const view of places){
  const {x,z}=viewAxes(looking(view));
  const faces=houseFaces(z);
  const side=(name:string)=>{
    const points=faces.find(f=>f.name===name)!.path;
    return Math.sign(dot(points[0],x));
  };
  assert.equal(faces.some(f=>f.name==='门'),view==='右');
  if(view==='前'||view==='后'){
    assert.equal(side('烟囱正背面'),view==='前'?1:-1);
    assert.ok(faces.some(f=>f.name==='山墙'));
  }else if(view==='左'||view==='右'){
    assert.equal(side('烟囱侧面'),view==='左'?-1:1);
    assert.equal(faces.findIndex(f=>f.name==='烟囱侧面')>faces.findIndex(f=>f.name==='屋面'),view==='右');
    if(view==='右'){
      assert.equal(side('门'),-1);
      assert.equal(side('窗'),1);
    }
  }
}
const known:[number,number,number]=[1,3,5];
const cube:Observe={kind:'observe',view:'前',objects:[{shape:'数字块',at:[0,0,0],known}]};
for (const [i,view] of places.entries()) {
  const n=[1,3,6,4,5,2][i], t:Observe={...cube,view};
  assert.equal(dieValue(known,view),n);
  assert.equal(observeProblem(t,[{kind:'digits',label:'数'}],[observeDemo(t)],[[String(n)]]),undefined);
  assert.ok(observeProblem(t,[{kind:'digits',label:'数'}],[observeDemo(t)],[[String(7-n)]]));
  assert.ok(observeProblem(t,[],['从上面看到4'],[]));
  assert.deepEqual(sight(t,1),looking(view));
  for(let k=0;k<=50;k++){
    const {x,y,z}=viewAxes(sight(t,k/50));
    assert.ok(nearly(dot(x,y),0)&&nearly(dot(x,z),0)&&nearly(dot(y,z),0));
    assert.ok([x,y,z].every(v=>nearly(dot(v,v),1)));
  }
}
assert.ok(observeProblem({...cube,objects:[{shape:'数字块',at:[0,0,0],known:[1,6,2]}]},[],['从前面看到1'],[]));
assert.ok(dot(front,viewAxes(looking('左')).x)>.99);
assert.ok(dot(front,viewAxes(looking('右')).x)<-.99);
assert.ok(dot(right,viewAxes(looking('上','右')).y)>.99);
assert.ok(dot(down,viewAxes(looking('上')).z)<-.99);
const cylinder:Observe={kind:'observe',view:'前',objects:[{shape:'圆柱',radius:2,height:5,at:[0,0,0],paint:'木'}]};
assert.equal(shapeOutline(cylinder),'长方形');
assert.equal(shapeOutline({...cylinder,view:'上'}),'圆');
const prism:Observe={kind:'observe',view:'前',objects:[{shape:'方块',size:[4,2,2],paint:'木',at:[0,0,0]}]};
assert.equal(shapeOutline(prism),'长方形');
assert.equal(shapeOutline({...prism,view:'左'}),'正方形');
const answer={kind:'choice',label:'形状',choices:['正方形','长方形','圆']} as const;
assert.equal(observeProblem(prism,[{...answer,choices:[...answer.choices]}],[observeDemo(prism)],[['长方形']]),undefined);
assert.ok(observeProblem(prism,[{...answer,choices:[...answer.choices]}],[observeDemo(prism)],[['正方形']]));
assert.ok(observeProblem({...prism,from:'右'},[],[observeDemo(prism)],[]));
assert.deepEqual(mathDrawing({tool:prism,blanks:[],lines:1,prompt:'正对前面'}).frames.map(f=>f.action?.gesture),['tap','swipe','tap',undefined]);
const A:Vec=[-1,0,0],B:Vec=[1,0,0];
for(const view of ['右','左'] as const){
  const {project}=projection([A,B,front],looking(view),[400,170,640,256]);
  const [x,y,z]=project(A), [u,v,w]=project(B);
  assert.ok(nearly(x,u)&&nearly(y,v));
  assert.equal(z>w,view==='左');
}
for(const turn of [-132,102,132]) {
  const t:Observe={...prism,turn,view:'上'};
  const view0=viewAxes(sight(t,0)), view1=viewAxes(sight(t,1));
  const unit=(v:Vec)=>Math.hypot(dot(v,view0.x),dot(v,view0.y));
  assert.deepEqual(view0.z,view1.z);
  for(const v of [right,down,front])assert.ok(nearly(unit(v),Math.hypot(dot(v,view1.x),dot(v,view1.y))));
}
console.log('观察者左右、俯视朝向、相对面、遮挡和整体转动通过');
