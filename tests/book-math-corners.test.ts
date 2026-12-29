/** 用同一顶点上的四条射线、四边形的对角线、分开的角和曲线检查标角与计数。 */
import assert from 'node:assert/strict';
import { mathDrawing, mathMark } from '../src/schema/legacy-math/model.ts';
import { cornerList, cornerPlace, cornerDemo, cornerTargets, tagInk, readTags, tagAnswers, noCorners, type Corners, type Tags } from '../src/schema/legacy-math/corners.ts';
import { cornersTool, cornersProblem } from '../src/schema/legacy-math/corners-source.ts';
import { kinds } from '../src/schema/legacy-math/angle.ts';

const rays:Corners={kind:'corners',mode:'数角',points:[[301,282],[200,60],[404,60],[565,118],[594,282]],edges:[[0,1],[0,2],[0,3],[0,4]]};
const quad:Corners={...rays,points:[[156,68],[577,68],[464,272],[259,272]],edges:[[0,1],[1,2],[2,3],[3,0],[0,2]]};
const slit:Corners={kind:'corners',mode:'标角',points:[[166,57],[341,57],[551,57],[551,273],[397,273],[166,273]],
  edges:[[0,1],[1,2],[2,3],[3,4],[4,5],[5,0],[1,4]]};
const arch:Corners={kind:'corners',mode:'标角',points:[[204,234],[301,234],[493,234],[590,234]],
  edges:[[0,1],[2,3]],curves:[[0,[204,42],[590,42],3],[1,[301,121],[493,121],2]]};
const triangle:Corners={kind:'corners',mode:'分类',points:[[239,282],[239,60],[461,282]],edges:[[0,1],[1,2],[2,0]]};
const cross:Corners={kind:'corners',mode:'数角',points:[[310,171],[88,125],[532,217],[184,256],[436,86]],edges:[[0,1],[0,2],[0,3],[0,4]]};
for(const [t,n] of [[rays,6],[quad,8],[slit,8],[cross,4],[triangle,3],[arch,0],[{...slit,mode:'标直角'},4],
  [{...triangle,mode:'数直角'},1]] as [Corners,number][]){
  assert.deepEqual(cornersTool.parse(t),t);
  assert.equal(cornerTargets(t).length,n);
  const demo=[cornerDemo(t)];
  const problem=cornersProblem(t,[],demo,[]);
  assert.equal(problem,undefined);
  assert.ok(cornersProblem(t,[],['试试再找一个'],[]));
  if(t.mode==='数角' || t.mode==='数直角'){
    const b={kind:'digits' as const,label:'个数'};
    assert.equal(cornersProblem(t,[b],demo,[[String(n)]]),undefined);
    assert.ok(cornersProblem(t,[b],demo,[[String(n+1)]]));
  }
  const frames=mathDrawing({tool:t,prompt:'找角',lines:1,blanks:[]}).frames;
  for(const f of frames.slice(0,-1)){
    const [x,y]=f.action!.from;
    assert.ok(x>0&&x<800&&y>0&&y<340);
  }
}
assert.deepEqual(cornerList(rays).map(w=>w.depth),[0,0,0,1,1,2]);
assert.deepEqual(cornerList(triangle).map(w=>w.type),['直角','锐角','锐角']);
assert.deepEqual(cornerList(slit).filter(w=>w.v===1).map(w=>cornerPlace(slit,w)),['上方中间顶点朝左下的角','上方中间顶点朝右下的角']);
assert.equal(cornerPlace(arch,cornerList(arch)[0]),'左侧的连接处');
assert.equal(cornerDemo(arch),'0个角');
for(const t of [slit,arch,triangle,{...slit,mode:'标直角' as const},{...triangle,mode:'指角' as const}]){
  if(t.mode==='数角'||t.mode==='数直角'||t.mode==='认角') continue;
  const list=cornerList(t);
  const field:Tags={kind:'tags',count:list.length,mode:t.mode,label:'请标角'};
  const keys=tagAnswers(t);
  assert.equal(cornersProblem(t,[field],[cornerDemo(t)],[keys]),undefined);
  assert.ok(cornersProblem(t,[field],[cornerDemo(t)],[['错位']]));
  assert.equal(mathMark(field,[]),undefined);
  assert.equal(keys.includes(mathMark(field,noCorners)!),t===arch);
  const picks=new Map(cornerTargets(t).reverse().map(i=>[i,t.mode==='分类'?kinds.indexOf(list[i].type!)+1:0]));
  if(t.mode==='指角'){
    for(const entry of picks)assert.ok(keys.includes(mathMark(field,tagInk(new Map([entry])))!));
    assert.equal(readTags(field,tagInk(picks)),undefined);
  }else if(picks.size){
    const pen=tagInk(picks);
    assert.ok(keys.includes(mathMark(field,pen)!));
    assert.equal(mathMark(field,pen.concat(pen[0].length?[pen[0]]:[])),undefined);
    assert.ok(!keys.includes(mathMark(field,pen.slice(1))!));
  }
  for(const bad of [[[[1,10]]],[[[1.2,50]]],[[[88,50]]],[[[0,50]]],[[[1,50],[1,50]]]] as [number,number][][][])
    assert.equal(mathMark(field,bad),undefined);
}
for(const edges of [[[0,0]],[[0,4]],[[1,0],[0,1]]]) assert.ok(!cornersTool.safeParse({...triangle,edges}).success);
console.log('同一顶点的合角、交叉口、折线与曲线、显式未找到角及逐个标角通过');
