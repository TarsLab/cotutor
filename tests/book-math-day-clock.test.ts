/** 钟面、计时法和营业时段。逐分钟核时针连续转动、分针回绕、正午与午夜、休息时间和时分进位。 */
import assert from 'node:assert/strict';
import { clockProgress,clockText,dayX,handPoints,timeLength,type DayClock } from '../src/schema/legacy-math/day-clock.ts';
import { clockForms,dayClockProblem,dayClockTool } from '../src/schema/legacy-math/day-clock-source.ts';
import { demoInk } from '../src/schema/book-formula-ink.ts';
import { mathDrawing } from '../src/schema/legacy-math/model.ts';
for(const [s,dots] of [['20:30',2],['20.30',1]] as const){
  const mark=demoInk(s)!;
  assert.equal(mark.ink.length,demoInk('2030')!.ink.length+dots);
  assert.ok(mark.ink.flat().every(([x,y])=>x>0&&y>0&&x<mark.width&&y<mark.height));
}
assert.equal(demoInk('：'),undefined);
assert.equal(demoInk('3:'),undefined);
const day:DayClock={kind:'dayClock',view:{mode:'span',task:'整天',ranges:[[0,720],[720,1440]]}};
const meal:DayClock={kind:'dayClock',view:{mode:'span',task:'时长',ranges:[[660,870],[990,1260]]}};
const digits=(t:DayClock,n:number[])=>dayClockProblem(t,n.map(()=>({kind:'digits',label:'时间'})),n.map(v=>[String(v)]));
const read=(minute:number,to:'24时'|'普通'='24时'):DayClock=>({kind:'dayClock',view:{mode:'read',minute,to}});
const text=(t:DayClock,forms:string[])=>dayClockProblem(t,[{kind:'text',label:'时刻'}],[forms]);

for(let m=0;m<=1440;m++){
  for(const to of ['24时','普通'] as const){
    const hour=Math.floor(m/60),answer=to==='普通'?hour%12||12:hour;
    assert.equal(!digits(read(m,to),[answer]),m%60===0);
    assert.ok(digits(read(m,to),[answer+1]));
  }
  assert.equal(clockProgress(day,1+m/720).minute,m);
  assert.ok(dayX(m)>=64&&dayX(m)<=736);
  assert.equal(clockProgress(read(m),2).position,m);
  const {hour,minute}=handPoints(m);
  const dir=([x,y]:number[])=>Math.atan2(x-170,113-y);
  assert.ok(Math.abs(Math.sin(dir(hour)-m*Math.PI/360))<1e-10);
  assert.ok(Math.abs(Math.sin(dir(minute)-m*Math.PI/30))<1e-10);
  assert.equal(text(read(m),clockForms(m,false)),undefined);
  assert.equal(text(read(m,'普通'),clockForms(m,true)),undefined);
}
assert.deepEqual([0,360,720,870,1230,1440].map(m=>clockText(m)),['0:00','6:00','12:00','14:30','20:30','24:00']);
assert.equal(clockText(1230,true),'8:30');
assert.deepEqual([1,2,2.5,3].map(s=>clockProgress(meal,s).minute),[660,870,1125,1260]);
assert.equal(digits(day,[24,2]),undefined);
assert.ok(digits(day,[24,1]));
assert.equal(digits(meal,[3,30,4,30,8]),undefined);
assert.ok(digits(meal,[3,30,4,30,10]));
assert.equal(timeLength(270),'4小时30分');
assert.equal(text(read(360),['6:00','06:00','6时']),undefined);
assert.equal(text(read(990,'普通'),['4:30','4时30分','4点半']),undefined);
assert.ok(text(read(1230),['8:30']));
assert.ok(text(read(1230),['20:30','20:03']));
for(const t of [day,meal,read(0),read(1260)]){
  assert.ok(dayClockTool.safeParse(t).success);
  const plan=mathDrawing({tool:t,lines:1,prompt:'时间',blanks:[]});
  assert.equal(plan.frames.length,t.view.mode==='span'?5:4);
}
for(const view of [{mode:'read',to:'24时',minute:1441},{mode:'span',task:'时长',ranges:[[660,870],[869,1260]]},
  {mode:'span',task:'整天',ranges:[[0,1440]]},{mode:'span',task:'时长',ranges:[[1440,700]]}])
  assert.ok(!dayClockTool.safeParse({kind:'dayClock',view}).success);
console.log('1441 个分钟停点、两种计时法、独立时段合计和时针转两圈通过');
