/**
 * 二上第 76 页的口算、琴键、添减整组和数列。每次只点亮一个动作，图上拖、轻点或键盘都能完成。
 * 上一小问只留图和算式。新的一问接着做，讲完后等孩子点「我来写」，跟做不向课本写字。
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { nextGuideStart } from '../../schema/book-guide-roll.ts';
import { pageGuide, type PageFrame, type PageGuidePlan, type PianoLine } from '../../schema/book-page-steps.ts';
import { pageGroups, type SquareProgress } from '../../schema/book-squares.ts';
import type { GridVoice } from './book-grid-voice.ts';
import { GuideRoll } from './book-guide-roll.tsx';
import { Piano } from './book-piano.tsx';
import { TouchCue } from './book-touch-cue.tsx';
import { pianoDemo } from './piano-demo.ts';
import { PianoPaper } from './piano-paper.tsx';
import './book-page-guide.css';

interface Props {
  zone: string; start: number; voice: GridVoice;
  past?: number[];
  onNext?(start: number): void;
  onReview(start?: number): void;
  writeLabel?: string;
  onProgress(progress: SquareProgress): void;
  onLeave(write: boolean): void;
}

type PictureProps = { frame: PageFrame; fraction: number; hint: boolean };
const range = (n: number) => Array.from({ length: n }, (_, i) => i);

function Dots({ each, groups, lit, across = false, change = 0, travel = 0, hint }: {
  each: number; groups: number; lit: number; across?: boolean; change?: number; travel?: number; hint?: boolean;
}) {
  // 添减的那一列独立移动，移走后不再计入下方组数。
  const width = Math.max(4, groups + 1) * 54;
  const last = width / 2 + (groups - 1) * 27;
  const first = width - last, middle = 27 + Math.floor((each - 1) / 2) * 36;
  return <svg className="bk-page-dots" viewBox={`0 0 ${width} ${each * 36 + 59}`} aria-hidden="true">
    {across && range(each).map(row => <g key={row} transform={`translate(0 ${row * 36 + 27})`}>
      <rect x={width / 2 - 27 * groups} y={-16} width={groups * 54} height="32" rx="16" fill="#d9f3ee"/>
      <text x={width / 2 + 27 * groups + 12} y="8" textAnchor="middle" fill="#126672" fontSize="23">{row + 1}</text>
    </g>)}
    {range(groups).map(i => {
      const moving = change !== 0 && i === groups - 1;
      const active = moving ? (change === 1 ? travel > .5 : travel < .5) : i < lit;
      const x = first + i * 54;
      const y = change === 1 ? 1 - travel : travel;
      return <g key={i} transform={`translate(${x} 9)`}>
        {moving && <rect x={-23} y={-4} width="46" height={each * 36 + 8} rx="19"
          fill="none" stroke="#de9652" strokeWidth="2" strokeDasharray="6 5"/>}
        <g transform={moving ? `translate(${-54 * y} 0)` : undefined} opacity={moving ? 1 - y * y : 1}>
          {!across && <rect x={-21} width="42" height={each * 36} rx="18" fill={moving ? '#fff0db' : active ? '#d9f3ee' : '#eef4f7'}/>}
          {range(each).map(row => <circle key={row} cy={row * 36 + 18} r="12.5"
            fill={moving ? '#eb842b' : active ? '#178685' : '#95b1c4'}/>)}
        </g>
        {active && <text y={each * 36 + 36} textAnchor="middle" fontSize="26" fill={moving ? '#ac4709' : '#126672'}>{i + 1}</text>}
      </g>;
    })}
    {hint && (change
      ? <TouchCue gesture="drag" from={[change > 0 ? last - 54 : last, middle]} to={[change > 0 ? last : last - 54, middle]} />
      : <TouchCue gesture="swipe" from={[first, middle]} to={[last, middle]} />)}
  </svg>;
}

function Fact({ plan, frame, fraction, hint }: PictureProps & { plan: Extract<PageGuidePlan, { kind: 'fact' }> }) {
  const { each, groups, rhyme } = plan;
  const answer = frame.phase === 'result' || frame.phase === 'fill';
  const lit = frame.step ? groups : fraction > 0 ? 1 + Math.round(fraction * (groups - 1)) : 0;
  // 乘数顺序与口诀相反时，让孩子看到同一批圆点可以横着分。
  const across = each > groups && frame.step === 1;
  return <>
    <Dots each={each} groups={groups} lit={lit} across={across} hint={hint}/>
    <span className="bk-page-facts">
      <span className="bk-page-equation">{each} × {groups} = <b>{answer ? each * groups : '　'}</b></span>
      <span className="bk-page-caption">{answer ? rhyme : across ? groups + ' 个 ' + each + '，也是 ' + each + ' 个 ' + groups
        : lit ? lit + ' 个 ' + each : '每列 ' + each + ' 个'}</span>
    </span>
  </>;
}

function Group({ plan, frame, fraction, hint }: PictureProps & { plan: Extract<PageGuidePlan, { kind: 'group' }> }) {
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
    <Dots each={each} groups={groups} lit={groups}/>
    <span className="bk-page-facts">
      <span className="bk-page-caption">每组 {each} 个，最后都是 {groups} 组</span>
      <span className="bk-page-equation">{equation(1)}{equation(-1)}{equation(0)}</span>
    </span>
  </>;
  return <>
    <Dots each={each} groups={shown} lit={shown} change={delta} travel={action ? fraction : 1} hint={hint}/>
    <span className="bk-page-facts">
      <span className="bk-page-equation">{equation(delta)}</span>
      <span className="bk-page-caption">{action ? '每组 ' + each + ' 个' : groups + ' 个 ' + each}</span>
    </span>
  </>;
}

const jumpRows = pageGroups('76-1.5');
function Jumps({ plan, frame, fraction, hint }: PictureProps & { plan: Extract<PageGuidePlan, { kind: 'jump' }> }) {
  const { anchor, delta, hops } = plan, { step } = frame;
  const action = 'direction' in frame;
  const forward = delta > 0, from = action ? step : step - 1;
  const n = anchor + from * delta;
  const current = from + (action ? fraction : 1);
  // 回看时上下两张数轴的刻度要对齐。题目给了两个间隔，退着数时起点在右边。
  const gaps = jumpRows[forward ? 0 : 1].length + 2, pitch = 638 / gaps, rise = 63.5;
  const x = (i: number) => 40 + (forward ? i + 2 : gaps - 2 - i) * pitch;
  return <>
    <svg className="bk-page-line" viewBox="0 0 718 204" aria-hidden="true">
      <path d="M25 125H693" stroke="#86aebb" strokeWidth="4" strokeLinecap="round"/>
      {range(gaps + 1).map(tick => tick - 2).map(i => <g key={i}>
        <path d={`M${x(i)} 115v20`} stroke="#45788a" strokeWidth="4" strokeLinecap="round"/>
        {i <= step && <text x={x(i)} y="182" fontSize="37" fill={i === step ? '#ae4e14' : '#126672'} textAnchor="middle">{anchor + i * delta}</text>}
        {i < hops && <path d={`M${x(i)} 110 Q${x(i + .5)} ${110 - 2 * rise} ${x(i + 1)} 110`} fill="none"
          stroke={i < 0 ? '#8bb0ba' : i < step ? '#178685' : '#cc8a43'} strokeWidth="4" strokeDasharray={i < step ? '' : '7 7'}/>}
        {i < 0 && <text x={x(i + .5)} y="32" fontSize="29" fill="#45788a" textAnchor="middle">{forward ? '+7' : '−8'}</text>}
      </g>)}
      <text x={x(from + .5)} y="32" fontSize="31" fill="#ac4709" textAnchor="middle">{forward ? '+7' : '−8'}</text>
      <circle cx={x(current)} cy={110 - 4 * rise * (current - from) * (1 - current + from)} r="14" fill="#ed842a" stroke="white" strokeWidth="3"/>
      {hint && <TouchCue gesture="swipe" from={[x(step), 110]} to={[x(step + 1), 110]} rise={rise} />}
    </svg>
    <span className="bk-page-facts">
      <span className="bk-page-caption">{forward ? '第 1 行' : '第 2 行'}，第 {hops} 个空</span>
      <span className="bk-page-equation">{n} {forward ? '+ 7' : '− 8'} = <b>{action ? '　' : n + delta}</b></span>
    </span>
  </>;
}

function Picture({ plan, ...picture }: PictureProps & { plan: PageGuidePlan }) {
  switch (plan.kind) {
    case 'fact': return <Fact plan={plan} {...picture}/>;
    case 'keys': return <Piano {...picture}/>;
    case 'group': return <Group plan={plan} {...picture}/>;
    case 'jump': return <Jumps plan={plan} {...picture}/>;
  }
}

function Swipe({ frame, plan, advance, paused }: {
  frame: PageFrame; plan: PageGuidePlan; advance(): void; paused: boolean;
}) {
  const drag = useRef<{ id: number; x: number; y: number; span: number } | null>(null);
  const [touching, setTouching] = useState(false);
  const [fraction, setFraction] = useState(0);
  const action = 'direction' in frame && !paused;
  const left = 'direction' in frame && frame.direction === 'left';
  const distance = (dx: number) => left ? -dx : dx;
  const cancel = () => { drag.current = null; setTouching(false); setFraction(0); };
  useLayoutEffect(() => { if (paused) cancel(); }, [paused]);
  return <button type="button" disabled={!action} className={'bk-page-art' + (action ? ' bk-page-action' : '')}
    data-direction={action ? frame.direction : undefined}
    aria-label={'direction' in frame ? frame.cue + (left ? '，向左滑' : '，向右滑') : frame.speech}
    onClick={e => { if (action && e.detail === 0) advance(); }}
    onPointerDown={e => {
      if (!action || drag.current || e.button !== 0) return;
      // 用同一条提示线的屏幕横向距离推进画面，滑到箭尖就到位。起手位置仍允许偏差。
      const route = e.currentTarget.querySelector<SVGPathElement>('.bk-touch-route');
      const matrix = route?.getScreenCTM();
      if (!route || !matrix) return;
      const start = route.getPointAtLength(0).matrixTransform(matrix);
      const end = route.getPointAtLength(route.getTotalLength()).matrixTransform(matrix);
      // 在图外轻触或上下翻阅不做题。箭头和两端留一指宽的余地。
      if (e.clientX < Math.min(start.x, end.x) - 44 || e.clientX > Math.max(start.x, end.x) + 44
        || Math.abs(e.clientY - start.y) > 44) return;
      try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* 合成指针没有捕获 */ }
      drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, span: Math.max(1, Math.abs(end.x - start.x)) };
      setTouching(true);
    }}
    onPointerMove={e => {
      const d = drag.current;
      if (d?.id === e.pointerId) setFraction(Math.max(0, Math.min(1, distance(e.clientX - d.x) / d.span)));
    }}
    onPointerCancel={e => { if (drag.current?.id === e.pointerId) cancel(); }}
    onLostPointerCapture={e => { if (drag.current?.id === e.pointerId) cancel(); }}
    onPointerUp={e => {
      const d = drag.current;
      if (!action || d?.id !== e.pointerId) return;
      cancel();
      const dx = e.clientX - d.x, dy = e.clientY - d.y;
      if ((distance(dx) >= 12 && Math.abs(dy) < Math.abs(dx)) || Math.hypot(dx, dy) < 12) advance();
    }}>
    <Picture frame={frame} plan={plan} fraction={fraction} hint={action && !touching}/>
  </button>;
}

// 换行时重置这一拍的时钟。按住提问冻结落笔位置，恢复时从原处继续。
function PianoDemo({ line, ms, paused, done }: { line: PianoLine; ms: number; paused: boolean; done: boolean }) {
  const [fraction, setFraction] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 0);
  const elapsed = useRef(0);
  const moving = !paused && !done && fraction < 1;
  useLayoutEffect(() => {
    if (!moving) return;
    const start = performance.now() - elapsed.current;
    let id: number;
    const tick = () => {
      elapsed.current = performance.now() - start;
      const t = Math.min(1, elapsed.current / ms);
      setFraction(t);
      if (t < 1) id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [moving, ms]);
  return <PianoPaper {...pianoDemo(line, done ? 1 : fraction)} />;
}

export function PageGuide({ zone, start, voice, writeLabel, past, onNext, onReview, onProgress, onLeave }: Props) {
  const plan = useMemo(() => pageGuide(zone, start), [zone, start]);
  const next = nextGuideStart(zone, start);
  const boards = useMemo(() => (past ?? []).map(at => {
    const previous = pageGuide(zone, at)!;
    return { start: at, content: <div className="bk-page-art">
      <Picture frame={previous.frames.at(-1)!} plan={previous} fraction={1} hint={false}/>
    </div> };
  }), [past, zone]);
  // 从课本或答卷直接进来要从起点数。连续讲同一行时，前面的跳数已经做过，画面和配音都从新的一跳开始。
  const jumped = boards.length && plan?.kind === 'jump' ? plan.hops - 1 : 0;
  const [index, setIndex] = useState(() => jumped ? plan!.frames.findIndex(f => f.step === jumped && 'direction' in f) : 0);
  const [writing, setWriting] = useState(false);
  const paused = useSyncExternalStore(voice.subscribe, voice.isPaused);
  const done = index === plan?.frames.length;
  const frame = plan?.frames[done ? index - 1 : index];
  const demo = frame && 'speech' in frame && frame.demo;
  const fading = done && writing;
  const callbacks = useRef({ onProgress, onLeave });
  callbacks.current = { onProgress, onLeave };
  useEffect(() => {
    voice.prepare(zone, start, jumped);
    return () => voice.stop();
  }, [zone, start, voice, jumped]);
  useLayoutEffect(() => {
    if (!frame) callbacks.current.onLeave(false);
    else if (!demo) callbacks.current.onProgress({ phase: frame.phase, step: frame.step });
  }, [frame, demo]);
  useEffect(() => {
    if (!frame || !('speech' in frame)) return;
    if (fading) return voice.after(450, () => callbacks.current.onLeave(true));
    if (done) return;
    let stopped = false, cancel: () => void;
    const hold = new Promise<void>(resolve => { cancel = voice.after(frame.ms, resolve); });
    void Promise.all([voice.speak(frame.speech), hold]).then(() => {
      if (!stopped) setIndex(index + 1);
    });
    return () => { stopped = true; cancel(); };
  }, [voice, index, frame, fading, done]);
  if (!plan || !frame) return null;
  const stop = (e: React.SyntheticEvent) => e.stopPropagation();
  return <section className={'bk-page-guide bk-answer-paper' + (demo ? ' bk-piano-paper-mode' : plan.kind !== 'keys' ? ' bk-page-rows' : '')} aria-label="跟老师做"
    data-zone={zone} data-start={start} data-demo={demo ? done ? 'ready' : demo : undefined}
    data-phase={frame.phase} data-step={frame.step} data-fading={fading} data-paused={paused} data-ready={done}
    onPointerDownCapture={() => voice.unlock()} onTouchEndCapture={() => voice.unlock()}
    onPointerDown={stop} onPointerMove={stop} onPointerUp={stop} onPointerCancel={stop} onWheel={stop}>
    <GuideRoll voice={voice} current={start} past={boards} ready={done} onReview={onReview}
      onNext={next !== undefined && onNext ? () => onNext(next) : undefined}>
    {demo ? <section className="bk-piano-sheet bk-piano-demo" aria-label={'答卷示范，' + frame.speech}>
      <PianoDemo key={demo} line={demo} ms={frame.ms} paused={paused} done={done}/>
      <div className="bk-page-note">
        <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none"
          stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
          <path d="M4 16 17 3l4 4L8 20l-5 1zM14 6l4 4"/>
        </svg>
        老师示范
      </div>
    </section> : <Swipe key={index} plan={plan} frame={frame} paused={paused} advance={() => {
      if (!voice.isPaused()) setIndex(index + 1);
    }}/>}
    </GuideRoll>
    <footer className="bk-paper-actions">
      {(done || boards.length > 0) && <button type="button" className={'bk-page-submit bk-lesson-write' + (demo ? ' bk-piano-write' : '')}
        disabled={paused || fading} onClick={() => {
          if (voice.isPaused()) return;
          if (demo) setWriting(true);
          else onLeave(true);
        }}>{writeLabel ?? '我来写'}</button>}
    </footer>
    <button type="button" className="bk-page-exit bk-page-close bk-square-exit"
      onClick={() => onLeave(false)} aria-label={demo ? '收起示范' : '回到原题'}>收起</button>
  </section>;
}
