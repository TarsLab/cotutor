/**
 * 数学课本里的单步跟学。孩子做完当前动作才翻帧，提前做完会先在图上看见结果，
 * 等老师说完再出现下一次指引。按住头像提问时沿用课本配音的暂停时钟。
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { explorePlan } from '../../schema/book-activity.ts';
import { pageCues } from '../../schema/book-voice-cues.ts';
import { nextGuideStart } from '../../schema/book-guide-roll.ts';
import { lessonHeading } from './book-lesson-heading.ts';
import { lessonEntry, useScratch } from './book-math-modules.ts';
import { GuideRoll } from './book-guide-roll.tsx';
import type { BookFollow } from '../../schema/book-explanation.ts';
import { stageFrames } from '../../schema/book-stage-play.ts';
import { weekY } from '../../schema/book-lesson-geometry.ts';
import type { LessonFrame } from '../../schema/book-lesson-steps.ts';
import type { Reveal } from './book-square-grade.ts';
import type { SquareProgress } from '../../schema/book-squares.ts';
import type { GridVoice } from './book-grid-voice.ts';
import { MultiplesIllustration } from './book-multiples-picture.tsx';
import type { ToolFrame } from './book-tool-runtime.ts';
import { frameTool, InstrumentArt, useInstrument } from './book-instrument.tsx';
import { LegacyIllustration } from './book-legacy-illustration.tsx';
import { useGuideGesture } from './book-guide-gesture.ts';
import { trackArea, trackRise } from './book-track-picture.tsx';
import { TouchCue } from './book-touch-cue.tsx';
import type { TryDraft } from './book-explore-material.tsx';
import { ExploreChoice, ExploreStart, workLabel } from './book-explore-start.tsx';
import { ExploreWork, type WorkProps } from './book-explore-work.tsx';
import { RankPlay } from './book-explore-rank.tsx';
import { AbacusPlay, ClockPlay } from './book-explore-instrument.tsx';
import { AxisPlay } from './book-explore-axis.tsx';
import { ColumnPlay } from './book-explore-column.tsx';
import { PlacePlay } from './book-explore-place.tsx';
import { StudyTable } from './book-study-guide.tsx';
import type { StudyMaterial } from '../../schema/book-study-source.ts';
import { quotient } from '../../schema/book-lesson-story.ts';
import { Blackboard, ChessNotes, Demo, separateTitle } from './book-lesson-notes.tsx';
import './book-page-guide.css';
import './book-paper.css';
import './book-lesson-guide.css';
import './book-study-guide.css';

interface Props {
  zone: string; start: number; voice: GridVoice; script?: BookFollow;
  past?: number[];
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

// 数轴和日历有清晰的行界，整行都能接手。其他图形按当前箭头自动生成区域。
function lessonArea({ picture, action, phase }: LessonFrame) {
  if (!action || action.gesture === 'tap') return;
  if (picture.kind === 'tracks') return trackArea(action);
  const y = action.from[1];
  if (picture.kind === 'multiples' && phase === 'jump') {
    return { left: 0, right: 800, top: y - trackRise - 24, bottom: y + 67 };
  }
  if (picture.kind === 'week') {
    const half = (weekY(1) - weekY(0)) / 2;
    return { left: action.from[0] - 38, right: action.to[0] + 38, top: y - half, bottom: y + half };
  }
}

// 开场读题稿里的示范。孩子自行选格后再按所选格求商，回看时不改动前面的示范。
function GuessTable({ frame, paused, material }: { material: StudyMaterial['hideCell']; frame: LessonFrame; paused: boolean }) {
  const [choice, setChoice] = useState<{ selected: [number, number]; covered: boolean }>();
  const game = choice ?? { selected: material.cell, covered: false };
  const [r, c] = game.selected;
  const choose = (row: number, col: number) => setChoice({ selected: [row, col], covered: !game.covered || r !== row || c !== col });
  return <div className="bk-page-art">
    <span className="bk-lesson-title">{frame.title}</span>
    <svg viewBox="0 0 800 340" textAnchor="middle" aria-label="猜算式">
      <StudyTable material={material} index={1} step={frame.step} fraction={-1} demo game={{ ...game, choose: paused ? undefined : choose }}/>
    </svg>
    <span className="bk-lesson-caption">{game.covered ? '看行找商，看列找除数' : frame.caption}</span>
    <span className="bk-lesson-answer" aria-label="老师示范">
      {!game.covered && frame.demo && <Demo lines={choice ? [quotient(r * c, c)] : frame.demo}/>}
    </span>
  </div>;
}

function Picture({ frame, paused, finished, count, complete, art, move }: {
  art?: ToolFrame; move(fraction: number, finished: boolean): void;
  frame: LessonFrame; paused: boolean; finished: boolean; count(fraction: number): void; complete(): void;
}) {
  const action = !paused && !finished ? frame.action : undefined;
  const area = useMemo(() => lessonArea(frame), [frame]);
  const { surface, preview, handlers } = useGuideGesture(action, area, count, complete);
  const scratch = useScratch(frame);
  const trial = scratch?.scratchTask(frame);
  const done = finished || !!trial;
  useLayoutEffect(() => { move(done ? 1 : preview ?? -1, done); }, [done, move, preview]);
  if (frame.demo && frame.picture.kind === 'explore') {
    const { tool } = frame.picture, props = { title: frame.title, demo: frame.demo, paused };
    if (tool.kind === 'rank' && tool.mode !== 'compare') return <RankPlay tool={tool} {...props}/>;
    if (tool.kind === 'abacus') return <AbacusPlay tool={tool} {...props}/>;
    if (tool.kind === 'axis') return <AxisPlay tool={tool} {...props}/>;
    if (tool.kind === 'column' && !tool.unit) return <ColumnPlay tool={tool} {...props}/>;
    if (tool.kind === 'place') return <PlacePlay tool={tool} {...props}/>;
    if (tool.kind === 'clock') return <ClockPlay tool={tool} {...props}/>;
  }
  if (frame.picture.kind === 'study' && frame.picture.task === 'hideCell' && frame.picture.index === 1 && frame.demo) {
    return <GuessTable material={frame.picture.material} frame={frame} paused={paused}/>;
  }
  const layer = art ? <InstrumentArt frame={art} fraction={done ? 1 : preview ?? 0}/>
    : <LegacyIllustration frame={frame} finished={done} preview={preview}/>;
  if (scratch && trial) return <scratch.ScratchDemo frame={frame} task={trial} paused={paused} art={layer}/>;
  const chess = frame.picture.kind === 'reasoning' && frame.picture.task === 'patterns';
  return <button type="button" className={'bk-page-art' + (chess ? ' bk-chess' : '') + (action ? ' bk-page-action' : '')}
    disabled={!action} aria-label={frame.speech}
    onClick={e => { if (e.detail === 0 && action) complete(); }}
    {...handlers}>
    {separateTitle(frame) && <span className="bk-lesson-title">{frame.title}</span>}
    <svg viewBox={chess ? '28 0 368 340' : '0 0 800 340'} aria-hidden="true" textAnchor="middle">
      {layer}
      {action && preview === null && <TouchCue {...(frame.phase === 'jump' && action.gesture !== 'tap'
        ? { ...action, rise: trackRise } : action)}/>}
    </svg>
    {action && action.gesture !== 'tap' && <span ref={surface} className="bk-roll-origin" data-area={!!area || undefined}/>}
    {chess ? <ChessNotes frame={frame}/> : <>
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
  const plan = props.attempts && explorePlan(props.zone);
  if (plan && from === undefined) return <ExploreStart {...props} plan={plan} draft={draft} change={change} onGuide={begin}/>;
  // 只记画面位置，不记手指划了一半的动作。看过示范后再进，从本问起点重做。
  function bookmark(resume: number) {
    if ((draft.resume ?? 0) !== resume) change({ ...draft, resume });
  }
  return <Guided {...props} from={from ?? 0} bookmark={plan ? bookmark : undefined}
    onPrompt={plan ? () => begin(undefined) : undefined}/>;
}

function Guided({ zone, start, voice, script, records, onProgress, onClose, onNext, onChoose, past, onReview, onPrompt, onWrite, from, bookmark }:
  Props & { from: number; onPrompt?(): void; bookmark?(resume: number): void }) {
  const read = useMemo(() => (at: number) => {
    const entry = lessonEntry(zone, at, script);
    return entry ? stageFrames(entry, script?.drawings) : [];
  }, [zone, script]);
  const frames = useMemo(() => read(start), [read, start]);
  const stage = lessonEntry(zone, start, script)?.stage;
  const boards = useMemo(() => (past ?? []).flatMap(at => {
    const frames = read(at), last = frames.at(-1);
    return last ? [{ start: at, last, content: <Blackboard frame={last} start={at} beat={frames.length - 1}/> }] : [];
  }), [read, past]);
  const initial = frames[from]?.action ? from : 0;
  const [index, setIndex] = useState(initial);
  const [acted, setActed] = useState(-1);
  const [spoken, setSpoken] = useState(-1);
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
  const { frame: art, move, completed } = useInstrument(spec, 'guide', start, index, frame?.step, frame?.picture, undefined, frame?.demo);
  const waiting = !!spec && !art, failed = art === null;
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
    void Promise.all([voice.speak(frame.speech), hold]).then(() => {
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
  const explore = explorePlan(zone);
  // 九九口诀后面是观察规律，回看时仍用刚才讲完的九朵梅花。
  const { picture } = frame;
  // 探究题讲完只停在当前小问。手动换问后先读题，不自动进入下一段示范。
  const part = explore?.starts.indexOf(start) ?? -1;
  const work = explore?.parts[part]?.work;
  const manual = !!explore;
  const greenLine = picture.kind === 'array' && picture.item === 'square' ? (picture.rows > picture.cols ? 2 : 3)
    : picture.kind === 'baskets' ? 3 : undefined;
  const cumulative = picture.kind === 'multiples' && picture.motif !== 'recall';
  // 窄屏教具最窄约 224px。800 格中的最后 60 格已接近滚动条，同一问的图须从头到尾保持同一比例。
  const nearScroll = picture.kind === 'mathLesson' && !!boards.length && frames.some(f => f.action && f.action.from[0] > 740);
  const last = boards.at(-1)?.last;
  const overview = cumulative && last && (frame.demo && !picture.pattern ? frame : last);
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
  const cards = picture.kind === 'explore' && picture.tool.kind === 'clues';
  function complete() {
    if (voice.isPaused()) return;
    count(1);
    setActed(index);
  }
  return <section data-roll data-cumulative={cumulative || undefined} className="bk-page-guide bk-lesson-guide bk-answer-paper" aria-label="跟老师做"
    data-near-scroll={nearScroll || undefined} data-green-line={greenLine} data-zone={zone} data-start={start} data-demo={frame.demo ? ready ? 'ready' : 'show' : undefined}
    data-demo-lines={frames.at(-1)?.demo?.length} data-model={picture.kind}
    data-task={'task' in picture ? picture.task : picture.kind === 'timesLesson' ? picture.display : undefined}
    data-phase={frame.phase} data-step={frame.step} data-paused={paused}
    onPointerDownCapture={() => voice.unlock()} onTouchEndCapture={() => voice.unlock()}
    onPointerDown={stop} onPointerMove={stop} onPointerUp={stop} onPointerCancel={stop} onWheel={stop}>
    <div className="bk-roll-heading">
      {explore ? <span className="bk-guide-method">{lessonHeading(zone)}</span>
        : picture.kind === 'multiples' && picture.motif === 'petals' ? frame.title : lessonHeading(zone)}
      {explore && onChoose && explore.starts.length > 1 &&
        <ExploreChoice plan={explore} start={start} paused={paused} choose={onChoose}/>}
      {onPrompt && <button type="button" className="bk-try-back" disabled={paused} onClick={onPrompt}>看题目</button>}
      {onWrite && <button type="button" className="bk-try-write" disabled={paused} onClick={onWrite}>我来写</button>}
      {work && records && <button type="button" className="bk-work-open" disabled={paused}
        onClick={() => setWriting(true)}>{workLabel(work)}</button>}
      {manual && ready && next !== undefined && onNext && <button type="button" className="bk-explore-next"
        disabled={paused} onClick={() => onNext(next)}>下一问</button>}
    </div>
    <GuideRoll current={start} voice={voice} past={boards} onReview={onReview}
      overview={overview && overview.picture.kind === 'multiples' &&
        <svg viewBox="0 0 800 244" textAnchor="middle" aria-label={overview.picture.motif === 'tangram' ? '已讲过的拼图和表格' : '已讲过的花朵和数轴'}>
          <MultiplesIllustration picture={overview.picture} step={overview.step} fraction={1} overview/>
        </svg>}
      ready={!!ready} onNext={!manual && next !== undefined && onNext ? () => onNext(next) : undefined}>
      {waiting ? <div role="status" className="bk-page-art">正在打开…</div> :
        <Picture key={index} frame={frame} art={art ?? undefined} move={move} paused={paused} finished={acted === index} count={count} complete={complete}/>}
    </GuideRoll>
    {onPrompt && picture.kind === 'explore' && <div className="bk-explore-speech">
      <small aria-label={'第' + (index + 1) + '步，共' + frames.length + '步'}>{index + 1} / {frames.length}</small>
      <span key={index} aria-label={frame.demo ? '老师的讲法' : undefined}>{frame.speech}</span>
      {cards && frame.action && <button type="button" key={'step' + index} disabled={paused || acted === index}
        onClick={complete}>{frames[index + 1]?.demo ? '看示范' : '下一步'}</button>}
    </div>}
    <button type="button" className="bk-page-exit bk-page-close bk-square-exit" onClick={onClose}>收起</button>
    {writing && work && records && explore && <ExploreWork {...records} page={explore.page} zone={zone}
      part={part} work={work} close={() => setWriting(false)}/>}
  </section>;
}
