/**
 * 亿级以内共十二位。原题只给数字或中文读法之一，制包时据此算出每级内容和各问依据。
 * 读数按实际顺序记下孩子摆的字。写数保留前后的空位和显式写下的零，不能把漏填当作零。
 */
import type { MathBlank, MathTool } from './book-math-lesson.ts';
import type { Point } from './book-lesson-story.ts';
import { swipe, tap } from './book-lesson-story.ts';
import type { layout } from './book-lesson-layout.ts';

export type PlaceValue=Extract<MathTool,{kind:'placeValue'}>;
export type PlaceKeys=Extract<MathBlank,{kind:'placeKeys'}>;
export const units=['个','十','百','千','万','十万','百万','千万','亿','十亿','百亿','千亿'];
export const ranks=['个级','万级','亿级'];
export const readKeys='零一二三四五六七八九十百千万亿';
export const maxPlace=999999999999;
export const digitAt=(n:number,p:number)=>Math.floor(n/10**p)%10;
export function readLarge(n:number) {
  if(!Number.isSafeInteger(n) || n<0 || n>maxPlace) throw new RangeError('需用千亿位以内的自然数');
  if(n===0) return '零';
  let spoken='',bridge=false;
  for(let g=2;g>=0;g--) {
    const group=Math.floor(n/10000**g)%10000;
    if(!group) { if(spoken) bridge=true; continue; }
    if(spoken && (bridge || group<1000)) spoken+='零';
    let gap=false;
    for(let p=3;p>=0;p--) {
      const d=digitAt(group,p);
      if(!d) { if(group>=10**p) gap=true; continue; }
      if(gap) spoken+='零';
      if(spoken || p!==1 || d!==1) spoken+=readKeys[d];
      if(p) spoken+=units[p];
      gap=false;
    }
    if(g) spoken+=units[g*4];
    bridge=false;
  }
  return spoken;
}

// 一到千、万到千万各四位。回读一次挡住漏单位、连续两个零、单位逆序等歧义。
export function parseLarge(reading:string) {
  let sum=0,group=0,d=0;
  for(const ch of reading) {
    const i=readKeys.indexOf(ch);
    if(i<0) return;
    if(i<10) d=i;
    else if(i<=12) { group+=(d||1)*10**(i-9); d=0; }
    else { sum+=(group+d)*(i===13?1e4:1e8); group=d=0; }
  }
  const value=sum+group+d;
  if(value<=maxPlace && readLarge(value)===reading) return value;
}

type Ink=Point[][];
export const placeInk=(s:string,mode:PlaceKeys['entry']):Ink=>{
  const alphabet=mode==='读数'?readKeys:mode!=='数数'?'0123456789□':'0123456789';
  return Array.from(s,(ch,i):Point[]=>[[i+1,alphabet.indexOf(ch)+(mode==='读数'?60:80)]]);
};
export function placeEntry(b:PlaceKeys,ink:Ink) {
  const chinese=b.entry==='读数',alphabet=chinese?readKeys:b.entry!=='数数'?'0123456789□':'0123456789';
  if(!ink.length || ink.length>(chinese?30:12)) return;
  let text='';
  for(const [i,s] of ink.entries()) {
    if(s.length!==1 || s[0][0]!==i+1) return;
    const c=alphabet[s[0][1]-(chinese?60:80)];
    if(!c) return;
    text+=c;
  }
  return text;
}
export function placeMark(b:PlaceKeys,ink:Ink) {
  const text=placeEntry(b,ink);
  if(!text || text.includes('□')) return;
  // 自己举的例子留原数给老师。只核对位数，前面多写的零不能凑成一位。
  if(b.entry==='自选') return text.startsWith('0') && text.length>1 ? '首位为零':text.length+'位';
  return text;
}
export function putPlace(text:string,p:number,key:string) {
  const digits=Array.from(text.padStart(p+1,'□'));
  digits[digits.length-p-1]=key;
  return digits.join('').replace(/^□+/,'');
}
export const isHeader=(t:PlaceValue)=>t.mode==='数位'||t.mode==='单位';
// 算盘给出从左到右各档靠梁的上、下珠数，最高一档留空。计数器只用普通的十进位珠。
export const beadDigit=([up,down]:[number,number])=>5*up+down;
export const rackValue=(t:PlaceValue)=>t.beads?Number(t.beads.map(beadDigit).join('')):
  t.mode==='自选'?Number('123456789012'.slice(0,t.count)):
  t.mode==='写数'&&t.reading?parseLarge(t.reading)!:t.n??0;
export const loadedRods=(n:number)=>Array.from(String(n),(_,j)=>String(n).length-1-j).filter(p=>digitAt(n,p));
export const beamX=(p:number)=>730-55*p;
export const abacusGroups=(n:number)=>Array.from({length:Math.ceil(String(n).length/4)},(_,i)=>i).reverse();
export function countTo(t:{ n?:number; place?:number; count?:number; down?:boolean },i=t.count!):number {
  return t.n!+(t.down?-1:1)*10**t.place!*i;
}
export const roundedValue=(n:number,p:number)=>Math.floor((n+5*10**(p-1))/10**p);
export const compareSign=(a:number,b:number)=>a===b?'＝':a<b?'＜':'＞';
export function leadingDifference(a:number,b:number) {
  for(let p=11;p>=0;p--) if(digitAt(a,p)!==digitAt(b,p)) return p;
  return -1;
}
export function placeAnswers(t:PlaceValue):string[] {
  if(t.listen) return [];
  const n=rackValue(t),p=t.place??0;
  switch(t.mode) {
    case '数位':case '单位':return Array.from({length:t.count!},(_,j)=>units[p+j]+(t.mode==='数位'?'位':''));
    case '算盘':case '拨数':return [String(n)];
    case '读数':return [readLarge(n)];
    case '自选':return [t.count+'位'];
    case '写数':return t.round?[String(n),String(roundedValue(n,t.round))]:[String(n)];
    case '数数':return [String(countTo(t))];
    case '位值':return [String(digitAt(n,p)*10**p)];
    case '比较':return [compareSign(n,t.other!)];
    case '改写':return [String(n/10**p)];
    case '近似':return [String(roundedValue(n,p))];
  }
}
export function placeDemo(t:PlaceValue) {
  const a=placeAnswers(t), n=rackValue(t),p=t.place??0;
  switch(t.mode) {
    case '数位':case '单位':return a.join('、');
    case '自选':return '例如'+n;
    case '写数':return t.round?n+'≈'+a[1]+units[t.round]:a[0];
    case '比较':return n+a[0]+t.other;
    case '改写':case '近似':return n+(t.mode==='改写'?'＝':'≈')+a[0]+units[p];
    case '位值':return digitAt(n,p)+'个'+(p?units[p]:'一')+'是'+a[0];
    default:return a[0];
  }
}

export function placeLayout(t:PlaceValue) {
  const n=rackValue(t),end=t.mode==='数数'?countTo(t):0;
  const count=Math.max((t.listen??0)*4,String(Math.max(n,t.other??0,end)).length, (t.place??0)+(isHeader(t)?t.count!:1));
  const columns=Math.ceil(count/4)*4, pitch=Math.min(77,636/columns);
  const x=(p:number)=>400+((columns-1)/2-p)*pitch;
  const groups=Array.from({length:columns/4},(_,i)=>columns/4-1-i);
  const places=Array.from({length:columns},(_,i)=>columns-1-i);
  return {n,columns,groups,places,pitch,x};
}
export function placeValueDrawing(t:PlaceValue,plan:ReturnType<typeof layout>){
  const {groups,x,columns,n}=placeLayout(t),p=t.place??0;
  const segment=(g:number,y:number)=>swipe([x(g*4+3)-16,y],[x(g*4)+16,y]);
  if(t.mode==='算盘') {
    plan.add('ready',tap(beamX(0),34),undefined,'标明个位的那一档在右边');
    const first=beamX(String(n).length-1);
    plan.add('group',swipe([first,69],[first,225]),undefined,'只数靠梁的珠子，上珠一颗算五，下珠一颗算一');
    for(const g of abacusGroups(n)) plan.add('group',swipe([beamX(g*4+3),281],[beamX(g*4),281]),
      undefined,ranks[g]+'的四档一起读');
  } else if(t.mode==='拨数'){
    plan.add('ready',swipe([x(0),62],[x(columns-1),62]),undefined,'从个位向左分级，先找最高位');
    for(const i of loadedRods(n)) plan.add('move',swipe([x(i),83],[x(i),220]),undefined,
      units[i]+'位拨'+digitAt(n,i)+'颗');
  } else if(isHeader(t)) {
    plan.add('ready',tap(x(p),72),undefined,'从右边数到这一列');
    for(const [i,name] of placeAnswers(t).entries()) plan.add('group',tap(x(p+i),185),undefined,'对应名称是'+name);
  } else if(t.mode==='数数') {
    plan.add('ready',tap(x(p),284),undefined,'一个一个地拨'+units[p]+'位');
    for(let i=0;i<t.count!;i++){
      const a=countTo(t,i),b=countTo(t,i+1),dest=leadingDifference(a,b);
      plan.add('move',dest===p?swipe([x(p),86],[x(p),223]):swipe([x(p),173],[x(dest),105]),undefined,'拨到'+b);
    }
  } else if(t.mode==='比较') {
    const pos=leadingDifference(n,t.other!);
    plan.add('ready',swipe([x(columns-1),171],[x(0),171]),undefined,'把相同数位对齐');
    plan.add('group',tap(x(Math.max(0,pos)),225),undefined,pos<0?'每一位都相同':'从最高位开始，第一处不同是'+units[pos]+'位');
  } else if(t.mode==='位值') {
    plan.add('ready',tap(x(p),218),undefined,'先找这个数字');
    plan.add('group',swipe([x(p),218],[x(p),100]),undefined,'看它所在数位的计数单位');
  } else if(t.mode==='近似'||t.mode==='改写') {
    plan.add('ready',tap(x(p),167),undefined,'认准要保留的数位');
    plan.add('group',swipe([x(p-1),210],[x(0),210]),undefined,'右边将省略'+p+'位');
    if(t.mode==='近似') plan.add('ready',tap(x(p-1),211),undefined,'看右边紧挨的一位决定是否进一');
  } else {
    plan.add('ready',swipe([x(0),62],[x(columns-1),62]),undefined,'从右数，每四位一级');
    for(const g of groups) plan.add('group',segment(g,208),undefined,'从高向低处理'+ranks[g]);
    if(t.round) {
      plan.add('ready',tap(x(t.round),167),undefined,'保留到'+units[t.round]+'位');
      plan.add('group',tap(x(t.round-1),210),undefined,'只看右侧相邻的一位来判断舍或入');
    }
  }
}

export function placeValueRevealed(t:PlaceValue,step:number,cells:string[]) {
  if(t.round && step>placeLayout(t).groups.length) return cells.slice(0,1);
  if(isHeader(t)) return cells.slice(0,Math.max(0,step-1));
  return [];
}
