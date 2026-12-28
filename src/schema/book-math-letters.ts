/**
 * 含字母的式子由出题校验、老师和孩子键盘共用。x 是字母，乘号为 ×，保留平方的上标。
 * 逐项展开，系数为两个整数之比。题目要找一般规律，不能只代几个数抽查。
 * 只处理本册的一元、多元四则、平方和一条等式。没有执行脚本或求解未知数的入口。
 */
import type {Point} from './book-lesson-story.ts';
import type {MathBlank} from './book-math-lesson.ts';
export type LetterField=Extract<MathBlank,{kind:'letterKeys'}>;
export const letterLimit=36;
type Poly=Map<string,bigint>;
type Value={p:Poly;q:Poly};
const clean=(s:string)=>s.replace(/\s/g,'').replaceAll('（','(').replaceAll('）',')').replaceAll('＝','=')
  .replace(/[·*]/g,'×').replace(/[−–-]/g,'−').replaceAll('/','÷').replaceAll('^2','²');
const fail=():never=>{throw new Error('式子超出本册约定');};
const mono=(key:string,n=1n):Poly=>new Map(n===0n?[]:[[key,n]]);
function put(p:Poly,k:string,n:bigint){
  const v=(p.get(k)??0n)+n;
  if(k.length>8||p.size>64||v.toString().length>80)fail();
  if(v)p.set(k,v);else p.delete(k);
}
function add(a:Poly,b:Poly,sign=1n){
  const p=new Map(a);
  for(const [k,v] of b)put(p,k,v*sign);
  return p;
}
function times(a:Poly,b:Poly){
  const p:Poly=new Map();
  for(const [x,u]of a)for(const [y,v]of b)put(p,[...x+y].sort().join(''),u*v);
  return p;
}
function plus(a:Value,b:Value,sign:bigint){
  return {p:add(times(a.p,b.q),times(a.q,b.p),sign),q:times(a.q,b.q)};
}
const product=(a:Value,b:Value):Value=>({p:times(a.p,b.p),q:times(a.q,b.q)});
function sameScale(a:Poly,b:Poly){
  if(!a.size||a.size!==b.size)return false;
  const [key,x]=a.entries().next().value!,y=b.get(key);
  return y!==undefined&&[...a].every(([k,u])=>u*y===(b.get(k)??0n)*x);
}
// 只有常数因数可以直接消掉。记录所有含字母的除数，避免把分母为零时无意义的写法当作恒等式。
export function readLetter(raw:string){
  if(raw.length>letterLimit*2)return;
  const s=clean(raw);
  if(!s||s.length>letterLimit||!/^[a-zA-Z\d.²()×÷+−=]+$/.test(s))return;
  let i=0;
  const denominators:Poly[]=[];
  function factor():Value{
    let out:Value;
    const n=/^(?:0|[1-9]\d{0,8})(?:\.\d{1,6})?/.exec(s.slice(i))?.[0];
    if(n){
      i+=n.length;
      out={p:mono('',BigInt(n.replace('.',''))),q:mono('',10n**BigInt(n.split('.')[1]?.length??0))};
    }else if(i<s.length&&/[a-zA-Z]/.test(s[i]))out={p:mono(s[i++]),q:mono('')};
    else if(s[i]==='('){
      i++;out=sum();
      if(s[i++]!==')')fail();
    }else return fail();
    if(s[i]==='²'){i++;out=product(out,out);}
    return out;
  }
  function term(){
    let v=factor();
    while(i<s.length){
      const op=s[i];
      if(op==='×'||op==='÷')i++;
      else if(!/[a-zA-Z(]/.test(op))break;
      const b=factor();
      if(op==='÷'){
        if(!b.p.size)fail();
        if([...b.p.keys()].some(k=>k!==''))denominators.push(b.p);
        v=product(v,{p:b.q,q:b.p});
      }else v=product(v,b);
    }
    return v;
  }
  function sum(){
    let v=term();
    while(s[i]==='+'||s[i]==='−'){
      const op=s[i++];
      v=plus(v,term(),op==='+'?1n:-1n);
    }
    return v;
  }
  try{
    const left=sum(),equation=s[i]==='=';
    if(equation)i++;
    const value=equation?plus(left,sum(),-1n):left;
    if(i!==s.length)return;
    return {...value,equation,denominators};
  }catch{return;}
}
export function letterMatches(mode:LetterField['mode'],answer:string,expected:string){
  const a=readLetter(answer),b=readLetter(expected);
  if(!a||!b||a.equation!==b.equation)return false;
  if(mode==='原样')return clean(answer)===clean(expected);
  if(mode==='简写'){
    const v=clean(answer);
    if(!/^(?:(?:[1-9]\d*|0)(?:\.\d+)?)?(?:[a-zA-Z]²?)+$/.test(v)||/^1(?:\.0+)?[a-zA-Z]/.test(v))return false;
    const letters=v.match(/[a-zA-Z]/g)!;
    if(new Set(letters).size!==letters.length)return false;
  }
  const subset=(p:Poly[],q:Poly[])=>p.every(x=>q.some(y=>sameScale(x,y)));
  if(!subset(a.denominators,b.denominators)||!subset(b.denominators,a.denominators))return false;
  if(a.equation)return sameScale(a.p,b.p);
  try{return plus(a,b,-1n).p.size===0;}catch{return false;}
}
/** 数值试验只用在代入演示。分母为零的那一行不显示结果。 */
export function letterValue(raw:string,values:Record<string,number>){
  const a=readLetter(raw);if(!a||a.equation)return;
  const apply=(p:Poly)=>[...p].reduce((s,[k,v])=>s+[...k].reduce((m,c)=>m*values[c],Number(v)),0);
  const denominator=apply(a.q);
  if(!denominator||a.denominators.some(p=>!apply(p)))return;
  const value=apply(a.p)/denominator;
  if(Number.isFinite(value))return +value.toFixed(9);
}
type Board=Pick<LetterField,'letters'|'mode'>;
export const letterPalette=(b:Board)=>b.letters+'1234567890.+−×÷()²=';
export function letterAllowed(b:Board,s:string){
  return s.length<=letterLimit&&[...s].every(c=>letterPalette(b).includes(c))&&letterMatches(b.mode,s,s);
}
export function letterInk(b:Board,s:string):Point[][]{
  return [...s].map(c=>[[letterPalette(b).indexOf(c)+1,11]]);
}
export function letterMark(b:Board,ink:Point[][]){
  if(!ink.length||ink.length>letterLimit)return;
  const chars=letterPalette(b);
  let out='';
  for(const stroke of ink){
    if(stroke.length!==1)return;
    const [i,h]=stroke[0];
    if(h!==11||!Number.isInteger(i)||i<1||i>chars.length)return;
    out+=chars[i-1];
  }
  return out;
}
