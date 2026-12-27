/**
 * 探究题先呈现本小问和可用的作答方式。触点名、教具和上一问的板书都可能带答案，
 * 放在明确选择跟学之后。个人作品可直接打开，不用先拖完示范里的卡片。
 */
import { useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { ExplorePlan } from '../../schema/book-activity.ts';
import type { ExplorePart } from '../../schema/book-explore-source.ts';
import { nextGuideStart } from '../../schema/book-guide-roll.ts';
import { decodeOral, type SquareProgress } from '../../schema/book-squares.ts';
import { workCells } from '../../schema/book-explore-work.ts';
import { ProgramPicture } from './book-program-player.tsx';
import type { GridVoice } from './book-grid-voice.ts';
import { ExploreWork, type WorkProps } from './book-explore-work.tsx';
import { TryMaterial, type TryProps } from './book-explore-material.tsx';
import { LargerPicture, ScratchSheet } from './book-explore-scratch.tsx';
import { PaperCrop } from './lesson-paper-tools.tsx';
import './book-explore-start.css';

export function workLabel(work: NonNullable<ExplorePart['work']>) {
  return work.project?.title ?? (work.program?.bundle ? work.program.label : work.play === 'cards' ? '一起翻卡'
    : work.play ? '一起转盘' : work.seconds ? '去计时' : work.paint ? '涂一涂' : work.background ? '在图上画' : '我的记录');
}

// 触点名可含解法或得数，选问菜单只用本题内的顺序。
export function ExploreChoice({ plan, start, paused, choose }: {
  plan: ExplorePlan; start: number; paused: boolean; choose(start: number): void;
}) {
  return <select className="bk-explore-choose" aria-label="选小问" disabled={paused} value={start}
    onChange={e => choose(Number(e.currentTarget.value))}>
    {plan.starts.map((at, i) => <option key={at} value={at}>第 {i + 1} 问 / 共 {plan.starts.length} 问</option>)}
  </select>;
}

interface Props extends Omit<TryProps, 'paused'> {
  zone: string; start: number; voice: GridVoice; records?: WorkProps; plan: ExplorePlan; peek?: string;
  onProgress(progress: SquareProgress): void;
  onClose(): void; onGuide(from: number): void; onWrite?(): void; onChoose?(start: number): void;
}

export function ExploreStart({ zone, start, voice, plan, records, peek, onProgress, onChoose, onWrite, onClose, onGuide, draft, change }: Props) {
  const part = plan.starts.indexOf(start);
  const item = plan.parts[part];
  const { prompt, crop, work, lines } = item;
  // 只呈现题面本有的缺数算式或数列。解应用题时不能从答卷补一条解法到题面。
  const blanks = lines && lines.every(s => /^[\d\s_＋＝－、×÷＜＞…-]+$/u.test(s)) && lines.some(s => /\d/.test(s));
  const vertical = lines?.length === 3 && lines[2].startsWith('＝');
  // 教材里已经有补格竖式时，不再把同一道竖式叠印第二遍。形状各异的空格也不能全换成方框。
  const showLines = blanks && !(crop && records?.image?.crop && (vertical || prompt.includes('□')));
  const next = nextGuideStart(zone, start);
  const [sheet, open] = useState<'work' | 'picture' | 'scratch'>();
  const scratch = !plan.flowers && !work;
  const close = () => open(undefined);
  const [hint, setHint] = useState(false);
  const paused = useSyncExternalStore(voice.subscribe, voice.isPaused);
  const report = useRef(onProgress);
  report.current = onProgress;
  useLayoutEffect(() => {
    report.current({ phase: hint ? 'peek' : 'prompt' });
    return () => voice.stop();
  }, [hint, voice]);
  useLayoutEffect(() => {
    if (!hint || !peek) return;
    void voice.peek(zone, start, peek);
  }, [voice, zone, start, hint, peek]);
  const stop = (e: React.SyntheticEvent) => e.stopPropagation();
  const choose = onChoose && plan.starts.length > 1;
  const image = records?.image;
  const picture = crop && image?.crop && <PaperCrop {...image} label={crop[0]} box={[crop[1], crop[2], crop[3], crop[4]]}/>;
  const play = !picture && work?.program?.bundle && records && workCells(plan.page, zone, part, work)[0]?.play;
  const question = <>
    <p className="bk-try-prompt">{prompt}</p>
    {showLines && <div className="bk-try-lines" data-vertical={vertical || undefined}>
      {lines.map((line, i) => <span key={i}>{(vertical && i === 2 ? line.slice(1) : line).replaceAll('_', '□')}</span>)}
    </div>}
  </>;
  return <section className="bk-page-guide bk-lesson-guide bk-answer-paper bk-explore-start" data-roll
    aria-label="自己试一试" data-zone={zone} data-start={start} data-model="explore" data-phase={hint ? 'peek' : 'prompt'}
    onPointerDownCapture={() => voice.unlock()} onTouchEndCapture={() => voice.unlock()}
    onPointerDown={stop} onPointerMove={stop} onPointerUp={stop} onPointerCancel={stop} onWheel={stop}>
    <div className="bk-roll-heading">
      <span>{/^\d+$/.test(plan.badge) ? '第 ' + plan.badge + ' 题' : plan.badge}</span>
      {choose && <ExploreChoice plan={plan} start={start} paused={paused} choose={onChoose}/>}
      {choose && next !== undefined && <button type="button" className="bk-explore-skip" disabled={paused}
        onClick={() => onChoose(next)}>下一问 <span aria-hidden="true">›</span></button>}
    </div>
    <div className="bk-try-body">
      <div className="bk-try-content">
        <div className="bk-try-question">
          {picture && <button type="button" className="bk-try-enlarge" aria-label="放大题图" disabled={paused}
            onClick={() => open('picture')}>
            {picture}
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
              <circle cx="10" cy="10" r="6"/><path d="m15 15 5 5M7 10h6m-3-3v6"/>
            </svg>
          </button>}
          {play && work?.program?.bundle && !sheet && <ProgramPicture bundle={work.program.bundle}
            saved={decodeOral(records?.ink?.[play])} label={work.program.label} paused={paused} open={() => open('work')}/>}
          {question}
        </div>
        <TryMaterial part={item} draft={draft} change={next => change({ ...next, scratch: draft.scratch, resume: draft.resume })}
          paused={paused || !!sheet}/>
      </div>
    </div>
    <div className="bk-try-bottom">
      {hint && <div className="bk-try-hint" role="status">
        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
          <path d="M9 17c0-3-4-4-4-8a7 7 0 0 1 14 0c0 4-4 5-4 8ZM10 21h4M12 17v-5L9 9m3 3 3-3"/>
        </svg>
        <span>{peek}</span>
      </div>}
      <div className="bk-try-actions">
        {(scratch || work && records || onWrite) && <div className="bk-try-tools">
          {scratch && <button type="button" className="bk-try-scratch" disabled={paused}
            onClick={() => open('scratch')}>打草稿</button>}
          {work && records && <button type="button" className="bk-work-open" disabled={paused}
            onClick={() => { voice.stop(); open('work'); }}>{workLabel(work)}</button>}
          {onWrite && <button type="button" className="bk-try-write" disabled={paused} onClick={onWrite}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true">
              <path d="m3 21 5-1L21 7l-4-4L4 16zM14 6l4 4M4 16l4 4"/>
            </svg>我来写</button>}
        </div>}
        <div className="bk-try-help">
          {peek && <button type="button" aria-expanded={hint} disabled={paused} onClick={() => setHint(!hint)}>
            {hint ? '收起提示' : '给点提示'}
          </button>}
          {draft.resume ? <button type="button" className="bk-try-restart" disabled={paused}
            onClick={() => onGuide(0)}>从头做</button> : null}
          <button type="button" className="bk-try-guide" disabled={paused}
            onClick={() => onGuide(draft.resume ?? 0)}>{draft.resume ? '接着做' : '跟老师做'}</button>
        </div>
      </div>
    </div>
    <button type="button" className="bk-page-exit bk-page-close bk-square-exit" onClick={onClose}>收起</button>
    {sheet === 'scratch' && <ScratchSheet picture={picture} question={question} close={close}
      draft={draft.scratch} change={scratch => change({ ...draft, scratch })}/>}
    {sheet === 'picture' && <LargerPicture picture={picture} question={question} close={close}/>}
    {sheet === 'work' && work && records && <ExploreWork {...records} page={plan.page} zone={zone}
      part={part} work={work} close={close}/>}
  </section>;
}
