/**
 * 二上第 76 页的独立练习。一张卡是一行口算、一栏算式或一行数列。
 * 这里仅重排原题，孩子可以连着写。只交未通过且有原笔的空，示范不能代答。
 */
import { forwardRef, useRef, useState } from 'react';
import { CELL_UNIT } from '../../schema/index.ts';
import { PAGE_FACTS } from '../../schema/book-squares.ts';
import type { SceneCell } from '../../chalk/index.ts';
import type { GradeItem, useSquareGrade } from './book-square-grade.ts';
import { WRITE_INK, WRITE_WIDTH } from './cell-pad.tsx';
import './book-page-pad.css';
import { usePaperPen } from './paper-pen.ts';
import { PaperActions } from './book-paper-actions.tsx';

type Strokes = GradeItem['strokes'];
interface Props {
  zone: string; group: number; cells: SceneCell[]; start: string;
  written?: Record<string, Strokes>; passed: string[];
  save(id: string, strokes: Strokes): void;
  onWrite(cell: string): void;
  submit: ReturnType<typeof useSquareGrade>['submitGroup'];
  onClose(): void;
}

export const PagePad = forwardRef<HTMLDivElement, Props>(function PagePad({ zone, group, cells, start, written, passed, save, onWrite, submit, onClose }, ref) {
  const [at, setAt] = useState(start);
  const [erasing, setErasing] = useState(false);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState('');
  const revising = useRef(new Set<string>());
  const { ink, pen, down, move, end } = usePaperPen({
    written, erasing, pending,
    replace: id => passed.includes(id) || revising.current.has(id),
    onActive(id) { setAt(id); onWrite(id); },
    onFull() { setMessage('这一空写满了，可以用橡皮擦一擦。'); },
    onSave(id, strokes) {
      setMessage('');
      revising.current.delete(id);
      save(id, strokes);
    },
  });
  const atCell = (id: string) => ink[id] ?? written?.[id] ?? [];
  const edited = cells.flatMap(({ id }) => !passed.includes(id) && !revising.current.has(id) && atCell(id).length
    ? [{ cell: id, strokes: atCell(id) }] : []);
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
    setErasing(false);
    setAt(next.id); onWrite(next.id);
    setMessage(result.verdict === 'unclear' ? '这一空没看清，再写一次吧' : '再想想这一空，写在这里');
  };
  const field = (i: number) => {
    const { id, box: [l, t, r, b] } = cells[i];
    const k = CELL_UNIT / Math.max(r - l, b - t);
    const w = Math.round((r - l) * k), h = Math.round((b - t) * k);
    const paths = atCell(id);
    return <svg key={id} className="bk-page-field" data-cell={id} data-active={at === id} aria-label={'第 ' + (i + 1) + ' 空'}
      viewBox={'0 0 ' + w + ' ' + h} preserveAspectRatio="none" onPointerDown={e => down(e, id)} onPointerMove={move}
      onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end}>
      {paths.map((stroke, n) => <path key={n} d={'M' + stroke.join('L') + (stroke.length === 1 ? 'l.1 0' : '')}
        fill="none" stroke={WRITE_INK} strokeWidth={Math.min(w, h) * WRITE_WIDTH} strokeLinecap="round" strokeLinejoin="round" />)}
    </svg>;
  };
  const stop = (e: React.SyntheticEvent) => e.stopPropagation();
  const n = group + 6;
  return <div className="bk-page-pad" ref={ref} data-zone={zone} data-group={group}
    onPointerDown={stop} onPointerUp={stop} onPointerMove={stop} onWheel={stop}>
    <button type="button" className="bk-page-close bk-square-exit" aria-label="收起写字格" disabled={pending} onClick={() => { if (!pen.current) onClose(); }}>收起</button>
    <section>
      {zone === '76-1.1' ? <div className="bk-page-facts">{cells.map((c, i) => <div key={c.id}>
        {PAGE_FACTS[group * 4 + i].join(' × ')} ={field(i)}</div>)}</div>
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
      <PaperActions pending={pending} ready={!!edited.length} erasing={erasing}
        onErase={() => { if (!pen.current) setErasing(!erasing); }} onSubmit={check}/>
    </section>
  </div>;
});
