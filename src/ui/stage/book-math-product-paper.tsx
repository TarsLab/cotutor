/** 自己列竖式的纸。学生选择对齐的数位，并可随手记下进位。原题印好的低位不参与提交。 */
import { useState, type ReactNode } from 'react';
import {
  alignment, blankPlaces, byPlace, carryNotes, carryStrokes, places, productColumns, trailing, type ProductTool,
} from '../../schema/book-math-product.ts';
import { mathChoice } from '../../schema/book-math-options.ts';
import type { BookInk } from '../../schema/index.ts';
import './book-math-product.css';

type Ink = BookInk['ink'];
interface Props {
  tool: ProductTool;
  count: number;
  setup: string;
  carries: string;
  field(index: number): ReactNode;
  at(id: string): Ink;
  change(id: string, strokes: Ink): void;
  note(id: string, strokes: Ink): void;
  disabled: boolean;
}

export function ProductPaper({ tool, count, setup, carries, field, at, change, note, disabled }: Props) {
  const { a, b, paper, prefill = 0 } = tool;
  const [where, setWhere] = useState<number>();
  const names = alignment(a), place = mathChoice(at(setup), names);
  const cols = names.map((_, i) => i).reverse();
  const digits = blankPlaces(tool);
  const notes = carryNotes(at(carries), names.length);
  const digitPaper = paper === 'digits', movable = paper === 'setup';
  const shift = tool.mode === 'shift' ? trailing(a) : 0;
  const given = prefill ? productColumns(a, b)[prefill] : undefined;
  function write(n?: number) {
    if (where === undefined || disabled) return;
    notes[where] = n;
    note(carries, carryStrokes(notes));
    setWhere(undefined);
  }
  return <div className="bk-product-work">
    {movable && <span className="bk-product-help">点虚线格放入乘数 {b}</span>}
    <div className="bk-product-array">
      <div className="bk-product-digits">{cols.map(i => <span key={i}>{byPlace(a, i)}</span>)}</div>
      <div className="bk-product-digits" data-paper-cell={movable ? setup : undefined}>
        <span>×</span>
        {cols.map(i => movable ? <button key={i} className="bk-product-place" disabled={disabled} type="button"
          aria-label={'把' + b + '对齐' + names[i]} aria-pressed={place === names[i]}
          onClick={() => change(setup, place === names[i] ? [] : [[[i + 1, 0]]])}>
          {place === names[i] && b}</button> : <span key={i}>{i === shift && b}</span>)}
      </div>
      <div className="bk-product-digits bk-column-notes">
        {cols.map(i => i <= shift || i < prefill ? <i key={i}/> : given && i === prefill
          ? <i key={i}>{given.carry || ''}</i>
          : <button key={i} type="button" className="bk-product-carry" aria-pressed={where === i}
            disabled={disabled} aria-label={'记下进到' + names[i] + '的数'} onClick={() => setWhere(i === where ? undefined : i)}>
            {notes[i] ?? '·'}</button>)}
      </div>
      {digitPaper ? <div className="bk-product-digits bk-product-result">
        {digits.slice().reverse().map(pos => <span key={pos}>{field(pos - prefill)}</span>)}
        {Array.from({ length: prefill }, (_, j) => <span key={-j - 1}>{byPlace(a * b, prefill - 1 - j)}</span>)}
      </div> : <div className="bk-product-result bk-column-total">{field(movable ? 1 : 0)}</div>}
    </div>
    {digitPaper && count > digits.length && <div className="bk-product-total">{a} × {b} ＝ {field(digits.length)}</div>}
    {where === undefined ? <small data-paper-nav>点小圆记进位，也可以心算</small> :
      <div className="bk-product-pad" data-paper-nav role="group" aria-label={'进到' + places[where] + '位'}>
        {Array.from({ length: 10 }, (_, n) => <button key={n} type="button" disabled={disabled}
          onClick={() => write(n)}>{n}</button>)}
        <button type="button" disabled={disabled} onClick={() => write()}>擦掉</button>
        <button type="button" disabled={disabled} onClick={() => setWhere(undefined)}>收起</button>
      </div>}
  </div>;
}
