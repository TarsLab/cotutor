/**
 * 跟学时的示范和留在上方的板书。只从已讲完的末帧还原图、算式和答句，
 * 不挂载旧组的手势、配音或计时器。随书讲义重绘时不重放手势。
 */
import type { LessonFrame } from '../../schema/book-lesson-steps.ts';
import { frameTool, InstrumentHost } from './book-instrument.tsx';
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

export function Blackboard({ frame, start, beat }: { frame: LessonFrame; start: number; beat: number }) {
  const { picture, demo, views } = frame;
  if (!demo) return null;
  if (views?.board) return <BookView id={views.board} slot="board" start={start} data={frameData(frame)} paused/>;
  const spec = frameTool(frame);
  if (!spec) return null;
  const layer = <InstrumentHost spec={spec} picture={picture} mode="guide"
    start={start} beat={beat} step={frame.step} demo={frame.demo} finished={!!views?.notes}/>;
  if (views?.notes) {
    return <div className="bk-page-art bk-side">
      <svg viewBox={viewport(frame)} aria-hidden="true" textAnchor="middle">
        {layer}
      </svg>
      <SideNotes frame={frame} start={start}/>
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
