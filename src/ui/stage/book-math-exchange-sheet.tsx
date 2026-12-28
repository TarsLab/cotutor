/** 演示区标明假设。独立作答把孩子填写的美元牌价带回两行式子，留给孩子自己求值。 */
import type {Point} from '../../schema/book-lesson-story.ts';
import {decimalKeysMark} from '../../schema/book-math-decimal-keys.ts';
import {exchangeExample,type ExchangeSheet} from '../../schema/book-math-exchange-sheet.ts';

export function ExchangeSheetPicture({tool:t,step,fraction}:{tool:ExchangeSheet;step:number;fraction:number}){
  const {values:v}=exchangeExample(t),p=step+fraction;
  const rows=['1美元＝'+v[3]+'元　1欧元＝'+v[4]+'元　100日元＝'+v[5]+'元',
    t.dollars+'美元 → '+t.dollars+' × '+v[3]+(p>=2?' ＝ '+v[6]:'')+(p>=4?' ≈ '+v[7]:'')+' 元',
    t.yuan+'元 → '+t.yuan+' ÷ '+v[3]+(p>=3?' ≈ '+v[8]:'')+' 美元'];
  return <g fill="#19465e" textAnchor="middle">
    <text x="400" y="42" fontSize="29" fill="#954116">练习用假设数据，请另查当日中间价</text>
    {rows.map((s,i)=><g key={i} opacity={p>=i?1:0}>
      <rect x="35" y={59+88*i} width="730" height="72" fill={i===step?'#fff1d1':'#e2f2ef'} rx="14"/>
      <text x="400" y={106+88*i} fontSize={Math.min(36,860/s.length)}>{s}</text>
    </g>)}
  </g>;
}
export function ExchangeSheetLab({tool:t,input}:{tool:ExchangeSheet;input:Point[][][]}) {
  const show=(i:number)=>decimalKeysMark(i===6?'等值':'原样',input[i])||'□';
  return <div style={{textAlign:'center',color:'#164862',overflowWrap:'anywhere'}} aria-live="polite">
    <div>用自己查到的一组数据</div>
    <div>{t.dollars} × {show(3)} ＝ {show(6)} 元</div>
    <div>{t.yuan} ÷ {show(3)} ≈ {show(8)} 美元</div>
  </div>;
}
