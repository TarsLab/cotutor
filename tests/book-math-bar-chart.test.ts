/** 逐项验算直条的轴向、刻度、图例和预印范围。调查图上的零、并列和未填格要能区分。 */
import assert from 'node:assert/strict';
import { chartAnswers, chartDemo, chartGeometry, adjustBar, chartSlots, barInk, barValues, drawnSource,
  type BarChart, type BarHeights } from '../src/schema/legacy-math/bar-chart.ts';
import { barChartProblem, barChartTool } from '../src/schema/legacy-math/bar-chart-source.ts';
import { mathDrawing, mathMark } from '../src/schema/legacy-math/model.ts';
const book:BarChart={kind:'barChart',ask:'作图',items:['历史类','文学类','艺术类','科学类'],unit:'人',ticks:17,
  series:[{name:'人数',color:'绿',values:[12,28,17,32]}],step:2,given:[0,1,3]};
const blank:BarHeights={kind:'barHeights',label:'作图',count:1,max:34};
assert.equal(chartDemo(book),'每格表示2人');
assert.equal(barChartProblem(book,[blank],[chartDemo(book)],[['17']]),undefined);
assert.match(barChartProblem(book,[blank],[chartDemo(book)],[['16']])!,/复核/);
assert.equal(chartAnswers({...book,ask:'半格'})[0],'1');
assert.equal(mathMark(blank,barInk([0])),'0');
assert.equal(mathMark(blank,barInk([undefined])),undefined);
for(const bad of [barInk([35]),barInk([.5]),barInk([-1]),barInk([1,3]),[...barInk([1]),...barInk([2])]])
  assert.equal(mathMark(blank,bad),undefined);
const city:BarChart={...book,given:undefined,step:10,ticks:8,unit:'吨',horizontal:true,
  items:['可回收物','厨余垃圾','有害垃圾','其他垃圾'],series:[
    {name:'甲',color:'红',values:[24,50,3,70]},{name:'乙',color:'蓝',values:[25,61,5,65]}]};
assert.equal(chartAnswers(city)[0],'24、25、50、61、3、5、70、65');
assert.deepEqual(chartAnswers({...city,ask:'相差最多和最少'}),['厨余垃圾','可回收物']);
assert.deepEqual(chartAnswers({...city,ask:'分组合计'}),['147','156']);
assert.deepEqual(chartAnswers({...city,ask:'合起来比较'}),['其他垃圾','有害垃圾']);
const tied:BarChart={...book,given:undefined,ask:'最多',series:[{name:'人数',color:'红',values:[0,12,12,9]}]};
assert.deepEqual(chartAnswers(tied),['文学类、艺术类']);
for(const t of [book,city,tied]){
  assert.ok(barChartTool.safeParse(t).success);
  const {at,h,length}=chartGeometry(t);
  for(const s of chartSlots(t)){
    const pos=h?0:1;
    assert.ok(Math.abs(Math.abs(at(s.i,s.value!)[pos]-at(s.i,0)[pos])/length*t.step*t.ticks-s.value!)<.0001);
  }
  const actions=mathDrawing({tool:t,blanks:[blank],lines:1,prompt:'作图'}).frames.map(f=>f.action);
  assert.ok(actions.every(a=>!a || a.gesture==='tap'|| Math.hypot(a.from[0]-a.to[0],a.from[1]-a.to[1])>=38));
}
const survey={...book,given:undefined,ask:'调查',series:[{name:'人数',color:'红'}]};
assert.ok(barChartTool.safeParse(survey).success);
assert.deepEqual(barValues(4,999,barInk([0,14,undefined,9])),[0,14,undefined,9]);
for(const t of [{...book,given:[0,0]},{...book,ticks:15},{...book,scales:[7]},{...book,ask:'调查'},
  {...city,series:[city.series[0],city.series[0]]},{...city,ask:'相差'},{...city,ask:'读数',col:4}])
  assert.ok(!barChartTool.safeParse(t).success);
const parts=[{tool:book},{tool:{...book,ask:'最多' as const,given:undefined}},{tool:tied}];
assert.equal(drawnSource(parts,1)?.index,0);
assert.equal(drawnSource(parts,2),undefined);
console.log('刻度和半格、复合图例、横向与纵向直条、调查、并列和原笔回看通过');

const lookup:BarChart={
  kind:'barChart',items:['第一批','第二批','第三批','第四批','第五批'],unit:'项',step:20,ticks:5,ask:'查表',
  series:[{name:'传统音乐',color:'蓝',values:[72,67,16]},{name:'民间文学',color:'红',values:[31,53,41]}],
  catalog:[{batch:'第四批',year:2014,reference:'国发〔2014〕59号',rows:[['民间文学',30,7],['传统音乐',15,19]]},
           {batch:'第五批',year:2021,reference:'国发〔2021〕8号',rows:[['民间文学',12,9],['传统音乐',19,8]]}],
};
assert.ok(barChartTool.safeParse(lookup).success);
const lookups=lookup.series.flatMap(s=>lookup.catalog!.map((f,i)=>({kind:'choice' as const,label:f.batch+s.name,onPage:true as const,
  choices:i?['8','9','12','19']:['7','15','19','30']})));
const expected=['15','19','30','12'];
assert.deepEqual(chartAnswers(lookup),expected);
const match=(values:string[])=>barChartProblem(lookup,lookups,[chartDemo(lookup)],values.map(v=>[v]));
assert.equal(match(expected),undefined);
assert.ok(match(['19','8','7','9']));
assert.ok(match(['30','12','15','19']));
const complete:BarChart={...lookup,ask:'作图',given:[0,1,2,3,4,5]};
assert.ok(barChartTool.safeParse(complete).success);
assert.deepEqual(chartAnswers(complete),['15、30、19、12']);
assert.deepEqual(chartAnswers({...lookup,ask:'最多',row:0}),['第一批']);
assert.deepEqual(chartAnswers({...lookup,ask:'最少',row:1}),['第五批']);
assert.deepEqual(lookup.series.map(s=>s.values),[[72,67,16],[31,53,41]]);
for(const bad of [{...lookup,catalog:undefined},{...lookup,catalog:[...lookup.catalog!].reverse()},
  {...lookup,series:[lookup.series[0],{name:'民歌',values:[1,2,3],color:'红'}]},
  {...complete,given:[0,1,2,3,4,6]},{...complete,given:undefined}]){
  assert.ok(!barChartTool.safeParse(bad).success);
}
console.log('主名录、扩展项目、逐行查表与逐批作图通过');

// 四下纵轴在零和七十之间断开。每个整岁读数均能由落点读回，零仍与没画区分。
const life:BarChart={kind:'barChart',ask:'作图',items:['1990','2000','2010','2020'],unit:'岁',
  step:2,ticks:6,skipTo:70,series:[{name:'男',color:'蓝',values:[71,74,75,77]},{name:'女',color:'红',values:[76,78,80,82]}]};
assert.ok(barChartTool.safeParse(life).success);
assert.equal(chartDemo(life),'70岁以上每格表示2岁');
assert.equal(chartAnswers(life)[0],'71、76、74、78、75、80、77、82');
for(const lab of [false,true]){
  const {bottom,top,axis,length,ticks,read}=chartGeometry(life,lab);
  assert.deepEqual(ticks,[0,70,72,74,76,78,80,82]);
  assert.equal(axis(82),top);
  for(const age of [0,...Array.from({length:13},(_,i)=>70+i)])assert.equal(read((bottom-axis(age))/length),age);
  assert.ok(Math.abs(axis(71)-(axis(70)+axis(72))/2)<1e-6);
  assert.ok((bottom-axis(70))/length<.2);
}
assert.equal(adjustBar(life,0,1),70);
assert.equal(adjustBar(life,70,-1),0);
assert.equal(adjustBar(life,70,2),72);
assert.equal(adjustBar(life,81,2),82);
for(const bad of [{...life,skipTo:74},{...life,skipTo:0},{...life,scales:[1]},{...life,horizontal:true}])
  assert.equal(barChartTool.safeParse(bad).success,false);
