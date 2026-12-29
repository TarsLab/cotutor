/** 答卷上的试算器。键盘与试算结果只留在手边，收卷保留手动填写的一行。 */
import { useState } from 'react';
import { pressProduct, pressDecimal } from '../../schema/book-math-calculator.ts';
import './book-math-calculator.css';

export function Calculator({ mode }: { mode: '计算' | '验算' | '小数乘法' | '小数除法' }) {
  const [current, write] = useState('');
  const [input, result] = current.split('＝');
  const decimal=mode==='小数乘法'||mode==='小数除法',op=mode==='小数除法'?'÷':'×';
  const press=(s:string,key:string)=>decimal?pressDecimal(s,key,op):pressProduct(s,key);
  return <details data-decimal={decimal||undefined} data-paper-nav className="bk-calc">
    <summary>{decimal?'打开'+mode+'计算器':mode === '计算' ? '打开乘法计算器' : '我算过了，用计算器验算'}</summary>
    <output aria-live="polite">
      <span>{input || (op==='÷'?'输入被除数和除数':'输入两个乘数')}</span>
      <strong>＝{result}</strong>
    </output>
    <div className="bk-math-options">
      {['7','8','9','清空','4','5','6','退格','1','2','3',op,'0',...decimal?['.']:[],'＝'].map(key => <button key={key} type="button"
        disabled={press(current, key) === current}
        onClick={() => write(s => press(s, key))}>{key}</button>)}
    </div>
  </details>;
}
