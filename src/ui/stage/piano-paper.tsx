/**
 * 人教二上第 76 页琴键题的答卷。示范和独立作答共用一张版式，示范没有输入事件或存笔接口。
 * 在原题上可以圈画，题下整张白纸供自由列式，只有答句的两个数需要对齐课本上已有的空。
 */
import { forwardRef, useRef, useState } from 'react';
import { LESSON_CELL_STROKES, LESSON_INK_POINTS, type BookInk } from '../../schema/index.ts';
import { PIANO_MARKS, PIANO_WORK, PIANO_ZONE, pageParts, type PaperVerdict } from '../../schema/book-squares.ts';
import { PaperKeys, PianoHeading } from './book-piano.tsx';
import type { useSquareGrade } from './book-square-grade.ts';
import { WRITE_INK } from './cell-pad.tsx';
import './piano-paper.css';

type Ink = BookInk['ink'];
type Point = Ink[number][number];
type Pen = React.PointerEvent<SVGSVGElement>;
const cells = pageParts(PIANO_ZONE)[0].cells;
type Input = { active: string; down(e: Pen, id: string): void; move(e: Pen): void; end(e: Pen): void };

export function PianoPaper({ work, answers, marks = [], input }: {
  work: Ink; answers: Ink[]; marks?: Ink; input?: Input;
}) {
  function area(id: string, label: string, name: string, strokes: Ink, height: number, width: number) {
    return <svg className={name} data-cell={input ? id : undefined} data-active={input && input.active === id}
      role="img" aria-label={label} viewBox={'0 0 1000 ' + height} preserveAspectRatio={input ? 'none' : 'xMidYMid meet'}
      onPointerDown={input && (e => input.down(e, id))} onPointerMove={input?.move} onPointerUp={input?.end}
      onPointerCancel={input?.end} onLostPointerCapture={input?.end}>
      {strokes.map((stroke, i) => <path key={i} className="bk-piano-ink" d={'M' + stroke.join('L')}
        stroke={id === PIANO_MARKS ? '#b74c1e' : WRITE_INK} strokeWidth={width} fill="none" strokeLinecap="round" strokeLinejoin="round"/>)}
    </svg>;
  }
  return <div className="bk-piano-paper">
    <PianoHeading/>
    <div className="bk-piano-keys">
      <PaperKeys/>
      {area(PIANO_MARKS, '在琴键上做记号', 'bk-piano-marks', marks, 193, 4)}
    </div>
    {area(PIANO_WORK, '列式答题纸', 'bk-piano-work', work, 360, input ? 4 : 6)}
    <div className="bk-piano-answer">
      答：有{area(cells[0], '白键个数', 'bk-page-field', answers[0], 480, 23)}个白键，
      {area(cells[1], '黑键个数', 'bk-page-field', answers[1], 480, 23)}个黑键。
    </div>
  </div>;
}

/** 按住老师提问时，在原题图下拼入孩子当前的整张答卷。批改走另一条仅含手写的路径。 */
export function drawPianoPaper(ctx: CanvasRenderingContext2D, root: HTMLElement, h: number, keyboard?: [number, number, number, number]) {
  function ink(id: string, x: number, y: number, w: number, height: number) {
    const svg = root.querySelector<SVGSVGElement>('svg[data-cell="' + id + '"]');
    if (!svg) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(w / svg.viewBox.baseVal.width, height / svg.viewBox.baseVal.height);
    ctx.lineCap = ctx.lineJoin = 'round';
    for (const path of svg.querySelectorAll('path')) {
      ctx.lineWidth = id === PIANO_MARKS ? 8 : Number(path.getAttribute('stroke-width'));
      ctx.strokeStyle = path.getAttribute('stroke') ?? WRITE_INK;
      ctx.stroke(new Path2D(path.getAttribute('d') ?? ''));
    }
    ctx.restore();
  }
  if (keyboard) ink(PIANO_MARKS, ...keyboard);
  ink(PIANO_WORK, 20, h + 40, 600, 216);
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

const feedback: Record<Exclude<PaperVerdict, 'correct'>, string> = {
  unit: '检查一下，两道算式的得数后面都写单位了吗？',
  equation: '再看看白键和黑键各是怎样列式的。',
  calculation: '再算一算，看看等号两边是不是一样多。',
  answer: '对着两道算式，看看答句里的白键和黑键。',
  retry: '再看看每组有多少个，一共有几组。',
  unclear: '有些笔迹没看清，可以擦掉那一笔再写。',
  unavailable: '老师还没收到，请再交一次。',
};

// 在屏幕坐标里判断橡皮与整条线段的距离，笔划很快、采样点相隔很远时也能擦到。
function erase(ink: Ink, x: number, y: number, sx: number, sy: number) {
  return ink.filter(line => !line.some(([u, v], i) => {
    const [a, b] = line[i - 1] ?? line[i];
    const dx = (u - a) * sx, dy = (v - b) * sy;
    const px = x - a * sx, py = y - b * sy;
    const t = Math.max(0, Math.min(1, (px * dx + py * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(px - t * dx, py - t * dy) < 8;
  }));
}

interface Props {
  start: string; written?: BookInk['cells']; grade: ReturnType<typeof useSquareGrade>;
  onWrite(cell: string): void; save(id: string, ink: Ink): void;
  onSubmit(): void; onClose(): void;
}

export const PianoPad = forwardRef<HTMLDivElement, Props>(function PianoPad({ start, written, grade, onWrite, save, onSubmit, onClose }, ref) {
  const [active, setActive] = useState(start);
  const [ink, setInk] = useState<BookInk['cells']>({});
  const [erasing, setErasing] = useState(false);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState('');
  const [revise, setRevise] = useState(false);
  const pen = useRef<{ pointer: number; type: string; id: string; original: Ink; strokes: Ink; points: Point[]; x: number; y: number }>();
  const at = (id: string) => ink[id] ?? written?.[id] ?? [];
  const down = (e: Pen, id: string) => {
    if (pending || e.button !== 0 || (pen.current && (e.pointerType !== 'pen' || pen.current.type === 'pen'))) return;
    // 笔尖接管时撤掉未抬手的触摸，避免掌缘留下半笔，或者把它混入后来的原笔。
    const touch = pen.current;
    if (touch) {
      pen.current = undefined;
      setInk(old => ({ ...old, [touch.id]: touch.original }));
    }
    const original = touch?.id === id ? touch.original : at(id);
    if (!erasing && original.length >= LESSON_CELL_STROKES) { setMessage('纸上写满了，可以用橡皮擦一擦。'); return; }
    e.preventDefault();
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* 合成触摸没有捕获。 */ }
    pen.current = { pointer: e.pointerId, type: e.pointerType, id, original, strokes: original, points: [], x: e.clientX, y: e.clientY };
    if (cells.includes(id)) { setActive(id); onWrite(id); }
    move(e);
  };
  const move = (e: Pen) => {
    const p = pen.current;
    if (!p || e.pointerId !== p.pointer) return;
    const box = e.currentTarget.getBoundingClientRect();
    const sx = box.width / 1000, sy = box.height / e.currentTarget.viewBox.baseVal.height;
    const x = e.clientX - box.left, y = e.clientY - box.top;
    if (erasing) {
      const kept = erase(p.strokes, x, y, sx, sy);
      if (kept.length === p.strokes.length) return;
      p.strokes = kept;
    } else {
      const point: Point = [Math.round(Math.max(0, Math.min(box.width, x)) / sx), Math.round(Math.max(0, Math.min(box.height, y)) / sy)];
      const last = p.points.at(-1);
      if (!last) { p.points.push(point); return; }
      if (p.points.length === 1 && Math.hypot(e.clientX - p.x, e.clientY - p.y) < 2) return;
      if (Math.hypot((point[0] - last[0]) * sx, (point[1] - last[1]) * sy) < .75) return;
      if (p.points.length >= LESSON_INK_POINTS) p.points = p.points.filter((_, i) => i % 2 === 0);
      p.points.push(point);
      p.strokes = [...p.original, p.points];
    }
    const next = p.strokes;
    setInk(old => ({ ...old, [p.id]: next }));
  };
  const end = (e: Pen) => {
    const p = pen.current;
    if (!p || e.pointerId !== p.pointer) return;
    if (e.type === 'pointerup') move(e);
    pen.current = undefined;
    if (p.original === p.strokes) return;
    if (e.type !== 'pointerup') {
      setInk(old => ({ ...old, [p.id]: p.original }));
      return;
    }
    if (p.id !== PIANO_MARKS) {
      setMessage(''); setRevise(false);
      grade.invalidate(cells);
      if (p.id === PIANO_WORK) onWrite(active);
    }
    save(p.id, p.strokes);
  };
  const filled = cells.every(id => at(id).length > 0);
  const ready = !grade.medal && !revise && at(PIANO_WORK).length > 0 && filled;
  const reminder = filled && !at(PIANO_WORK).length && !grade.medal ? '在上面的白纸上写出你的算式吧。' : '';
  const check = async () => {
    if (pending || pen.current || !ready) return;
    setPending(true); setMessage(''); onSubmit();
    const result = await grade.submitGroup(cells.map(cell => ({ cell, strokes: at(cell) })), at(PIANO_WORK));
    if (result.medal && result.verdict === 'correct') { onClose(); return; }
    setPending(false);
    const reason = result.verdict === 'pending' || result.verdict === 'correct' || !result.verdict ? 'unavailable' : result.verdict;
    setMessage(feedback[reason]);
    setRevise(reason !== 'unavailable' && reason !== 'unclear');
  };
  const stop = (e: React.SyntheticEvent) => e.stopPropagation();
  return <div className="bk-page-pad bk-piano-paper-mode" ref={ref} data-zone={PIANO_ZONE} data-group="0" data-erasing={erasing}
    onPointerDown={stop} onPointerUp={stop} onPointerMove={stop} onPointerCancel={stop} onWheel={stop}>
    <button type="button" className="bk-page-close bk-square-exit" aria-label="收起答卷" disabled={pending} onClick={onClose}>×</button>
    <section className="bk-piano-sheet">
      <PianoPaper work={at(PIANO_WORK)} answers={cells.map(at)} marks={at(PIANO_MARKS)} input={{ active, down, move, end }}/>
      <div className="bk-page-note" role="status">{message || reminder}</div>
      <footer>
        <button type="button" className="bk-page-erase" disabled={pending} aria-pressed={erasing}
          onClick={() => { if (!pen.current) setErasing(!erasing); }}>
          <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round">
            <path d="M4 15 15 4l6 6-10 10H9zM8 11l6 6M10 20h11"/>
          </svg>橡皮
        </button>
        <button type="button" className="bk-page-submit" disabled={pending || !ready} onClick={check}>
          {pending ? '老师正在看…' : '给老师看'}
        </button>
      </footer>
    </section>
  </div>;
});
