/** 举例时不限定哪一个大数。表格里未触及、明确留空、写了零是三种不同状态。互读和改写各保留一份孩子的原数。 */
import {tap,swipe,type Point} from './book-lesson-story.ts';
import type {layout} from './book-lesson-layout.ts';
import type {MathPart} from './book-math-lesson.ts';
import type {NumberWorkshop} from './book-math-number-workshop-source.ts';
export type {NumberWorkshop};

export const isNumberTable=({tool}:MathPart)=>tool.kind==='numberWorkshop'&&tool.mode==='举数';
export const digits='0123456789';
export const tableKeys=['空',...digits];
export const tableSample='   306070000';
export function tableInk(value:string):Point[][]{
  const key=tableKeys.indexOf(value===' '?'空':value);
  return key<0?[]:[[[key+1,0]]];
}
export function numberFromTable(row:Point[][][]){
  return row.map(cell=>{
    if(cell.length!==1||cell[0].length!==1||cell[0][0][1]!==0)return '□';
    const c=tableKeys[cell[0][0][0]-1];
    return !c?'□':c==='空'?' ':c;
  }).join('');
}
export const isNumeral=(s:string)=>/^[1-9][0-9]{0,11}$/.test(s);
export const isAboveHundredMillion=(s:string)=>isNumeral(s)&&Number(s)>1e8;
export const numberUnits=['万','亿','都不是'] as const;
export type Entry={original:string;other:string;stage:number};
export const emptyEntry:Entry={original:'',other:'',stage:0};
type Mode=Exclude<NumberWorkshop['mode'],'举数'>;
export function entryInk({original,other,stage}:Entry):Point[][]{
  const line=(s:string,k:number)=>[...s].map((ch,i):Point[]=>[[i+1,+ch+10*k]]);
  if(!original&&!other&&!stage)return [];
  return [[[0,stage]],...line(original,1),...line(other,2)];
}
export function readEntry(mode:Mode,ink:Point[][]):Entry|undefined{
  if(!ink.length)return {...emptyEntry};
  if(ink.length>25||ink[0].length!==1||ink[0][0][0]!==0)return;
  const stage=ink[0][0][1],peer=mode==='互读';
  if(!Number.isInteger(stage)||stage<0||stage>(peer?2:3))return;
  const values=['',''];
  for(const item of ink.slice(1)){
    if(item.length!==1)return;
    const [i,n]=item[0],k=Math.floor(n/10)-1;
    if(!Number.isInteger(n)||k<0||k>1||!k&&values[1]||i!==values[k].length+1||i>12)return;
    values[k]+=n%10;
  }
  const [original,other]=values;
  if((!stage||stage===3)&&other||stage&&!isNumeral(original)||peer&&stage===2&&!isNumeral(other))return;
  return {original,other,stage};
}
export function ownNumberMark(mode:Mode,ink:Point[][]){
  const a=readEntry(mode,ink);
  if(!a?.stage)return;
  const {original,other,stage}=a;
  if(mode==='互读')return stage===2?original===other?'两次相同':'两次不同':undefined;
  if(stage!==3&&!isNumeral(other))return other?'再看位数':undefined;
  const n=Number(original);
  const exact=stage===3?n%1e4!==0:n===Number(other)*(stage===1?1e4:1e8);
  return exact?'改写相符':'再看单位';
}
export function describeNumber(mode:Mode,ink:Point[][]){
  const a=readEntry(mode,ink);
  if(!a?.original)return '';
  const {original,other,stage}=a;
  if(mode==='互读'&&stage===1)return '正在听写。原数已遮住，请等同伴写完再对照。';
  return '孩子的原数是'+original+'。'+(!stage?'':mode==='互读'?'同伴写的是'+other+'。':
    stage===3?'认为不能按整万或整亿改写。':'选用'+numberUnits[stage-1]+'作单位，'+(other?'写了'+other+'。':'还在想。'));
}
export function numberWorkshopDrawing(t:NumberWorkshop,plan:ReturnType<typeof layout>){
  plan.add('ready',tap(657,132),undefined,'从个位向左看');
  plan.add('group',swipe([634,132],[144,132]),undefined,'每四位一组，找最高位');
  plan.add('move',tap(212,132),undefined,t.mode==='互读'?'读完后先挡住原数':'指一指亿位上的数字');
  plan.add('result',swipe([380,245],[651,245]),undefined,t.mode==='换单位'?'看个级和万级能不能去掉':'把空位和零区分开，逐个数级核对');
}
export const workshopDemo=(mode:NumberWorkshop['mode'])=>mode==='举数'?['例如306070000，比1亿大。','6表示6个百万。']:
  mode==='互读'?['例如620040030。','六亿二千零四万零三十。']:['306070000＝30607万','500000000＝5亿＝50000万'];
