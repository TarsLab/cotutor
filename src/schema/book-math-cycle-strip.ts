/**
 * 循环小数位值条。只接收题面读数，按同一列展开、找第一个不同的数位或决定取舍。
 * 带省略号的题面按最早出现、至少连续展示两次的最短完整重复块来读。
 */
import type { MathTool } from './book-math-lesson.ts';
import type { layout } from './book-lesson-layout.ts';
import { swipe,tap } from './book-lesson-story.ts';
import { cycleText,cycleParts,cycleExpansion } from './book-math-cycle.ts';
import { roundQuotient } from './book-math-decimal-divide.ts';
export type CycleStrip=Extract<MathTool,{kind:'cycleStrip'}>;

export function recurringPart(raw:string) {
  if(!raw.endsWith('…'))return cycleParts(raw);
  const m=raw.match(/^(\d)\.(\d{2,12})…$/);
  if(!m)return;
  const [,whole,s]=m;
  for(let n=0;n<=s.length-2;n++)for(let k=1;n+2*k<=s.length;k++){
    const rest=s.slice(n),block=rest.slice(0,k);
    if(block.repeat(Math.ceil(rest.length/k)).slice(0,rest.length)!==rest)continue;
    const p=cycleParts(cycleText(whole,s.slice(0,n),block));
    if(p)return p;
  }
}
export function cycleLine(s:string) {
  const p=recurringPart(s);
  if(p&&p.whole.length===1&&p.prefix.length+2*p.period.length<=12){
    const {whole,prefix,period}=p;
    return {...p,short:cycleText(whole,prefix,period),line:cycleExpansion(whole,prefix,period,24)!};
  }
  if(/^\d\.\d{1,10}$/.test(s))return {whole:s[0],prefix:s.slice(2),period:'',short:s,line:s.padEnd(26,'0')};
}
export function cycleWork(t:CycleStrip){
  const a=cycleLine(t.a),b=t.b?cycleLine(t.b):undefined;
  const compare=t.mode==='比较',round=t.mode==='近似';
  if(!a||compare!==!!t.b||compare&&!b||!a.period&&!b?.period||round!==(t.places!==undefined))return;
  const at=b?[...a.line].findIndex((v,i)=>v!==b.line[i]):-1;
  if(at>11)return;
  const symbol=!b||a.line===b.line?'＝':a.line<b.line?'＜':'＞';
  const kept=t.places??0;
  const r=roundQuotient(a.whole,a.line.slice(2),kept);
  const count=b?Math.max(5,at):round?Math.max(kept+2,5):Math.max(a.prefix.length+2*a.period.length,5);
  const display=(item:NonNullable<typeof a>)=>item.line.slice(0,count+2)+(item.period?'…':'');
  const demo=b?[display(a)+symbol+display(b)]:round?[display(a)+'≈'+r.text]:
    ['循环节是'+a.period,'简写为'+a.short];
  const expected=b?symbol:round?r.text:a.short;
  return {a,b,at,count,demo,expected,kept,r};
}
export function cycleStripDrawing(t:CycleStrip,plan:ReturnType<typeof layout>){
  const compare=t.mode==='比较',round=t.mode==='近似';
  plan.add('ready',swipe([186,77],[657,77]),undefined,'按原数读出省略或加点的数字');
  plan.add('group',swipe([172,170],[627,170]),undefined,
    compare?'把两行的小数点对齐':round?'从第一位小数向右数到保留位':'从小数部分找开始重复的位置');
  plan.add('result',tap(403,275),undefined,compare?'比较最先不同的那一位':
    round?'读保留位的下一位，决定是否进一':'只写第一个循环节，标出首尾');
}
