/** 长数按位输入，和试算器各自按需打开。原笔保留每一位及其顺序。 */
import { useState } from 'react';
import { longDigits } from '../../schema/book-math-calculator.ts';
import { serialInk } from '../../schema/book-math-code.ts';
import type { BookInk } from '../../schema/index.ts';
import './book-math-calculator.css';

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
