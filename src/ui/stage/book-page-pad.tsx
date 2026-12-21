/**
 * 二上第 76 页的独立练习。一张卡是一行口算、一架琴、一栏算式或一行数列。
 * 这里仅重排原题，孩子可以连着写。只有刚落过笔的空才交，旧笔和示范不能代答。
 */
import { forwardRef, useRef, useState } from 'react';
import { CELL_UNIT, LESSON_CELL_STROKES, LESSON_INK_POINTS } from '../../schema/index.ts';
import { PAGE_FACTS } from '../../schema/book-squares.ts';
import type { SceneCell } from '../../chalk/index.ts';
import type { GradeItem, useSquareGrade } from './book-square-grade.ts';
import { Piano } from './book-piano.tsx';
import { WRITE_INK, WRITE_WIDTH } from './cell-pad.tsx';
import './book-page-pad.css';

type Pen = React.PointerEvent<SVGSVGElement>;
type Strokes = GradeItem['strokes'];
interface Props {
  zone: string; group: number; cells: SceneCell[]; start: string;
  written?: Record<string, Strokes>;
  onWrite(cell: string): void;
  submit: ReturnType<typeof useSquareGrade>['submitGroup'];
  onClose(): void;
}

export const PagePad = forwardRef<HTMLDivElement, Props>(function PagePad({ zone, group, cells, start, written, onWrite, submit, onClose }, ref) {
  const [at, setAt] = useState(start);
  const [draft, setDraft] = useState<Record<string, Strokes>>({});
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState('');
  const revising = useRef(new Set<string>());
  const pen = useRef<{ id: number; type: string; cell: string; x: number; y: number; points: Strokes[number] }>();
  const edited = cells.flatMap(c => draft[c.id]?.length ? [{ cell: c.id, strokes: draft[c.id] }] : []);
  const check = async () => {
    if (pending || pen.current || !edited.length) return;
    setPending(true);
    const result = await submit(edited);
    setPending(false);
    if (result.verdict === 'unavailable') { setMessage('老师还没收到，请再交一次'); return; }
    // 这次交了几个空就看几个。多空待改时，一次只请孩子看一处，不把尚未动过的格子算进来。
    for (const { cell } of edited) revising.current.add(cell);
    for (const id of result.passed) revising.current.delete(id);
    const next = cells.find(c => revising.current.has(c.id));
    if (!next) { onClose(); return; }
    setDraft({});
    setAt(next.id); onWrite(next.id);
    setMessage(result.verdict === 'unclear' ? '这一空没看清，再写一次吧' : '再想想这一空，写在这里');
  };
  const field = (i: number) => {
    const { id, box: [l, t, r, b] } = cells[i];
    const k = CELL_UNIT / Math.max(r - l, b - t);
    const w = Math.round((r - l) * k), h = Math.round((b - t) * k);
    const local = (e: Pen): [number, number] => {
      const a = e.currentTarget.getBoundingClientRect();
      return [Math.round(Math.max(0, Math.min(w, (e.clientX - a.left) * w / a.width))),
        Math.round(Math.max(0, Math.min(h, (e.clientY - a.top) * h / a.height)))];
    };
    const down = (e: Pen) => {
      if (pending || (pen.current && (pen.current.type === 'pen' || e.pointerType !== 'pen'))) return;
      if ((draft[id]?.length ?? 0) >= LESSON_CELL_STROKES) return;
      e.preventDefault();
      try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* 合成指针没有捕获 */ }
      pen.current = { id: e.pointerId, type: e.pointerType, cell: id, x: e.clientX, y: e.clientY, points: [local(e)] };
      setMessage(''); setAt(id); onWrite(id);
    };
    const move = (e: Pen) => {
      const p = pen.current;
      if (!p || p.id !== e.pointerId || p.points.length >= LESSON_INK_POINTS) return;
      // 点空格只切换当前空。等手指确实划开才替换原笔，轻触留下的小点不能单独交题。
      if (p.points.length === 1 && Math.hypot(e.clientX - p.x, e.clientY - p.y) < 3) return;
      const last = p.points.at(-1)!, point = local(e);
      if (Math.hypot(point[0] - last[0], point[1] - last[1]) < 5) return;
      p.points.push(point);
      setDraft(d => ({ ...d }));
    };
    const end = (e: Pen) => {
      const p = pen.current;
      if (!p || p.id !== e.pointerId) return;
      if (e.type === 'pointerup') move(e);
      pen.current = undefined;
      if (p.points.length > 1) setDraft(d => ({ ...d, [id]: [...(d[id] ?? []), p.points] }));
    };
    const paths = pen.current?.cell === id && pen.current.points.length > 1
      ? [...(draft[id] ?? []), pen.current.points] : draft[id] ?? written?.[id] ?? [];
    return <svg key={id} className="bk-page-field" data-cell={id} data-active={at === id} aria-label={'第 ' + (i + 1) + ' 空'}
      viewBox={'0 0 ' + w + ' ' + h} onPointerDown={down} onPointerMove={move} onPointerUp={end} onPointerCancel={end}>
      {paths.map((stroke, n) => <path key={n} d={'M' + stroke.join('L') + (stroke.length === 1 ? 'l.1 0' : '')}
        fill="none" stroke={WRITE_INK} strokeWidth={Math.min(w, h) * WRITE_WIDTH} strokeLinecap="round" strokeLinejoin="round" />)}
    </svg>;
  };
  const stop = (e: React.SyntheticEvent) => e.stopPropagation();
  const n = group + 6;
  return <div className="bk-page-pad" ref={ref} data-zone={zone} data-group={group}
    onPointerDown={stop} onPointerUp={stop} onPointerMove={stop} onWheel={stop}>
    <button type="button" className="bk-page-close bk-square-exit" aria-label="收起写字格" disabled={pending} onClick={onClose}>×</button>
    <section>
      {zone === '76-1.1' ? <div className="bk-page-facts">{cells.map((c, i) => <div key={c.id}>
        {PAGE_FACTS[group * 4 + i].join(' × ')} ={field(i)}</div>)}</div>
        : zone === '76-1.2' ? <Piano field={field}/>
        : zone === '76-1.4' ? <>
          <p>三个算式的得数相等，□ 里应填几？</p>
          <div className="bk-page-equations">
            <div>{n} × {group === 2 ? field(0) : group === 1 ? 4 : 2} + {n}</div>
            <div>{n} × {group === 1 ? field(0) : group === 2 ? 8 : 4} − {n}</div>
            <div>{n} × {field(cells.length - 1)}</div>
          </div>
        </> : <>
          <p>找规律，填一填。</p>
          <div className="bk-page-numbers"><span>{group ? '80，72，64，' : '7，14，21，'}</span>
            {cells.map((c, i) => <div key={c.id}>{field(i)}{i === cells.length - 1 ? '。' : '，'}</div>)}
          </div>
        </>}
      <div className="bk-page-note" role="status">{message}</div>
      <footer>
        <button type="button" className="bk-page-erase" disabled={pending || !draft[at]?.length}
          onClick={() => { if (!pen.current) setDraft(d => ({ ...d, [at]: [] })); }}>擦掉</button>
        <button type="button" className="bk-page-submit" disabled={pending || !edited.length}
          onClick={check}>{pending ? '老师正在看…' : '给老师看'}</button>
      </footer>
    </section>
  </div>;
});
