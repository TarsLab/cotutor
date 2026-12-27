/**
 * 认读时刻、数格和拨动三针。每一步都由同一个秒数换算各针位置。
 * 跟学结束后可以自己拨，手指越过十二时继续朝原方向走，重播只还原示范。
 */
import type { PlayMode } from './book-explore-material.tsx';
import { useRef, useState } from 'react';
import { clockDuration, clockFacts, clockPoint, clockTrack, timeLabel, turnDelta, turnLength, type ClockTool, type Hand } from '../../schema/book-explore-clock.ts';
import { sea, ink, clay, mist, sand, steps, at, progress } from './book-explore-shapes.ts';
import './book-explore-clock.css';

const colors = { hour: '#d33756', minute: '#2174bf', second: '#117e71' };
const names = { hour: '时针', minute: '分针', second: '秒针' };
const hands = ['hour', 'minute', 'second'] as const;

function arc(start: number, amount: number, radius: number) {
  const p = clockPoint(start, radius), q = clockPoint(start + Math.min(.999999, amount), radius);
  return 'M' + p.join(' ') + ' A' + radius + ' ' + radius + ' 0 ' + Number(amount > .5) + ' 1 ' + q.join(' ');
}

export function Dial({ seconds, showSeconds, highlight, fraction = 0, from = 0, big, interactive }: {
  seconds: number; showSeconds?: boolean; highlight?: Hand; fraction?: number;
  from?: number; big?: boolean; interactive?: boolean;
}) {
  return <g data-clock={timeLabel(seconds, showSeconds)} textAnchor="middle" fill={ink}>
    <circle cx="221" cy="170" r="154" fill="#fff" stroke="#9bdbd7" strokeWidth="10"/>
    {fraction > 0 && <path d={arc(from, fraction, 142)} fill="none" stroke={big ? '#ffda7e' : '#99dbf1'} strokeWidth="16"/>}
    {steps(60).map(i => {
      const major = !(i % 5), [x, y] = clockPoint(i / 60, 113);
      return <g key={i}>
        <path d={'M' + clockPoint(i / 60, 149).join(' ') + 'L' + clockPoint(i / 60, major ? 132 : 140).join(' ')}
          stroke={major ? ink : '#68929b'} strokeWidth={major ? 3.5 : 1.6}/>
        {major && <text x={x} y={y + 9} fontSize="26" fontWeight="600">{i / 5 || 12}</text>}
      </g>;
    })}
    {hands.map((hand, i) => {
      if (hand === 'second' && !showSeconds) return null;
      const length = [74, 107, 133][i], width = [10, 6, 2.6][i];
      return <g key={hand} data-hand={hand} transform={at(221, 170) + ' rotate(' + seconds * 360 / turnLength[hand] + ')'}>
        {highlight === hand && <path d={'M0 0V-' + length} stroke={colors[hand]} strokeLinecap="round" strokeWidth={22} opacity=".2"/>}
        <path d={'M0 10V-' + (length - 8)} stroke={colors[hand]} strokeWidth={width} strokeLinecap="round"/>
        <path d={'M0-' + (length + 2) + 'l-7 15h14Z'} fill={colors[hand]}/>
        {interactive && <circle cy={-length + 3} r="9" fill={colors[hand]} stroke="white" strokeWidth="2"/>}
      </g>;
    })}
    <circle cx="221" cy="170" r="8" fill={ink} stroke="white" strokeWidth="2"/>
  </g>;
}

export function Clock({ tool, step, fraction }: { tool: ClockTool; step: number; fraction: number }) {
  const { mode, minute, hour } = tool;
  const { start, elapsed } = clockFacts(tool);
  const f = (i: number) => progress(step, fraction, i);
  const { hours, split, xs } = clockTrack(tool);
  const amount = split * f(1) + (1 - split) * f(2);
  const seconds = mode === 'second' || (mode === 'span' && (tool.minutes === 1 || !!tool.second));
  const t = start + elapsed * amount, parts = mode === 'parts', read = mode === 'read', ticks = mode === 'ticks';
  const hand = hours || mode === 'hour' ? 'hour' : mode === 'second' ? 'second' : 'minute';
  const focus = parts ? hands[step] : read ? step === 0 ? 'hour' : 'minute' : ticks ? undefined : hand;
  const unit = hand === 'hour' ? '小时' : hand === 'second' ? '秒' : '分';
  const turns = amount * elapsed / turnLength[hand];
  const duration = mode === 'span' ? clockDuration(tool, amount * elapsed)
    : Math.round(turns * (hand === 'hour' ? 12 : 60)) + ' ' + unit;
  const label = mode === 'span' ? '从 ' + timeLabel(start, seconds) + ' 出发' : '拨动' + names[hand];
  return <g textAnchor="middle" fill={ink}>
    <Dial seconds={t} showSeconds={parts || seconds} highlight={focus}
      fraction={ticks ? (f(0) + 11 * f(2)) / 12 : read ? minute / 60 * f(2) :
        turns ? turns % 1 || 1 : 0}
      from={elapsed ? start / turnLength[hand] : 0} big={ticks}/>
    {parts ? hands.map((h, i) => <g key={h} transform={at(583, 76 + i * 94)}>
      <rect x="-160" y="-34" width="320" height="68" rx="18" fill={step === i ? sand : '#f1f7f7'}/>
      <path d={'M-132 0h' + (56 + i * 26)} stroke={colors[h]} strokeWidth={10 - i * 3.5} strokeLinecap="round"/>
      <text x="63" y="11" fontSize="33" fill={colors[h]}>{f(i) ? names[h] : ['短针', '长针', '细针'][i]}</text>
    </g>) : ticks ? <>
      <text x="585" y="63" fontSize="34">12 到 1</text>
      <rect x="420" y="99" width="330" height="104" rx="14" fill="#eff7f7"/>
      <path d="M442 155H728" stroke="#accacb" strokeWidth="4"/>
      {steps(6).map(i => <g key={i} transform={at(442 + 57.2 * i, 155)}>
        <path d={i === 0 || i === 5 ? 'M0-41V11' : 'M0-23V5'} stroke={sea} strokeWidth="3"/>
        {i > 0 && f(1) * 5 >= i && <text x="-28" y="37" fontSize="25">{i}</text>}
      </g>)}
      <rect x="425" y="237" width="314" height="65" rx="18" fill={sand}/>
      <text x="582" y="280" fontSize="32">{f(2) ? '12 个大格' : '再看一整圈'}</text>
    </> : read ? <>
      <rect x="413" y="57" width="350" height="68" rx="16" fill="#fff1ed"/>
      <text x="588" y="101" fontSize="34" fill={colors.hour}>{f(0) ? minute ? '已过 ' + hour + '，未到 ' + (hour % 12 + 1) : '指向 ' + hour : '先找短针'}</text>
      <text x="587" y="184" fontSize="30" fill={colors.minute}>{f(1) ? '从 12 顺着数' : '再看长针'}</text>
      <path d="M440 242H721" stroke="#b0d6e5" strokeWidth="10" strokeLinecap="round"/>
      <path d={'M440 242h' + 281 * f(2) * minute / 60} stroke={colors.minute} strokeWidth="10" strokeLinecap="round"/>
      {steps(13).map(i => <path key={i} d={'M' + (440 + 281 * i / 12) + ' 225v33'} stroke={ink} strokeWidth="2"/>)}
      {f(2) > 0 && <text x="582" y="308" fontSize="31" fill={colors.minute}>走了 {Math.round(minute * f(2))} 小格</text>}
    </> : <>
      <text x="589" y="46" fontSize="33">{label}</text>
      <rect x="434" y="67" width="310" height="79" rx="19" fill={mist}/>
      <text x="589" y="122" fontSize="48" fill={sea}>{timeLabel(t, seconds)}</text>
      <text x="589" y="196" fontSize="30" data-duration={duration}>经过 {duration}</text>
      <path d="M442 239H736" stroke="#bfdbd7" strokeWidth="13" strokeLinecap="round"/>
      <path d={'M442 239h' + 294 * amount} stroke={sea} strokeWidth="13" strokeLinecap="round"/>
      {xs.map(x => <circle key={x} cx={x} cy="239" r="10" fill={sea}/>)}
      <circle cx={442 + 294 * amount} cy="239" r="17" fill="#ffc862" stroke={clay} strokeWidth="2"/>
    </>}
  </g>;
}

// 用每一小段的角差累计。越过十二点、向回拨或拨第二圈都不会跳回起始圈。
export function ClockPlay({ tool, title, paused, demo, trial, blank }: PlayMode & {
  tool: ClockTool; paused: boolean; blank?: boolean;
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
  const amount = units[hand], label = hand === 'hour' ? '时' : hand === 'minute' ? '分' : '秒';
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
    {trial && blank && <span>{tool.mode === 'span' ? '先拨到开始的时刻，再拨到结束。' : '选一根针，沿钟面拨一拨。'}</span>}
    <svg viewBox={trial ? '54 0 336 340' : '0 0 800 340'} textAnchor="middle" aria-label={'拨动' + names[hand]} data-clock-play={hand}
      onPointerDown={e => {
        const p = locate(e);
        if (paused || turn.current || !p || p.r > 173) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        turn.current = { id: e.pointerId, origin: time, angle: p.angle, total: 0 };
      }}
      onPointerMove={move}
      onPointerUp={e => { move(e); if (e.pointerId === turn.current?.id) turn.current = undefined; }}
      onLostPointerCapture={e => { if (e.pointerId === turn.current?.id) turn.current = undefined; }}>
      <Dial seconds={time} showSeconds={showSeconds} highlight={hand} interactive/>
      {!trial && <><text x="581" y="93" fontSize="32" fill={ink}>沿钟面拨动{names[hand]}</text>
      <rect x="401" y="126" width="360" height="107" rx="24" fill={mist}/>
      <text x="581" y="197" fontSize="57" fill={sea}>{timeLabel(time, showSeconds)}</text>
      <text x="581" y="290" fontSize="28" fill={colors[hand]}>也可以用下面的加减键</text></>}
    </svg>
    <div className="bk-clock-tools" role="group" aria-label="试着拨一拨">
      {hands.map(h => <button type="button" key={h} aria-pressed={hand === h} disabled={paused}
        onClick={() => moveTo(time, h)}>{names[h]}</button>)}
      <button type="button" disabled={paused} onClick={() => moveTo(time - amount)}>−1{label}</button>
      <button type="button" disabled={paused} onClick={() => moveTo(time + amount)}>＋1{label}</button>
      <button type="button" disabled={paused} onClick={() => moveTo(origin)}>还原</button>
    </div>
    {!trial && <span className="bk-lesson-answer" aria-label="老师示范">{time === end
      ? demo.map(line => <span key={line}>{line}</span>) : <span>我拨到 {timeLabel(time, showSeconds)}</span>}</span>}
  </div>;
}
