/**
 * 四上乘积规律题有十七位数，超过安全整数。孩子按下等号时才显示结果。
 * 答格只读孩子自己输入的数字，保留原顺序，避免精度丢失或从计算器自动填答。
 */
import { multiplyDecimals } from './book-math-decimal-product.ts';
import { divideDecimals } from './book-math-decimal-quotient.ts';
import { serialRead } from './book-math-code.ts';

export function longDigits(ink: [number, number][][]) {
  if (ink.length > 0 && ink.length <= 18) return serialRead(ink.length, ink);
}

export function calculateProduct(input: string) {
  const match = /^(\d{1,9})×(\d{1,9})$/.exec(input);
  if (match) return String(BigInt(match[1]) * BigInt(match[2]));
}

export function pressProduct(current: string, key: string) {
  if (key === '清空') return '';
  const [input, result] = current.split('＝');
  if (key === '退格') return result ? input : input.slice(0, -1);
  if (key === '＝') {
    const value = calculateProduct(input);
    return value ? input + '＝' + value : current;
  }
  if (key === '×') return /^\d{1,9}$/.test(current) ? current + key : current;
  if (!/^\d$/.test(key)) return current;
  if (result) return key;
  return /^\d{1,9}(?:×\d{1,9})?$/.test(input + key) ? input + key : current;
}

// 小数试算也要按等号，键入内容与作答分离。不完整的乘除式可继续输数字，除数为零时不提交计算。
export function pressDecimal(current:string,key:string,op:'×'|'÷') {
  if(key==='清空')return '';
  const [line,result]=current.split('＝');
  if(key==='退格')return result?line:line.slice(0,-1);
  const [a,b]=line.split(op);
  const number=(v:string)=>/^\d+(?:\.\d+)?$/.test(v);
  if(key==='＝'){
    if(!b||!number(a)||!number(b)||result)return current;
    const v=op==='×'?multiplyDecimals(a,b).result:divideDecimals(a,b)?.display;
    return v?line+'＝'+v:current;
  }
  if(key===op)return !result&&b===undefined&&number(a)?line+op:current;
  if(!/^[0-9.]$/.test(key))return current;
  const last=result?'':b??a;
  if(key==='.'&&last.includes('.')||key!=='.'&&last.replace('.','').length>=9)return current;
  return (result?'':line)+(key==='.'&&!last?'0.':key);
}
