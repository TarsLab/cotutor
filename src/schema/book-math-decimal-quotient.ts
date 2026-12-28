/**
 * 小数除法的余数记录，计算器和循环小数课共用。按原数同时移动小数点后作整数除法，
 * 余数再次出现时标记循环的起点。截到屏幕边界的商只显示省略号，不推断后续一定循环。
 */
import { decimalUnitsOf } from './book-math-decimal-product.ts';

export function divideDecimals(a:string,b:string,places=16) {
  if (![a,b].every(v=>v.length<=22&&/^\d+(?:\.\d+)?$/.test(v))||
    !Number.isInteger(places)||places<1||places>120)return;
  const x=decimalUnitsOf(a),y=decimalUnitsOf(b);
  if(!y.n)return;
  const scale=Math.max(x.places,y.places);
  const p=x.n*10n**BigInt(scale-x.places), q=y.n*10n**BigInt(scale-y.places);
  const whole=String(p/q);
  let remainder=p%q, decimals='', start:number|undefined, cycle='';
  const seen=new Map<bigint,number>();
  const rows=[];
  while(remainder!==0n && decimals.length<places){
    if(start===undefined)seen.set(remainder,decimals.length);
    const value=remainder*10n, digit=value/q;
    decimals+=digit;
    remainder=value%q;
    rows.push({value:String(value),digit:String(digit),product:String(q*digit),remainder:String(remainder)});
    if(start===undefined&&seen.has(remainder)){
      start=seen.get(remainder)!;
      cycle=decimals.slice(start);
    }
  }
  const exact=remainder===0n;
  const display=whole+(decimals?'.'+decimals:'')+(exact?'':'…');
  return {whole,decimals,exact,display,start,cycle,rows};
}
