/** 核对换板、顺序、整体移动和另一种有效拼法。空隙、覆盖、重复拿同一块均不算拼满。 */
import assert from 'node:assert/strict';
import {areaNames,assemblyInk,assemblyMark,assemblyName,placePiece,readAssembly,samplePieces,tileDemo,type Piece} from '../src/schema/legacy-math/tile-assembly.ts';
import {tileAssemblyProblem} from '../src/schema/legacy-math/tile-assembly-source.ts';
for(const n of [2,3,4] as const){
  const ps=samplePieces[n];
  const other=ps.map(([i,r,x,y]):Piece=>[i===4?3:i===3?4:i,r,x-1,y-1]).reverse();
  for(const row of [ps,other]){
    const ink=assemblyInk(row);
    assert.deepEqual(readAssembly(ink),row);
    assert.equal(assemblyMark(n,ink),areaNames[n]);
    assert.equal(assemblyMark(n,ink.slice(1)),undefined);
    assert.equal(readAssembly([ink[0],ink[0]]),undefined);
  }
  assert.equal(tileAssemblyProblem({kind:'tileAssembly',count:n},[{kind:'assembly',count:n,label:'拼图'}],tileDemo(n),[[areaNames[n]]]),undefined);
}
assert.equal(assemblyName([[2,2,0,0],[3,1,2,0],[4,3,4,0],[6,0,4,0]]),'等腰梯形');
assert.equal(assemblyName([[3,2,0,0],[4,3,4,0],[5,0,2,0],[6,0,4,0]]),'等腰梯形');
assert.equal(assemblyName([[5,0,0,0],[3,3,3,0]]),undefined);
assert.equal(assemblyName([[5,0,0,0],[3,3,0,0]]),undefined);
assert.equal(readAssembly([[[8,1],[0,0]]]),undefined);
assert.equal(readAssembly([[[1,1],[8,4]]]),undefined);
for(let i=0;i<7;i++)for(let r=0;r<8;r++){
  const p=placePiece(i,r,20,30);
  assert.deepEqual(readAssembly(assemblyInk([p])),[p]);
}
console.log('七巧板换块、旋转翻面、边界及拼接核验通过');
