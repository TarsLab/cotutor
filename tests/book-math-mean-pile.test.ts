/** 移多补少的各种移法都检查原堆有无物品和总量守恒。去极值时并列也各去一个。 */
import assert from 'node:assert/strict';
import {meanWork,pourInk,pourMovesMark,replayPour,type MeanPile} from '../src/schema/legacy-math/mean-pile.ts';
import {meanPileTool,meanPileProblem} from '../src/schema/legacy-math/mean-pile-source.ts';
import {mathDrawing} from '../src/schema/legacy-math/model.ts';
const t:MeanPile={kind:'meanPile',mode:'分一分',unit:'个',names:['甲','乙','丙','丁'],values:[14,12,11,15]};
const {moves,demo,keys}=meanWork(t);
assert.deepEqual(moves,[[0,1],[3,2],[3,2]]);
const b={kind:'pourMoves' as const,values:t.values,label:'移动'};
const blanks=[b,{kind:'digits' as const,label:'结果'}];
assert.equal(meanPileProblem(t,blanks,demo,keys.map(k=>[k])),undefined);
assert.equal(mathDrawing({tool:t,prompt:'分一分',blanks,lines:2}).frames.length,6);
assert.equal(pourMovesMark(b,pourInk([[3,1],[3,2],[0,2]])),'各份相等');
assert.equal(pourMovesMark(b,pourInk([[0,1]])),'各份尚未相等');
assert.equal(replayPour([0,2],pourInk([[0,1]])),undefined);
assert.equal(replayPour(t.values,pourInk([[0,4]])),undefined);
for(let a=0;a<=15;a++)for(let b=0;b<=15;b++)for(let c=0;c<=15;c++){
  const d=24-a-b-c;
  if(d<0||d>20)continue;
  const values=[a,b,c,d];
  const {moves,mean}=meanWork({...t,values});
  assert.equal(mean,6);assert.deepEqual(replayPour(values,pourInk(moves))?.now,[6,6,6,6]);
}
const trimmed=(values:number[])=>({...t,values,names:values.map((_,i)=>String(i+1)),mode:'去两端' as const});
assert.deepEqual(meanWork(trimmed([92,99,91,93,82,95,94])).keys,['99','82','465','5','93']);
assert.deepEqual(meanWork(trimmed([2,2,4,4])).keys,['4','2','6','2','3']);
assert.deepEqual(meanWork(trimmed([7,7,7,7])).keys,['7','7','14','2','7']);
assert.equal(meanPileTool.safeParse(trimmed([7,7,8,9])).success,false);
assert.equal(meanPileTool.safeParse({...t,values:[20,21,22,21]}).success,false);
