/** 平移不改变方向，纯旋转改变方向，两种都排除翻面。逐个核对手动旋转能达到的朝向。 */
import assert from 'node:assert/strict';
import { travel,moving,partners,overlayMatches,trialTurn,turnStep,type Overlay } from '../src/schema/legacy-math/motion.ts';
import { overlayTool,overlayProblem,motionTool } from '../src/schema/legacy-math/motion-source.ts';
import { mathDrawing,toggleChoice,mathMark } from '../src/schema/legacy-math/model.ts';

const t:Overlay={kind:'overlay',from:1,item:'fish',poses:[
  {x:120,y:80,angle:0},{x:365,y:210,angle:0},{x:560,y:80,angle:0,flip:true},{x:720,y:225,angle:90},
]};
assert.ok(overlayTool.safeParse(t).success);
assert.deepEqual(partners(t),[0,2,3]);
const field={kind:'choice' as const,label:'涂色',many:true as const,choices:['1','3','4']};
assert.equal(overlayProblem(t,[field],[['1']]),undefined);
assert.ok(overlayProblem(t,[field],[['1、3']]));
assert.ok(overlayProblem(t,[field],[['1、4']]));
assert.ok(!overlayTool.safeParse({...t,from:4}).success);
assert.ok(!overlayTool.safeParse({...t,poses:[...t.poses,t.poses[0]]}).success);
const frames=mathDrawing({tool:t,lines:1,prompt:'试摆',blanks:[field]}).frames;
assert.equal(frames.length,5);
assert.deepEqual(frames[1].action,{gesture:'drag',from:[365,210],to:[120,80]});
assert.equal(mathMark(field,toggleChoice(field,[],0)),'1');
assert.ok(!motionTool.safeParse({kind:'motion',item:'lift',reverse:true}).success);
const [,start,end]=travel({kind:'motion',item:'clock',reverse:true});
assert.ok(end[0] < start[0]);
assert.deepEqual(moving([1,2],[9,8],.5),[5,5]);
const test:Overlay={kind:'overlay',item:'triangle',turn:true,from:0,poses:[
  {x:100,y:72,angle:0},{x:300,y:72,angle:0,flip:true},{x:500,y:72,angle:180},{x:700,y:72,angle:0},
  {x:200,y:237,angle:18},{x:400,y:237,angle:0},{x:600,y:237,angle:0},
]};
const slide={...test,turn:undefined};
const printed={...field,onPage:true as const,choices:['2','3','4','5','6','7']};
assert.ok(overlayTool.safeParse(test).success);
assert.ok(!overlayTool.safeParse({...test,item:'fish'}).success);
assert.deepEqual(overlayMatches(test),[2,4]);
assert.deepEqual(overlayMatches(slide),[3,5,6]);
assert.equal(overlayProblem(test,[printed],[['3、5']]),undefined);
assert.equal(overlayProblem(slide,[printed],[['4、6、7']]),undefined);
assert.ok(overlayProblem(test,[printed],[['2、3、5']]));
assert.ok(overlayProblem(slide,[printed],[['3、5']]));
for(const i of [0,1])for(let angle=0;angle<360;angle++){
  const poses=test.poses.map((p,index)=>index===2?{...p,angle,flip:i?true as const:undefined}:p);
  const check={...test,poses};
  assert.equal(overlayTool.safeParse(check).success,angle%turnStep===0);
  if(angle%turnStep!==0)continue;
  assert.equal(overlayMatches(check).includes(2),!i&&angle!==0);
  if(angle)assert.equal((360+trialTurn(poses[0],poses[2]))%360,angle);
}
assert.ok(mathDrawing({tool:test,blanks:[printed],lines:1,prompt:'转'}).frames.slice(0,-1).every(f=>f.action?.gesture==='tap'));
console.log('平移位置、旋转方向、翻面判别和试摆选择通过');
