/** 用千分之一作整数基准交叉核对竖式。特别覆盖中间连续退位、进二、末尾零和错列留痕。 */
import assert from 'node:assert/strict';
import {columnWork,columnSeatMark,seatInk,seatOffsets,initialSeats,seatDescription,type DecimalColumn} from '../src/schema/legacy-math/decimal-column.ts';
import {decimalColumnTool,decimalColumnProblem} from '../src/schema/legacy-math/decimal-column-source.ts';
import {mathDrawing} from '../src/schema/legacy-math/model.ts';
for(let i=0;i<42000;i++){
  const a=String((i*37%94817)/100),b=String((i*73%7777)/1000);
  const sign=i%3===0?'−':'+',values=[a,b];
  if(i%3===1)values.push('7.9');
  const w=columnWork({values,sign});
  const want=values.reduce((p,v,j)=>p+Math.round(+v*1000)*(j&&sign==='−'?-1:1),0);
  assert.equal(w.valid,want>=0);
  if(w.valid)assert.equal(w.result,String(want/1000));
}
const run=(values:string[],sign:DecimalColumn['sign'],expected:string)=>{
  const verify=values.length===2?true:undefined;
  const t=decimalColumnTool.parse({kind:'decimalColumn',values,sign,arrange:true,verify});
  const w=columnWork(t),rows=values.length;
  assert.equal(w.result,expected);
  const seat={kind:'columnSeat' as const,label:'排竖式',rows};
  const blanks=[seat,{kind:'decimalKeys' as const,mode:'等值' as const,label:'结果'},
    ...verify?[{kind:'choice' as const,label:'验算',choices:w.choices}]:[]];
  const ok=Array(rows-1).fill(0),good=columnSeatMark(seat,seatInk(ok))!;
  assert.deepEqual(seatOffsets(seat,seatInk(ok)),ok);
  assert.equal(seatOffsets(seat,[]),undefined);
  assert.equal(seatOffsets(seat,seatInk([3])),undefined);
  assert.match(seatDescription(seat,seatInk(ok)),/第一行对齐/);
  assert.notEqual(columnSeatMark(seat,seatInk(initialSeats(values))),good);
  const keys=[[good],[expected],...[w.check].slice(0,+!!verify).map(s=>[s])];
  assert.equal(decimalColumnProblem(t,blanks,w.demo,keys),undefined);
  assert.ok(decimalColumnProblem(t,blanks,w.demo,[['偏右'],...keys.slice(1)]));
  assert.equal(mathDrawing({tool:t,prompt:'按列计算',lines:w.demo.length,blanks}).frames.length,
    3+w.cols.length+Number(w.padded.some((s,i)=>s!==values[i]))+Number(!!verify));
  return w;
};
assert.equal(run(['18.3','16.45'],'−','1.85').cols[0].place,'百分位');
assert.deepEqual(run(['10','0.001'],'−','9.999').cols.map(c=>c.next),[1,1,1,1,0]);
assert.deepEqual(run(['9.98','9.99','9.99'],'+','29.96').cols.map(c=>c.next),[2,2,2]);
run(['17.45','15.8','14.69'],'+','47.94');
run(['0.30','0.18'],'−','0.12');
run(['4.50','4.5'],'−','0');
run(['113.04','7.8'],'+','120.84');
for(const values of [['1.5','2'],['1.2','0.1','0.5'],['5','2'],['3.','1.0']])
  assert.ok(!decimalColumnTool.safeParse({kind:'decimalColumn',sign:'−',values}).success);
console.log('小数竖式四万两千组、连续进退位、独立摆数与验算通过');
