/** 试摆只改位置，原图方向和翻面状态不能被抹掉。 */
import assert from 'node:assert/strict';
import { travel,moving,partners,type Overlay } from '../src/schema/book-math-motion.ts';
import { overlayTool,overlayProblem,motionTool } from '../src/schema/book-math-motion-source.ts';
import { mathDrawing,toggleChoice,mathMark } from '../src/schema/book-math-lesson.ts';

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
console.log('平移位置、旋转方向、翻面判别和试摆选择通过');
