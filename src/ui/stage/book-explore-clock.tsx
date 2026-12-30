/**
 * 认读时刻、数格和拨动三针。每一步都由同一个秒数换算各针位置。
 * 跟学结束后可以自己拨，手指越过十二时继续朝原方向走，重播只还原示范。
 */
import type { ClockArt } from '../../schema/book-instrument.ts';
import type { PlayMode } from './book-explore-material.tsx';
import { useRef, useState } from 'react';
import { clockFacts, clockPoint, timeLabel, turnDelta, turnLength, type ClockTool, type Hand } from '../../schema/book-explore-clock.ts';
import { steps, at } from './book-explore-shapes.ts';

const hands = ['hour', 'minute', 'second'] as const;

export function Dial({ art, seconds, showSeconds, highlight, interactive }: {
  art: ClockArt; seconds: number; showSeconds?: boolean; highlight?: Hand; interactive?: boolean;
}) {
  const { dial: d } = art;
  return <g data-clock={timeLabel(seconds, showSeconds)} textAnchor="middle" fill={d.ink}>
    <circle cx="221" cy="170" {...d.face}/>
    {steps(60).map(i => {
      const major = !(i % 5), tick = major ? d.major : d.minor, [x, y] = clockPoint(i / 60, d.digits.r);
      return <g key={i}>
        <path d={'M' + clockPoint(i / 60, tick.outer).join(' ') + 'L' + clockPoint(i / 60, tick.inner).join(' ')}
          stroke={tick.stroke} strokeWidth={tick.strokeWidth}/>
        {major && <text x={x} y={y + d.digits.dy} fontSize={d.digits.size} fontWeight="600">{i / 5 || 12}</text>}
      </g>;
    })}
    {hands.map(hand => {
      if (hand === 'second' && !showSeconds) return null;
      const { length, width, color } = art.hands[hand];
      return <g key={hand} data-hand={hand} transform={at(221, 170) + ' rotate(' + seconds * 360 / turnLength[hand] + ')'}>
        {highlight === hand && <path d={'M0 0V-' + length} stroke={color} strokeLinecap="round" strokeWidth={d.highlight.width} opacity={d.highlight.opacity}/>}
        <path d={'M0 10V-' + (length - 8)} stroke={color} strokeWidth={width} strokeLinecap="round"/>
        <path d={'M0-' + (length + 2) + 'l-7 15h14Z'} fill={color}/>
        {interactive && <circle cy={-length + 3} fill={color} {...d.handle}/>}
      </g>;
    })}
    <circle cx="221" cy="170" {...d.center}/>
  </g>;
}

// 用每一小段的角差累计。越过十二点、向回拨或拨第二圈都不会跳回起始圈。
export function ClockPlay({ art, tool, title, paused, demo, trial, blank }: PlayMode & {
  art: ClockArt; tool: ClockTool; paused: boolean; blank?: boolean;
}) {
  const { start, end } = clockFacts(tool);
  const origin = trial ? blank ? 0 : start : end;
  const initial = tool.mode === 'second' || tool.mode === 'parts' ? 'second' : tool.mode === 'hour' ? 'hour' : 'minute';
  const [played, setPlayed] = useState<{ hand: Hand; time: number }>({ hand: initial, time: end });
  const { time, hand } = trial ? trial.draft.clock ?? { time: origin, hand: initial } : played;
  const moveTo = (time: number, selected = hand) => {
    const clock = { hand: selected, time };
    if (trial) trial.change({ clock });
    else setPlayed(clock);
  };
  const turn = useRef<{ id: number; angle: number; origin: number; total: number }>();
  const units = { second: 1, minute: 60, hour: 3600 };
  const amount = units[hand], { play } = art, { color, name, unit: label } = art.hands[hand];
  const showSeconds = hand === 'second' || time % 60 !== 0 || tool.mode === 'parts' || tool.mode === 'second';
  const locate = (e: React.PointerEvent<SVGSVGElement>) => {
    const m = e.currentTarget.getScreenCTM();
    if (!m) return;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    const x = p.x - 221, y = p.y - 170, r = Math.hypot(x, y);
    return r > 25 ? { r, angle: Math.atan2(x, -y) / (2 * Math.PI) } : undefined;
  };
  const move = (e: React.PointerEvent<SVGSVGElement>) => {
    const a = turn.current, p = locate(e);
    if (paused || !a || a.id !== e.pointerId || !p) return;
    a.total += turnDelta(a.angle, p.angle);
    a.angle = p.angle;
    moveTo(a.origin + Math.round(a.total * turnLength[hand] / amount) * amount);
  };
  return <div className={trial ? 'bk-try-play bk-clock-play' : 'bk-page-art bk-clock-play'}>
    {title && <span className="bk-lesson-title">{title}</span>}
    {trial && blank && <span>{tool.mode === 'span' ? play.span : play.choose}</span>}
    <svg viewBox={trial ? '54 0 336 340' : '0 0 800 340'} textAnchor="middle" aria-label={play.turn.replace('{hand}', name)} data-clock-play={hand}
      onPointerDown={e => {
        const p = locate(e);
        if (paused || turn.current || !p || p.r > 173) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        turn.current = { id: e.pointerId, origin: time, angle: p.angle, total: 0 };
      }}
      onPointerMove={move}
      onPointerUp={e => { move(e); if (e.pointerId === turn.current?.id) turn.current = undefined; }}
      onLostPointerCapture={e => { if (e.pointerId === turn.current?.id) turn.current = undefined; }}>
      <Dial art={art} seconds={time} showSeconds={showSeconds} highlight={hand} interactive/>
      {!trial && <><text {...play.heading}>{play.drag.replace('{hand}', name)}</text>
      <rect {...play.card}/>
      <text {...play.display}>{timeLabel(time, showSeconds)}</text>
      <text {...play.hint} fill={color}>{play.buttons}</text></>}
    </svg>
    <div className="bk-clock-tools" role="group" aria-label={play.group}>
      {hands.map(h => <button type="button" key={h} aria-pressed={hand === h} disabled={paused}
        onClick={() => moveTo(time, h)}>{art.hands[h].name}</button>)}
      <button type="button" disabled={paused} onClick={() => moveTo(time - amount)}>−1{label}</button>
      <button type="button" disabled={paused} onClick={() => moveTo(time + amount)}>＋1{label}</button>
      <button type="button" disabled={paused} onClick={() => moveTo(origin)}>{play.reset}</button>
    </div>
    {!trial && <span className="bk-lesson-answer" aria-label="老师示范">{time === end
      ? demo.map(line => <span key={line}>{line}</span>) : <span>{play.result.replace('{time}', timeLabel(time, showSeconds))}</span>}</span>}
  </div>;
}
