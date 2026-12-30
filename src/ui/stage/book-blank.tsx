/**
 * 数学原题里的空只负责选格和回显。整组共用一个落笔位置，孩子点另一空才换格。
 * 白板铺满可写区域，题面居中回显同一份原笔。给老师的题图只取题面上的那一份。
 * 语文答卷和书上写字的白板也用这一块，格线和笔画由 children 画，aside 是旁边的范字。
 */
import { useLayoutEffect, useMemo, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import './book-blank.css';
import type { SceneCell } from '../../chalk/index.ts';
import type { BookInk } from '../../schema/index.ts';
import type { BlankSize } from '../../schema/book-squares.ts';
import { WRITE_INK, WRITE_WIDTH, type usePaperPen } from './paper-pen.ts';
import { capturePencil } from './pencil.tsx';
import { blankBox, blankPreview, questionInk, questionWindow } from './blank-box.ts';

interface Props {
  cell: SceneCell; label: string; size: BlankSize; strokes: BookInk['ink'];
  question?: boolean;
}

function lines(strokes: BookInk['ink'], width: number) {
  return strokes.map((line, i) => <path key={i} d={'M' + line.join('L') + (line.length === 1 ? 'l.1 0' : '')}
    fill="none" stroke={WRITE_INK} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round"/>);
}

export function BlankTarget(props: Props & { active: boolean; disabled: boolean; checking?: boolean; onPick(): void }) {
  const { cell, label, strokes, size, active, disabled, onPick } = props;
  const { viewBox, unit } = blankPreview(cell.box, size, strokes, props.question);
  return <button type="button" className="bk-blank-target" aria-label={label} aria-pressed={active} data-checking={props.checking} disabled={disabled} onClick={onPick}>
    <svg className="bk-page-field" data-cell={cell.id} data-active={active} aria-hidden="true" viewBox={viewBox}>
      {lines(strokes, unit * WRITE_WIDTH)}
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
  const { cell, label, strokes, size, question, input: { down, move, end, pen, cancel, pencil, stored, clear } } = props;
  const board = useRef<HTMLDivElement>(null);
  const [aspect, setAspect] = useState<number>();
  const [left, setLeft] = useState<number>();
  const empty = !stored(cell.id).length;
  const ink = useMemo(() => question ? questionInk(strokes) : strokes, [question, strokes]);
  useLayoutEffect(() => { if (question && empty) setLeft(0); }, [question, empty]);
  useLayoutEffect(() => {
    const el = board.current!;
    const measure = () => {
      const { width, height } = el.getBoundingClientRect();
      if (!width || !height) return;
      setAspect(width / height);
      // 每个问句按格重新挂载。只有初次量尺寸才按句末定位，之后沿用孩子滑到的位置。
      if (question) setLeft(x => questionWindow(width / height, ink, x).frame[0]);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const box = blankBox(cell.box, size, question ? [] : strokes, props.ratio ?? aspect);
  const paper = question && questionWindow(aspect ?? box.ratio, ink, left);
  const frame = paper ? paper.frame : box.frame;
  const unit = Math.min(frame[2], frame[3]);
  // 横滑只移 viewBox，无需逐笔重新生成整句的路径。
  const paths = useMemo(() => props.children ?? lines(ink, unit * .024), [props.children, ink, unit]);
  const fingers = useRef(new Map<number, number>()).current;
  const slide = (dx: number) => {
    if (!paper || pen.current || props.pending) return;
    setLeft(x => Math.max(0, Math.min(paper.max, (x ?? frame[0]) + dx)));
  };
  // 第二指接手前撤回第一指的临时笔迹或擦痕。两指都抬起前，余下的手指不会继续写。
  const start = (e: PointerEvent<HTMLDivElement>) => {
    if (question && !props.pending) {
      if (e.pointerType === 'pen' || e.isPrimary) fingers.clear();
      if (e.pointerType === 'touch') {
        if (pen.current?.type === 'pen') return;
        fingers.set(e.pointerId, e.clientX);
        if (fingers.size > 1) {
          capturePencil(e);
          cancel();
          return;
        }
      }
    }
    down(e, cell.id, frame, question);
  };
  const drag = (e: PointerEvent<HTMLDivElement>) => {
    const x = fingers.get(e.pointerId);
    if (x !== undefined) {
      fingers.set(e.pointerId, e.clientX);
      if (fingers.size > 1) {
        slide((x - e.clientX) * frame[2] / e.currentTarget.clientWidth / fingers.size);
        return;
      }
    }
    move(e);
  };
  const lift = (e: PointerEvent<HTMLDivElement>) => {
    fingers.delete(e.pointerId);
    end(e);
  };
  return <div className="bk-blank-desk">
    <div className="bk-blank-frame" data-question={question} style={{ '--ratio': props.ratio ?? box.ratio } as React.CSSProperties}>
      <div className="bk-blank-window" ref={board} aria-disabled={props.pending}
        onWheel={e => slide(e.deltaX * frame[2] / e.currentTarget.clientWidth)}
        onPointerDown={start} onPointerMove={drag}
        onPointerUp={lift} onPointerCancel={lift} onLostPointerCapture={lift}>
        <svg className="bk-blank-zoom" data-cell={cell.id} data-size={size} viewBox={frame.join(' ')}
          role="img" aria-label={label + '，放大书写格'}>
          {paths}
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
      {paper && !props.pending && <div className="bk-blank-scroll">
        <button type="button" className="bk-blank-back" aria-label="往前看" disabled={!frame[0]} onClick={() => slide(-frame[2] * .7)}>‹</button>
        <label>双指左右滑
          <input type="range" aria-label="白板位置" min={0} max={paper.max} step={.1} value={frame[0]}
            onChange={e => slide(e.currentTarget.valueAsNumber - frame[0])}/>
        </label>
        <button type="button" className="bk-blank-forward" aria-label="接着写" disabled={frame[0] >= paper.max} onClick={() => slide(frame[2] * .7)}>›</button>
      </div>}
      {!props.pending && !empty && <button type="button" className="bk-blank-clear"
        aria-label={'擦掉' + label} onClick={() => clear(cell.id)}>擦掉</button>}
      {!props.pending && props.onNext && <button type="button" className="bk-blank-next" onClick={props.onNext}>下一格<span aria-hidden="true"> ›</span></button>}
      {props.aside && <div className="bk-blank-aside">{props.aside}</div>}
    </div>
  </div>;
}
