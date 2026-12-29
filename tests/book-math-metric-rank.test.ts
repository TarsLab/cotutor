/** 按实际量重排姓名，五张卡的每一种顺序均能保存重进。排除混用单位和同量不同写法造成的并列。 */
import assert from 'node:assert/strict';
import {rankCardsMark,rankInk,rankWork,type RankCards} from '../src/schema/legacy-math/metric-rank.ts';
import {metricRankProblem,metricRankTool} from '../src/schema/legacy-math/metric-rank-source.ts';
import {mathDrawing} from '../src/schema/legacy-math/model.ts';
const names=['海豚','北极熊','企鹅','海豹','白鲸'];
const items=['228','0.75','35','0.35','1.35'].map((value,i)=>({name:names[i],value,unit:value.includes('.')?'吨':'千克'}));
const t=metricRankTool.parse({kind:'metricRank',items,to:'千克',ascending:false});
const {line,rows,order}=rankWork(t);
const b:RankCards={kind:'rankCards',names,label:'按体重排序'};
assert.equal(line,'白鲸＞北极熊＞海豹＞海豚＞企鹅');
assert.deepEqual(rows(5),[4,1,3,0,2]);
assert.equal(mathDrawing({tool:t,blanks:[b],lines:1,prompt:'排一排'}).frames.length,7);
assert.equal(rankCardsMark(b,rankInk([1,3,4,2])),undefined);
assert.equal(rankCardsMark(b,rankInk([1,3,4,2,2])),undefined);
assert.equal(rankCardsMark(b,rankInk([1,3,4,2,5])),undefined);
let count=0;
function test(list:number[]){
  if(list.length<5){for(let i=0;i<5;i++)if(!list.includes(i))test([...list,i]);return;}
  const text=list.map(i=>names[i]).join('、');
  count++;
  assert.equal(rankCardsMark(b,rankInk(list)),text);
  assert.equal(!metricRankProblem(t,[b],[line],[[text]]),order.join()===list.join());
}
test([]);assert.equal(count,120);
const mixed={kind:'metricRank',items:[{name:'甲',value:'1',unit:'米',cm:45},{name:'乙',value:'150',unit:'厘米'},
  {name:'丙',value:'0.95',unit:'米'}],to:'厘米',ascending:true};
assert.deepEqual(rankWork(metricRankTool.parse(mixed)).order,[2,0,1]);
assert.equal(metricRankTool.safeParse({...mixed,to:'千克'}).success,false);
mixed.items[0].cm=50;
assert.equal(metricRankTool.safeParse(mixed).success,false);
const race={kind:'metricRank',items:['10.01','8.50','9.23','8.92'].map((value,i)=>({value,name:'图'+(i+1),unit:'秒'})),to:'秒',ascending:true};
assert.deepEqual(rankWork(metricRankTool.parse(race)).order,[1,3,2,0]);
assert.equal(metricRankTool.safeParse({...race,to:'米/秒'}).success,false);
console.log('实名次与五张卡的全部排法过关');
