/** 检查两圈零线、斜放、平周角与作图方向。独立答格只接收有效定点且连边的原笔。 */
import assert from 'node:assert/strict';
import { localMathBlank, mathDrawing, mathMark, type MathBlank } from '../src/schema/legacy-math/model.ts';
import { bearing, meterLayout, protractorDemo, rayInk, readRay, toward, type Protractor } from '../src/schema/legacy-math/protractor.ts';
import { protractorProblem, protractorTool } from '../src/schema/legacy-math/protractor-source.ts';

const draw:Protractor={kind:'protractor',mode:'画角',start:50,opening:50};
const slot:MathBlank={kind:'ray',label:'另一条边',start:50};
assert.ok(localMathBlank(slot));
assert.equal(mathMark(slot,rayInk(0,false)),undefined);
assert.equal(mathMark(slot,rayInk(0,true)),'顺时针50°');
assert.equal(mathMark(slot,rayInk(100,true)),'逆时针50°');
for(const bad of [[],[[]],[[[0,51]]],[[[361,51]]],[[[13.5,51]]],[[[1,52]]],[[[1,51],[2,50]]],[[[3,51]],[[9,51]]]])
  assert.equal(readRay(bad as [number,number][][]),undefined);
assert.match(protractorProblem(draw,[slot],['50°'],[['顺时针50°']])!,/方向/);
for(const clockwise of [true,undefined] as const) for(let start=0;start<360;start++){
  const b:MathBlank={...slot,start};
  for(let opening=1;opening<=180;opening++){
    const t={...draw,start,clockwise,opening};
    const mark=mathMark(b,rayInk(toward(t),true));
    assert.equal(mark,(opening===180?'':clockwise?'顺时针':'逆时针')+opening+'°');
    assert.equal(protractorProblem(t,[b],[protractorDemo(t)],[[mark!]]),undefined);
  }
  for(const lab of [true,false]){
    const t={...draw,start,clockwise};
    const {width,height,c,at,first,last}=meterLayout(t,lab);
    if(!lab) for(const a of mathDrawing({tool:t,blanks:[b],prompt:'画角',lines:1}).frames.map(f=>f.action)) {
      if(a && a.gesture!=='tap') assert.ok(Math.hypot(a.from[0]-a.to[0],a.from[1]-a.to[1])>=38);
    }
    assert.equal(bearing(c,first),start);
    assert.equal(bearing(c,last),toward(t));
    for(let n=0;n<=180;n++){
      const [x,y]=at(toward(t,n),1.07);
      assert.ok(x>0 && x<width && y>0 && y<height);
    }
  }
}
const slot2:MathBlank={kind:'digits',label:'度数',suffix:'°'};
const read:Protractor={...draw,mode:'读角',start:187,clockwise:true,opening:55};
assert.equal(protractorProblem(read,[slot2],['55°'],[['55']]),undefined);
assert.equal(toward(read),132);
assert.match(protractorProblem(read,[slot2],['55°'],[['55','125']])!,/刻度/);
assert.equal(protractorProblem({...read,mode:'量角',opening:45,arm:50},[slot2],['45°'],[['45','44']]),undefined);
assert.ok(!protractorTool.safeParse({...draw,opening:361}).success);
assert.match(protractorProblem({...draw,opening:181},[slot],['181°'],[['181°']])!,/半圆/);
assert.equal(protractorProblem({...draw,mode:'转角',opening:230},[slot2],['360°−130°=230°'],[['230']]),undefined);
const full={...draw,mode:'转角' as const,opening:360};
assert.match(protractorProblem({...read,opening:360},[slot2],['360°'],[['360']])!,/半圆/);
assert.equal(protractorDemo(full),'周角，360°');
const moves=(tool:Protractor)=>mathDrawing({tool,blanks:[slot2],prompt:'试试看',lines:1}).frames.map(f=>f.action?.gesture);
assert.deepEqual(moves(draw),['drag','swipe','tap','tap','swipe',undefined]);
assert.deepEqual(moves(read),['tap','swipe','tap','swipe',undefined]);
assert.deepEqual(moves(full),['tap','swipe','tap',undefined]);
assert.equal(moves({...full,opening:8})[1],'tap');
console.log('129600 组起边和转向、双圈刻度、短边、整周及不完整的画角核对通过');
