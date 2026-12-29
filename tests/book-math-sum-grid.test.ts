/** 穷举四格，既收下横竖、方块和斜排，也拦住跳格与重复圈。核对回看时能还原未圈的组。 */
import assert from 'node:assert/strict';
import {sumGridProblem,sumGridTool} from '../src/schema/legacy-math/sum-grid-source.ts';
import {gridSample,gridSum,groupInk,readGroups,sumDescription,sumGroupsMark,type SumGroups} from '../src/schema/legacy-math/sum-grid.ts';
const t=sumGridTool.parse({kind:'sumGrid',target:340,numbers:[10,80,100,150,140,110,50,40,70,20,160,90,120,130,30,60]});
const b:SumGroups={...t,kind:'sumGroups',label:'圈数'};
const first=[0,1,2,3],next=[5,4,1,0],diag=[15,10,5,0],key='相邻四数达标';
assert.deepEqual(gridSample(t),first);
const demo=['10＋80＋100＋150＝340'];
assert.equal(sumGridProblem(t,[b],demo,[[key]]),undefined);
assert.ok(sumGridProblem(t,[b],['10＋80＋100＋150＝350'],[[key]]));
assert.ok(sumGridProblem(t,[{...b,target:320}],demo,[[key]]));
assert.ok(!sumGridTool.safeParse({...t,target:5}).success);
assert.equal(sumGroupsMark(b,groupInk([next,first,diag])),key);
assert.deepEqual(readGroups(groupInk([next],[2,3])),{done:[next],draft:[2,3]});
assert.match(sumDescription(b,groupInk([first],[2,3])),/＝340。还选了100＋150/);
for(const bad of [groupInk([first],[0]),groupInk([first,[0,0,0,0]]),groupInk([first,[3,2,1,0]]),groupInk([first,[0,1,2,16]]),groupInk([first,[1,2,3]])]){
  assert.equal(sumGroupsMark(b,bad),undefined);
}
let valid=0,matched=0;
for(let i=0;i<16;i++)for(let j=i+1;j<16;j++)for(let k=j+1;k<16;k++)for(let l=k+1;l<16;l++){
  const row=[i,j,k,l];
  if(gridSum(t,row)===340)matched++;
  if(sumGroupsMark(b,groupInk([row]))===key)valid++;
}
assert.equal(matched,86);
assert.equal(valid,26);
console.log('方阵圈数、未完的圈与全部组合通过');
