/**
 * 数学课本里的单步跟学。孩子做完当前动作才翻帧，提前做完会先在图上看见结果，
 * 等老师说完再出现下一次指引。按住头像提问时沿用课本配音的暂停时钟。
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { bookPlan } from '../../schema/book-activity.ts';
import { continuousGuide } from '../../schema/book-guide-roll.ts';
import { GuideRoll } from './book-guide-roll.tsx';
import { lessonFrames, type LessonFrame } from '../../schema/book-lesson-steps.ts';
import type { SquareProgress } from '../../schema/book-squares.ts';
import type { GridVoice } from './book-grid-voice.ts';
import { MultiplesIllustration } from './book-multiples-picture.tsx';
import { LessonIllustration } from './book-lesson-picture.tsx';
import { TouchCue } from './book-touch-cue.tsx';
import { demoInk } from './piano-demo.ts';
import './book-page-guide.css';
import './book-paper.css';
import './book-lesson-guide.css';

interface Props {
  zone: string; start: number; voice: GridVoice;
  writeLabel?: string;
  past?: number[];
  onReview(start?: number): void;
  onNext?(start: number): void;
  onProgress(progress: SquareProgress): void;
  onLeave(write: boolean): void;
}

type Contact = { id: number; x: number; y: number; dx: number; dy: number; span: number };
function along(d: Contact, e: React.PointerEvent) {
  return ((e.clientX - d.x) * d.dx + (e.clientY - d.y) * d.dy) / d.span;
}

// 数字和算式按笔顺写在印好的答句中，收起即消失。各行共用同一个落笔时钟。
function Demo({ lines }: { lines: string[] }) {
  const parts = lines.map(line => line.split(/([0-9÷×+=]+(?: [0-9÷×+=]+)*)/).map(text => ({ text, mark: demoInk(text) })));
  const count = parts.flat().reduce((n, { mark }) => n + (mark?.ink.length ?? 0), 0);
  let pen = 0;
  return <>{parts.map((line, i) => <span key={i}>
    {line.map(({ text, mark }, j) => mark ? <svg key={j} role="img" aria-label={text}
      viewBox={'0 0 ' + mark.width + ' ' + mark.height} fill="none" stroke="currentColor"
      strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      <title>{text}</title>
      {mark.ink.map((stroke, k) => <path key={k} pathLength="1" d={'M' + stroke.join(' L')}
        style={{ animationDelay: 120 + 1200 * pen++ / count + 'ms' }}/>)}
    </svg> : text)}
  </span>)}</>;
}

// 只在橙点附近接管滑动。把热区放在真实的手指起点，题图其余部分可原生上下滚动。
function GestureOrigin({ action }: { action: NonNullable<LessonFrame['action']> }) {
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const dot = ref.current!, host = dot.parentElement!, svg = host.querySelector('svg')!;
    const place = () => {
      const matrix = svg.getScreenCTM();
      if (!matrix) return;
      const box = host.getBoundingClientRect();
      const point = new DOMPoint(...action.from).matrixTransform(matrix);
      dot.style.left = point.x - box.x + 'px';
      dot.style.top = point.y - box.y + 'px';
    };
    place();
    const observer = new ResizeObserver(place);
    observer.observe(svg);
    observer.observe(host);
    return () => observer.disconnect();
  }, [action]);
  return <span ref={ref} className="bk-roll-origin"/>;
}

function ChessNotes({ frame }: { frame: LessonFrame }) {
  const { picture, step, demo } = frame;
  if (picture.kind !== 'reasoning') return null;
  const n = picture.index + 2;
  return <span className="bk-chess-notes">
    <span className="bk-lesson-title">第 {n - 1} 幅</span>
    {step < 2 && <strong>原有 {(n - 1) ** 2} 颗</strong>}
    {!step ? <span className="bk-column">先添右边一列</span> : <>
      <span><span className="bk-column">右边添 {n} 颗</span>{step >= 2 && <span className="bk-row">，下面添 {n - 1} 颗</span>}</span>
      {step === 1 && <span>拐角已经数过了</span>}
      {step === 2 && <span>添了 {n} + {n - 1} = {2 * n - 1} 颗</span>}
    </>}
    {demo && <span className="bk-lesson-answer" aria-label="老师示范"><Demo lines={demo}/></span>}
    {demo && n === 8 && <span className="bk-row">每次添的都多 2 颗</span>}
  </span>;
}

// 口诀前面的各行共用当前的花和数轴。棋图需要同时比较新添的一列和一排，完整保留。
function Blackboard({ frame }: { frame: LessonFrame }) {
  const { picture } = frame;
  if (picture.kind === 'multiples' && picture.motif === 'recall') return <div className="bk-roll-recall">
    <svg viewBox="0 0 800 340" aria-hidden="true" textAnchor="middle">
      <LessonIllustration frame={frame} finished preview={null}/>
    </svg>
    <span className="bk-lesson-answer"><Demo lines={frame.demo!}/></span>
  </div>;
  if (picture.kind === 'multiples') return <div className="bk-roll-fact">
    <span>{picture.groups} 朵花</span><span>{frame.caption}</span>
    <span className="bk-lesson-answer"><Demo lines={frame.demo!}/></span>
  </div>;
  return <div className="bk-page-art bk-chess">
    <svg viewBox="28 0 368 340" aria-hidden="true" textAnchor="middle">
      <LessonIllustration frame={frame} finished preview={null}/>
    </svg>
    <ChessNotes frame={frame}/>
  </div>;
}

function Picture({ frame, paused, finished, count, complete, roll }: {
  roll: boolean;
  frame: LessonFrame; paused: boolean; finished: boolean; count(fraction: number): void; complete(): void;
}) {
  const contact = useRef<Contact | null>(null);
  const [preview, setPreview] = useState<number | null>(null);
  const cancel = () => { contact.current = null; setPreview(null); };
  useLayoutEffect(() => { if (paused) cancel(); }, [paused]);
  const action = !paused && !finished && frame.action;
  const chess = frame.picture.kind === 'reasoning' && frame.picture.task === 'patterns';
  return <button type="button" className={'bk-page-art' + (chess ? ' bk-chess' : '') + (action ? ' bk-page-action' : '')}
    disabled={!action} aria-label={action && frame.next ? '接着学下一组' : frame.speech}
    onClick={e => { if (e.detail === 0 && action) complete(); }}
    onPointerDown={e => {
      if (!action || e.button !== 0 || contact.current) return;
      if (roll && action.gesture !== 'tap' && !(e.target as Element).closest('.bk-roll-origin')) return;
      const matrix = e.currentTarget.querySelector('svg')?.getScreenCTM();
      if (!matrix) return;
      const a = new DOMPoint(...action.from).matrixTransform(matrix);
      const b = action.gesture === 'tap' ? a : new DOMPoint(...action.to).matrixTransform(matrix);
      const dx = b.x - a.x, dy = b.y - a.y, span = Math.max(1, Math.hypot(dx, dy));
      // 起手可落在指尖周围或路线前半段。短路线也保留足够手指宽度。
      const x = e.clientX - a.x, y = e.clientY - a.y;
      const f = Math.max(0, Math.min(.5, (x * dx + y * dy) / (span * span)));
      if (Math.hypot(x - f * dx, y - f * dy) > Math.max(44, matrix.a * 60)) return;
      try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* 合成事件没有实际指针 */ }
      contact.current = { id: e.pointerId, x: e.clientX, y: e.clientY, dx, dy, span };
      setPreview(0);
      count(0);
    }}
    onPointerMove={e => {
      const d = contact.current;
      if (d?.id === e.pointerId) {
        const f = Math.max(0, Math.min(1, along(d, e) / d.span));
        setPreview(f);
        count(f);
      }
    }}
    onPointerCancel={e => { if (contact.current?.id === e.pointerId) cancel(); }}
    onLostPointerCapture={e => { if (contact.current?.id === e.pointerId) cancel(); }}
    onPointerUp={e => {
      const d = contact.current;
      if (!action || d?.id !== e.pointerId) return;
      cancel();
      const moved = Math.hypot(e.clientX - d.x, e.clientY - d.y);
      if (action.gesture === 'tap' ? moved < 46 : along(d, e) >= Math.max(10, .35 * moved)) complete();
    }}>
    {(!roll || (frame.picture.kind === 'multiples' && frame.picture.motif === 'recall')) && <span className="bk-lesson-title">{frame.title}</span>}
    <svg viewBox={chess ? '28 0 368 340' : '0 0 800 340'} aria-hidden="true" textAnchor="middle">
      <LessonIllustration frame={frame} finished={finished} preview={preview}/>
      {action && preview === null && <TouchCue {...(frame.phase === 'jump' && action.gesture !== 'tap'
        ? { ...action, rise: 34 } : action)}/>}
    </svg>
    {roll && action && action.gesture !== 'tap' && <GestureOrigin action={action}/>}
    {chess ? <ChessNotes frame={frame}/> : <>
      <span className="bk-lesson-caption">{frame.caption}</span>
      <span className="bk-lesson-answer" aria-label={frame.demo ? '老师示范' : undefined}>
        {frame.demo && <Demo lines={frame.demo}/>}
      </span>
    </>}
  </button>;
}

export function LessonGuide({ zone, start, voice, writeLabel, onProgress, onLeave, onNext, past, onReview }: Props) {
  const frames = useMemo(() => lessonFrames(zone, start), [zone, start]);
  const roll = continuousGuide(zone);
  const boards = useMemo(() => !roll ? [] : (past ?? []).map(start => ({
    start, content: <Blackboard frame={lessonFrames(zone, start).at(-1)!}/>,
  })), [zone, past, roll]);
  // 从中途进来，只累计本次已经走过的组。回看时共用一条数轴，末端停在刚讲完的那一跳。
  const previous = past?.at(-1);
  const plan = roll ? bookPlan(zone) : undefined;
  const lastBoard = useMemo(() => zone === '75-1' && previous !== undefined
    ? lessonFrames(zone, previous).at(-1) : undefined, [zone, previous]);
  const [index, setIndex] = useState(0);
  const [acted, setActed] = useState(-1);
  const [spoken, setSpoken] = useState(-1);
  const [counted, setCounted] = useState(-1);
  const tally = useRef({ index: -1, n: 0 });
  const paused = useSyncExternalStore(voice.subscribe, voice.isPaused);
  const frame = frames[index];
  const callbacks = useRef({ onProgress, onLeave });
  callbacks.current = { onProgress, onLeave };
  useEffect(() => {
    voice.prepare(zone, start);
    return () => voice.stop();
  }, [zone, start, voice]);
  useLayoutEffect(() => {
    if (!frame) callbacks.current.onLeave(false);
    else callbacks.current.onProgress({ phase: frame.phase, step: frame.step });
  }, [frame]);
  useEffect(() => {
    if (!frame) return;
    let stopped = false, cancel: () => void;
    const hold = new Promise<void>(resolve => { cancel = voice.after(frame.ms, resolve); });
    void Promise.all([voice.speak(frame.speech), hold]).then(() => {
      if (!stopped) setSpoken(index);
    });
    return () => { stopped = true; cancel(); };
  }, [voice, frame, index]);
  useLayoutEffect(() => {
    if (!paused && spoken === index && frame && !frame.demo && (!frame.action || acted === index)
      && (!frame.counts || counted === index)) setIndex(index + 1);
  }, [frame, index, spoken, acted, counted, paused]);
  if (!frame) return null;
  const stop = (e: React.SyntheticEvent) => e.stopPropagation();
  const ready = frame.demo && spoken === index;
  const axis = lastBoard && frame.demo ? frame : lastBoard;
  const next = !roll && ready && onNext ? frame.next : undefined;
  // 快划要补齐中间几个数。划回去再划过来不重复念，松手后等最后一个数念完才换图。
  function count(fraction: number) {
    const ticks = frame.counts;
    if (!ticks?.length || voice.isPaused()) return;
    if (tally.current.index !== index) tally.current = { index, n: 0 };
    const end = Math.round(fraction * (ticks.length - 1)) + 1;
    while (tally.current.n < end) {
      const clip = voice.speak(ticks[tally.current.n++]);
      if (tally.current.n === ticks.length) void clip.then(() => setCounted(index));
    }
  }
  const picture = <Picture roll={roll} key={index} frame={next ? { ...frame, action: next.action } : frame}
      paused={paused} finished={acted === index} count={count}
      complete={() => {
        if (voice.isPaused()) return;
        if (next) onNext?.(next.start);
        else { count(1); setActed(index); }
      }}/>;
  return <section data-roll={roll || undefined} className="bk-page-guide bk-lesson-guide bk-answer-paper" aria-label="跟老师做"
    data-zone={zone} data-start={start} data-demo={frame.demo ? ready ? 'ready' : 'show' : undefined}
    data-demo-lines={frames.at(-1)?.demo?.length} data-model={frame.picture.kind}
    data-phase={frame.phase} data-step={frame.step} data-paused={paused}
    onPointerDownCapture={() => voice.unlock()} onTouchEndCapture={() => voice.unlock()}
    onPointerDown={stop} onPointerMove={stop} onPointerUp={stop} onPointerCancel={stop} onWheel={stop}>
    {roll ? <>
      <div className="bk-roll-heading">{zone !== '75-1' && plan && 'heading' in plan ? plan.heading : frame.title}</div>
      <GuideRoll current={start} voice={voice} past={boards} onReview={onReview}
        overview={axis?.picture.kind === 'multiples' && <svg viewBox="0 0 800 240" textAnchor="middle" aria-label="已讲过的花朵和数轴">
          <MultiplesIllustration picture={axis.picture} step={axis.step} fraction={1} overview/>
        </svg>}
        ready={!!ready} onNext={frame.next && onNext ? () => onNext(frame.next!.start) : undefined}>
        {picture}
      </GuideRoll>
    </> : picture}
    <button type="button" className="bk-page-exit bk-page-close bk-square-exit" onClick={() => onLeave(false)}>收起</button>
    <footer className="bk-paper-actions">
      {(ready || boards.length > 0) && <button type="button" className="bk-page-submit bk-lesson-write" disabled={paused}
        onClick={() => { if (!voice.isPaused()) onLeave(true); }}>{writeLabel ?? '我来写'}</button>}
    </footer>
  </section>;
}
