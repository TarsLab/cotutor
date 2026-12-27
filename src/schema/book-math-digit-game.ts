/**
 * 两人共用两套 0 到 9 的卡，按书上已经摆好的首尾两张开局。
 * 一笔记录一回合，第一坐标 1 到 7 为从左起的位置，0 表示已摸还没放。
 * 两行摆满才可用第十三笔记比较符号。重开或转屏不能让手里的卡换一张。
 */
import type { MathTool } from './book-math-lesson.ts';
import type { Point } from './book-lesson-story.ts';
import { swipe } from './book-lesson-story.ts';
import type { layout } from './book-lesson-layout.ts';
import { compareSign } from './book-math-place-value.ts';

export type DigitGame=Extract<MathTool,{kind:'digitGame'}>;
export const signs=['＜','＝','＞'] as const;
export const players=['甲','乙'];
export type Deal={rows:string[][]; left:number[]; player:number; hand?:number; choice?:typeof signs[number]; done:boolean};
export function readDeal(strokes:Point[][]):Deal|undefined {
  if(strokes.length>13) return;
  const rows=[Array<string>(7).fill(''),Array<string>(7).fill('')];
  rows[0][0]='9';rows[1][6]='0';
  const left=Array.from({length:10},(_,i)=>i===0||i===9?1:2);
  let hand:number|undefined,choice:Deal['choice'];
  for(const [i,stroke] of strokes.entries()) {
    if(stroke.length!==1) return;
    const [column,value]=stroke[0];
    if(!Number.isInteger(column)||!Number.isInteger(value)) return;
    if(i===12) {
      if(column!==11||value<1||value>3) return;
      choice=signs[value-1];
      continue;
    }
    const digit=value-20, player=i%2;
    if(column<0||column>7||digit<0||digit>9||!left[digit]) return;
    left[digit]--;
    if(!column) {
      if(i!==strokes.length-1) return;
      hand=digit;
    } else {
      if(rows[player][column-1]) return;
      rows[player][column-1]=String(digit);
    }
  }
  return {rows,left,player:(strokes.length-Number(hand!==undefined))%2,hand,choice,done:strokes.length>=12&&hand===undefined};
}
export function takeCard(ink:Point[][],random:number):Point[][] {
  const deal=readDeal(ink);
  if(!deal||deal.done||deal.hand!==undefined||!(random>=0&&random<1)) return ink;
  const deck=deal.left.flatMap((v,i)=>Array<number>(v).fill(i));
  const digit=deck[Math.floor(random*deck.length)];
  return [...ink,[[0,20+digit]]];
}
export function playCard(ink:Point[][],column:number):Point[][] {
  const d=readDeal(ink);
  if(!d||d.hand===undefined||d.rows[d.player][column-1]!=='') return ink;
  return [...ink.slice(0,-1),[[column,20+d.hand]]];
}
export const dealText=(d:Deal)=>d.rows.map(r=>r.map(x=>x||'□').join('')).join(d.choice??' 和 ')+
  (d.hand===undefined?'':'，'+players[d.player]+'刚摸到'+d.hand);
export function dealMark(ink:Point[][]) {
  const d=readDeal(ink);
  if(!d?.choice) return;
  const [a,b]=d.rows.map(r=>Number(r.join('')));
  return compareSign(a,b)===d.choice?'符号相符':'符号不同';
}
export const gameExample=['9875421','9864310'];
export const dealDemo='举例：'+gameExample.join('＞');
export const posX=(i:number)=>178+85*i;
export function digitGameDrawing(_t:DigitGame,plan:ReturnType<typeof layout>){
  plan.add('ready',swipe([posX(0),127],[posX(6),127]),undefined,'甲先放了九，乙先放了零');
  plan.add('move',swipe([123,48],[posX(1),128]),undefined,'示例，甲把八放在十万位');
  plan.add('move',swipe([123,48],[posX(0),239]),undefined,'乙把九放在百万位');
  plan.add('group',swipe([posX(1),192],[posX(6),192]),undefined,'每人轮流补满七个位置');
  plan.add('ready',swipe([posX(2),112],[posX(2),252]),undefined,'相同数位对齐，找到第一处不同');
}
