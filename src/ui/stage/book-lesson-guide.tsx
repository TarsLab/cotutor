/**
 * 数学课本里的单步跟学。孩子做完当前动作才翻帧，提前做完会先在图上看见结果，
 * 等老师说完再出现下一次指引。按住头像提问时沿用课本配音的暂停时钟。
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { ScratchContent, ScratchDemo } from './book-lesson-scratch.tsx';
import { explorePlan, mathLessonPlan } from '../../schema/book-activity.ts';
import { pageCues } from '../../schema/book-voice-cues.ts';
import { manualGuideTurn, nextGuideStart } from '../../schema/book-guide-roll.ts';
import { lessonHeading, lessonSubtitle } from './book-lesson-heading.ts';
import { lessonEntry } from './book-lesson-modules.ts';
import { GuideRoll } from './book-guide-roll.tsx';
import type { BookFollow } from '../../schema/book-explanation.ts';
import { stageFrames } from '../../schema/book-stage-play.ts';
import type { LessonFrame } from '../../schema/book-lesson-steps.ts';
import type { Reveal } from './book-square-grade.ts';
import type { SquareProgress } from '../../schema/book-squares.ts';
import type { GridVoice } from './book-grid-voice.ts';
import type { ToolFrame } from './book-tool-runtime.ts';
import { frameTool, InstrumentArt, useInstrument } from './book-instrument.tsx';
import { tapDuration, useGuideGesture } from './book-guide-gesture.ts';
import { BookView } from './book-view.tsx';
import { TouchCue } from './book-touch-cue.tsx';
import type { TryDraft } from './book-explore-material.tsx';
import type { WorkProps } from './book-explore-work.tsx';
import { moduleLoader } from './book-module.ts';
import { Waiting } from './book-lesson-waiting.tsx';
import { useBoards, SideNotes, Demo, frameData, viewport } from './book-lesson-notes.tsx';
import { matchesBoard, type GuideBoards } from './book-guide-boards.ts';
import './book-paper.css';
import './book-lesson-guide.css';
import './book-study-guide.css';

const useExploreGuide = moduleLoader(() => import('./book-explore-guide.tsx'));
// 整册排版探针同步挂载探究课，先等候与舞台相同的读题控件。
export const preloadExploreGuide = useExploreGuide.preload;
type ExplorePanel = typeof import('./book-explore-guide.tsx');

interface Props {
  zone: string; start: number; voice: GridVoice; script?: BookFollow;
  past?: number[];
  history?: GuideBoards;
  records?: WorkProps;
  // 家庭端传入整题的临时尝试。制稿台已点过「跟着学」，直接走跟学步骤并使用台上的逐句字幕。
  attempts?: Map<number, TryDraft>;
  peek?: string;
  onWrite?(): void;
  onReview(start?: number): void;
  onNext?(start: number): void;
  onChoose?(start: number): void;
  onProgress(progress: SquareProgress, reveal?: Reveal): void;
  onClose(): void;
}

function Picture({ frame, zone, start, paused, finished, count, complete, art, move, beat, onFailure }: {
  zone: string; start: number; beat: number; onFailure(): void;
  art: ToolFrame; move(fraction: number, finished: boolean): void;
  frame: LessonFrame; paused: boolean; finished: boolean; count(fraction: number): void; complete(): void;
}) {
  const action = !paused && !finished ? frame.action : undefined;
  const cue = frame.presentation?.gestures?.[beat];
  const area = cue?.area;
  const params = frameTool(frame)?.params;
  const tapMotionMs = params?.tapMotionMs;
  const { surface, preview, handlers } = useGuideGesture(action, area, count, complete, tapMotionMs);
  const plan = mathLessonPlan(zone);
  const part = plan?.parts[plan.starts.indexOf(start)];
  const trial = frame.demo && part?.sheet.scratch
    ? { label: part.sheet.scratch.label, content: <ScratchContent part={part} start={start}/> }
    : undefined;
  const done = finished || !!trial;
  useLayoutEffect(() => { move(done ? 1 : preview ?? -1, done); }, [done, move, preview]);
  if (frame.demo && frame.views?.demo) return <BookView id={frame.views.demo} slot="demo" start={start}
    data={frameData(frame)} paused={paused} onFailure={onFailure}/>;
  const layer = <InstrumentArt frame={art}/>;
  if (trial) return <ScratchDemo frame={frame} task={trial} paused={paused} art={layer}/>;
  const notes = frame.views?.notes;
  return <button type="button" className={'bk-page-art' + (notes ? ' bk-side' : '') + (action ? ' bk-page-action' : '')}
    disabled={!action} aria-label={frame.speech}
    onClick={e => { if (e.detail === 0 && action) complete(); }}
    {...handlers}>
    {!frame.presentation?.hideTitle && <span className="bk-lesson-title">{frame.title}</span>}
    <svg viewBox={viewport(frame)} aria-hidden="true" textAnchor="middle">
      {layer}
      {action && preview === null && <TouchCue ring={tapDuration(tapMotionMs) > 0} clearText={!area && !params?.manualNext}
        {...(cue?.rise && action.gesture !== 'tap'
        ? { ...action, rise: cue.rise } : action)}/>}
    </svg>
    {action && action.gesture !== 'tap' && <span ref={surface} className="bk-roll-origin" data-area={!!area || undefined}/>}
    {notes ? <SideNotes frame={frame} start={start}/> : <>
      <span className="bk-lesson-caption">{frame.caption}</span>
      <span className="bk-lesson-answer" aria-label={frame.demo ? '老师示范' : undefined}>
        {frame.demo && <Demo lines={frame.demo}/>}
      </span>
    </>}
  </button>;
}

// 每个入口按小问键重新挂载。只有选择跟学后才计算教具、预取声音和恢复上一问的板书。
export function LessonGuide(props: Props) {
  const [from, begin] = useState<number>();
  const [draft, setDraft] = useState<TryDraft>(() => props.attempts?.get(props.start) ?? {});
  const change = (next: TryDraft) => {
    props.attempts?.set(props.start, next);
    setDraft(next);
  };
  const explore = explorePlan(props.zone);
  const panel = useExploreGuide(!!explore);
  if (explore && !panel) return <Waiting failed={panel === null} onClose={props.onClose}/>;
  const plan = props.attempts && explore;
  if (plan && panel && from === undefined) {
    const stage = lessonEntry(props.zone, props.start, props.script)?.stage;
    return <panel.ExploreStart {...props} plan={plan} draft={draft} change={change}
      trial={stage?.views?.trial} promptRows={stage?.presentation?.promptRows} onGuide={begin}/>;
  }
  // 只记画面位置，不记手指划了一半的动作。看过示范后再进，从本问起点重做。
  function bookmark(resume: number) {
    if ((draft.resume ?? 0) !== resume) change({ ...draft, resume });
  }
  return <Guided {...props} panel={panel ?? undefined} from={from ?? 0} bookmark={plan ? bookmark : undefined}
    onPrompt={plan ? () => begin(undefined) : undefined}/>;
}

function Guided({ panel, zone, start, voice, script, records, onProgress, onClose, onNext, onChoose, past, history, onReview, onPrompt, onWrite, from, bookmark }:
  Props & { panel?: ExplorePanel; from: number; onPrompt?(): void; bookmark?(resume: number): void }) {
  const read = useMemo(() => (at: number) => {
    const entry = lessonEntry(zone, at, script);
    return entry ? stageFrames(entry) : [];
  }, [zone, script]);
  const frames = useMemo(() => read(start), [read, start]);
  const stage = lessonEntry(zone, start, script)?.stage;
  const boards = useMemo(() => (past ?? []).flatMap(at => {
    const frames = read(at), last = frames.at(-1);
    return last ? [{ start: at, last, beat: frames.length - 1 }] : [];
  }), [read, past]);
  const initial = frames[from]?.action ? from : 0;
  const [index, setIndex] = useState(initial);
  const [acted, setActed] = useState(-1);
  const [spoken, setSpoken] = useState(-1);
  const [silent, setSilent] = useState(-1);
  const [counted, setCounted] = useState(-1);
  const tally = useRef({ index: -1, n: 0 });
  const paused = useSyncExternalStore(voice.subscribe, voice.isPaused);
  const [writing, setWriting] = useState(false);
  useLayoutEffect(() => {
    if (!writing) return;
    voice.pause(true, 'notebook');
    return () => voice.pause(false, 'notebook');
  }, [voice, writing]);
  const frame = frames[index];
  const spec = frameTool(frame);
  const { frame: art, position, move, completed } = useInstrument(spec, 'guide', start, index, frame?.step, frame?.picture, undefined, frame?.demo);
  const saved = useMemo<GuideBoards>(() => history ?? new Map(), [history, read]);
  const roll = useBoards(boards, saved, !!art);
  const waiting = !art;
  const failed = !spec || art === null;
  const callbacks = useRef({ onProgress, onClose, bookmark });
  callbacks.current = { onProgress, onClose, bookmark };
  useEffect(() => {
    // 数数片段也占录音位置，重复的词只占一次。续做时按原句定位，不能把画面序号当录音序号。
    const cue = initial ? pageCues(zone, start, script).indexOf(frames[initial].speech) : 0;
    voice.prepare(zone, start, Math.max(0, cue), script);
    return () => voice.stop();
  }, [zone, start, voice, script, initial, frames]);
  useLayoutEffect(() => {
    if (!frame || failed) callbacks.current.onClose();
    else if (!waiting) {
      callbacks.current.bookmark?.(frame.action ? index : 0);
      // 进度按讲稿顺序记。两个节拍可以停在同一幅图上，揭晓位置和帮助记录各取当拍。
      const reveal = () => stage?.beats[index].revealed;
      callbacks.current.onProgress({ phase: frame.phase, step: index }, reveal);
    }
  }, [frame, index, stage, waiting, failed]);
  useEffect(() => {
    if (!frame || waiting) return;
    let stopped = false, cancel: () => void;
    const hold = new Promise<void>(resolve => { cancel = voice.after(frame.ms, resolve); });
    void Promise.all([voice.speak(frame.speech, () => { if (!stopped) setSilent(index); }), hold]).then(() => {
      if (!stopped) setSpoken(index);
    });
    return () => { stopped = true; cancel(); };
  }, [voice, frame, index, waiting]);
  useLayoutEffect(() => {
    if (!paused && spoken === index && frame && !frame.demo && (!frame.action || acted === index && completed)
      && (!frame.counts || counted === index)) setIndex(index + 1);
  }, [frame, index, spoken, acted, counted, paused, completed]);
  if (!frame) return null;
  const stop = (e: React.SyntheticEvent) => e.stopPropagation();
  const ready = frame.demo && spoken === index;
  const next = nextGuideStart(zone, start);
  const advance = next !== undefined && onNext ? () => {
    if (art && index === frames.length - 1 && matchesBoard(frame, index, position)) saved.set(start, { main: art });
    onNext(next);
  } : undefined;
  const explore = explorePlan(zone);
  // 探究题讲完只停在当前小问。手动换问后先读题，不自动进入下一段示范。
  const part = explore?.starts.indexOf(start) ?? -1;
  const work = explore?.parts[part]?.work;
  const manual = !!explore || manualGuideTurn(script);
  const lesson = mathLessonPlan(zone);
  const listen = lesson?.parts[lesson.starts.indexOf(start)]?.sheet.listen;
  const subtitle = !onPrompt && !listen && !paused && silent === index ? lessonSubtitle(frame) : undefined;
  const cumulative = !!frame.views?.overview;
  // 窄屏教具最窄约 224px。800 格中的最后 60 格已接近滚动条，同一问的图须从头到尾保持同一比例。
  const nearScroll = !!boards.length && frames.some(f => f.action && f.action.from[0] > 740);
  const last = boards.at(-1)?.last;
  const overview = last && (frame.demo && !frame.presentation?.keepOverview ? frame : last);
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
  // 线索只供观察和讨论。也可以用按钮翻卡，和手势共用同一次停顿，不抢掉正在说的那句。
  const stepButton = frame.presentation?.stepButton;
  function complete() {
    if (voice.isPaused()) return;
    count(1);
    setActed(index);
  }
  return <section data-roll data-cumulative={cumulative || undefined} className="bk-page-guide bk-lesson-guide bk-answer-paper" aria-label="跟老师做"
    data-near-scroll={nearScroll || undefined} data-green-line={frame.presentation?.accentLine} data-zone={zone} data-start={start} data-demo={frame.demo ? ready ? 'ready' : 'show' : undefined}
    data-demo-lines={frames.at(-1)?.demo?.length}
    data-answer-layout={frame.presentation?.answerLayout ?? (frame.instrument ? undefined : 'stack')}
    data-roll-layout={frame.presentation?.rollLayout} data-cover-previous={frame.presentation?.coverPrevious}
    data-phase={frame.phase} data-step={frame.step} data-paused={paused}
    onPointerDownCapture={() => voice.unlock()} onTouchEndCapture={() => voice.unlock()}
    onPointerDown={stop} onPointerMove={stop} onPointerUp={stop} onPointerCancel={stop} onWheel={stop}>
    <div className="bk-roll-heading">
      {explore ? <span className="bk-guide-method">{lessonHeading(zone)}</span>
        : frame.presentation?.titleInHeading ? frame.title : lessonHeading(zone)}
      {panel && explore && onChoose && explore.starts.length > 1 &&
        <panel.ExploreChoice plan={explore} start={start} paused={paused} choose={onChoose}/>}
      {onPrompt && <button type="button" className="bk-try-back" disabled={paused} onClick={onPrompt}>看题目</button>}
      {onWrite && <button type="button" className="bk-try-write" disabled={paused} onClick={onWrite}>我来写</button>}
      {panel && work && records && <button type="button" className="bk-work-open" disabled={paused}
        onClick={() => setWriting(true)}>{panel.workLabel(work)}</button>}
      {manual && ready && advance && <button type="button" className="bk-explore-next"
        disabled={paused} onClick={advance}>下一问</button>}
    </div>
    {roll.replay}
    <GuideRoll current={start} voice={voice} past={roll.past} onReview={onReview}
      overview={overview && frame.views?.overview && <BookView id={frame.views.overview} slot="overview"
        start={start} data={overview.picture} paused/>}
      ready={!!ready && !(manual && advance)} onNext={manual ? undefined : advance}>
      {waiting ? <div role="status" className="bk-page-art">正在打开…</div> :
        <Picture zone={zone} start={start} beat={index} onFailure={onClose} key={index} frame={frame} art={art} move={move} paused={paused} finished={acted === index} count={count} complete={complete}/>}
    </GuideRoll>
    {subtitle && <div className="bk-guide-caption" role="status">{subtitle}</div>}
    {onPrompt && <div className="bk-explore-speech">
      <small aria-label={'第' + (index + 1) + '步，共' + frames.length + '步'}>{index + 1} / {frames.length}</small>
      <span key={index} aria-label={frame.demo ? '老师的讲法' : undefined}>{frame.speech}</span>
      {stepButton && frame.action && <button type="button" key={'step' + index} disabled={paused || acted === index}
        onClick={complete}>{frames[index + 1]?.demo ? '看示范' : '下一步'}</button>}
    </div>}
    <button type="button" className="bk-page-exit bk-page-close bk-square-exit" onClick={onClose}>收起</button>
    {panel && writing && work && records && explore && <panel.ExploreWork {...records} page={explore.page} zone={zone}
      part={part} work={work} close={() => setWriting(false)}/>}
  </section>;
}
