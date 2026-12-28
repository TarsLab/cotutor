/** 试验过程和两行“正”字记录分别存笔迹。参考数据只演示一种可能，核对时按孩子实际摸到的顺序重新计数。 */
import type {MathTool} from './book-math-lesson.ts';
import {swipe,tap,type Point} from './book-lesson-story.ts';
import type {layout} from './book-lesson-layout.ts';
export type SampleLog=Extract<MathTool,{kind:'sampleLog'}>;
export const experiments=['摸棋子','猜盒子','摸球','抛硬币'] as const;
type Experiment=typeof experiments[number];
type Marks={mode:Experiment;column:'过程'|'记号'};
export function sampleInfo(mode:Experiment){
  switch(mode){
    case '摸棋子':return {names:['红','蓝'],limit:20,example:[17,3],unit:'次'};
    case '猜盒子':return {names:['红','黄'],limit:20,example:[15,5],unit:'次'};
    case '摸球':return {names:['红','蓝'],limit:25,example:[18,7],unit:'次'};
    case '抛硬币':return {names:['数字面','图案面'],limit:0,example:[16,14],unit:'人'};
  }
}
/** 暗盒是供孩子验证推测的另一组模拟材料，和课本没有公开的球数分开。 */
export function samplePool(mode:Experiment){
  return mode==='抛硬币'?['数字面','图案面']:Array.from(mode==='猜盒子'?'红红红黄':mode==='摸棋子'?'红红红红蓝':'红红红红红红红红蓝蓝');
}
export const drawInk=(values:number[],manual=false):Point[][]=>
  values.length?[values.map((v,i):Point=>[i+1,v+1+(manual?2:0)])]:[];
export function readTrials(mode:Experiment,strokes:Point[][]){
  const {limit,names}=sampleInfo(mode),row=strokes[0];
  if(strokes.length!==1||!row?.length||row.length>limit)return;
  const manual=row[0][1]>2,first=manual?3:1;
  if(row.some(([x,y],i)=>x!==i+1||(y!==first&&y!==first+1)))return;
  const values=row.map(([,y])=>y-first),n=values.filter(x=>!x).length;
  return {manual,values,counts:[n,values.length-n],text:values.map(v=>names[v]).join('')};
}
export const tallyInk=(n:number):Point[][]=>[[[1,n+1]]];
export function readTally(ink:Point[][]){
  const n=ink[0]?.[0]?.[1]-1;
  if(ink.length===1&&ink[0].length===1&&ink[0][0][0]===1&&Number.isInteger(n)&&n>=0&&n<=25)return n;
}
export function tallyWord(n:number){
  if(n===0)return '0笔';
  return '正'.repeat(Math.floor(n/5))+(n%5?(n>=5?'加':'')+n%5+'笔':'');
}
export function trialMarksMark(b:Marks,ink:Point[][]){
  if(b.column==='记号'){
    const n=readTally(ink);
    if(b.mode==='摸球'&&n!==undefined)return tallyWord(n);
    return;
  }
  const s=readTrials(b.mode,ink);
  if(s&&s.values.length===sampleInfo(b.mode).limit)return s.text;
}
export function describeTrial(b:Marks,ink:Point[][]){
  if(b.column==='记号')return trialMarksMark(b,ink)??'还没画记号';
  const log=readTrials(b.mode,ink);
  if(!log)return '还没开始';
  const {names,limit}=sampleInfo(b.mode);
  return (log.manual?'实物自记':'模拟')+'，已摸'+log.values.length+'次，计划'+limit+'次。'+
    names.map((name,i)=>name+log.counts[i]+'次').join('，')+'。只核对记录与次数，不预设颜色。';
}
export function exampleSequence(mode:Experiment){
  const {limit,example}=sampleInfo(mode);
  return Array.from({length:limit},(_,i)=>Math.floor((i+1)*example[1]/limit)-Math.floor(i*example[1]/limit));
}
export function sampleExample(mode:Experiment){
  const {limit,example:[first,second],names:[a,b],unit}=sampleInfo(mode);
  const demo=['举例　'+a+first+unit+'，'+b+second+unit,first+'＋'+second+'＝'+(first+second)+'（'+unit+'）','按自己的实际记录填写'];
  const text=exampleSequence(mode).map(v=>v?b:a).join('');
  const keys=!limit?[String(first+second),String(first),String(second)]:mode==='摸球'?
    [text,tallyWord(first),String(first),tallyWord(second),String(second)]:[text,String(first),String(second)];
  return {demo,keys};
}
export function sampleMismatch(t:SampleLog,row:string[]){
  const {limit,names}=sampleInfo(t.mode);
  if(!limit){
    if(row.length!==3)return;
    const invalid=row.flatMap((s,i)=>/^(?:0|[1-9]\d{0,2})$/.test(s)&&(i>0||s!=='0')?[]:[i]);
    if(invalid.length)return invalid;
    return Number(row[0])===Number(row[1])+Number(row[2])?[]:[0,1,2];
  }
  if(row.length!==(t.mode==='摸球'?5:3))return;
  if(row[0].length!==limit||[...row[0]].some(c=>!names.includes(c)))return [0];
  const expected=names.flatMap(c=>{
    const n=[...row[0]].filter(v=>c===v).length;
    return t.mode==='摸球'?[tallyWord(n),String(n)]:[String(n)];
  });
  return expected.flatMap((v,i)=>v===row[i+1]?[]:[i+1]);
}
export function sampleLogDrawing(t:SampleLog,plan:ReturnType<typeof layout>){
  const coin=t.mode==='抛硬币';
  plan.add('ready',tap(160,74),undefined,coin?'每人抛一次':'摸一个，看颜色');
  plan.add('group',swipe([266,151],[508,151]),undefined,'每次在相应的一行添一笔');
  plan.add('move',tap(672,188),undefined,coin?'统计两个面各有多少人':'放回摇匀，下一次重新摸');
  plan.add('result',swipe([670,115],[670,221]),undefined,coin?'对照参与人数':'核对次数与试验总数');
}
