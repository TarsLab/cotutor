/**
 * 十三档木算盘。按课本选定个位，再从高位起拨珠。上、下珠都只有靠梁时计数。
 * 自由拨时也可用大按钮逐颗操作，便于小屏和两个人轮流读数。移动个位平移整组珠子。
 */
import type { PlayMode } from './book-explore-material.tsx';
import { useRef, useState } from 'react';
import {
  abacusAt, abacusFacts, abacusValue, abacusX, beadCount, beadDigit, beadY, shiftBeads,
  type AbacusTool, type BeadMove, type Column, type Half,
} from '../../schema/book-explore-abacus.ts';
import { places, readNumber } from '../../schema/book-explore-place.ts';
import { sea, ink, clay, mist, steps, mix, at } from './book-explore-shapes.ts';

const halves: Half[] = ['upper', 'lower'];
type Draw = {
  cols: Column[]; offset: number; focus: number; shown: number; highest: number;
  moving?: BeadMove; fraction?: number; secret?: boolean;
};
function Frame({ cols, offset, focus, moving, fraction, shown, highest, secret }: Draw) {
  return <>
    <rect x="33" y="40" width="734" height="269" rx="11" fill="#fff8ec" stroke="#704327" strokeWidth="13"/>
    {steps(13).map(i => {
      const place = i - offset, col = cols[place], active = focus === place;
      return <g key={i} transform={at(abacusX(i), 0)}>
        {active && <rect x="-26" y="47" width="52" height="255" fill="#ffdf9a"/>}
        {col && <g>
          <rect x="-26" y="0" width="52" height="33" rx="10" fill={active ? sea : mist}/>
          <text y="25" fontSize="22" fontWeight="650" fill={active ? 'white' : ink}>{places[place]}位</text>
        </g>}
        <path d="M0 47V302" stroke="#b78655" strokeWidth="6"/>
        {halves.map(half => steps(half === 'upper' ? 2 : 5).map(j => {
          const index = j + 1, on = !!col && index <= col[half];
          const amount = moving?.place === place && moving.half === half && index <= moving.count
            ? Math.max(0, fraction ?? 0) : on ? 1 : 0;
          const y = mix(beadY(half, index, false), beadY(half, index, true), amount);
          return <g key={half + j} transform={at(0, y)}>
            <path d="M-15-8H15L23-3V3L15 8H-15L-23 3V-3Z"
              fill={amount > 0 ? half === 'upper' ? '#b64620' : sea : col ? '#625047' : '#a5927e'}
              stroke={amount > 0 ? half === 'upper' ? '#802b0e' : '#07545b' : '#554434'} strokeWidth="1"/>
            <path d="M-14-4H9" stroke="white" opacity=".44" strokeLinecap="round" strokeWidth="2"/>
          </g>;
        }))}
        {col && !secret && place >= shown && place <= highest && <text y="339" fontSize="26" fill={active ? clay : ink}>{beadDigit(col)}</text>}
      </g>;
    })}
    <path d="M28 143H772" stroke="#71432b" strokeWidth="13"/>
    <circle cx={abacusX(offset)} cy="143" r="5" fill="white"/>
  </>;
}

export function Abacus({ tool, step, fraction }: { tool: AbacusTool; step: number; fraction: number }) {
  const { rods, moves } = abacusFacts(tool);
  const cols = tool.mode === 'read' ? rods : abacusAt(0);
  const current = moves[step - 1], focus = current?.place ?? 0;
  if (tool.mode !== 'read') {
    for (const move of moves.slice(0, Math.max(0, step - 1 + Number(fraction === 1)))) {
      if (move.half) cols[move.place][move.half] = move.count;
    }
  }
  const complete = current && fraction === 1 && moves[step]?.place !== focus;
  return <Frame cols={cols} offset={tool.offset} focus={focus} moving={current} fraction={fraction}
    highest={String(tool.amount).length - 1} shown={!step ? 5 : step > moves.length ? 0 : complete ? focus : focus + 1}/>;
}

type Contact = { pointer: number; place: number; half: Half; index: number; y: number };
function nearest(e: React.PointerEvent<SVGSVGElement>, offset: number, cols: Column[]) {
  const m = e.currentTarget.getScreenCTM();
  if (!m) return;
  const { x, y } = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
  const place = Math.round((abacusX(offset) - x) / 55);
  if (!cols[place]) return;
  const half = y < 143 ? 'upper' : 'lower';
  let index = 0, distance = 16;
  for (let i = 1; i <= (half === 'upper' ? 2 : 5); i++) {
    const d = Math.abs(y - beadY(half, i, i <= cols[place][half]));
    if (d < distance) { distance = d; index = i; }
  }
  return { pointer: e.pointerId, place, half, index, y: e.clientY } satisfies Contact;
}

export function AbacusPlay({ tool, title, paused, demo, trial }: PlayMode & { tool: AbacusTool; paused: boolean }) {
  // 读数看原盘，拨数从空盘开始。独立操作不显示各档数字，换珠时也不替孩子读数。
  const initial = () => ({ cols: abacusAt(trial && tool.mode === 'build' ? 0 : tool.amount), offset: tool.offset, focus: 0 });
  const [played, setPlayed] = useState(initial);
  const current = trial?.draft.abacus ?? played;
  const { cols, offset, focus } = current;
  const update = (patch: Partial<typeof current>) => {
    const abacus = { ...current, ...patch };
    if (trial) trial.change({ abacus });
    else setPlayed(abacus);
  };
  const [secret, hide] = useState(false);
  const contact = useRef<Contact>();
  const value = abacusValue(cols);
  const tenth = cols.some(c => beadDigit(c) >= 10);
  const highest = String(value).length - 1;
  const adjust = (place: number, half: Half, index: number, toward?: boolean) =>
    update({ cols: shiftBeads(cols, place, half, index, toward) });
  const reset = () => { update(initial()); hide(false); };
  return <div className={(trial ? 'bk-try-play' : 'bk-page-art') + ' bk-clock-play bk-abacus-play'}>
    {title && <span className="bk-lesson-title">{title}</span>}
    <svg viewBox="0 0 800 350" textAnchor="middle" data-abacus={value} data-offset={offset} aria-label="点档或把珠子拨向梁"
      onPointerDown={e => {
        if (paused || contact.current) return;
        const p = nearest(e, offset, cols);
        if (!p) return;
        update({ focus: p.place });
        if (p.index) {
          e.currentTarget.setPointerCapture(e.pointerId);
          contact.current = p;
        }
      }}
      onPointerUp={e => {
        const p = contact.current;
        if (!p || p.pointer !== e.pointerId) return;
        contact.current = undefined;
        const moved = (e.clientY - p.y) * (p.half === 'upper' ? 1 : -1);
        if (!paused) adjust(p.place, p.half, p.index, Math.abs(moved) < 6 ? undefined : moved > 0);
      }}
      onLostPointerCapture={e => { if (contact.current?.pointer === e.pointerId) contact.current = undefined; }}>
      <Frame cols={cols} offset={offset} focus={focus} shown={0} highest={highest} secret={!!trial || secret || tenth}/>
    </svg>
    <div className="bk-clock-tools" role="group" aria-label="分档拨珠">
      <button type="button" disabled={paused} onClick={() => update({ focus: (focus + 1) % cols.length })}>选档 · {places[focus]}位</button>
      {halves.map(half => [true, false].map(inc => {
        const index = cols[focus][half] + Number(inc);
        return <button type="button" key={half + Number(inc)} disabled={paused || cols === shiftBeads(cols, focus, half, index, inc)}
          onClick={() => adjust(focus, half, index, inc)}>{inc ? '拨入' : '拨回'}{half === 'upper' ? '上珠' : '下珠'}</button>;
      }))}
      <button type="button" disabled={paused} onClick={() => update({ offset: offset === 0 ? 3 : 0 })}>换个位</button>
      <button type="button" disabled={paused} onClick={() => update({ cols: abacusAt(0) })}>清盘</button>
      {!trial && <button type="button" disabled={paused} onClick={() => hide(!secret)}>{secret ? '看数' : '藏数'}</button>}
      <button type="button" disabled={paused} onClick={reset}>还原</button>
      <button type="button" disabled={paused || (!tenth && !cols.some(c => c.lower === 5))}
        onClick={() => update({ cols: abacusAt(value) })}>换珠</button>
    </div>
    {!trial && <span className="bk-lesson-answer" aria-label="老师示范">{secret ? <span>请你读一读</span>
      : tenth ? <span>一档满十，试试换珠</span>
      : value === tool.amount ? demo.map(s => <span key={s}>{s}</span>)
      : <span>{beadCount(cols)}颗珠　{value}　{readNumber(value)}</span>}</span>}
  </div>;
}
