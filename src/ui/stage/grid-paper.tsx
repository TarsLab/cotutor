/**
 * 二上第 76 页三幅方格图的独立答卷。答数按原书三格保存和核对，可以连写后一起交。
 * 演算纸跟着整题走，不影响任一空的凭据。用原图的起始排法，避免把演示结果带进独立作答。
 */
import { PaperActions } from './book-paper-actions.tsx';
import { forwardRef, useState } from 'react';
import type { SceneCell } from '../../chalk/index.ts';
import { CELL_UNIT, type BookInk } from '../../schema/index.ts';
import { legacyGrid } from '../../schema/book-grid-legacy.ts';
import { SQUARES_MARKS, SQUARES_WORK, SQUARES_ZONE } from '../../schema/book-squares.ts';
import type { useSquareGrade } from './book-square-grade.ts';
import { WRITE_INK, WRITE_WIDTH } from './cell-pad.tsx';
import { paperViewBox, usePaperPen } from './paper-pen.ts';
import './grid-paper.css';

type Ink = BookInk['ink'];
const figures = (['rows', 'slide', 'stair'] as const).map(mode => legacyGrid(mode).rows);
const labels = ['左图', '中图', '右图'];

interface Props {
  start: string; cells: SceneCell[]; written?: BookInk['cells']; grade: ReturnType<typeof useSquareGrade>;
  onWrite(cell: string): void; save(id: string, ink: Ink): void;
  onSubmit(): void; onGuide(): void; onClose(): void;
}

export const GridPad = forwardRef<HTMLDivElement, Props>(function GridPad({
  start, cells, written, grade, onWrite, save, onSubmit, onGuide, onClose,
}, ref) {
  const [active, setActive] = useState(start);
  const [editing, setEditing] = useState(false);
  const [erasing, setErasing] = useState(false);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState('');
  const [retry, setRetry] = useState<string[]>([]);
  const readOnly = grade.medal && !editing;
  const select = (id: string) => { setActive(id); onWrite(id); };
  const { ink, down, move, end, pen } = usePaperPen({
    written, pending, erasing, readOnly,
    replace: id => grade.passed.includes(id) || retry.includes(id),
    onActive(id) {
      const i = SQUARES_MARKS.indexOf(id);
      if (id !== SQUARES_WORK) select(i < 0 ? id : cells[i].id);
    },
    onFull() { setMessage('纸上写满了，可以用橡皮擦一擦。'); },
    onSave(id, strokes) {
      if (cells.some(c => c.id === id)) {
        grade.invalidate([id]);
        setRetry(old => old.filter(cell => cell !== id));
        setMessage('');
      }
      save(id, strokes);
    },
  });
  const at = (id: string) => ink[id] ?? written?.[id] ?? [];
  const items = cells.filter(({ id }) => !grade.passed.includes(id) && !retry.includes(id) && at(id).length)
    .map(({ id }) => ({ cell: id, strokes: at(id) }));
  const check = async () => {
    if (pending || pen.current || !items.length) return;
    setPending(true); setMessage(''); onSubmit();
    const result = await grade.submitGroup(items);
    setPending(false);
    if (result.medal) { setEditing(false); setErasing(false); return; }
    if (!result.verdict || result.verdict === 'unavailable' || result.verdict === 'pending') {
      setMessage('老师还没收到，请再交一次');
      return;
    }
    const missed = items.map(item => item.cell).filter(id => !result.passed.includes(id));
    const next = missed[0] ?? retry[0] ?? cells.find(c => !result.passed.includes(c.id))?.id;
    if (next) select(next);
    setErasing(false);
    setRetry([...retry, ...missed]);
    if (missed.length || retry.length) setMessage(result.verdict === 'unclear' ? '这次没看清，再写一次吧' : '再算算，写在这里');
  };
  const area = (id: string, label: string, field?: SceneCell) => {
    const strokes = at(id);
    let box = '', width = 4;
    if (field) {
      const [l, t, r, b] = field.box;
      const k = CELL_UNIT / Math.max(r - l, b - t);
      const w = Math.round((r - l) * k), h = Math.round((b - t) * k);
      box = '0 0 ' + w + ' ' + h;
      width = Math.min(w, h) * WRITE_WIDTH;
    }
    return <svg className={field ? 'bk-page-field' : 'bk-grid-scratch'} data-cell={id} data-active={active === id}
      data-paper-ink={field ? undefined : ''} role="img" aria-label={label} viewBox={field ? box : paperViewBox(strokes)}
      preserveAspectRatio={field ? 'none' : 'xMidYMin meet'}
      onPointerDown={e => down(e, id)} onPointerMove={move} onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end}>
      {strokes.map((stroke, i) => <path key={i} d={'M' + stroke.join('L') + (stroke.length === 1 ? 'l.1 0' : '')}
        fill="none" stroke={WRITE_INK} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round"/>)}
    </svg>;
  };
  const stop = (e: React.SyntheticEvent) => e.stopPropagation();
  return <div className="bk-page-pad bk-answer-paper bk-grid-paper" ref={ref} data-zone={SQUARES_ZONE}
    data-group="0" data-erasing={erasing} data-readonly={readOnly}
    onPointerDown={stop} onPointerUp={stop} onPointerMove={stop} onPointerCancel={stop} onWheel={stop}>
    <button type="button" className="bk-page-close bk-square-exit" aria-label="收起答卷" disabled={pending}
      onClick={() => { if (!pen.current) onClose(); }}>收起</button>
    <div className="bk-grid-stem">
      <div className="bk-grid-heading">
        <button type="button" className="bk-paper-number" aria-label="第 3 题，跟着老师学" disabled={pending}
          data-medal={grade.medal} onClick={() => { if (!pen.current) onGuide(); }}>3</button>
        <span>每个图中有多少个小正方形？<wbr/>说一说你是怎样算的。</span>
      </div>
      <div className="bk-grid-columns">
        {figures.map((rows, i) => {
          const id = SQUARES_MARKS[i];
          const cols = Math.max(...rows.map(([x, count]) => x + count));
          return <svg key={id} className="bk-grid-marks" data-cell={id} viewBox={'0 0 ' + cols * 100 + ' ' + rows.length * 100}
            style={{ width: 'min(' + cols * 9.5 + '%, ' + cols * 4.2 + 'vh)' }}
            role="img" aria-label={'在' + labels[i] + '上做记号'} onPointerDown={e => down(e, id)} onPointerMove={move}
            onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end}>
            {rows.map(([x, count], row) => Array.from({ length: count }, (_, col) => <rect key={row + '-' + col}
              x={(x + col) * 100} y={row * 100} width={100} height={100} fill="#ade8f1" stroke="#324f54" strokeWidth={5}/>))}
            {at(id).map((line, n) => <path key={n} d={'M' + line.join('L')} fill="none"
              stroke="#b74c1e" strokeWidth={12} strokeLinecap="round" strokeLinejoin="round"/>)}
          </svg>;
        })}
      </div>
    </div>
    <div className="bk-grid-columns bk-grid-answers">
      {cells.map((cell, i) => <div key={cell.id}>{area(cell.id, labels[i] + '小正方形个数', cell)}个</div>)}
    </div>
    {area(SQUARES_WORK, '三幅图的演算纸')}
    <div className="bk-page-note" role="status">{message}</div>
    <PaperActions edit={readOnly ? () => setEditing(true) : undefined} pending={pending} ready={!!items.length}
        erasing={erasing} onErase={() => { if (!pen.current) setErasing(!erasing); }} onSubmit={check}/>
  </div>;
});
