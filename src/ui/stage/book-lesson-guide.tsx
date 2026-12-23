/**
 * 数学课本里的单步跟学。孩子做完当前动作才翻帧，提前做完会先在图上看见结果，
 * 等老师说完再出现下一次指引。按住头像提问时沿用课本配音的暂停时钟。
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { lessonFrames, type LessonFrame } from '../../schema/book-lesson-steps.ts';
import type { SquareProgress } from '../../schema/book-squares.ts';
import type { GridVoice } from './book-grid-voice.ts';
import { LessonIllustration } from './book-lesson-picture.tsx';
import { TouchCue } from './book-touch-cue.tsx';
import { demoInk } from './piano-demo.ts';
import './book-page-guide.css';
import './book-paper.css';
import './book-lesson-guide.css';

interface Props {
  zone: string; start: number; voice: GridVoice;
  writeLabel?: string;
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

function Picture({ frame, paused, finished, count, complete }: {
  frame: LessonFrame; paused: boolean; finished: boolean; count(fraction: number): void; complete(): void;
}) {
  const contact = useRef<Contact | null>(null);
  const [preview, setPreview] = useState<number | null>(null);
  const cancel = () => { contact.current = null; setPreview(null); };
  useLayoutEffect(() => { if (paused) cancel(); }, [paused]);
  const action = !paused && !finished && frame.action;
  return <button type="button" className={'bk-page-art' + (action ? ' bk-page-action' : '')}
    disabled={!action} aria-label={action && frame.next ? '接着学下一组' : frame.speech}
    onClick={e => { if (e.detail === 0 && action) complete(); }}
    onPointerDown={e => {
      if (!action || e.button !== 0 || contact.current) return;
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
    <span className="bk-lesson-title">{frame.title}</span>
    <svg viewBox="0 0 800 340" aria-hidden="true" textAnchor="middle">
      <LessonIllustration frame={frame} finished={finished} preview={preview}/>
      {action && preview === null && <TouchCue {...(frame.phase === 'jump' && action.gesture !== 'tap'
        ? { ...action, rise: 34 } : action)}/>}
    </svg>
    <span className="bk-lesson-caption">{frame.caption}</span>
    <span className="bk-lesson-answer" aria-label={frame.demo ? '老师示范' : undefined}>
      {frame.demo && <Demo lines={frame.demo}/>}
    </span>
  </button>;
}

export function LessonGuide({ zone, start, voice, writeLabel, onProgress, onLeave, onNext }: Props) {
  const frames = useMemo(() => lessonFrames(zone, start), [zone, start]);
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
  const next = ready && onNext ? frame.next : undefined;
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
  return <section className="bk-page-guide bk-lesson-guide bk-answer-paper" aria-label="跟老师做"
    data-zone={zone} data-start={start} data-demo={frame.demo ? ready ? 'ready' : 'show' : undefined}
    data-demo-lines={frames.at(-1)?.demo?.length} data-model={frame.picture.kind}
    data-phase={frame.phase} data-step={frame.step} data-paused={paused}
    onPointerDownCapture={() => voice.unlock()} onTouchEndCapture={() => voice.unlock()}
    onPointerDown={stop} onPointerMove={stop} onPointerUp={stop} onPointerCancel={stop} onWheel={stop}>
    <Picture key={index} frame={next ? { ...frame, action: next.action } : frame}
      paused={paused} finished={acted === index} count={count}
      complete={() => {
        if (voice.isPaused()) return;
        if (next) onNext?.(next.start);
        else { count(1); setActed(index); }
      }}/>
    <button type="button" className="bk-page-exit bk-page-close bk-square-exit" onClick={() => onLeave(false)}>收起</button>
    <footer className="bk-paper-actions">
      {ready && <button type="button" className="bk-page-submit bk-lesson-write" disabled={paused}
        onClick={() => { if (!voice.isPaused()) onLeave(true); }}>{writeLabel ?? '我来写'}</button>}
    </footer>
  </section>;
}
