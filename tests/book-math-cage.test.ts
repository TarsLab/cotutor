/** 不固定兔的位置。枚举小图和可行头脚数，核对假设、添腿、抬脚和非法笔迹。 */
import assert from 'node:assert/strict';
import {cageTableDemo,cageColumns,cageDemo,cageInk,cagePlace,cageStart,cageValue,legPairsMark,putRabbits,readCage,solveCage} from '../src/schema/legacy-math/cage.ts';
import {cageProblem,cageTool,cageTableProblem,cageTableTool} from '../src/schema/legacy-math/cage-source.ts';

let checked=0;
for(const mode of ['全鸡','全兔','添脚','抬脚'] as const)for(let n=3;n<=40;n++)for(let r=mode==='添脚'?2:1;r<n;r++){
  const feet=2*(n-r)+4*r,t=cageTool.parse({kind:'cage',mode,heads:n,feet});
  const b={kind:'legPairs' as const,mode,heads:n,label:'试换'};
  assert.equal(solveCage(t),r);
  assert.notEqual(cageStart(t),r);
  const f=putRabbits(n,r,mode==='抬脚'),ink=cageInk(f);
  assert.deepEqual(readCage(t,ink),f);
  const value=cageValue(n,r,f.half);
  assert.equal(value,'鸡'+(n-r)+'只，兔'+r+'只，'+(f.half?'留'+feet/2:'共'+feet)+'只脚');
  assert.equal(legPairsMark(t,ink),value);
  if(f.half)assert.equal(legPairsMark(t,cageInk({...f,half:false})),undefined);
  assert.equal(cageProblem(t,[b],cageDemo(t),[[value]]),undefined);
  assert.ok(cageProblem(t,[b],cageDemo(t),[['8只兔']]));
  for(let i=0;i<n;i++){
    const {x,y}=cagePlace(n,i);
    assert.ok(x>45&&x<724&&y>55&&y<275);
  }
  checked++;
}
const fixed={heads:8,mode:'添脚' as const};
let fits=0;
for(let mask=0;mask<256;mask++){
  const f={half:false,rabbits:Array.from({length:8},(_,i)=>!!(mask&(1<<i)))};
  const value=legPairsMark(fixed,cageInk(f));
  if(!(mask&1))assert.equal(value,undefined);
  if(value==='鸡2只，兔6只，共28只脚')fits++;
}
assert.equal(fits,21);
for(const feet of [15,16,17,18,32])assert.ok(!cageTool.safeParse({...fixed,kind:'cage',feet}).success);
const ink=cageInk(putRabbits(8,6));
ink[0][3]=[2,2];
assert.equal(readCage(fixed,ink),undefined);
console.log(checked+' 种头脚与作图方向、原图 21 种添脚位置通过');

for(const [first,columns] of [[6,3],[3,4]]){
  const t=cageTableTool.parse({kind:'cageTable',heads:8,first,columns});
  const keys=cageColumns(t).flatMap(({c,r,feet})=>{
    assert.equal(c+r,8);
    assert.equal(feet,2*c+4*r);
    return [[String(r)],[String(feet)]];
  });
  const blanks=keys.map(()=>({kind:'digits' as const,label:'数量'}));
  assert.equal(cageTableProblem(t,blanks,cageTableDemo(t),keys),undefined);
  assert.ok(cageTableProblem(t,blanks,cageTableDemo(t),keys.reverse()));
}

// 四下只印出鸡 8、7、6、5，余下的五列还要补鸡数。合计十九格，按列保留原来位置。
const printed={kind:'cageTable',heads:8,chickensGiven:4};
const filled:number[]=[];
for(const [first,columns] of [[6,2],[4,3],[1,2]]){
  const t=cageTableTool.parse({...printed,first,columns});
  const numbers=cageColumns(t).flatMap(col=>col.cells);
  filled.push(...numbers);
  const keys=numbers.map(n=>[String(n)]);
  const blanks=numbers.map(()=>({kind:'digits' as const,label:'数量'}));
  assert.equal(cageTableProblem(t,blanks,cageTableDemo(t),keys),undefined);
  assert.ok(cageTableProblem(t,blanks.slice(1),cageTableDemo(t),keys.slice(1)));
}
assert.deepEqual(filled,[2,20,3,22,4,4,24,3,5,26,2,6,28,1,7,30,0,8,32]);
assert.ok(!cageTableTool.safeParse({...printed,first:4,columns:4}).success);
