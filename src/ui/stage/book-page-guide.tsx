/**
 * 原图跟学共用的播放纸面。每问只向随书画面传本问公开题稿，播放本问已有录音。
 * 手势完结和录音结束分别记拍，回看既不领取配音，也不能替当前板书推进进度。
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { manualGuideTurn } from '../../schema/book-guide-roll.ts';
import { illustrationPlan } from '../../schema/book-illustration.ts';
import type { BookFollow } from '../../schema/book-explanation.ts';
import type { SquareProgress } from '../../schema/book-squares.ts';
import type { GridVoice } from './book-grid-voice.ts';
import { useGuideGesture } from './book-guide-gesture.ts';
import { GuideRoll } from './book-guide-roll.tsx';
import { BookView } from './book-view.tsx';
import { pagePanel, type PagePanel } from './book-page-panel.ts';
import './book-paper.css';
import './book-page-guide.css';
import './book-piano.css';
import './book-grid-guide.css';
import './book-square-lesson.css';

interface Props {
  zone: string; start: number; voice: GridVoice; script?: BookFollow;
  past?: number[];
  onNext?(start: number): void;
  onReview(start?: number): void;
  onProgress(progress: SquareProgress): void;
  onClose(): void;
}

function board(zone: string, start: number, script?: BookFollow) {
  const plan = illustrationPlan(zone);
  const entry = plan && script?.entries[plan.starts.indexOf(start)];
  const id = entry?.stage?.views?.page;
  if (!plan || !id || !entry || entry.kind === 'lesson') return;
  const lines = entry.kind === 'page' ? entry.frames.map(f => f.speech) : entry.cues;
  return { id, start, lines, data: { entry, heading: plan.heading, badge: plan.badge } };
}

// 同一句中的分步书写遵守暂停和减少动态效果。换句时重置时钟，末帧停住等录音。
function useTrace(played: number, duration: number, paused: boolean) {
  const [tick, setTick] = useState({ played: -1, t: 0 });
  const t = tick.played === played ? tick.t : 0;
  useLayoutEffect(() => {
    if (!duration || paused || t === 1) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setTick({ played, t: 1 });
      return;
    }
    const start = performance.now() - t * duration;
    let id: number;
    const draw = (now: number) => {
      const f = Math.min(1, Math.max(0, (now - start) / duration));
      setTick({ played, t: f });
      if (f < 1) id = requestAnimationFrame(draw);
    };
    id = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(id);
  }, [played, duration, paused]);
  return duration ? t : null;
}

type Current = NonNullable<ReturnType<typeof board>>;
function LiveBoard({ item, zone, script, voice, paused, continuing, onPanel, onProgress, onClose, onSilent }: Props & {
  item: Current; paused: boolean; continuing: boolean; onPanel(panel: PagePanel): void;
  onSilent(text: string): void;
}) {
  const [panel, setPanel] = useState<PagePanel>();
  const [played, play] = useState(0);
  const [advanced, advance] = useState(0);
  const { lines, start, id } = item;
  const callbacks = useRef({ onProgress, onClose });
  callbacks.current = { onProgress, onClose };
  const first = panel?.first ?? 0, loaded = !!panel;
  useEffect(() => {
    if (!loaded) return;
    voice.prepare(zone, start, first, script);
    return () => voice.stop();
  }, [zone, start, voice, first, script, loaded]);

  const { progress } = panel ?? {};
  useLayoutEffect(() => {
    if (progress) callbacks.current.onProgress(progress);
  }, [progress?.phase, progress?.step, progress?.row, progress?.lit, progress?.spoken]);

  const synced = panel && panel.played === played && (panel.advanced ?? 0) === advanced;
  const audio = synced ? panel.audio : undefined;
  const trace = useTrace(played, audio?.trace ? audio.ms : 0, paused);
  useEffect(() => {
    if (!audio) return;
    let stopped = false, cancel: () => void;
    const hold = new Promise<void>(resolve => { cancel = voice.after(audio.ms, resolve); });
    onSilent('');
    const line = lines[audio.cue];
    void Promise.all([voice.speak(line, () => { if (!stopped) onSilent(line); }), hold]).then(() => {
      if (!stopped) play(played + 1);
    });
    return () => { stopped = true; cancel(); };
  }, [voice, lines, audio?.ms, audio?.cue, played, onSilent]);

  const gesture = !paused && synced ? panel.surface?.gesture : undefined;
  const complete = () => { if (gesture && !voice.isPaused()) advance(advanced + 1); };
  const { surface, preview, handlers } = useGuideGesture(gesture?.action, gesture?.area, () => {}, complete);
  const data = { ...item.data, paused, continuing, played, advanced, fraction: trace ?? preview };
  const view = <BookView id={id} slot="page" start={start} data={data} paused={paused}
    onFailure={() => callbacks.current.onClose()}
    onState={model => {
      const next = pagePanel(model.panel, lines.length);
      if (!next) return callbacks.current.onClose();
      if (JSON.stringify(next) === JSON.stringify(panel)) return;
      setPanel(next);
      onPanel(next);
    }}/>;
  if (!panel?.surface && (panel || item.data.entry.kind !== 'page')) return view;
  return <button type="button" disabled={!gesture} className={'bk-page-art' + (gesture ? ' bk-page-action' : '')}
    aria-label={panel?.surface?.label} data-direction={gesture && panel?.surface?.direction}
    onClick={e => { if (e.detail === 0) complete(); }} {...handlers}>
    {view}
    {gesture && <span ref={surface} className="bk-roll-origin" data-area/>}
  </button>;
}

export function PageGuide(props: Props) {
  const { zone, start, voice, script, past, onNext, onReview, onClose } = props;
  const [state, setState] = useState<{ start: number; panel: PagePanel }>();
  const [caption, setCaption] = useState('');
  useLayoutEffect(() => { setCaption(''); }, [start]);
  const panel = state?.start === start ? state.panel : undefined;
  const paused = useSyncExternalStore(voice.subscribe, voice.isPaused);
  const item = useMemo(() => board(zone, start, script), [zone, start, script]);
  const { next, finished } = manualGuideTurn(zone, start, !!panel?.ready, !!onNext);
  const boards = useMemo(() => (past ?? []).flatMap(at => {
    const prior = board(zone, at, script);
    return prior ? [{ start: at, content: <BookView id={prior.id} slot="page" start={at} data={{ ...prior.data, past: true }}/> }] : [];
  }), [past, zone, script]);
  useLayoutEffect(() => { if (!item) onClose(); }, [item, onClose]);
  if (!item) return null;
  const stop = (e: React.SyntheticEvent) => e.stopPropagation();
  return <section className={'bk-page-guide bk-answer-paper ' + (panel?.layout ?? '')} aria-label={panel?.label ?? '跟老师做'}
    data-zone={zone} data-illustration={panel?.illustration} data-start={start} data-demo={panel?.demo}
    data-phase={panel?.phase} data-step={panel?.step} data-row={panel?.row} data-paused={paused} data-ready={panel?.ready}
    onPointerDownCapture={() => voice.unlock()} onTouchEndCapture={() => voice.unlock()}
    onPointerDown={stop} onPointerMove={stop} onPointerUp={stop} onPointerCancel={stop} onWheel={stop}>
    <GuideRoll voice={voice} current={start} past={boards} ready={finished} onReview={onReview}>
      <LiveBoard key={start} {...props} item={item} continuing={!!boards.length} paused={paused}
        onSilent={setCaption} onPanel={panel => setState({ start, panel })}/>
    </GuideRoll>
    {caption && !paused && <div className="bk-guide-caption" role="status">{caption}</div>}
    <button type="button" className="bk-page-exit bk-page-close bk-square-exit" onClick={onClose}>收起</button>
    {next !== undefined && onNext && <button type="button" className="bk-explore-next" disabled={paused}
      onClick={() => { if (!voice.isPaused()) onNext(next); }}>下一步</button>}
  </section>;
}
