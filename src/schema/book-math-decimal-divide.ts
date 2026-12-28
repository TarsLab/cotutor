/**
 * 小数除法的逐列记录。除数先化成整数，以移动后的个位对齐。
 * 竖式的余数按当前列的单位记录，只有被除数的原数字用完后才能用相同余数判定循环。
 */
import type { MathTool } from './book-math-lesson.ts';
import type { layout } from './book-lesson-layout.ts';
import { swipe,tap } from './book-lesson-story.ts';
import { shiftDecimal } from './book-math-metric.ts';
import { divideDecimals } from './book-math-decimal-quotient.ts';
import { cycleText } from './book-math-cycle.ts';

export type DecimalDivide=Extract<MathTool,{kind:'decimalDivide'}>;
export interface DivisionDigit {
  col:number;
  place:number;
  digit:number;
  value:number;
  product:number;
  remainder:number;
  appended:boolean;
  bring:string;
  previous?:number;
}
export const placesInDivision=['个位','十分位','百分位','千分位','万分位','十万分位','百万分位','千万分位','亿分位','十亿分位','百亿分位'];
export const digitPlace=(n:number)=>n<0?['个位','十位','百位','千位','万位','十万位','百万位','千万位'][-n]:placesInDivision[n];

export function roundQuotient(whole:string,part:string,places:number){
  const retained=part.padEnd(places,'0').slice(0,places);
  const digit=Number(part[places]??0), up=digit>=5;
  const digits=String(BigInt(whole+retained)+BigInt(Number(up))).padStart(places+1,'0');
  const text=places?digits.slice(0,-places)+'.'+digits.slice(-places):digits;
  return {places,digit,up,text};
}

export function divisionWork(t:DecimalDivide) {
  const {a,b,mode,precision}=t;
  const q=divideDecimals(a,b,24);
  if(!q)return;
  const move=b.split('.')[1]?.length??0;
  const left=move?shiftDecimal(a,move,true):a,right=shiftDecimal(b,move);
  const [whole,part='']=left.split('.');
  const form=a+'÷'+b,changed=left+'÷'+right,convert=mode==='转化';
  const cycling=mode==='循环'||mode==='展开',onlyRound=mode==='取值';
  if(!convert&&!cycling&&!onlyRound&&!q.exact||cycling&&q.start===undefined)return;
  const digits=whole+part;
  const keep=precision==='一二三位'?[1,2,3]:precision===undefined?[]:[precision];
  const rounds=keep.map(p=>roundQuotient(q.whole,q.decimals,p));
  const start=q.start??0,cycle=q.cycle;
  const count=convert?0:cycling?Math.max(Math.max(start,part.length)+cycle.length+1,
    start+(cycle.length>4?1:2)*cycle.length,3,...keep.map(k=>k+1)):onlyRound?
    Math.max(...keep)+1:q.decimals.length;
  const places=!cycling&&!convert&&q.exact?Math.min(q.decimals.length,count):count;
  if(whole.length+places>12||places>10)return;
  const first=whole.length-q.whole.length;
  const rows:DivisionDigit[]=[];
  const seen=new Map<number,number>();
  let remainder=0;
  if(!convert)for(let col=0;col<whole.length+places;col++){
    const bring=digits[col]??'0',value=remainder*10+Number(bring);
    const digit=Math.floor(value/Number(right)),product=digit*Number(right);
    remainder=value-product;
    if(col<first)continue;
    const place=col-whole.length+1;
    const previous=col>=digits.length-1&&remainder?seen.get(remainder):undefined;
    if(col>=digits.length-1&&remainder&&previous===undefined)seen.set(remainder,rows.length);
    rows.push({col,place,digit,value,product,remainder,appended:col>=digits.length,bring,previous});
  }
  const infinite=!q.exact,partial=places<q.decimals.length||infinite;
  const answer=cycling?cycleText(q.whole,q.decimals.slice(0,start),cycle):q.display;
  const shown=q.whole+(places?'.'+q.decimals.slice(0,places):'');
  const result=mode==='展开'?shown:answer;
  const shift=move?2:0;
  const judgments=['可以保留','需要改正'];
  const judgment=t.printed===answer?judgments[0]:judgments[1];
  const fields:{label:string;value:string;type:'等值'|'循环'|'原样'|'判断'}[]=[];
  if(mode==='移位')fields.push({label:'同时乘',value:String(10**move),type:'等值'});
  if(convert){
    fields.push({label:'新被除数',value:left,type:'等值'});
    if(!t.givenDivisor)fields.push({label:'新除数',value:right,type:'等值'});
  }else{
    if(mode==='辨析')fields.push({label:'原来的商',value:judgment,type:'判断'});
    if(!onlyRound&&mode!=='讲解')fields.push({label:mode==='展开'?'按展开写':mode==='循环'?'商的简写':'商',
      value:result,type:mode==='循环'?'循环':mode==='展开'?'原样':'等值'});
    if(mode==='验算')fields.push({label:'乘回去的积',value:a,type:'等值'});
    for(const r of rounds)fields.push({label:'保留'+r.places+'位小数',value:r.text,type:'原样'});
  }
  const extra=Number(cycling||mode==='验算'||mode==='辨析');
  const demo=[...(move&&!onlyRound?[form+'＝'+changed]:[]),
    ...(!convert&&!onlyRound?[(move?changed:form)+'＝'+result+(mode==='展开'?'…':'')]:[]),
    ...(mode==='验算'?[answer+'×'+b+'＝'+a]:[]),
    ...rounds.map(r=>form+'≈'+r.text)];
  return {q,left,right,move,form,changed,whole,part,first,rows,rounds,fields,demo,result,answer,shown,partial,
    start,cycle,shift,convert,cycling,extra,judgments};
}
export type DivisionWork=NonNullable<ReturnType<typeof divisionWork>>;
export function divisionLayout(w:DivisionWork){
  const n=Math.max(w.whole.length+w.part.length,(w.rows.at(-1)?.col??0)+1);
  const pitch=Math.min(42,310/n,130/w.right.length);
  const start=144+Math.max(0,(308-n*pitch)/2);
  return {pitch,start,x:(col:number)=>start+(col+.5)*pitch};
}
export function decimalDivideDrawing(t:DecimalDivide,plan:ReturnType<typeof layout>){
  const w=divisionWork(t)!;
  if(w.move){
    plan.add('ready',swipe([474,93],[663,93]),undefined,'先看除数的小数点怎样右移成整数');
    plan.add('move',swipe([131,94],[322,94]),undefined,'被除数也要同向移动相同位数，位数不够补零');
  }
  if(w.convert)return;
  const {x}=divisionLayout(w);
  plan.add('group',tap(x(w.whole.length-1),96),undefined,'找出被除数的个位，确定商的小数点');
  for(const {place,col,appended} of w.rows){
    plan.add('move',swipe([x(col),106],[x(col),45]),undefined,
      (appended?'末尾添零继续除，':'')+'试商到'+digitPlace(place));
    plan.add('group',tap(632,243),undefined,'用乘法和减法算余数，看看下一位够不够除');
  }
  if(w.extra)plan.add('result',tap(625,198),undefined,w.cycling?'看余数和商从哪里开始重复':
    t.mode==='验算'?'把商和除数相乘，比较所得的积和被除数':'把竖式的商和给出的商逐位对照');
  for(const r of w.rounds)plan.add('result',tap(625,180),undefined,
    '从原来的商直接保留到'+digitPlace(r.places)+'，看右边一位');
}
