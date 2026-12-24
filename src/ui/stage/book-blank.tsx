/**
 * 数学原题里的空只负责选格和回显。整组共用一个落笔位置，孩子点另一空才换格。
 * 白板铺满可写区域，题面居中回显同一份原笔。给老师的题图只取题面上的那一份。
 * 语文答卷和书上写字的白板也用这一块，格线和笔画由 children 画，aside 是旁边的范字。
 */
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import type { SceneCell } from '../../chalk/index.ts';
import type { BookInk } from '../../schema/index.ts';
import type { BlankSize } from '../../schema/book-squares.ts';
import { WRITE_INK, WRITE_WIDTH, type usePaperPen } from './paper-pen.ts';
import { blankBox, blankPreview } from './blank-box.ts';

interface Props {
  cell: SceneCell; label: string; size: BlankSize; strokes: BookInk['ink'];
}

function lines({ strokes }: Props, width: number) {
  return strokes.map((line, i) => <path key={i} d={'M' + line.join('L') + (line.length === 1 ? 'l.1 0' : '')}
    fill="none" stroke={WRITE_INK} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round"/>);
}

export function BlankTarget(props: Props & { active: boolean; disabled: boolean; checking?: boolean; onPick(): void }) {
  const { cell, label, strokes, size, active, disabled, onPick } = props;
  const { viewBox, unit } = blankPreview(cell.box, size, strokes);
  return <button type="button" className="bk-blank-target" aria-label={label} aria-pressed={active} data-checking={props.checking} disabled={disabled} onClick={onPick}>
    <svg className="bk-page-field" data-cell={cell.id} data-active={active} aria-hidden="true" viewBox={viewBox}>
      {lines(props, unit * WRITE_WIDTH)}
    </svg>
  </button>;
}

export function BlankZoom(props: Props & {
  input: ReturnType<typeof usePaperPen>; pending: boolean; children?: ReactNode; aside?: ReactNode;
  /** 白板的宽高比。不给就照 size 的三种 */
  ratio?: number;
  /** 有下一格才给，白板旁边多一颗「下一格」 */
  onNext?(): void;
}) {
  const { cell, label, strokes, size, input: { down, move, end, pencil, stored, clear } } = props;
  const board = useRef<HTMLDivElement>(null);
  const [aspect, setAspect] = useState<number>();
  useLayoutEffect(() => {
    const el = board.current!;
    const measure = () => {
      const { width, height } = el.getBoundingClientRect();
      if (width && height) setAspect(width / height);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const { frame, viewBox, unit, ratio } = blankBox(cell.box, size, strokes, props.ratio ?? aspect);
  return <div className="bk-blank-desk">
    <div className="bk-blank-frame" style={{ '--ratio': props.ratio ?? ratio } as React.CSSProperties}>
      <div className="bk-blank-window" ref={board} aria-disabled={props.pending}
        onPointerDown={e => down(e, cell.id, frame)} onPointerMove={move}
        onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end}>
        <svg className="bk-blank-zoom" data-cell={cell.id} data-size={size} viewBox={viewBox}
          role="img" aria-label={label + '，放大书写格'}>
          {props.children ?? lines(props, unit * .024)}
        </svg>
        {!props.pending && !pencil.erasing && !strokes.length && <svg className="bk-blank-pencil" viewBox="0 0 32 32" aria-hidden="true">
          <g transform="rotate(39 16 16)" strokeLinejoin="round" strokeWidth="1.3" stroke="#765433">
            <path d="M12 7h8v17l-4 6-4-6Z" fill="#f9c66e"/>
            <path d="M12 24l2-1 2 1 2-1 2 1-4 6Z" fill="#fbe0ba"/>
            <path d="M14.5 27.5h3L16 30Z" fill="#594434"/>
            <rect x="12" y="1" width="8" height="7" rx="2" fill="#ef9781"/>
            <path d="M12 6h8v3h-8Z" fill="#b6d8dc"/>
          </g>
        </svg>}
      </div>
      {!props.pending && stored(cell.id).length > 0 && <button type="button" className="bk-blank-clear"
        aria-label={'擦掉' + label} onClick={() => clear(cell.id)}>擦掉</button>}
      {!props.pending && props.onNext && <button type="button" className="bk-blank-next" onClick={props.onNext}>下一格<span aria-hidden="true"> ›</span></button>}
      {props.aside && <div className="bk-blank-aside">{props.aside}</div>}
    </div>
  </div>;
}
