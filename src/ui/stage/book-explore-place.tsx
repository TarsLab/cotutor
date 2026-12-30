/** 试摆和示范后共用的计数器。孩子按档增减珠子，数值只显示在尝试区。 */
import { useState } from 'react';
import type { TryProps } from './book-explore-material.tsx';
import { changeRod, placeFacts, places, placeX, readNumber, rodValue, rodsAt, type PlaceTool } from '../../schema/book-explore-place.ts';
import { sea, ink, clay, mist, steps, at } from './book-explore-shapes.ts';

type Need = { rods: number[]; focus: number; shown: number };

function Counter({ rods, focus, shown }: Need) {
  const size = rods.length, x = (i: number) => placeX(size, i);
  const width = size === 5 ? 126 : 148;
  const full = rods.includes(10);
  const highest = rods.reduce((last, n, i) => n ? i : last, 0);
  return <g data-rods={rods.slice().reverse().join(',')}>
    {rods.map((n, i) => <g key={i} transform={at(x(i), 0)}>
      <rect x={-width / 2} y="12" width={width} height="276" rx="18"
        fill={focus === i ? mist : '#f4f7f8'}/>
      <path d="M0 35V242" stroke="#775544" strokeWidth="7" strokeLinecap="round"/>
      <rect x={-width / 2} y="238" width={width} height="50" rx="10" fill={focus === i ? sea : '#dce9ec'}/>
      <text y="273" fontSize="29" fill={i === focus ? 'white' : ink}>{places[i]}位</text>
      {steps(n).map(j => <g key={j} transform={at(0, 228 - 20 * j)}>
        <ellipse rx="34" ry="9.4" fill={i === focus ? '#f69a43' : '#51b7ab'} stroke={i === focus ? clay : sea} strokeWidth="1.8"/>
        <path d="M-19-3H1" stroke="white" opacity=".7" strokeWidth="3" strokeLinecap="round"/>
      </g>)}
      {i >= shown && (full ? n === 10 : i <= highest) &&
        <text y="327" fontSize="34" fill={i === focus || full ? clay : ink}>{full ? '10颗' : n}</text>}
    </g>)}
  </g>;
}

// 摆数从空盘开始，换珠摆出换前的数。数数只按题面起点留够进位的档，不用终点定档。
export function CounterTry({ tool, start = 0, draft, change, paused }: TryProps & { tool: PlaceTool; start?: number }) {
  const size = tool.mode === 'exchange' ? placeFacts(tool).size
    : tool.mode === 'count' && (start >= 1000 || Math.abs(tool.by ?? 0) === 1000) ? 5 : tool.limit?.rods ?? 4;
  const rods = draft.rods ?? rodsAt(tool.mode === 'exchange' ? tool.from : start, size);
  const full = rods.indexOf(10);
  const limit = tool.limit?.beads;
  const left = limit !== undefined ? limit - rods.reduce((a, b) => a + b, 0) : undefined;
  const line = (op: 'add' | 'remove') => <div className="bk-try-rods">
    {steps(size).reverse().map(i => {
      const next = changeRod(rods, i, op, limit);
      return <button key={i} type="button" aria-label={places[i] + '位' + (op === 'add' ? '添一颗' : '取一颗')}
        style={{ left: placeX(size, i) / 8 + '%' }} disabled={paused || rods === next}
        onClick={() => change({ rods: next })}>{op === 'add' ? '＋' : '−'}</button>;
    })}
  </div>;
  return <div className="bk-try-play bk-try-counter">
    {line('add')}
    <svg viewBox="0 0 800 300" textAnchor="middle" role="img" aria-label="我的计数器">
      <Counter rods={rods} shown={size} focus={full}/>
    </svg>
    {line('remove')}
    <div className="bk-clock-tools" role="group" aria-label="整理计数器">
      {left !== undefined && <span>还可拨 {left} 颗</span>}
      {full >= 0 && <button type="button" disabled={paused}
        onClick={() => change({ rods: changeRod(rods, full, 'trade') })}>向左换珠</button>}
      <button type="button" disabled={paused} onClick={() => change({})}>还原</button>
    </div>
  </div>;
}

export function PlacePlay({ tool, title, paused, demo }: {
  tool: PlaceTool; title: string; paused: boolean; demo: string[];
}) {
  const { end, column, size } = placeFacts(tool);
  const [value, setValue] = useState(end);
  const [power, changePower] = useState(column);
  const length = Math.max(size, String(value).length, power + 1);
  const rods = rodsAt(value, length);
  const unit = 10 ** power;
  const used = rods.reduce((a, b) => a + b, 0);
  const less = tool.limit ? rods[power] > 0 : value >= unit;
  const more = tool.limit ? rods[power] < 9 && used < tool.limit.beads : value + unit <= 10000;
  return <div className="bk-page-art bk-clock-play">
    <span className="bk-lesson-title">{title}</span>
    <svg viewBox="0 0 800 340" textAnchor="middle" data-place-play={rodValue(rods)} data-beads={tool.limit && used} aria-label="点数位选一档">
      <Counter rods={rods} focus={power} shown={0}/>
      {rods.map((_, i) => <rect key={i} x={placeX(length, i) - 65} y="8" width="130" height="330" fill="transparent"
        data-place={i} onClick={() => { if (!paused) changePower(i); }}/>)}
    </svg>
    <div className="bk-clock-tools" role="group" aria-label="计数器拨珠">
      {steps(length).reverse().map(i => <button type="button" key={i} aria-pressed={i === power} disabled={paused}
        onClick={() => changePower(i)}>{places[i]}位</button>)}
      <button type="button" disabled={paused || !less} onClick={() => setValue(v => Math.max(0, v - unit))}>−{unit}</button>
      <button type="button" disabled={paused || !more} onClick={() => setValue(v => Math.min(10000, v + unit))}>＋{unit}</button>
      <button type="button" disabled={paused} onClick={() => { setValue(end); changePower(column); }}>还原</button>
    </div>
    <span className="bk-lesson-answer" aria-label="老师示范">{value === end
      ? demo.map(line => <span key={line}>{line}</span>) : tool.limit
        ? <span>{value}　已拨{used}颗　还剩{tool.limit.beads - used}颗</span>
        : <span>{value}　{readNumber(value)}</span>}</span>
  </div>;
}
