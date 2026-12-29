/** 用不同起点和独立计数核对每一档，特别检查 10 分变为扣 6 分时的变化，以及越界、重复记录。 */
import assert from 'node:assert/strict';
import {twoKindsProblem,twoKindsTool} from '../src/schema/legacy-math/two-kinds-source.ts';
import {exchangeInk,exchangeWork,readExchange,exchangeCell} from '../src/schema/legacy-math/two-kinds.ts';
const data={kind:'twoKinds',names:['排球','篮球'],piece:'个',unit:'元',count:6,total:360,values:[58,62],start:'少'};
for(const [count,total,a,b,n] of [[6,360,58,62,3],[10,26,2,3,6],[30,266,7,11,14],[40,112,2,4,16],
    [8,38,4,6,3],[12,32,2,3,8],[9,21,2,3,3],[8,64,-6,10,7],[10,36,-6,10,6],[16,16,-6,10,7]]){
  for(const start of a<0?['多']:['多','少']){
    const t=twoKindsTool.parse({...data,count,total,values:[a,b],start});
    const w=exchangeWork(t);
    assert.deepEqual(w.keys,[count*(start==='少'?a:b),b-a,count-n,n].map(String));
    const keys=w.keys.map(s=>[s]),blanks=keys.map(()=>({label:'数量',kind:'digits' as const}));
    assert.equal(twoKindsProblem(t,blanks,w.demo,keys),undefined);
    assert.ok(twoKindsProblem(t,blanks,w.demo,keys.map((v,i)=>i===1?['0']:v)));
    for(let j=0;j<=count;j++){
      const status=readExchange(t,exchangeInk(Array.from({length:j},(_,i)=>count-1-i)))!;
      assert.equal(status.high+status.low,count);
      assert.equal(status.sum===total,j===w.times);
    }
  }
}
const t=twoKindsTool.parse(data);
assert.equal(readExchange(t,exchangeInk([0,0])),undefined);
assert.equal(readExchange(t,exchangeInk([6])),undefined);
for(const v of [{total:361},{total:348},{values:[62,58]},{values:[58,58]},{count:8,values:[-6,10],total:64}])
  assert.equal(twoKindsTool.safeParse({...data,...v}).success,false);
for(let n=2;n<=40;n++)for(let i=0;i<n;i++){
  const {x,y}=exchangeCell(n,i);
  assert.ok(x>72&&x<728&&y>68&&y<218);
}
