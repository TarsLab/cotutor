/**
 * 跟学时的示范和留在上方的板书。只从已讲完的末帧还原图、算式和答句，
 * 不挂载旧组的手势、配音或计时器。棋图保留添法，口诀表的各行共用同一幅图。
 */
import type { LessonFrame } from '../../schema/book-lesson-steps.ts';
import { frameTool, InstrumentHost } from './book-instrument.tsx';
import { useIllustration } from './book-lesson-modules.ts';
import { demoInk } from './piano-demo.ts';

// 内置课型在当前讲解和已讲过的小问上使用同一幅插图。逐问数学由随书教具负责画面。
export function LessonArt(props: { frame: LessonFrame; preview: number | null; finished: boolean }) {
  const module = useIllustration(props.frame.picture.kind !== 'mathLesson');
  return module && <module.LessonIllustration {...props}/>;
}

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

export function ChessNotes({ frame }: { frame: LessonFrame }) {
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

// 题干固定在上方，条件随小问变的题目另在图上方显示当前题意。
export function separateTitle(frame: LessonFrame) {
  const p = frame.picture;
  if (p.kind === 'multiples') return p.motif === 'recall' || p.pattern;
  if (p.kind === 'reasoning') return p.task === 'relay' || p.task === 'pose';
  return !['lotus', 'objects', 'petals', 'cards', 'machine', 'formula'].includes(p.kind);
}

export function Blackboard({ frame, start, beat }: { frame: LessonFrame; start: number; beat: number }) {
  const { picture, demo } = frame;
  if (!demo) return null;
  if (picture.kind === 'multiples' && picture.motif !== 'recall') {
    const name = picture.material!.unit + picture.material!.item;
    return <div className="bk-roll-fact">
      <span>{picture.groups} {name}</span><span>{frame.caption}</span>
      <span className="bk-lesson-answer"><Demo lines={demo}/></span>
    </div>;
  }
  const chess = picture.kind === 'reasoning' && picture.task === 'patterns';
  const spec = frameTool(frame);
  const layer = spec ? <InstrumentHost spec={spec} picture={picture} mode="guide"
    start={start} beat={beat} step={frame.step} demo={frame.demo} finished={chess}/>
    : <LessonArt frame={frame} finished={chess} preview={null}/>;
  if (chess) {
    return <div className="bk-page-art bk-chess">
      <svg viewBox="28 0 368 340" aria-hidden="true" textAnchor="middle">
        {layer}
      </svg>
      <ChessNotes frame={frame}/>
    </div>;
  }
  const recall = picture.kind === 'multiples';
  return <div className="bk-roll-row">
    <svg viewBox="0 0 800 340" aria-hidden="true" textAnchor="middle">
      {layer}
    </svg>
    <div className="bk-roll-notes">
      {!recall && <span>{frame.caption}</span>}
      <span className="bk-lesson-answer"><Demo lines={demo}/></span>
    </div>
  </div>;
}
