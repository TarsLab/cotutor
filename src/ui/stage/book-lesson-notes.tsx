/**
 * 跟学时的示范和留在上方的板书。只从已讲完的末帧还原图、算式和答句，
 * 不挂载旧组的手势、配音或计时器。随书讲义重绘时不重放手势。
 */
import { useLayoutEffect, useMemo, useState } from 'react';
import type { LessonFrame } from '../../schema/book-lesson-steps.ts';
import { frameTool, InstrumentArt, useInstrument } from './book-instrument.tsx';
import { matchesBoard, missingBoards, type BoardArt, type GuideBoards } from './book-guide-boards.ts';
import { TeachingTree } from './book-teaching-tree.tsx';
import type { ToolFrame } from './book-tool-runtime.ts';
import { BookView } from './book-view.tsx';
import { demoInk } from '../../schema/book-formula-ink.ts';

// 数字和算式按笔顺写在印好的答句中，收起即消失。各行共用同一个落笔时钟。
export function Demo({ lines }: { lines: string[] }) {
  const parts = lines.map(line => line.split(/([0-9÷×+=−/:.-]+(?: [0-9÷×+=−/:.-]+)*)/).map(text => ({ text, mark: demoInk(text) })));
  const count = parts.flat().reduce((n, { mark }) => n + (mark?.ink.length ?? 0), 0);
  let pen = 0;
  return <>{parts.map((line, i) => <span key={i}>
    {line.map(({ text, mark }, j) => mark ? <svg key={j} role="img" aria-label={text} data-fraction={text.includes('/') || undefined}
      viewBox={'0 0 ' + mark.width + ' ' + mark.height} fill="none" stroke="currentColor"
      strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      <title>{text}</title>
      {mark.ink.map((stroke, k) => <path key={k} pathLength="1" d={'M' + stroke.join(' L')}
        style={{ animationDelay: 120 + 1200 * pen++ / count + 'ms' }}/>)}
    </svg> : text)}
  </span>)}</>;
}

export function frameData({ picture, title, caption, demo, step }: LessonFrame) {
  return { ...picture, title, caption, demo, step };
}

export function viewport({ presentation }: LessonFrame) {
  const box = presentation?.viewport;
  return box ? [box.left, box.top, box.right - box.left, box.bottom - box.top].join(' ') : '0 0 800 340';
}

export function SideNotes({ frame, start }: { frame: LessonFrame; start: number }) {
  return frame.views?.notes && <BookView id={frame.views.notes} slot="notes" start={start} data={frameData(frame)} paused/>;
}

type Board = { start: number; last: LessonFrame; beat: number };
type Finish = (art?: ToolFrame) => void;

function Replay({ board: { start, beat, last }, finish }: { board: Board; finish: Finish }) {
  const spec = frameTool(last);
  const { frame, move, position } = useInstrument(spec, 'guide', start, beat, last.step, last.picture, undefined, last.demo);
  useLayoutEffect(() => {
    const done = !!last.views?.notes;
    move(done ? 1 : -1, done);
  }, [last, move]);
  useLayoutEffect(() => {
    if (!spec || frame === null) finish();
    else if (frame && matchesBoard(last, beat, position)) finish(frame);
  }, [frame, spec, last, beat, position, finish]);
  return null;
}

// 先让当前问出图。缺图时只挂载一份补绘，拿到结果或失败就卸载，不能让一张坏图挡住后面的板书。
export function useBoards(boards: Board[], history: GuideBoards, opened: boolean) {
  const jobs = useMemo(() => missingBoards(boards, history), [boards, history]);
  const [progress, set] = useState<{ jobs: typeof jobs; index: number }>();
  const index = progress?.jobs === jobs ? progress.index : -1;
  useLayoutEffect(() => {
    if (jobs.length && opened && index < 0) set({ jobs, index: 0 });
  }, [jobs, opened, index]);
  const job = jobs[index];
  const past = useMemo(() => boards.map(({ start, last }) => ({
    start, content: <Blackboard frame={last} art={history.get(start)}/>,
  })), [boards, history, index]);
  if (!job) return { past };
  const { start, slot } = job;
  const board = boards.find(b => b.start === start)!;
  const finish: Finish = art => {
    if (art) history.set(start, { ...history.get(start), [slot]: art });
    set({ jobs, index: index + 1 });
  };
  const replay = slot === 'main' ? <Replay key={start} board={board} finish={finish}/>
    : <BookView key={slot + start} id={board.last.views![slot]!} slot={slot} start={start}
      data={frameData(board.last)} paused onStatic={finish} onFailure={() => finish()}/>;
  return { past, replay };
}

function Blackboard({ frame, art }: { frame: LessonFrame; art?: BoardArt }) {
  const { demo, views } = frame;
  if (!demo) return null;
  if (views?.board) return art?.board && <TeachingTree frame={art.board} disabled/>;
  const layer = art?.main && <InstrumentArt frame={art.main} spec={frameTool(frame)}/>;
  if (views?.notes) {
    return <div className="bk-page-art bk-side">
      <svg viewBox={viewport(frame)} aria-hidden="true" textAnchor="middle">
        {layer}
      </svg>
      {art?.notes && <TeachingTree frame={art.notes} disabled/>}
    </div>;
  }
  return <div className="bk-roll-row">
    <svg viewBox="0 0 800 340" aria-hidden="true" textAnchor="middle">
      {layer}
    </svg>
    <div className="bk-roll-notes">
      {!frame.presentation?.hideBoardCaption && <span>{frame.caption}</span>}
      <span className="bk-lesson-answer"><Demo lines={demo}/></span>
    </div>
  </div>;
}
