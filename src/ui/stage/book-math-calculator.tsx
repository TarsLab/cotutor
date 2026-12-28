/** 答卷上的试算器和长数格。键盘与试算结果只留在手边，收卷保留手动填写的一行。 */
import { useState } from 'react';
import { longDigits, pressProduct, pressDecimal } from '../../schema/book-math-calculator.ts';
import { serialInk } from '../../schema/book-math-code.ts';
import type { BookInk } from '../../schema/index.ts';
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

type Ink = BookInk['ink'];
export function LongDigits({ id, label, ink, disabled, onChange }: {
  id: string; label: string; ink: Ink; disabled: boolean; onChange(ink: Ink): void;
}) {
  const value = longDigits(ink) ?? '';
  const [pos, move] = useState<number>();
  const i = Math.min(pos ?? value.length, value.length);
  function enter(key: string) {
    if (disabled) return;
    const erase = key === '退格';
    const next = value.slice(0, erase ? i - 1 : i) + (erase ? '' : key) + value.slice(i);
    const cursor = i + (erase ? -1 : 1);
    move(cursor === next.length ? undefined : cursor);
    onChange(serialInk([...next]));
  }
  const x = (j: number) => 200 + (j - value.length / 2) * 20;
  return <div className="bk-long-digits">
    <svg viewBox="0 0 400 62" data-paper-cell={id} role="img" aria-label={label + (value || '待填写')}>
      <rect x="1" y="1" width="398" height="60" rx="8" fill="#fffefa" stroke="#80a9af" strokeWidth="2"/>
      {Array.from(value, (d,j) => <text key={j} x={x(j)+10} y="43" textAnchor="middle" fill="#175ca0"
        fontSize="32" fontWeight="600">{d}</text>)}
      {!disabled && <path d={'M'+x(i)+' 10v42'} stroke="#178572" strokeWidth="2" data-paper-nav/>}
    </svg>
    <div data-paper-nav className="bk-math-options">
      {Array.from('1234567890', k => <button type="button" key={k} disabled={disabled || value.length === 18}
        onClick={() => enter(k)}>{k}</button>)}
      <button type="button" disabled={disabled || !i} onClick={() => move(i-1)} aria-label="向左移一位">←</button>
      <button type="button" disabled={disabled || i === value.length} onClick={() => move(i+1)} aria-label="向右移一位">→</button>
      <button type="button" disabled={disabled || !i} onClick={() => enter('退格')}>退格</button>
    </div>
  </div>;
}
