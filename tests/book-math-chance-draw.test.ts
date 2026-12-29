/** 同一张卡不能连续抽出两次。比颜色时按实物个数抽，枚举同取的结果时不计顺序。 */
import assert from 'node:assert/strict';
import {chanceDrawTool,drawConclusion,chanceDrawProblem} from '../src/schema/legacy-math/chance-draw-source.ts';
import {wholeLot,leftInLot,pickFromLot,sortLot,triples} from '../src/schema/legacy-math/chance-draw.ts';
const cards={kind:'chanceDraw',item:'节目卡',ask:'抽签',lot:['唱歌','跳舞','朗诵'].map(name=>({name,count:1}))};
for(const [i,expected] of ['唱歌、跳舞、朗诵','唱歌、朗诵','唱歌'].entries()){
  const t=chanceDrawTool.parse({...cards,removed:i?['跳舞','朗诵'].slice(0,i):undefined});
  assert.equal(drawConclusion(t)?.keys[0],expected);
}
for(const removed of [['唱歌','唱歌'],['跳舞','唱歌','朗诵'],['讲故事']])assert.equal(chanceDrawTool.safeParse({...cards,removed}).success,false);
const lot=[{name:'红',count:7},{name:'蓝',count:3},{name:'黄',count:2}];
const pool=wholeLot(lot);
const t=chanceDrawTool.parse({kind:'chanceDraw',item:'棋子',ask:'同取',lot});
assert.equal(pickFromLot(pool,1,()=>.5)[0],'红');
assert.deepEqual(pickFromLot(pool,3,()=>.999),['黄','黄','蓝']);
assert.equal(pool.length,12);
assert.equal(leftInLot(lot,['黄','黄','黄']),undefined);
assert.equal(triples(lot).length,10);
const cases=new Set<string>();
for(let i=0;i<12;i++)for(let j=0;j<11;j++)for(let k=0;k<10;k++){
  const f=[(i+.5)/12,(j+.5)/11,(k+.5)/10];
  cases.add(sortLot(lot,pickFromLot(pool,3,()=>f.shift()!)));
}
const all=drawConclusion(t)!;
assert.deepEqual(new Set(all.keys[0].split('、')),cases);assert.equal(cases.size,9);
const b={kind:'choice' as const,label:'可能的结果',many:true as const,choices:triples(lot)};
assert.equal(chanceDrawProblem(t,[b],all.demo,[all.keys]),undefined);
assert.ok(chanceDrawProblem(t,[b],all.demo,[['黄黄黄']]));
const box={kind:'chanceDraw',item:'棋子',lot:[{name:'红',count:8}],right:['红','黄','绿','蓝'].map(name=>({name,count:2}))};
for(const [ask,target,answer] of [['一定','红','左盒'],['可能','绿','右盒'],['不可能','绿','左盒'],['更容易','蓝','右盒']]){
  assert.equal(drawConclusion(chanceDrawTool.parse({...box,ask,target}))?.keys[0],answer);
}
assert.equal(chanceDrawTool.safeParse({...box,ask:'更容易',target:'红',lot}).success,false);
assert.equal(chanceDrawTool.safeParse({...t,lot:[...lot,lot[0]]}).success,false);
