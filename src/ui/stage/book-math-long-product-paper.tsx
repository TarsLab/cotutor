/** 左移由孩子自己选。两行进位用不同的草记序号，改对齐只移动这一行，不擦手写笔迹。 */
import { useState, type ReactNode } from 'react';
import type { BookInk } from '../../schema/index.ts';
import { mathChoice } from '../../schema/book-math-options.ts';
import { carryNotes, carryStrokes, places } from '../../schema/book-math-product.ts';
import { longProductWork, offsets, type LongProduct } from '../../schema/book-math-long-product.ts';
import './book-math-product.css';

type Ink = BookInk['ink'];
type Props = {
  tool: LongProduct; count: number; setup: string; carries: string; disabled: boolean;
  field(index: number): ReactNode;
  at(id: string): Ink;
  change(id: string, strokes: Ink): void;
  note(id: string, strokes: Ink): void;
};

export function LongProductPaper({ tool, count, field, setup, carries, disabled, at, change, note }: Props) {
  const { a, b, paper, given } = tool;
  const { entries, fields } = longProductWork(tool);
  const choose = paper === 'align', start = Number(choose);
  const selected = choose ? mathChoice(at(setup), offsets) : '十位';
  const width = String(a).length;
  const [active, setActive] = useState<number>();
  const memo = carryNotes(at(carries), 2 * width);
  function mark(value?: number) {
    if (active === undefined || disabled) return;
    memo[active] = value;
    note(carries, carryStrokes(memo));
    setActive(undefined);
  }
  const pad = <span aria-hidden="true"/>;
  const operand = (n: number) => [...String(n)].map((d,i) => <span key={i}>{d}</span>);
  const rows = [0, 1, 2].map(row => {
    const tens = row === 1, shift = tens && selected === '十位';
    return <div key={row} className={tens ? '' : 'bk-product-result'}>
      {row < 2 && !(given && !row) && <div className="bk-product-digits bk-column-notes">
        {Array.from({ length: width - 1 }, (_, i) => {
          const col = width - 1 - i, at = row * width + col;
          return <button key={at} type="button" className="bk-product-carry" disabled={disabled}
            aria-label={'第' + (row + 1) + '行进到' + places[col + Number(shift)] + '位的数'} aria-pressed={active === at}
            onClick={() => setActive(at === active ? undefined : at)}>{memo[at] ?? '·'}</button>;
        })}{pad}{shift && pad}
      </div>}
      <div className="bk-product-digits bk-partial-row">
        {entries.filter(v => v.row === row).reverse().map(v =>
          <span key={v.pos}>{v.given ? v.digit : field(start + fields.indexOf(v))}</span>)}
        {shift && pad}
      </div>
    </div>;
  });
  return <div className="bk-product-work bk-two-rows" data-wide={width===4||undefined}>
    {choose && <div className="bk-math-options" data-paper-cell={setup} role="group" aria-label="第二行末位">
      <small>第二行末位对齐</small>
      {offsets.map((v,i) => <button key={v} type="button" disabled={disabled} aria-pressed={selected === v}
        onClick={() => change(setup, selected === v ? [] : [[[i + 1, 0]]])}>{v}</button>)}
    </div>}
    <div className="bk-product-array">
      <div className="bk-product-digits">{operand(a)}</div>
      <div className="bk-product-digits"><span>×</span>{operand(b)}</div>
      {rows}
    </div>
    {count > start + fields.length && <div className="bk-product-total">{a} × {b} ＝ {field(start + fields.length)}</div>}
    {active === undefined ? <small data-paper-nav>每行上方的小圆可以记进位</small> :
      <div className="bk-product-pad" data-paper-nav role="group" aria-label="记进位">
        {Array.from({ length: 10 }, (_, n) => <button key={n} type="button" disabled={disabled} onClick={() => mark(n)}>{n}</button>)}
        <button type="button" disabled={disabled} onClick={() => mark()}>擦掉</button>
        <button type="button" onClick={() => setActive(undefined)}>收起</button>
      </div>}
  </div>;
}
