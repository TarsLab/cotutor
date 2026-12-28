/** 两枚点数分开保存。试验结果据实际投掷重算，设计规则则按等可能的有序对核对，不能只数有几种和。 */
import type {MathTool} from './book-math-lesson.ts';
import {tap,swipe,type Point} from './book-lesson-story.ts';
import {barValues,type BarChart} from './book-math-bar-chart.ts';
import type {layout} from './book-lesson-layout.ts';
export const diceModes=['一枚','点数和','比机会','游戏','画图','看组成','自订','双币'] as const;
export type DiceTrial=Extract<MathTool,{kind:'diceTrial'}>;
export type DiceMode=typeof diceModes[number];
export const rollLimit=360;
export const sums=Array.from({length:11},(_,i)=>i+2);
export const teacherSums=[5,6,7,8,9];
export const diePairs:Point[]=Array.from({length:36},(_,i)=>[1+Math.floor(i/6),i%6+1]);
export const simulateRoll=(random=Math.random):Point=>[1+Math.floor(random()*6),1+Math.floor(random()*6)];
export function sumCounts(rolls:Point[]){
  const counts=Array<number>(11).fill(0);
  for(const [a,b] of rolls)counts[a+b-2]++;
  return counts;
}
export function countWins(values:readonly number[],targets:readonly number[]){
  return values.reduce((acc,v,i)=>targets.includes(i+2)?acc+v:acc,0);
}
export function scoreFor(rolls:Point[],targets=teacherSums){
  const counts=sumCounts(rolls),first=countWins(counts,targets);
  return {counts,first,second:rolls.length-first};
}
export const rollInk=(rolls:Point[]):Point[][]=>rolls.length?[rolls]:[];
export function readRolls(ink:Point[][]){
  const row=ink[0];
  if(ink.length===1&&row.length&&row.length<=rollLimit&&
     row.every(p=>p.every(v=>Number.isInteger(v)&&v>=1&&v<=6)))return row;
}
export const rulesInk=(targets:number[]):Point[][]=>targets.map(n=>[[n,1]]);
export function readRules(ink:Point[][]){
  if(ink.length>11||ink.some(s=>s.length!==1||s[0][1]!==1||!sums.includes(s[0][0])))return;
  const list=ink.map(s=>s[0][0]);
  if(new Set(list).size===list.length)return list;
}
export const rollContents=['点数','条形图','规则'] as const;
type RollField={content:typeof rollContents[number]};
export function rollPaperMark(b:RollField,ink:Point[][]){
  if(b.content==='规则'){
    const targets=readRules(ink);
    if(targets?.length)return scoreFor(diePairs,targets).first===18?'双方等可能':'机会不同';
  }else if(b.content==='条形图'){
    const values=barValues(11,rollLimit,ink);
    if(values?.every(v=>v!==undefined))return values.join('、');
  }else{
    const rolls=readRolls(ink);
    if(rolls)return sumCounts(rolls).join('、');
  }
}
export function describeRolls(b:RollField,ink:Point[][]){
  if(b.content==='规则'){
    const targets=readRules(ink);
    return targets?.length?'甲选点数和'+targets.join('、')+'，其余归乙。':'还没有分配点数和';
  }
  if(b.content==='点数'){
    const rolls=readRolls(ink);
    if(!rolls)return '尚未投掷';
    const {first,second}=scoreFor(rolls);
    return '共掷'+rolls.length+'次，和为5至9的有'+first+'次，其他有'+second+'次。按孩子自己的记录核对。';
  }
  return '按点数和从2至12的顺序，直条是'+(barValues(11,rollLimit,ink)??[]).map(v=>v??'空').join('、');
}
// 一组讲解用的投掷样本。每次独立操作从空表或孩子上一题的记录开始。
export const shownRolls:Point[]=[
  [3,2],[3,5],[2,3],[4,4],[1,1],[5,1],[5,4],[6,5],[1,6],[2,2],[1,5],[4,3],
  [2,5],[6,2],[3,3],[6,6],[1,2],[4,5],[5,4],[2,4],[5,2],[4,6],[4,2],[1,6],
];
export function diceExample(mode:DiceMode){
  const {counts,first,second}=scoreFor(shownRolls);
  const score=scoreFor(diePairs);
  switch(mode){
    case '一枚':return {keys:['1、2、3、4、5、6','一样大'],demo:['点数1至6都有可能','单数和双数各有3个面']};
    case '点数和':return {keys:['2','12','11'],demo:['最小1＋1＝2，最大6＋6＝12','从2到12，共11种和']};
    case '比机会':return {keys:[String(score.first),String(score.second),'不公平'],demo:['两枚共有6×6＝36种搭配',
      '和为5到9有'+score.first+'种，其余'+score.second+'种','老师获胜的可能性大']};
    case '游戏':return {keys:[counts.join('、'),String(first),String(second)],demo:['举例，掷'+shownRolls.length+'次',
      '老师赢'+first+'次，同学赢'+second+'次','按自己的结果记录']};
    case '画图':return {keys:[counts.join('、'),counts.join('、')],demo:['横轴写和，纵轴记次数','举例，和为7的有'+counts[5]+'次','各条次数之和与总次数相同']};
    case '看组成':return {keys:['7','2、12','6'],demo:['和为7的有6种搭配','和为2、12的各1种','搭配越多，可能性越大']};
    case '自订':return {keys:['双方等可能'],demo:['举例，甲选奇数和，乙选偶数和','双方各有18种搭配']};
    case '双币':return {keys:['正正、反反','正反、反正','公平'],demo:['正正、正反、反正、反反','同面与异面各有2种搭配']};
  }
}
export function rollMismatch(t:DiceTrial,row:string[]){
  const game=t.mode==='游戏';
  if(!game&&t.mode!=='画图'||row.length!==(game?3:2))return;
  const counts=row[0].split('、').map(Number);
  if(counts.length!==11||counts.some(n=>!Number.isInteger(n)||n<0)||counts.join('、')!==row[0])return [0];
  const n=counts.reduce((a,b)=>a+b,0);
  if(n<1||n>rollLimit)return [0];
  if(!game)return row[1]===row[0]?[]:[1];
  const first=countWins(counts,teacherSums);
  return [first,n-first].flatMap((v,i)=>String(v)===row[i+1]?[]:[i+1]);
}
export function trialChart(counts:number[]):BarChart{
  const step=Math.max(1,Math.ceil(Math.max(...counts)/10));
  return {kind:'barChart',items:sums.map(String),unit:'次',ticks:10,step,ask:'作图',series:[{name:'点数和',color:'蓝',values:counts}]};
}
export function diceTrialDrawing(t:DiceTrial,plan:ReturnType<typeof layout>){
  const coin=t.mode==='双币',solo=t.mode==='一枚',trial=t.mode==='游戏'||t.mode==='画图';
  plan.add('ready',tap(130,58),undefined,coin?'分清两枚硬币':solo?'看六个面':trial?'按颜色分开记点数':'先固定绿色的点数');
  plan.add('group',swipe([92,138],[339,138]),undefined,coin?'固定第一枚，列第二枚':solo?'分出单数面':trial?'把点数相加记一次':'让黄色的每个点数都配一次');
  plan.add('move',swipe([352,80],[352,270]),undefined,trial?'按不同的和分别统计':'从一种换到另一种，查齐各种情况');
  plan.add('result',tap(584,236),undefined,trial?'合计次数，再对照记录':'比较符合条件的搭配数');
}
