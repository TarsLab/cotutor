/** 分数涂色格独立保存原笔。小数涂色也用等份图，单独画图时不用加载分数的选色与原笔编解码。 */
import { useState } from 'react';
import { shadeMarks, shadeStroke, type Shade } from '../../schema/book-math-fraction.ts';
import type { BookInk } from '../../schema/index.ts';
import { Pieces, pieceSize } from './book-math-pieces.tsx';

type Ink = BookInk['ink'];

export function ShadePaper({ blank, id, ink, disabled, onChange }: {
  blank: Shade; id: string; ink: Ink; disabled: boolean; onChange(ink: Ink): void;
}) {
  const { shape, count, rows, fixed, colors } = blank;
  const [color, setColor] = useState(1);
  const marked = shadeMarks(blank, ink) ?? new Map<number, number>();
  const [w,h] = pieceSize(shape,count,rows);
  function toggle(i: number) {
    if (disabled || fixed?.includes(i)) return;
    if (marked.get(i) === color) marked.delete(i);
    else marked.set(i, color);
    onChange(shadeStroke(marked));
  }
  return <div className="bk-shade-paper">
    {colors && !disabled && <div data-paper-nav className="bk-math-options">
      {[1,2].map(c => <button key={c} type="button" aria-pressed={c === color} onClick={() => setColor(c)}>
        {c === 1 ? '红色' : '蓝色'}</button>)}
    </div>}
    <svg data-paper-cell={id} role="group" aria-label={blank.label} viewBox={[-3,-3,w+6,h+6].join(' ')}
      style={{ width: Math.min(680, Math.max(w, 250), 296 * w / h) }}>
      <Pieces {...{shape,count,rows,fixed}} toggle={disabled ? undefined : toggle} pressed={i => marked.has(i)}
        fill={i => fixed?.includes(i) ? '#b0dfbc' : !marked.has(i) ? '#fff' :
          !colors ? '#63cabb' : marked.get(i) === 1 ? '#ff917e' : '#69b9f3'}/>
    </svg>
    {!disabled && <small data-paper-nav>点一下涂色，再点一下擦掉</small>}
  </div>;
}
