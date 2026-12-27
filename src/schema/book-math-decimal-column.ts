/** 小数竖式先补齐末尾的零，按十进制的整数字符逐列运算。保留每列输入和实际进退位，供画面与讲词核对。 */
import type {MathTool,MathBlank} from './book-math-lesson.ts';
import {tap,swipe,type Point} from './book-lesson-story.ts';
import type {layout} from './book-lesson-layout.ts';
import {alignedDecimals} from './book-math-metric.ts';
import {decimalCanonical} from './book-math-decimal-keys.ts';
export type DecimalColumn=Extract<MathTool,{kind:'decimalColumn'}>;
type Seat=Pick<Extract<MathBlank,{kind:'columnSeat'}>,'rows'>;
type Terms=Pick<DecimalColumn,'values'|'sign'|'verify'>;
const places=['千分位','百分位','十分位','个位','十位','百位','千位','万位'];
export const seatInk=(offsets:number[]):Point[][]=>offsets.map(x=>[[x+3,7]]);
export function seatOffsets({rows}:Seat,ink:Point[][]){
  if(ink.length!==rows-1||ink.some(s=>s.length!==1||s[0][1]!==7||!Number.isInteger(s[0][0])||s[0][0]<1||s[0][0]>5))return;
  return ink.map(s=>s[0][0]-3);
}
export function columnSeatMark(b:Seat,ink:Point[][]){
  const offsets=seatOffsets(b,ink);
  return offsets?.map(x=>!x?'对齐':(x>0?'右':'左')+Math.abs(x)).join('、');
}
export function seatDescription(b:Seat,ink:Point[][]){
  const values=seatOffsets(b,ink);
  if(!values)return '还没有移动。';
  return values.map((x,i)=>'第'+(i+2)+'行小数点'+(!x?'与第一行对齐':'比第一行偏'+(x>0?'右':'左')+Math.abs(x)+'位')).join('，')+'。';
}
export function initialSeats(values:string[]){
  const first=values[0].split('.')[0].length;
  return values.slice(1).map((v,i)=>(v.split('.')[0].length+i+first)%2?1:-1);
}
export function columnWork(t:Terms){
  const sub=t.sign==='−',v=t.values,{left,right,rows}=alignedDecimals(v),n=left+right;
  const cols=[];
  let digits='',carry=0;
  for(let j=n-1;j>=0;j--){
    const terms=rows.map(s=>Number(s[j]));
    const sum=sub?terms[0]-terms[1]-carry:terms.reduce((s,a)=>s+a,carry);
    const next=sub?Number(sum<0):Math.floor(sum/10);
    const digit=(sum+10)%10;
    cols.push({index:j,place:places[left+2-j],terms,carry,next,digit});
    digits=digit+digits;
    carry=next;
  }
  const valid=!sub||carry===0;
  if(carry&&!sub)digits=carry+digits;
  const raw=digits.slice(0,digits.length-right).replace(/^0+(?=\d)/,'')+(right?'.'+digits.slice(-right):'');
  const result=decimalCanonical(raw);
  const padded=v.map(s=>right?(s.includes('.')?s:s+'.').padEnd(s.split('.')[0].length+right+1,'0'):s);
  const line=v.join(t.sign)+'＝'+result;
  const inverse=result+(sub?'+':'−')+v[1]+'＝'+decimalCanonical(v[0]);
  const choices=sub?['差−减数','差+减数','减数−差']:['和−第二个数','和+第二个数','第二个数−和'];
  const demo=t.verify?[line,'验算　'+inverse]:[line];
  const pitch=Math.min(74,500/(n+1)),x=(i:number)=>404+(i-(n-1)/2)*pitch;
  return {rows,sub,n,left,right,cols,valid,digits,raw,result,padded,line,inverse,choices,check:choices[+sub],demo,pitch,x};
}
export function decimalColumnDrawing(t:DecimalColumn,plan:ReturnType<typeof layout>){
  const {cols,x,padded,left}=columnWork(t);
  plan.add('ready',swipe([x(left-.5),46],[x(left-.5),236]),undefined,'把小数点排在同一条竖线上');
  if(t.values.some((v,i)=>v!==padded[i]))plan.add('group',tap(x(cols[0].index),121),undefined,'小数末尾缺的位用零补齐');
  for(const c of cols)plan.add('count',tap(x(c.index),165),undefined,'看'+c.place+'，别忘了上一列的进位或退位');
  plan.add('result',tap(x(left-.5),235),undefined,'得数的小数点对准上面，看看末尾有没有可以去掉的零');
  if(t.verify)plan.add('result',tap(435,302),undefined,'用相反的运算验算，能不能得到原来的第一个数');
}
