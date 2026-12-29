/** 线段分组允许调换次序、颜色，直角要落在两个线段上，长短线段和共线分段分开计数。 */
import assert from 'node:assert/strict';
import {edgeDemo,edgeAnswers,edgeCode,edgeInk,edgeRelations,edgeGroupsMark,chooseEdge,readEdges,type EdgeState} from '../src/schema/legacy-math/edge-sort.ts';
import {edgeSortTool} from '../src/schema/legacy-math/edge-sort-source.ts';
const edges=[[[160,70],[640,70]],[[640,70],[640,270]],[[640,270],[160,270]],[[160,270],[160,70]]];
const t=edgeSortTool.parse({kind:'edgeSort',mode:'涂平行',edges});
assert.deepEqual(edgeRelations(t),[[0,2],[1,3]]);
const r={...t,mode:'找垂直' as const};
assert.equal(edgeRelations(r).length,4);
assert.equal(edgeAnswers({...r,want:2}).length,6);
let v:EdgeState={groups:[],colors:[]};
for(const i of [2,0,1,3])v=chooseEdge(v,i,i%2?4:2);
assert.equal(edgeGroupsMark(4,true,edgeInk(v)),edgeAnswers(t)[0]);
v=chooseEdge(v,0,1);
assert.notEqual(edgeGroupsMark(4,true,edgeInk(v)),edgeAnswers(t)[0]);
v=chooseEdge(v,0,1);
assert.equal(v.groups.flat().length,3);
v={groups:[],colors:[]};
for(const i of [2,1,3,0,0,3])v=chooseEdge(v,i);
assert.deepEqual(edgeGroupsMark(4,false,edgeInk(v)),edgeCode([[0,3],[1,2]]));
assert.equal(edgeGroupsMark(4,false,edgeInk(chooseEdge(v,1))),undefined);
assert.equal(readEdges(4,false,[[[2,0],[1,0]],[[1,0],[2,0]]]),undefined);
assert.equal(readEdges(4,true,[[[2,4]],[[2,5]]]),undefined);
const ep=edgeSortTool.parse({kind:'edgeSort',mode:'找平行',edges:[...edges,
  [[240,70],[240,270]],[[160,70],[240,70]],[[240,70],[640,70]],[[160,270],[240,270]],[[240,270],[640,270]]],
  names:['AB','BC','CD','DA','EF','AE','EB','DF','FC']});
assert.equal(edgeRelations(ep).length,12);
assert.deepEqual(edgeDemo({...ep,count:true}),['横向9组，竖向3组','合计12组']);
assert.equal(edgeDemo(ep).length,3);
assert.equal(edgeRelations({...r,edges:[...r.edges,[[450,130],[450,210]]]}).length,4);
assert.equal(edgeSortTool.safeParse({...ep,mode:'涂平行'}).success,false);
console.log('颜色互换，长线段与分段、共线排除和两组直角通过');
