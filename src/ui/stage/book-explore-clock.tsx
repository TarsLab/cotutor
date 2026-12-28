/**
 * 认读时刻、数格和拨动三针。每一步都由同一个秒数换算各针位置。
 * 跟学结束后可以自己拨，手指越过十二时继续朝原方向走，重播只还原示范。
 */
import type { ClockArt } from '../../schema/book-instrument.ts';
import type { PlayMode } from './book-explore-material.tsx';
import { useRef, useState } from 'react';
import { clockDuration, clockFacts, clockPoint, clockTrack, timeLabel, turnDelta, turnLength, type ClockTool, type Hand } from '../../schema/book-explore-clock.ts';
import { steps, at, progress } from './book-explore-shapes.ts';

const hands = ['hour', 'minute', 'second'] as const;

function arc(start: number, amount: number, radius: number) {
  const p = clockPoint(start, radius), q = clockPoint(start + Math.min(.999999, amount), radius);
  return 'M' + p.join(' ') + ' A' + radius + ' ' + radius + ' 0 ' + Number(amount > .5) + ' 1 ' + q.join(' ');
}

export function Dial({ art, seconds, showSeconds, highlight, fraction = 0, from = 0, big, interactive }: {
  art: ClockArt; seconds: number; showSeconds?: boolean; highlight?: Hand; fraction?: number;
  from?: number; big?: boolean; interactive?: boolean;
}) {
  const { dial: d } = art;
  return <g data-clock={timeLabel(seconds, showSeconds)} textAnchor="middle" fill={d.ink}>
    <circle cx="221" cy="170" {...d.face}/>
    {fraction > 0 && <path d={arc(from, fraction, d.arc.r)} fill="none" stroke={big ? d.arc.big : d.arc.small} strokeWidth={d.arc.width}/>}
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

export function Clock({ art, tool, step, fraction }: { art: ClockArt; tool: ClockTool; step: number; fraction: number }) {
  const { mode, minute, hour } = tool;
  const { start, elapsed } = clockFacts(tool);
  const f = (i: number) => progress(step, fraction, i);
  const { hours, split, xs } = clockTrack(tool);
  const amount = split * f(1) + (1 - split) * f(2);
  const seconds = mode === 'second' || (mode === 'span' && (tool.minutes === 1 || !!tool.second));
  const t = start + elapsed * amount, parts = mode === 'parts', read = mode === 'read', ticks = mode === 'ticks';
  const hand = hours || mode === 'hour' ? 'hour' : mode === 'second' ? 'second' : 'minute';
  const { parts: key, ticks: marks, read: guide, elapsed: track } = art;
  const focus = parts ? key.frames[step] : read ? guide.frames[step] : ticks ? undefined : hand;
  const unit = hand === 'hour' ? '小时' : hand === 'second' ? '秒' : '分';
  const turns = amount * elapsed / turnLength[hand];
  const duration = mode === 'span' ? clockDuration(tool, amount * elapsed)
    : Math.round(turns * (hand === 'hour' ? 12 : 60)) + ' ' + unit;
  const label = mode === 'span' ? track.start.replace('{time}', timeLabel(start, seconds)) : art.play.turn.replace('{hand}', art.hands[hand].name);
  const position = (minute ? guide.between : guide.onHour).replace('{hour}', String(hour)).replace('{next}', String(hour % 12 + 1));
  return <g textAnchor="middle" fill={art.dial.ink}>
    <Dial art={art} seconds={t} showSeconds={parts || seconds} highlight={focus}
      fraction={ticks ? (f(0) + 11 * f(2)) / 12 : read ? minute / 60 * f(2) : turns ? turns % 1 || 1 : 0}
      from={elapsed ? start / turnLength[hand] : 0} big={ticks}/>
    {parts ? key.frames.map((id, i) => {
      const h = art.hands[id];
      return <g key={id} transform={at(key.x, key.rows[i])}>
        <rect {...key.card} fill={step === i ? key.active : key.card.fill}/>
        <path d={'M-132 0h' + h.sample} stroke={h.color} strokeWidth={h.weight} strokeLinecap="round"/>
        <text {...key.label} fill={h.color}>{f(i) ? h.name : h.hint}</text>
      </g>;
    }) : ticks ? <>
      <text {...marks.heading}>{marks.title}</text>
      <rect {...marks.scale}/>
      <path d="M442 155H728" {...marks.line}/>
      {steps(6).map(i => <g key={i} transform={at(442 + 57.2 * i, 155)}>
        <path d={i === 0 || i === 5 ? 'M0-41V11' : 'M0-23V5'} {...marks.mark}/>
        {i > 0 && f(1) * 5 >= i && <text {...marks.number}>{i}</text>}
      </g>)}
      <rect {...marks.card}/>
      <text {...marks.label}>{f(2) ? marks.after : marks.before}</text>
    </> : read ? <>
      <rect {...guide.card}/>
      <text {...guide.hour} fill={art.hands.hour.color}>{f(0) ? position : guide.short}</text>
      <text {...guide.minute} fill={art.hands.minute.color}>{f(1) ? guide.from : guide.long}</text>
      <path d="M440 242H721" {...guide.track} strokeLinecap="round"/>
      <path d={'M440 242h' + 281 * f(2) * minute / 60} stroke={art.hands.minute.color} strokeWidth={guide.track.strokeWidth} strokeLinecap="round"/>
      {steps(13).map(i => <path key={i} d={'M' + (440 + 281 * i / 12) + ' 225v33'} stroke={art.dial.ink} strokeWidth="2"/>)}
      {f(2) > 0 && <text {...guide.count} fill={art.hands.minute.color}>{guide.result.replace('{count}', String(Math.round(minute * f(2))))}</text>}
    </> : <>
      <text {...track.heading}>{label}</text>
      <rect {...track.card}/>
      <text {...track.display}>{timeLabel(t, seconds)}</text>
      <text {...track.duration} data-duration={duration}>{track.passed.replace('{duration}', duration)}</text>
      <path d="M442 239H736" {...track.track} strokeLinecap="round"/>
      <path d={'M442 239h' + 294 * amount} stroke={track.progress} strokeWidth={track.track.strokeWidth} strokeLinecap="round"/>
      {xs.map(x => <circle key={x} cx={x} cy="239" {...track.stop}/>)}
      <circle cx={442 + 294 * amount} cy="239" {...track.slider}/>
    </>}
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
