/** 数字卡按出现次数核对，猜拳按一列里双方的手势核对。保留每个原格，交换卡片或整列不改变结果。 */
import type {MathTool} from './book-math-lesson.ts';
import {swipe,tap,type Point} from './book-lesson-story.ts';
import type {layout} from './book-lesson-layout.ts';
export type ChanceTable=Extract<MathTool,{kind:'chanceTable'}>;
export const plays=['数字卡','猜拳'] as const;
type Play=typeof plays[number];
export const moves=['石头','剪刀','布'];
export const tableSymbols=(play:Play)=>play==='数字卡'?'0123456789':'○△□';
export function tableStroke(play:Play,v:string):Point[][]{
  const i=tableSymbols(play).indexOf(v);
  return i<0||v.length!==1?[]:[[[i+1,0]]];
}
export function readTableCell(play:Play,ink:Point[][]){
  const p=ink[0]?.[0];
  return ink.length===1&&ink[0].length===1&&p[1]===0?tableSymbols(play)[p[0]-1]??'':'';
}
export const chanceExample=(play:Play)=>play==='数字卡'?{
  keys:[...'1111133577'],demo:['一种分配，1有5张，5有1张','3和7各有2张，合计10张'],
}:{
  keys:[...'○○○△△△□□□○△□○△□○△□'],demo:['每种出法都能配另外一人的3种','3×3＝9（种），列的顺序可以换'],
};
export function chanceTableMismatch(t:ChanceTable,row:string[]){
  const card=t.mode==='数字卡',symbols=tableSymbols(t.mode);
  if(row.length!==(card?10:18))return;
  const non=row.flatMap((s,i)=>s.length!==1||!symbols.includes(s)?[i]:[]);
  if(non.length)return non;
  if(card){
    const count=(digit:string)=>row.filter(v=>v===digit).length;
    const a=count('1'),b=count('3'),c=count('5');
    // 题目没说卡片不能重复、不能放其他数字。若没放5，需能说出摸到5的机会为零。
    const works=b===count('7')&&a>b&&b>c&&row.every(v=>v==='1'||v==='5'||count(v)<a&&count(v)>c);
    return works?[]:row.map((_,i)=>i);
  }
  const seen=new Set<string>();
  return row.slice(0,9).flatMap((s,i)=>{
    const pair=s+row[i+9];
    if(seen.has(pair))return [i,i+9];
    seen.add(pair);
    return [];
  });
}
export function chanceTableDrawing(t:ChanceTable,plan:ReturnType<typeof layout>){
  const cards=t.mode==='数字卡';
  plan.add('ready',tap(104,96),undefined,cards?'先看十个位置':'先看两个人的顺序');
  plan.add('group',swipe([90,160],[279,160]),undefined,cards?'安排一样多的两种卡片':'固定上行的一种手势');
  plan.add('move',swipe([305,160],[520,160]),undefined,cards?'把多的和少的分开':'换下一种手势逐一配');
  plan.add('result',swipe([76,241],[700,241]),undefined,cards?'按数字清点张数':'比较每一列的两个记号');
}
