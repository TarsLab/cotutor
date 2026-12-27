/** 逐项验算直条的轴向、刻度、图例和预印范围。调查图上的零、并列和未填格要能区分。 */
import assert from 'node:assert/strict';
import { chartAnswers, chartDemo, chartGeometry, chartSlots, barInk, barValues, drawnSource,
  type BarChart, type BarHeights } from '../src/schema/book-math-bar-chart.ts';
import { barChartProblem, barChartTool } from '../src/schema/book-math-bar-chart-source.ts';
import { mathDrawing, mathMark } from '../src/schema/book-math-lesson.ts';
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
