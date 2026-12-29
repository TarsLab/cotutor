/** 比较教材中斜放的每排格数、正方形不同拼法的外边和全部小长方形的面积。 */
import assert from 'node:assert/strict';
import { gridSquares,type AreaGrid } from '../src/schema/legacy-math/area-grid.ts';
import { areaGridProblem,areaGridTool } from '../src/schema/legacy-math/area-grid-source.ts';
import { mathDrawing } from '../src/schema/legacy-math/model.ts';

const b={kind:'digits' as const,label:'面积'};
const tilted:AreaGrid={kind:'areaGrid',pattern:['0010','0111','1110','0100'],tilt:true};
assert.deepEqual(gridSquares(tilted).rows.map(r=>r.length),[3,2,3]);
assert.equal(areaGridProblem(tilted,[b],[['8']]),undefined);
assert.ok(!areaGridTool.safeParse({...tilted,pattern:['01','111']}).success);
assert.ok(!areaGridTool.safeParse({...tilted,pattern:['00']}).success);
const shape=(pattern:string[]):AreaGrid=>({kind:'areaGrid',pattern,outline:true});
for(const [pattern,n] of [[['010','111'],10],[['1111'],10],[['11','11'],8],[['111','100'],10]] as const){
  const t=shape([...pattern]);
  assert.equal(areaGridProblem(t,[b,b],[['4'],[String(n)]]),undefined);
  assert.ok(areaGridProblem(t,[b,b],[['4'],['16']]));
  const {tiles,edges,ring,rows}=gridSquares(t);
  assert.equal(tiles.length,4);
  assert.equal(ring.length,n);
  ring.forEach((e,i)=>assert.deepEqual(e.b,ring[(i+1)%ring.length].a));
  assert.equal(edges.reduce((n,e)=>n+e.count,0),16);
  assert.equal(mathDrawing({tool:t,prompt:'看外面',lines:1,blanks:[b,b]}).frames.length,rows.length+2);
}
assert.ok(areaGridProblem(shape(['101']),[b,b],[['2'],['8']]));
for(let n=1;n<=8;n++)for(let m=1;m<=6;m++){
  const {tiles,boundary}=gridSquares(shape(Array(m).fill('1'.repeat(n))));
  assert.equal(tiles.length,n*m);
  assert.equal(boundary.length,2*(n+m));
}
console.log('按画面从上往下数格，拼图的周长不计接缝');
