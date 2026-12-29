/** 连续四百年逐月核对大小月、星期与日期，测试两端计入以及不同起算日的配套验算。 */
import assert from 'node:assert/strict';
import { calendarDate,daySerial,leapYear,monthCells } from '../src/schema/legacy-math/calendar.ts';
import { spanSheets,type DateSpan } from '../src/schema/legacy-math/date-span.ts';
import { dateSpanProblem,dateSpanTool } from '../src/schema/legacy-math/date-span-source.ts';
import { mathDrawing } from '../src/schema/legacy-math/model.ts';
let count=0,previous=daySerial([1799,12,31]);
for(let y=1800;y<2200;y++)for(let m=1;m<=12;m++){
  const days=monthCells(y,m);
  assert.equal(days.length,new Date(Date.UTC(y,m,0)).getUTCDate());
  for(const {day,serial,row,col} of days){
    assert.equal(serial,++previous);
    assert.equal(col,(new Date(Date.UTC(y,m-1,day)).getUTCDay()+6)%7);
    assert.ok(row>=0&&row<6);
    assert.deepEqual(calendarDate(serial),[y,m,day]);
    count++;
  }
}
assert.equal(count,146097);
assert.ok(!leapYear(1900)&&leapYear(2000)&&!leapYear(2100));
const winter:DateSpan={kind:'dateSpan',start:[2026,1,24],stop:[2026,3,1]};
const summer:DateSpan={...winter,start:[2026,7,8],stop:[2026,8,31]};
const short:DateSpan={...winter,start:[2023,12,31],stop:[2024,1,1]};
const example:DateSpan={kind:'dateSpan',start:[2026,1,7],days:3};
const digit={kind:'digits' as const,label:'天数'};
for(const [tool,expected] of [[winter,[8,28,1,37]],[summer,[24,31,55]],[short,[1,1,2]]] as const){
  assert.ok(dateSpanTool.safeParse(tool).success);
  assert.equal(dateSpanProblem(tool,expected.map(()=>digit),expected.map(n=>[String(n)])),undefined);
  const sheets=spanSheets(tool);
  assert.equal(mathDrawing({tool,prompt:'假期',lines:1,blanks:[]}).frames.length,sheets.length+2);
  assert.ok(sheets.every(m=>m.cells.every(c=>c.x>20&&c.x<780&&c.y>=100&&c.y<=310)));
}
for(const bad of [{...winter,days:3},{...winter,start:[2026,2,29]},{...winter,stop:[2025,12,31]},
  {...winter,stop:[2026,4,1]},{...example,days:undefined}])assert.ok(!dateSpanTool.safeParse(bad).success);
const options=['生产当天','生产次日'],paper=[{kind:'choice' as const,label:'起点',choices:options},digit,digit];
assert.equal(dateSpanProblem(example,paper,[options,['1','1'],['9','10']],true),undefined);
assert.ok(dateSpanProblem(example,paper,[options,['1','1'],['10','9']],true));
assert.ok(dateSpanProblem(example,paper,[options,['1','1'],['9','10']]));
assert.equal(dateSpanProblem({...example,start:[2024,2,28],days:2},paper,[options,['2','3'],['29','1']],true),undefined);
console.log('逐日核对 '+count+' 个日期，跨年、闰年二月天数与成组的起算日通过');
