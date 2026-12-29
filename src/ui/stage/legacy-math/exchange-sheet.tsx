/** 演示区标明假设。独立作答把孩子填写的美元牌价带回两行式子，留给孩子自己求值。 */
import type {Point} from '../../../schema/book-lesson-story.ts';
import {decimalKeysMark} from '../../../schema/legacy-math/decimal-keys.ts';
import {exchangeExample,type ExchangeSheet} from '../../../schema/legacy-math/exchange-sheet.ts';

export const ExchangeSheetPicture = { exchangeExample };
export function ExchangeSheetLab({tool:t,input}:{tool:ExchangeSheet;input:Point[][][]}) {
  const show=(i:number)=>decimalKeysMark(i===6?'等值':'原样',input[i])||'□';
  return <div style={{textAlign:'center',color:'#164862',overflowWrap:'anywhere'}} aria-live="polite">
    <div>用自己查到的一组数据</div>
    <div>{t.dollars} × {show(3)} ＝ {show(6)} 元</div>
    <div>{t.yuan} ÷ {show(3)} ≈ {show(8)} 美元</div>
  </div>;
}
