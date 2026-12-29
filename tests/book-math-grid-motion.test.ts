/** 检查独立作图的等价画法。斜轴翻折后横纵坐标互换，先补再移的图形必须两处都画全。 */
import assert from 'node:assert/strict';
import {gridMotionProblem,gridMotionTool,type GridSpec} from '../src/schema/legacy-math/grid-motion-source.ts';
import {latticeTraceMark,gridWork,gridAnswer,gridEdges} from '../src/schema/legacy-math/grid-motion.ts';
import {mathDrawing} from '../src/schema/legacy-math/model.ts';
const half:GridSpec={width:10,height:10,paths:[[[1,1],[2,6],[5,9],[9,9]]],axis:'斜'};
const flag:GridSpec={width:20,height:10,paths:[[[4,4],[4,1],[6,3],[4,3]]],moves:[[9,0],[0,5]],dotted:true};
const house:GridSpec={width:19,height:7,paths:[[[4,1],[1,3],[4,3]],[[2,3],[2,6],[4,6]]],axis:4,moves:[[10,0]]};
assert.deepEqual(gridWork(half).other[0],[[1,1],[6,2],[9,5],[9,9]]);
assert.deepEqual(gridWork(flag).translations[1].target[0],[[13,9],[13,6],[15,8],[13,8]]);
assert.deepEqual(gridWork(house).translations[0].target[3],[[16,3],[16,6],[14,6]]);
const blank:GridSpec={width:13,height:20,paths:[[[1,1],[1,5],[4,5],[1,1]]],moves:[[7,0],[0,12]]};
assert.equal(gridMotionTool.safeParse({kind:'gridMotion',map:blank,freeSheet:true}).success,true);
assert.equal(gridMotionTool.safeParse({kind:'gridMotion',map:{...blank,height:21}}).success,false);
assert.deepEqual(gridWork(blank).translations[1].target[0],[[8,13],[8,17],[11,17],[8,13]]);
for(const map of [half,flag,house,blank]){
  const tool=gridMotionTool.parse({kind:'gridMotion',map});
  const {lines,translations,demo,pairs}=gridWork(map),b={kind:'latticeTrace' as const,map,label:'画图'};
  const blanks=map.dotted?[b,{kind:'digits' as const,label:'格数'}]:[b];
  const keys=map.dotted?[[gridAnswer],['9']]:[[gridAnswer]];
  assert.equal(gridMotionProblem(tool,blanks,demo,keys),undefined);
  assert.ok(gridMotionProblem(tool,blanks,demo,[['空']]));
  assert.equal(mathDrawing({tool,lines:demo.length,prompt:'画一画',blanks}).frames.length,pairs.length+Number(!!map.axis)+translations.length+3);
  assert.equal(latticeTraceMark(b,lines),gridAnswer);
  assert.equal(latticeTraceMark(b,[...lines,...gridEdges(map.paths)]),gridAnswer);
  assert.equal(latticeTraceMark(b,lines.slice(0,-1)),'还有线段未画');
  assert.equal(latticeTraceMark(b,[...lines,[[0,0],[1,1]]]),'另有线段');
  assert.equal(latticeTraceMark(b,[[[0,0],[2.3,1]]]),undefined);
  assert.equal(latticeTraceMark(b,[[[0,0],[23,0]]]),undefined);
}
assert.equal(latticeTraceMark({map:half},[[[8,4],[6,2]],[[8,4],[9,5]],[[9,9],[9,5]],[[1,1],[6,2]]]),gridAnswer);
for(const map of [{...flag,moves:[[3,2],[0,-1]]},{...half,width:9},{...house,moves:[[13,0]]},{...flag,moves:undefined}])
  assert.equal(gridMotionTool.safeParse({kind:'gridMotion',map}).success,false);

// 同一个风筝允许向两边转，但轮廓和骨架必须按同一个方向转过去。
const kite:GridSpec={width:16,height:8,paths:[[[8,5],[6,2],[8,1],[10,2],[8,5]],[[6,2],[10,2]],[[8,1],[8,5]]],
  turn:{center:[8,5],name:'A',way:'任选'}};
const {lines,alternative}=gridWork(kite);
assert.deepEqual(lines[0],[[8,5],[11,3]]);
assert.deepEqual(alternative[0],[[8,5],[5,7]]);
assert.equal(gridMotionTool.safeParse({kind:'gridMotion',map:kite}).success,true);
for(const way of ['顺','逆','任选'] as const){
  const map={...kite,turn:{...kite.turn!,way}};
  for(const [i,d] of [lines,alternative].entries())
    assert.equal(latticeTraceMark({map},d)===gridAnswer,way==='任选'||way===(i?'逆':'顺'));
  assert.notEqual(latticeTraceMark({map},[...lines.slice(0,4),...alternative.slice(4)]),gridAnswer);
  assert.notEqual(latticeTraceMark({map},[...lines,...alternative]),gridAnswer);
}
const slash:GridSpec={width:10,height:10,axis:'反斜',paths:[[[1,9],[1,5],[4,2],[9,1]]]};
assert.deepEqual(gridWork(slash).other[0],[[1,9],[5,9],[8,6],[9,1]]);
const three:GridSpec={width:19,height:11,separate:[[7,0],[-6,0],[0,-3]],
  paths:[[[1,3],[5,3]],[[11,5],[8,7]],[[14,6],[16,5]]]};
assert.deepEqual(gridWork(three).lines,[[[8,3],[12,3]],[[5,5],[2,7]],[[14,3],[16,2]]]);
for(const map of [three,slash,kite]){
  const tool=gridMotionTool.parse({kind:'gridMotion',map});
  const {pairs,demo,translations}=gridWork(map);
  assert.equal(mathDrawing({tool,lines:demo.length,prompt:'动一动',blanks:[]}).frames.length,pairs.length+Number(!!pairs.length)+translations.length+3);
}
for(const map of [{...kite,axis:2},{...kite,width:11},{...kite,turn:{...kite.turn,center:[20,1]}},{...kite,moves:[[1,0]]},
  {...three,separate:[[2,0]]},{...three,axis:2},{...slash,width:9}])
  assert.equal(gridMotionTool.safeParse({kind:'gridMotion',map}).success,false);

import {fishPaths,sampleGridInk} from '../src/schema/legacy-math/grid-motion.ts';
{
  const map:GridSpec={width:14,height:8,paths:fishPaths,fish:true,moves:[[4,0]]};
  assert.ok(gridMotionTool.safeParse({kind:'gridMotion',map}).success);
  const {lines}=gridWork(map);
  assert.deepEqual(lines[0],[[11,4],[10,3]]);
  assert.deepEqual(lines.at(-1),[[12,1],[11,2]]);
  const all=sampleGridInk(map);
  assert.equal(latticeTraceMark({map},all),gridAnswer);
  assert.notEqual(latticeTraceMark({map},lines),gridAnswer);
  assert.notEqual(latticeTraceMark({map},[...lines,[[10,4]]]),gridAnswer);
  assert.notEqual(latticeTraceMark({map},[...lines.slice(0,4),[[11,4]]]),gridAnswer);
  assert.equal(latticeTraceMark({map},[...all,[[11,4]]]),undefined);
  assert.ok(!gridMotionTool.safeParse({kind:'gridMotion',map:{...map,paths:[fishPaths[0]]}}).success);
}
