/** 同时出发，两边每次的路程可以不同。既看每个时段的落点，也检查从题图时刻起余下的时间。 */
import assert from 'node:assert/strict';
import { mathMark, mathDrawing } from '../src/schema/legacy-math/model.ts';
import { meetingTool, meetingProblem } from '../src/schema/legacy-math/meeting-source.ts';
import { meetDemo, travel, tripInk, tripTicks, type Meeting, type Trip } from '../src/schema/legacy-math/meeting.ts';

const t:Meeting={kind:'meeting',parts:9,left:1,right:2,minutes:10,km:18,mode:'再走'};
const field:Trip={kind:'trip',parts:9,label:'画位置'};
assert.deepEqual(travel(t),{count:3,rows:[[1,7],[2,5],[3,3]],per:2,distance:6,time:20,fractions:['3/9','1/3']});
for(let left=1;left<=5;left++)for(let right=1;right<=5;right++)for(let count=2;count<=3;count++){
  const parts=(left+right)*count;
  if(parts>12)continue;
  const now={...t,left,right,parts,km:parts*4};
  assert.deepEqual(meetingTool.parse(now),now);
  const {rows,time,distance}=travel(now),trip={...field,parts};
  assert.equal(distance*count,now.km);
  assert.equal(time,(count-1)*now.minutes);
  assert.equal(rows[count-1][0],rows[count-1][1]);
  const key=rows.slice(1).flat().join(',');
  const fields=[trip,{kind:'digits' as const,label:'还要多久'}];
  const keys=[[key],[String(time)]];
  assert.equal(meetingProblem(now,fields,[meetDemo(now)],keys),undefined);
  assert.ok(meetingProblem(now,fields,[meetDemo(now)],[[key],[String(time+10)]]));
  const ink=tripInk(rows.slice(1).flat());
  assert.equal(mathMark(trip,ink),key);
  assert.equal(mathMark(trip,ink.slice(0,-1)),undefined);
  assert.notEqual(mathMark(trip,tripInk(rows.flat())),key);
  assert.equal(tripTicks(trip,ink.slice().reverse()),undefined);
  assert.equal(mathDrawing({tool:now,prompt:'画图',blanks:fields,lines:1}).frames.length,(count-1)*2+1);
}
for(const ticks of [[],[1],[0,-1],[1.5,2],[2,10],Array(20).fill(1)])assert.equal(mathMark(field,tripInk(ticks)),undefined);
for(const patch of [{km:20},{left:0},{right:3},{parts:10},{minutes:0}])assert.ok(!meetingTool.safeParse({...t,...patch}).success);
const first={...t,mode:'已走'} as const;
const f=[{kind:'fraction' as const,label:'分数'},...['一份','合走'].map(label=>({kind:'digits' as const,label}))];
assert.equal(meetingProblem(first,f,[meetDemo(first)],[['3/9','1/3'],['2'],['6']]),undefined);
assert.ok(meetingProblem(first,f,[meetDemo(first)],[['3/9','1/3'],['2'],['12']]));
console.log('两端相向、每次的位置、已有路程和剩余时间通过');
