/** 两套卡片轮流摸，验示例、平局、放回原位、收起再开和非法多摸。 */
import assert from 'node:assert/strict';
import type { Point } from '../src/schema/book-lesson-story.ts';
import { mathDrawing,mathMark,type MathBlank } from '../src/schema/legacy-math/model.ts';
import { digitGameProblem,digitGameTool } from '../src/schema/legacy-math/digit-game-source.ts';
import { readDeal, takeCard, playCard, gameExample, dealDemo, dealText, signs } from '../src/schema/legacy-math/digit-game.ts';

const b:MathBlank={kind:'deal',label:'甲和乙'}, t={kind:'digitGame'} as const;
assert.ok(digitGameTool.safeParse(t).success);
assert.ok(!digitGameTool.safeParse({...t,rows:gameExample}).success);
assert.equal(digitGameProblem(t,[b],[dealDemo],[['符号相符']]),undefined);
assert.ok(digitGameProblem(t,[b],[dealDemo],[['＞']]));
assert.equal(mathDrawing({tool:t,blanks:[b],lines:1,prompt:'组数'}).frames.length,6);
function preset(a:string,c:string) {
  return Array.from({length:12},(_,i):Point[]=>{
    const j=Math.floor(i/2);
    return i%2?[[j+1,20+Number(c[j])]]:[[j+2,20+Number(a[j+1])]];
  });
}
const trial=preset(gameExample[0],gameExample[1]);
assert.equal('举例：'+dealText(readDeal([...trial,[[11,3]]])!),dealDemo);
assert.equal(mathMark(b,[...trial,[[11,3]]]),'符号相符');
assert.equal(mathMark(b,[...trial,[[11,1]]]),'符号不同');
assert.equal(mathMark(b,[...preset('9876540','9876540'),[[11,2]]]),'符号相符');
for(const bad of [preset('9999912','8775410'),[[[1,28]]],[[[0,25]],[[1,22]]],[[[3,22]],[[7,23]]],
  [[[3,22]],[[2,24]],[[3,24]]],[[[0,1]]],[[[1,25.7]]],[...trial,[[0,25]]],[...trial,[[11,4]]],[[[1,22],[1,23]]]] as Point[][][])
  assert.equal(readDeal(bad),undefined);
let seed=481;
const rand=()=>((seed=seed*16807%2147483647)/2147483647);
let leading=0;
for(let run=0;run<5000;run++){
  let ink:Point[][]=[];
  const rows=['9______'.split(''),'______0'.split('')];
  for(let i=0;i<12;i++) {
    const next=takeCard(ink,rand());
    assert.equal(next.length,ink.length+1);
    assert.equal(takeCard(next,rand()),next);
    assert.equal(mathMark(b,next),undefined);
    const snap=readDeal(JSON.parse(JSON.stringify(next)))!;
    assert.equal(snap.left.reduce((a,c)=>a+c),17-i);
    assert.equal(snap.player,i%2);
    const open=rows[i%2].flatMap((v,j)=>v==='_'?[j]:[]);
    const col=open[Math.floor(rand()*open.length)];
    assert.equal(playCard(next,i%2?7:1),next);
    rows[i%2][col]=String(snap.hand);
    ink=playCard(next,col+1);
    assert.equal(readDeal(ink)!.hand,undefined);
  }
  const [a,c]=rows.map(r=>r.join(''));
  if(c[0]==='0')leading++;
  for(let n=0;n<=9;n++) assert.ok((a+c).split(String(n)).length<=3);
  assert.equal(takeCard(ink,rand()),ink);
  for(const [i,s] of signs.entries()){
    const expected=+a<+c?'＜':+a>+c?'＞':'＝';
    const move:Point[][]=[...ink,[[11,i+1]]];
    assert.equal(dealText(readDeal(move)!),a+s+c);
    assert.equal(mathMark(b,move),s===expected?'符号相符':'符号不同');
  }
}
assert.ok(leading>0);
console.log('5000 局轮换、牌数、暂存、首位零和平局通过');
