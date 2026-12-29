/** 按整分米等分的画纸。检查反向、乱序、误分八块、越界和重复落笔。 */
import assert from 'node:assert/strict';
import { mathMark,mathDrawing } from '../src/schema/legacy-math/model.ts';
import { partitionProblem,partitionTool } from '../src/schema/legacy-math/partition-source.ts';
import { partitionCuts,readDividers,type Partition,type Dividers } from '../src/schema/legacy-math/partition.ts';
import type { Point } from '../src/schema/book-lesson-story.ts';

const tool:Partition={kind:'partition',width:20,height:10,length:5,pieces:8};
const b:Dividers={kind:'dividers',width:20,height:10,label:'分玻璃'};
const answer='4列2行，每块5×5', width={kind:'digits',label:'每块宽'} as const;
const strokes:Point[][]=[[[10,10],[10,0]],[[20,5],[0,5]],[[15,0],[15,10]],[[5,10],[5,0]]];
assert.ok(partitionTool.safeParse(tool).success);
for(const props of [{width:19},{height:9},{height:10,pieces:4},{pieces:9},{length:4,pieces:10}]){
  assert.ok(!partitionTool.safeParse({...tool,...props}).success);
}
assert.equal(mathMark(b,strokes),answer);
assert.equal(mathMark(b,partitionCuts(tool).lines),answer);
assert.equal(mathMark(b,[...strokes.slice(0,3),[[4,10],[4,0]]]),'4列2行，大小不同');
assert.equal(mathMark(b,strokes.slice(1)),'3列2行，大小不同');
assert.equal(mathMark(b,[]),undefined);
for(const bad of [[[0,1],[19,1]],[[5,0],[5,10]],[[3,10],[2,0]],[[0,1.5],[20,1.5]],[[0,10],[20,10]],[[0,0]],[]] as Point[][]){
  assert.equal(readDividers(b,[...strokes,bad]),undefined);
}
assert.equal(partitionProblem(tool,[width,b],[['5'],[answer]]),undefined);
assert.ok(partitionProblem(tool,[width,b],[['4'],[answer]]));
assert.ok(partitionProblem(tool,[width,b],[['5'],['8块']]));
assert.ok(partitionProblem(tool,[width,{...b,height:9}],[['5'],[answer]]));
assert.ok(partitionProblem(tool,[b],[['5']]));
for(let a=4;a<=20;a++)for(let h=2;h<=10;h++)for(let l=2;l<=10;l++)for(let n=4;n<=16;n++){
  if(a%l||n%(a/l))continue;
  const test={...tool,width:a,height:h,length:l,pieces:n};
  if(!partitionTool.safeParse(test).success)continue;
  const {lines,columns,rows,short}=partitionCuts(test);
  assert.equal(columns*rows,n);
  assert.equal(short*l*n,a*h);
  assert.equal(mathMark({...b,width:a,height:h},lines),columns+'列'+rows+'行，每块'+l+'×'+short);
  const frames=mathDrawing({tool:test,prompt:'分块',blanks:[],lines:1}).frames;
  assert.equal(frames.length,columns+rows+1);
}
console.log('整张等分、乱序逆向和八块不等大的核对通过');
