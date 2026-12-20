/**
 * 二上第 76 页的口算、琴键、添减整组和数列。每次只点亮一个动作，图上拖、轻点或键盘都能完成。
 * 跟做不向课本写字，最后一步的声音和图示结束后才请书页重新打开独立作答。
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { pageGuide, type PageFrame, type PageGuidePlan } from '../../schema/book-page-steps.ts';
import type { SquareProgress } from '../../schema/book-squares.ts';
import type { GridVoice } from './book-grid-voice.ts';
import './book-page-guide.css';

interface Props {
  zone: string; start: number; voice: GridVoice;
  onProgress(progress: SquareProgress): void;
  onLeave(write: boolean): void;
}

type PictureProps = { frame: PageFrame; fraction: number };
const range = (n: number) => Array.from({ length: n }, (_, i) => i);

function Dots({ each, groups, lit, across = false, change = 0, travel = 0 }: {
  each: number; groups: number; lit: number; across?: boolean; change?: number; travel?: number;
}) {
  // 添减的那一列独立移动，移走后不再计入下方组数。
  const width = Math.max(4, groups + 1) * 54;
  return <svg className="bk-page-dots" viewBox={`0 0 ${width} ${each * 36 + 59}`} aria-hidden="true">
    {across && range(each).map(row => <g key={row} transform={`translate(0 ${row * 36 + 27})`}>
      <rect x={width / 2 - 27 * groups} y={-16} width={groups * 54} height="32" rx="16" fill="#d9f3ee"/>
      <text x={width / 2 + 27 * groups + 12} y="8" textAnchor="middle" fill="#126672" fontSize="23">{row + 1}</text>
    </g>)}
    {range(groups).map(i => {
      const moving = change !== 0 && i === groups - 1;
      const active = moving ? (change === 1 ? travel > .5 : travel < .5) : i < lit;
      const x = width / 2 + (i - (groups - 1) / 2) * 54;
      const y = change === 1 ? 1 - travel : travel;
      return <g key={i} transform={`translate(${x} 9)`}>
        {moving && <rect x={-23} y={-4} width="46" height={each * 36 + 8} rx="19"
          fill="none" stroke="#de9652" strokeWidth="2" strokeDasharray="6 5"/>}
        <g transform={moving ? `translate(${-8 * y} 0)` : undefined} opacity={moving ? 1 - y * (change === 1 ? .68 : 1) : 1}>
          {!across && <rect x={-21} width="42" height={each * 36} rx="18" fill={moving ? '#fff0db' : active ? '#d9f3ee' : '#eef4f7'}/>}
          {range(each).map(row => <circle key={row} cy={row * 36 + 18} r="12.5"
            fill={moving ? '#eb842b' : active ? '#178685' : '#95b1c4'}/>)}
        </g>
        {active && <text y={each * 36 + 36} textAnchor="middle" fontSize="26" fill={moving ? '#ac4709' : '#126672'}>{i + 1}</text>}
      </g>;
    })}
  </svg>;
}

function Fact({ plan, frame, fraction }: PictureProps & { plan: Extract<PageGuidePlan, { kind: 'fact' }> }) {
  const { each, groups, rhyme } = plan;
  const answer = frame.phase === 'result' || frame.phase === 'fill';
  const lit = frame.step ? groups : Math.round(fraction * groups);
  // 乘数顺序与口诀相反时，让孩子看到同一批圆点可以横着分。
  const across = each > groups && frame.step === 1;
  return <>
    <span className="bk-page-equation">{each} × {groups} = <b>{answer ? each * groups : '　'}</b></span>
    <Dots each={each} groups={groups} lit={lit} across={across}/>
    <span className="bk-page-caption">{answer ? rhyme : across ? groups + ' 个 ' + each + '，也是 ' + each + ' 个 ' + groups
      : lit ? lit + ' 个 ' + each : '每列 ' + each + ' 个'}</span>
  </>;
}

function Piano({ frame, fraction }: PictureProps) {
  const { step, phase } = frame, action = 'direction' in frame;
  const all = step === 3 || (step === 2 && action);
  const black = !all && (step === 2 || (step === 1 && action));
  const count = Math.round((action ? fraction : 1) * (black ? 5 : 7));
  const w = all ? 14 : 68, h = all ? 122 : 210;
  const whiteAnswer = phase === 'result' || phase === 'fill';
  return <>
    <span className="bk-page-caption">{all ? '每组 7 个白键，5 个黑键' : '一组钢琴键'}</span>
    <svg className="bk-page-piano" viewBox={`-5 -6 ${w * 7 * (all ? 7 : 1) + 10} ${h + (all ? 60 : 16)}`} aria-hidden="true">
      {range(all ? 7 : 1).map(k => <g key={k} transform={`translate(${k * w * 7} 0)`}>
        {range(7).map(i => <g key={i}>
          <rect x={i * w} width={w} height={h} rx={all ? 2 : 5} stroke="#26455a" strokeWidth={all ? 1.3 : 2}
            fill={(all ? k < count : i < count || black) ? '#c5efe9' : '#fdfdfd'}/>
          {!all && i < (black ? 7 : count) && <text x={(i + .5) * w} y={h - 19} textAnchor="middle" fontSize="28" fill="#126672">{i + 1}</text>}
        </g>)}
        {[1, 2, 4, 5, 6].map((pos, i) => <g key={i}>
          <rect x={(pos - .3) * w} width={.6 * w} height={h * .64} rx={all ? 1 : 5}
            fill={black && i < count ? '#b35311' : '#23303e'}/>
          {black && i < count && <text x={pos * w} y={h * .64 - 15} textAnchor="middle" fontSize="24" fill="white">{i + 1}</text>}
        </g>)}
        {all && <path d={`M0 -3 V${h + 6}`} fill="none" stroke="#dd6426" strokeWidth="3" strokeDasharray="7 5"/>}
        {all && k < count && <text x={w * 3.5} y={h + 42} textAnchor="middle" fontSize="30" fill="#126672">{k + 1}</text>}
      </g>)}
    </svg>
    {step === 3 ? <span className="bk-page-equation">
      <span>白键　7 × 7 = <b>{whiteAnswer ? 49 : '　'}</b> 个</span>
      <span>黑键　5 × 7 = <b>{phase === 'fill' ? 35 : '　'}</b> 个</span>
    </span> : <span className="bk-page-caption">{all ? (count ? count + ' 组' : '7 组钢琴键')
      : black ? (count ? count + ' 个黑键' : '先看两个，再看三个') : (count ? count + ' 个白键' : '看白键的下端')}</span>}
  </>;
}

function Group({ plan, frame, fraction }: PictureProps & { plan: Extract<PageGuidePlan, { kind: 'group' }> }) {
  const { each, groups, first } = plan;
  const action = 'direction' in frame;
  const delta = frame.step === (action ? 0 : 1) ? first : -first;
  const groupsBefore = groups - delta, shown = Math.max(groupsBefore, groups);
  const column = each - 6;
  const factor = (op: number) => {
    const n = groups - op;
    const blank = op === 0 || (op === 1 ? column === 2 : column === 1);
    if (!blank) return n;
    return <b className="bk-page-box">{action ? '　' : n}</b>;
  };
  const equation = (op: number) => <span>
    {each} × {factor(op)} {op ? (op === 1 ? '+ ' : '− ') + each : ''}
    {frame.phase === 'fill' && <> = {each * groups}</>}
  </span>;
  if (frame.phase === 'fill') return <>
    <span className="bk-page-caption">每组 {each} 个，最后都是 {groups} 组</span>
    <Dots each={each} groups={groups} lit={groups}/>
    <span className="bk-page-equation">{equation(1)}{equation(-1)}{equation(0)}</span>
  </>;
  return <>
    <span className="bk-page-equation">{equation(delta)}</span>
    <Dots each={each} groups={shown} lit={shown} change={delta} travel={action ? fraction : 1}/>
    <span className="bk-page-caption">{action ? '每组 ' + each + ' 个' : groups + ' 个 ' + each}</span>
  </>;
}

function Jumps({ plan, frame, fraction }: PictureProps & { plan: Extract<PageGuidePlan, { kind: 'jump' }> }) {
  const { anchor, delta, hops } = plan, { step } = frame;
  const action = 'direction' in frame;
  const forward = delta > 0, from = action ? step : step - 1;
  const n = anchor + from * delta;
  const current = from + (action ? fraction : 1);
  // 课本里已有的两个间隔和马上要跳的一格等长，退着数时起点在右边。
  const gaps = hops + 2, pitch = 638 / gaps;
  const x = (i: number) => 40 + (forward ? i + 2 : hops - i) * pitch;
  return <>
    <span className="bk-page-caption">{forward ? '第 1 行' : '第 2 行'}，第 {hops} 个空</span>
    <svg className="bk-page-line" viewBox="0 0 718 204" aria-hidden="true">
      <path d="M25 125H693" stroke="#86aebb" strokeWidth="4" strokeLinecap="round"/>
      {range(gaps + 1).map(tick => tick - 2).map(i => <g key={i}>
        <path d={`M${x(i)} 115v20`} stroke="#45788a" strokeWidth="4" strokeLinecap="round"/>
        {i <= step && <text x={x(i)} y="182" fontSize="37" fill={i === step ? '#ae4e14' : '#126672'} textAnchor="middle">{anchor + i * delta}</text>}
        {i < hops && <path d={`M${x(i)} 110 Q${x(i + .5)} -17 ${x(i + 1)} 110`} fill="none"
          stroke={i < 0 ? '#8bb0ba' : i < step ? '#178685' : '#cc8a43'} strokeWidth="4" strokeDasharray={i < step ? '' : '7 7'}/>}
        {i < 0 && <text x={x(i + .5)} y="32" fontSize="29" fill="#45788a" textAnchor="middle">{forward ? '+7' : '−8'}</text>}
      </g>)}
      <text x={x(from + .5)} y="32" fontSize="31" fill="#ac4709" textAnchor="middle">{forward ? '+7' : '−8'}</text>
      <circle cx={x(current)} cy={110 - 254 * (current - from) * (1 - current + from)} r="14" fill="#ed842a" stroke="white" strokeWidth="3"/>
    </svg>
    <span className="bk-page-equation">{n} {forward ? '+ 7' : '− 8'} = <b>{action ? '　' : n + delta}</b></span>
  </>;
}

function Picture({ plan, frame, fraction }: PictureProps & { plan: PageGuidePlan }) {
  switch (plan.kind) {
    case 'fact': return <Fact plan={plan} frame={frame} fraction={fraction}/>;
    case 'keys': return <Piano frame={frame} fraction={fraction}/>;
    case 'group': return <Group plan={plan} frame={frame} fraction={fraction}/>;
    case 'jump': return <Jumps plan={plan} frame={frame} fraction={fraction}/>;
  }
}

function Swipe({ frame, plan, advance, paused }: {
  frame: PageFrame; plan: PageGuidePlan; advance(): void; paused: boolean;
}) {
  const drag = useRef<{ id: number; x: number; y: number; span: number } | null>(null);
  const [fraction, setFraction] = useState(0);
  const action = 'direction' in frame && !paused;
  const left = 'direction' in frame && frame.direction === 'left';
  const distance = (dx: number) => left ? -dx : dx;
  const cancel = () => { drag.current = null; setFraction(0); };
  useLayoutEffect(() => { if (paused) cancel(); }, [paused]);
  return <button type="button" disabled={!action} className={'bk-page-art' + (action ? ' bk-page-action' : '')}
    data-direction={action ? frame.direction : undefined}
    onClick={e => { if (action && e.detail === 0) advance(); }}
    onPointerDown={e => {
      if (!action || drag.current || e.button !== 0) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      const art = e.currentTarget.querySelector('svg')!;
      const { width: w, height: h } = art.getBoundingClientRect();
      const { width: sw, height: sh } = art.viewBox.baseVal;
      const width = Math.min(w, h * sw / sh);
      const span = plan.kind === 'jump' ? width / (plan.hops + 2) : plan.kind === 'group' ? width / 5 : plan.kind === 'fact' ? width * (plan.groups - .5) / Math.max(plan.groups + 1, 4) : width * .8;
      drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, span: Math.max(44, span) };
    }}
    onPointerMove={e => {
      const d = drag.current;
      if (d?.id === e.pointerId) setFraction(Math.max(0, Math.min(1, distance(e.clientX - d.x) / d.span)));
    }}
    onPointerCancel={cancel} onLostPointerCapture={cancel}
    onPointerUp={e => {
      const d = drag.current;
      if (!action || d?.id !== e.pointerId) return;
      cancel();
      const dx = e.clientX - d.x, dy = e.clientY - d.y;
      if (distance(dx) >= 12 || Math.hypot(dx, dy) < 12) advance();
    }}>
    <Picture frame={frame} plan={plan} fraction={fraction}/>
    <span className="bk-page-cue" data-left={left} aria-hidden={!('direction' in frame)}>
      {'direction' in frame && frame.cue}
      <svg width="72" height="32" viewBox="0 0 72 32" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M5 16h60M51 4l14 12-14 12"/>
      </svg>
    </span>
  </button>;
}

export function PageGuide({ zone, start, voice, onProgress, onLeave }: Props) {
  const plan = useMemo(() => pageGuide(zone, start), [zone, start]);
  const [index, setIndex] = useState(0);
  const paused = useSyncExternalStore(voice.subscribe, voice.isPaused);
  const fading = index === plan?.frames.length;
  const frame = plan?.frames[fading ? index - 1 : index];
  const callbacks = useRef({ onProgress, onLeave });
  callbacks.current = { onProgress, onLeave };
  useEffect(() => {
    voice.prepare(zone);
    return () => voice.stop();
  }, [zone, voice]);
  useLayoutEffect(() => {
    if (frame) callbacks.current.onProgress({ phase: frame.phase, step: frame.step });
    else callbacks.current.onLeave(false);
  }, [frame]);
  useEffect(() => {
    if (!frame || !('speech' in frame)) return;
    if (fading) return voice.after(450, () => callbacks.current.onLeave(true));
    let stopped = false, cancel: () => void;
    const hold = new Promise<void>(resolve => { cancel = voice.after(frame.ms, resolve); });
    void Promise.all([voice.speak(frame.speech), hold]).then(() => {
      if (!stopped) setIndex(index + 1);
    });
    return () => { stopped = true; cancel(); };
  }, [voice, index, frame, fading]);
  if (!plan || !frame) return null;
  const stop = (e: React.SyntheticEvent) => e.stopPropagation();
  return <section className="bk-page-guide" aria-label="跟老师做" data-zone={zone} data-start={start}
    data-phase={frame.phase} data-step={frame.step} data-fading={fading} data-paused={paused}
    onPointerDownCapture={() => voice.unlock()} onTouchEndCapture={() => voice.unlock()}
    onPointerDown={stop} onPointerMove={stop} onPointerUp={stop} onPointerCancel={stop} onWheel={stop}>
    <Swipe key={index} plan={plan} frame={frame} paused={paused} advance={() => {
      if (!voice.isPaused()) setIndex(index + 1);
    }}/>
    <button type="button" className="bk-page-exit" onClick={() => onLeave(false)} aria-label="回到原题">
      <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true"><path d="M5 5l12 12M5 17L17 5" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="2.4"/></svg>
    </button>
  </section>;
}
