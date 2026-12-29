/** 四到八边形遍历所有候选对角线子集，合法剖分数应为相应卡特兰数。不许交叉、重复边和未分完的原图。 */
import assert from 'node:assert/strict';
import {diagonalsMark,fanWork,diagonalInk,fanPoints,readDiagonals,type PolygonFan} from '../src/schema/legacy-math/polygon-fan.ts';
import {polygonFanProblem,polygonFanTool} from '../src/schema/legacy-math/polygon-fan-source.ts';
import {mathDrawing} from '../src/schema/legacy-math/model.ts';
import {vertices} from '../src/schema/legacy-math/polygon.ts';
for(const sides of [4,5,6,7,8]){
  const tool:PolygonFan={kind:'polygonFan',sides,asks:['个数','内角和']};
  const [a,b]=['个数','内角和'].map(label=>({kind:'digits' as const,label}));
  const d={kind:'diagonals' as const,label:'分割',sides},blanks=[d,a,b],{keys,demo,sample}=fanWork(tool);
  assert.equal(polygonFanProblem(tool,blanks,demo,keys.map(v=>[v])),undefined);
  assert.ok(polygonFanProblem(tool,blanks,demo,[['0'],['1'],['180']]));
  assert.equal(mathDrawing({tool,blanks,lines:2,prompt:'连线'}).frames.length,sides+1);
  assert.equal(vertices(fanPoints(tool))?.length,sides);
  assert.equal(diagonalsMark(d,diagonalInk(sample)),keys[0]);
  assert.equal(diagonalsMark(d,diagonalInk([[0,1]])),'重复了外框');
  assert.equal(diagonalsMark(d,diagonalInk([[0,2],[1,3]])),'内部有交点');
  assert.equal(readDiagonals(sides,diagonalInk([[0,2],[2,0]])),undefined);
  type Edge=[number,number];
  const all:Edge[]=[];let count=0;
  for(let i=0;i<sides;i++)for(let j=i+2;j<sides;j++)if(i||j<sides-1)all.push([i,j]);
  function check(next:number,edges:Edge[]){
    if(edges.length===sides-3){count+=Number(diagonalsMark(d,diagonalInk(edges))===keys[0]);return;}
    for(let i=next;i<all.length;i++)check(i+1,edges.concat([all[i]]));
  }
  check(0,[]);assert.equal(count,[2,5,14,42,132][sides-4]);
}
assert.ok(!polygonFanTool.safeParse({kind:'polygonFan',sides:6,shape:'梯形',asks:['内角和']}).success);
console.log('凸多边形所有不交叉三角剖分通过');
