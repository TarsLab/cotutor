/** 百数表中的田字、十字。原笔同时记下孩子圈在哪里及相应的两个和，换一处要用新四数重新算。 */
import type {MathTool} from './book-math-lesson.ts';
import {tap,swipe,type Point} from './book-lesson-story.ts';
import type {layout} from './book-lesson-layout.ts';
export type HundredWindow=Extract<MathTool,{kind:'hundredWindow'}>;
export const windowTasks=['圈田字','左上角','右下角','十字'] as const;
export const windowAnchor=(n:number,cross=false)=>Number.isInteger(n)&&n>=(cross?12:1)&&n<=89&&n%10>(cross?1:0);
export const windowCells=(n:number,cross=false)=>cross?[n-10,n-1,n+1,n+10]:[n,n+1,n+10,n+11];
export function windowInk(n:number,a='',b=''):Point[][]{
  return [[[n,0]],...[...a].map((c):Point[]=>[[+c+1,1]]),...[...b].map((c):Point[]=>[[+c+1,2]])];
}
export function readWindow(ink:Point[][]){
  if(!ink.length||ink.length>7||ink.some(s=>s.length!==1||!s[0].every(Number.isInteger)))return;
  const [n,code]=ink[0][0];
  if(!windowAnchor(n)||code!==0)return;
  const values=['',''];
  for(const [[d,line]] of ink.slice(1)){
    if(d<1||d>10||line<1||line>2||line===1&&values[1])return;
    values[line-1]+=String(d-1);
  }
  if(values.some(s=>s.length>3||/^0\d/.test(s)))return;
  return {n,values};
}
export function windowNumbersMark(_t:unknown,ink:Point[][]){
  const p=readWindow(ink);
  if(!p||p.values.includes(''))return;
  return p.values.every(v=>Number(v)===p.n*2+11)?'已核对两条对角':'请重算圈中的两组和';
}
export function describeWindow(_t:unknown,ink:Point[][]){
  const p=readWindow(ink);
  if(!p)return '还没有圈数';
  const [a,b,c,d]=windowCells(p.n);
  return '圈出'+[a,b,c,d].join('、')+'，写了'+a+'+'+d+'='+(p.values[0]||'空')+'、'+b+'+'+c+'='+(p.values[1]||'空');
}
export function windowWork({task:t}:HundredWindow){
  if(t==='圈田字')return {keys:['已核对两条对角'],demo:['以左上角25为例','25+36=61，26+35=61','两条对角上的和相等']};
  if(t==='左上角')return {keys:['a+10','a+11','2a+11','2a+11'],demo:['下行是a+10、a+11','a+(a+11)=2a+11','(a+1)+(a+10)=2a+11']};
  if(t==='右下角')return {keys:['a−11','a−10','a−1','2a−11'],demo:['上行是a−11、a−10','左下是a−1','两组和都是2a−11']};
  return {keys:['2a','2a'],demo:['(a−1)+(a+1)=2a','(a−10)+(a+10)=2a']};
}
export function hundredWindowDrawing(_t:HundredWindow,plan:ReturnType<typeof layout>){
  plan.add('ready',tap(173,108),undefined,'先认准用作起点的数');
  plan.add('move',swipe([120,83],[180,112]),undefined,'换一个位置再看');
  plan.add('group',tap(479,126),undefined,'找出两对位置相对的数');
  plan.add('result',tap(615,205),undefined,'比较这两组和');
}
