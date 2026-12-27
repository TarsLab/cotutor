/** 保持原值次序不动。把移出的每一份对应到移入的一份，验算总量，评分去掉的仅各一个极值。 */
import type {MathBlank,MathTool} from './book-math-lesson.ts';
import {tap,drag,type Point} from './book-lesson-story.ts';
import type {layout} from './book-lesson-layout.ts';

export type MeanPile=Extract<MathTool,{kind:'meanPile'}>;
type Pour=Extract<MathBlank,{kind:'pourMoves'}>;
export type Transfer=[number,number];
export function meanWork(t:MeanPile){
  const {values,mode}=t,trim=mode==='去两端';
  const low=Math.min(...values),high=Math.max(...values);
  const omit=trim?[values.indexOf(high),values.lastIndexOf(low)]:[];
  const kept=values.filter((_,i)=>!omit.includes(i));
  const total=kept.reduce((a,b)=>a+b,0),count=kept.length,mean=total/count;
  const piles=values.slice(),moves:Transfer[]=[];
  if(mode==='分一分'&&Number.isInteger(mean)){
    for(let i=0;i<piles.length;i++)while(piles[i]>mean){
      const j=piles.findIndex(v=>v<mean);
      piles[i]--;piles[j]++;moves.push([i,j]);
    }
  }
  const share=total+'÷'+count+'＝'+mean+'（'+t.unit+'）';
  const demo=mode==='分一分'?['每份都是'+mean+t.unit,'总数还是'+total+t.unit]:
    [...trim?['去掉一个'+high+'和一个'+low]:[],kept.join('＋')+'＝'+total,share];
  const keys=(trim?[high,low,total,count,mean]:mode==='分一分'?['各份相等',mean]:
    mode==='填表'?[...values,mean]:[total,count,mean]).map(String);
  return {omit,high,low,total,count,mean,moves,keys,demo};
}
export const pourInk=(moves:Transfer[]):Point[][]=>moves.map(([a,b])=>[[a+1,b+1]]);
export function replayPour(values:number[],ink:Point[][]){
  if(ink.length>128)return;
  const now=values.slice(),moves:Transfer[]=[];
  for(const row of ink){
    if(row.length!==1||row[0].some(k=>!Number.isInteger(k)||k<1||k>values.length))return;
    const [a,b]=row[0].map(k=>k-1);
    if(a===b||!now[a])return;
    now[a]--;now[b]++;moves.push([a,b]);
  }
  return {now,moves};
}
export function pourMovesMark(b:Pick<Pour,'values'>,ink:Point[][]){
  const w=replayPour(b.values,ink);
  if(w?.moves.length)return new Set(w.now).size===1?'各份相等':'各份尚未相等';
}
export function describePour(b:Pour,ink:Point[][]){
  const w=replayPour(b.values,ink);
  if(!w?.moves.length)return '还没有移动。';
  return '移动'+w.moves.length+'次，现有'+w.now.join('、')+'。'+w.moves.slice(-5).map(([a,c])=>'第'+(a+1)+'份移一个到第'+(c+1)+'份').join('，')+'。';
}
export const pileX=(n:number,i:number)=>400+(i-(n-1)/2)*Math.min(144,696/n);
export function meanPileDrawing(t:MeanPile,plan:ReturnType<typeof layout>){
  const {omit,moves}=meanWork(t),at=(i:number):Point=>[Math.round(pileX(t.values.length,i)),157];
  plan.add('ready',tap(...at(0)),undefined,'检查每个数所代表的人或事物');
  for(const index of omit)plan.add('move',tap(...at(index)),undefined,'按规则，只去掉一个极端分数');
  if(t.mode==='分一分'){
    for(const [a,b]of moves)plan.add('move',drag(at(a),at(b)),undefined,'从较多的一份拿出一个补到较少的一份');
  }else{
    plan.add('group',tap(277,289),undefined,'只合计参加平均的数');
    plan.add('group',tap(523,289),undefined,'再数参加平均的份数');
  }
  plan.add('result',tap(400,143),undefined,'平均数表示这一组的整体水平');
}
