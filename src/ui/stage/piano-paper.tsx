/**
 * 琴键题的答卷。示范和独立作答共用一张版式，示范没有输入事件或存笔接口。
 * 在原题上可以圈画，题下整张白纸供自由列式，只有答句的两个数需要对齐课本上已有的空。
 */
import { capturePaper } from './book-hand-in.ts';
import type { PaperPlace } from './book-paper-desk.ts';
import { PaperActions } from './book-paper-actions.tsx';
import { PaperReply, usePaperFeedback } from './book-paper-feedback.tsx';
import type { GridVoice } from './book-grid-voice.ts';
import { forwardRef, useState } from 'react';
import type { BookInk } from '../../schema/index.ts';
import { pianoCells } from './book-practice-questions.ts';
import { PaperKeys, PianoHeading } from './book-piano.tsx';
import type { Grade } from './book-square-grade.ts';
import { WRITE_INK } from './cell-pad.tsx';
import { drawPaperInk, paperViewBox, usePaperPen } from './paper-pen.ts';
import './piano-paper.css';

type Ink = BookInk['ink'];
type Pen = React.PointerEvent<SVGSVGElement>;
type Input = { active: string; down(e: Pen, id: string): void; move(e: Pen): void; end(e: Pen): void };

export function PianoPaper({ zone, work, answers, marks = [], input, onGuide, medal }: {
  zone: string; work: Ink; answers: Ink[]; marks?: Ink; input?: Input; onGuide?(): void; medal?: boolean;
}) {
  const { cells, markId, workId } = pianoCells(zone);
  function area(id: string, label: string, name: string, strokes: Ink, height: number, width: number) {
    const free = input && id === workId;
    return <svg className={name} data-paper-ink={free ? '' : undefined} data-cell={input ? id : undefined} data-active={input && input.active === id}
      role="img" aria-label={label} viewBox={free ? paperViewBox(strokes) : '0 0 1000 ' + height}
      preserveAspectRatio={free ? 'xMidYMin meet' : input ? 'none' : 'xMidYMid meet'}
      onPointerDown={input && (e => input.down(e, id))} onPointerMove={input?.move} onPointerUp={input?.end}
      onPointerCancel={input?.end} onLostPointerCapture={input?.end}>
      {strokes.map((stroke, i) => <path key={i} className="bk-piano-ink" d={'M' + stroke.join('L')}
        stroke={id === markId ? '#b74c1e' : WRITE_INK} strokeWidth={width} fill="none" strokeLinecap="round" strokeLinejoin="round"/>)}
    </svg>;
  }
  return <div className="bk-piano-paper">
    <div className="bk-piano-stem">
      <PianoHeading zone={zone} paper onGuide={onGuide} medal={medal}/>
      <div className="bk-piano-keys">
        <PaperKeys zone={zone}/>
        {area(markId, '在琴键上做记号', 'bk-piano-marks', marks, 193, 4)}
      </div>
    </div>
    {area(workId, '列式答题纸', 'bk-piano-work', work, 360, input ? 4 : 6)}
    <div className="bk-piano-answer">
      答：有{area(cells[0], '白键个数', 'bk-page-field', answers[0], 480, 23)}个白键，
      {area(cells[1], '黑键个数', 'bk-page-field', answers[1], 480, 23)}个黑键。
    </div>
  </div>;
}

/** 按住老师提问时，在原题图下拼入孩子当前的整张答卷。批改走另一条仅含手写的路径。 */
export function drawPianoPaper(ctx: CanvasRenderingContext2D, root: HTMLElement, zone: string, h: number, keyboard?: [number, number, number, number]) {
  const { cells, markId, workId } = pianoCells(zone);
  function ink(id: string, x: number, y: number, w: number, height: number) {
    const svg = root.querySelector<SVGSVGElement>('svg[data-cell="' + id + '"]');
    if (svg) drawPaperInk(ctx, svg, x, y, w, height, id === workId, id === markId ? 8 : undefined);
  }
  if (keyboard) ink(markId, ...keyboard);
  ink(workId, 20, h + 40, 600, 216);
  ctx.fillStyle = '#173e48';
  ctx.font = '22px sans-serif';
  ctx.fillText('答：有', 98, h + 310);
  ctx.fillText('个白键，', 288, h + 310);
  ctx.fillText('个黑键。', 504, h + 310);
  for (const [i, id] of cells.entries()) {
    const x = 170 + 216 * i;
    ctx.fillRect(x, h + 324, 110, 1);
    ink(id, x, h + 270, 110, 53);
  }
}

interface Props {
  zone: string; voice?: GridVoice;
  start: string; written?: BookInk['cells']; grade: Grade;
  onWrite(cell: string): void; save(id: string, ink: Ink): void;
  place?: PaperPlace;
  onSubmit(): void; onClose(): void; onGuide(place: PaperPlace): void;
}

export const PianoPad = forwardRef<HTMLDivElement, Props>(function PianoPad({ zone, start, place, written, grade, voice, onWrite, save, onSubmit, onClose, onGuide }, ref) {
  const { cells, markId, workId } = pianoCells(zone);
  const [active, setActive] = useState(start);
  const [editing, setEditing] = useState(place?.editing ?? false);
  const readOnly = grade.medal && !editing;
  const { reply, pending, submit, dismiss, remind, showMedal } = usePaperFeedback(voice, grade.medal);
  const [message, setMessage] = useState('');
  const [revise, setRevise] = useState(false);
  const { ink, pen, down, move, end, pencil } = usePaperPen({
    written, pending, readOnly, targets: [markId, workId, ...cells],
    editOnDown() { dismiss(); setEditing(true); },
    onActive(id) { if (cells.includes(id)) { setActive(id); onWrite(id); } },
    onFull() { setMessage('纸上写满了，可以用橡皮擦一擦。'); },
    onSave(id, strokes) {
      if (id !== markId) {
        dismiss();
        setMessage(''); setRevise(false);
        grade.invalidate(cells);
        if (id === workId) onWrite(active);
      }
      save(id, strokes);
    },
  });
  const at = (id: string) => ink[id] ?? written?.[id] ?? [];
  const missing = [workId, ...cells].filter(id => !at(id).length);
  const ready = !grade.medal && !revise && missing.length < 3;
  const send = async (root: HTMLElement) => {
    if (pending || pen.current || !ready) return;
    // 两个答数必须和对应的列式一起核对。缺少依据时先收下原笔，不把空白交给识图猜。
    if (missing.length) {
      remind(missing.includes(workId) ? '还需要在白纸上写出算式，才能一起核对。'
        : '还要填上' + missing.map(id => id === cells[0] ? '白键' : '黑键').join('和') + '的个数。');
      return;
    }
    pencil.write(); setMessage(''); onSubmit();
    const result = await submit('我在看你的算式和答句…', () =>
      grade.submitGroup(cells.map(cell => ({ cell, strokes: at(cell) })), capturePaper(root, cells), at(workId)));
    if (!result) return;
    if (result.medal && result.verdict === 'correct') { setEditing(false); return; }
    const reason = result.verdict === 'pending' || result.verdict === 'correct' || !result.verdict ? 'unavailable' : result.verdict;
    setRevise(reason !== 'unavailable' && reason !== 'unclear');
  };
  const check = (root: HTMLElement) => {
    if (pending || pen.current || !ready) return;
    pencil.write();
    if (missing.length) remind('还有 ' + missing.length + ' 处没写，可以先交。', true);
    else void send(root);
  };
  const stop = (e: React.SyntheticEvent) => e.stopPropagation();
  return <div className="bk-page-pad bk-piano-paper-mode bk-answer-paper" ref={ref} data-zone={zone} data-illustration="keys"
    data-group="0" data-erasing={pencil.erasing} data-readonly={readOnly} data-feedback={reply?.state}
    onPointerDown={stop} onPointerUp={stop} onPointerMove={stop} onPointerCancel={stop} onWheel={stop}>
    <button type="button" className="bk-page-close bk-square-exit" aria-label="返回课本" disabled={pending}
      onClick={() => { if (!pen.current) onClose(); }}>返回</button>
    <section className="bk-piano-sheet">
      <PianoPaper zone={zone} work={at(workId)} answers={cells.map(at)} marks={at(markId)} input={{ active, down, move, end }}
        medal={showMedal} onGuide={() => {
          if (!pending && !pen.current) onGuide({ cell: cells.includes(active) ? active : start, editing });
        }}/>
      <PaperReply reply={reply} send={send} resume={() => {
        dismiss();
        const next = missing[0];
        if (next) {
          setActive(next);
          if (cells.includes(next)) onWrite(next);
        }
      }}/>
      <div className="bk-page-note" role="status">{message}</div>
      {!readOnly && !pending && reply?.state !== 'confirm' && <PaperActions ready={ready} pencil={pencil} onSubmit={grade.medal ? undefined : check}/>}
    </section>
  </div>;
});
