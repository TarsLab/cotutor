/** 年历比较和自选月历覆盖跨六周、星期日开头、闰日、七八月都凸起。 */
import assert from 'node:assert/strict';
import { monthCells,monthLength } from '../src/schema/legacy-math/calendar.ts';
import { almanacList,knuckleSteps,sheetDays,trialMonth,type Almanac } from '../src/schema/legacy-math/almanac.ts';
import { almanacTool,almanacProblem } from '../src/schema/legacy-math/almanac-source.ts';
import { mathDrawing } from '../src/schema/legacy-math/model.ts';

for(let year=1997;year<=2032;year++)for(let month=1;month<=12;month++){
  const cells=monthCells(year,month);
  assert.deepEqual(trialMonth(cells[0].col,cells.length),cells.map(({col,row,day})=>({col,row,day})));
  assert.ok(sheetDays(year,month).every(({x,y})=>x>90&&x<720&&y<=305));
}
for(let i=2;i<=12;i++)assert.ok(almanacList(i).every(p=>p.x>=p.w/2&&p.x+p.w/2<=800&&p.y>=p.h/2&&p.y+p.h/2<=340));
assert.deepEqual(knuckleSteps.flatMap(({peak},i)=>peak?[i+1]:[]),[1,3,5,7,8,10,12]);
const feb={mode:'february' as const,years:[1900,2000]};
const a=(view:Almanac['view']):Almanac=>({kind:'almanac',view});
const month=a({mode:'arrange',year:2026,month:3,day:31,tryYear:'今年'});
for(const [tool,n] of [[a(feb),2],[a({...feb,years:[2016,2020,2024]}),3],[a({mode:'knuckles'}),4],
    [a({mode:'year',year:2024}),4],[month,4]] as const){
  assert.ok(almanacTool.safeParse(tool).success);
  assert.equal(mathDrawing({tool,prompt:'日历',blanks:[],lines:1}).frames.length,n+1);
  assert.equal(almanacProblem(tool,[],[]),undefined);
}
assert.equal(sheetDays(2026,3)[30].row,5);
assert.equal(almanacTool.safeParse({...month,view:{...month.view,month:2}}).success,false);
assert.equal(almanacTool.safeParse(a({...feb,years:[1996,1996]})).success,false);
const check=(t:Almanac,n:number[])=>almanacProblem(t,n.map(()=>({kind:'digits',label:'天数'})),n.map(v=>[String(v)]));
assert.equal(check(a(feb),[28,29]),undefined);
assert.ok(check(a(feb),[29,29]));
assert.ok(check(month,[1]));
for(let n=1;n<=12;n++){
  const question=a({mode:'knuckles',month:n});
  assert.equal(almanacTool.safeParse(question).success,n!==2);
  if(n===2)continue;
  const days=monthLength(2024,n);
  assert.equal(check(question,[days]),undefined);
  assert.ok(check(question,[61-days]));
}
for(const year of [2023,2024])assert.equal(check(a({mode:'year',year}),[12,7,4,monthLength(year,2)]),undefined);
console.log('试排和实际公历对照 432 个月，另查七八月、平闰年与不核对的个人日期');
