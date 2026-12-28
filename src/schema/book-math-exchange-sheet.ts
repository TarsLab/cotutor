/**
 * 人民币中间价调查题。服务只检查日历日期、填写格式和同一行的数量关系。
 * 讲解中的数全部是假设的练习数据，实际牌价与来源由师生对照，不联网、不缓存行情。
 */
import type { MathTool } from './book-math-lesson.ts';
import type { layout } from './book-lesson-layout.ts';
import { swipe,tap } from './book-lesson-story.ts';
import { decimalKeyValue,decimalCanonical } from './book-math-decimal-keys.ts';
import { multiplyDecimals } from './book-math-decimal-product.ts';
import { divideDecimals } from './book-math-decimal-quotient.ts';
import { roundQuotient } from './book-math-decimal-divide.ts';
export type ExchangeSheet=Extract<MathTool,{kind:'exchangeSheet'}>;
export const exchangeUnits=['年','月','日','元','元','元','元','元','美元'];
export const exchangeLabels=['年份','月份','日期','1美元折合','1欧元折合','100日元折合','玩具折合的准确积','玩具的人民币价到分','能换到的美元到分'];
export function conversion(t:ExchangeSheet,rate:string) {
  const product=multiplyDecimals(t.dollars,rate).result;
  const [whole,part='']=product.split('.');
  const q=divideDecimals(t.yuan,rate,3)!;
  return [product,roundQuotient(whole,part,2).text,roundQuotient(q.whole,q.decimals,2).text];
}
export function exchangeExample(t:ExchangeSheet){
  const rate='7.21',initial=['2000','1','1',rate,'7.80','4.90'];
  const [product,price,usd]=conversion(t,rate);
  const values=[...initial,product,price,usd];
  const demo=['假设1美元折合'+rate+'元',t.dollars+'×'+rate+'＝'+product+'≈'+price+'（元）',
    t.yuan+'÷'+rate+'≈'+usd+'（美元）'];
  return {values,demo};
}
export function exchangeMismatch(t:ExchangeSheet,row:string[]){
  if(row.length!==exchangeUnits.length)return;
  const [year,m,d,usd]=row;
  const y=Number(year),month=Number(m),day=Number(d);
  const leap=!(y%4)&&(!!(y%100)||!(y%400));
  if(!/^[1-9]\d{3}$/.test(year))return [0];
  if(!/^(?:0?[1-9]|1[0-2])$/.test(m))return [1];
  if(!/^\d{1,2}$/.test(d)||!day||day>[31,leap?29:28,31,30,31,30,31,31,30,31,30,31][month-1])return [2];
  const invalid=[3,4,5].filter(i=>!/^(?:0|[1-9]\d{0,5})\.\d{2}$/.test(row[i])||!Number(row[i]));
  if(invalid.length)return invalid;
  const expected=conversion(t,usd);
  return expected.flatMap((v,i)=>{
    const value=row[i+6];
    const match=i===0?decimalKeyValue('等值',value)&&decimalCanonical(value)===v:value===v;
    return match?[]:[i+6];
  });
}
export function exchangeSheetDrawing(_t:ExchangeSheet,plan:ReturnType<typeof layout>){
  plan.add('ready',tap(400,90),undefined,'核对日期以及一美元、一欧元和一百日元各自对应的人民币数');
  plan.add('group',swipe([194,156],[605,156]),undefined,'从美元换成人民币要取几份');
  plan.add('move',swipe([617,245],[186,245]),undefined,'反过来，人民币里含有几个这样的数');
  plan.add('result',tap(400,305),undefined,'按题目的要求分别保留位数，用单位检验');
}
