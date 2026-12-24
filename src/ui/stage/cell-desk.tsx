/**
 * 在书上写字用的白板：点书上的田字格、方框、括号或横线，从纸面下方浮出来，和语文答卷是同一块（./book-blank.tsx）。
 * 谁用：课本和练习册的舞台（./book.tsx）。它决定开哪一格、下一格是谁，书要不要往上挪也由它管，这里只报白板占了多高。
 * 写一笔存一笔，没有「放好」。田字格旁边有范字，描红格打开时范字自己先写一遍，孩子不用等它。
 * 笔画的坐标从格的左上角起，长的一边是 CELL_UNIT（课状态里 kid.cells 的样子）。
 */
import { useLayoutEffect, useRef } from 'react';
import type { SceneCell } from '../../chalk/index.ts';
import { CELL_UNIT, type BookInk } from '../../schema/index.ts';
import { TIAN } from '../../shared/tian.ts';
import { BlankZoom } from './book-blank.tsx';
import { HanziInCell, useGlyphs } from './hanzi.tsx';
import { usePaperPen } from './paper-pen.ts';
import { HanziLook, KidInk, TianCross } from './tian.tsx';
import './book-lesson-paper.css';
import './cell-desk.css';

type Ink = BookInk['ink'];

export function CellDesk({ cell, py, written, onWrite, onNext, onHeight }: {
  cell: SceneCell; py?: string; written?: BookInk['cells'];
  onWrite(id: string, strokes: Ink): void; onNext?(): void;
  /** 白板占了窗底多高（CSS 像素）。打开、换格、转屏都报 */
  onHeight(px: number): void;
}) {
  const el = useRef<HTMLDivElement>(null);
  const input = usePaperPen({ written, pending: false, targets: [], onActive() {}, onFull() {}, onSave: onWrite });
  const report = useRef(onHeight);
  report.current = onHeight;
  useLayoutEffect(() => {
    const desk = el.current!.querySelector('.bk-blank-desk')!;
    const measure = () => report.current(desk.getBoundingClientRect().height);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(desk);
    return () => observer.disconnect();
  }, [cell.id]);
  const plain = cell.kind === 'blank', ch = plain ? undefined : cell.m;
  const data = useGlyphs(ch ?? '').get(ch ?? '');
  const [l, t, r, b] = cell.box, ratio = plain ? (r - l) / (b - t) : 1;
  // 横着的空两旁放按钮。手机没有两旁，窄长的空就占满整条，按钮排到下面
  const long = window.matchMedia('(max-width:640px)').matches ? 2 : 3.2;
  const strokes = input.ink[cell.id] ?? written?.[cell.id] ?? [];
  const width = CELL_UNIT * Math.min(1, ratio, 1 / ratio) * TIAN.pen;
  return <div ref={el} className="bk-cell-desk" data-shape={ratio > long ? 'long' : ratio > 1.15 ? 'wide' : 'square'}
    style={{ '--root': Math.sqrt(ratio) } as React.CSSProperties} role="group" aria-label={plain ? '填空' : ch ? '写「' + ch + '」' : '写字'}>
    <BlankZoom cell={plain ? cell : { ...cell, box: [0, 0, 1, 1] }} label={plain ? '这个空' : '这一格'} size="square" ratio={ratio}
      strokes={strokes} input={input} pending={false} onNext={onNext && (() => { if (!input.pen.current) onNext(); })}
      aside={ch && <HanziLook key={ch} ch={ch} py={py} play={cell.kind === 'trace' ? cell.id : undefined}/>}>
      {!plain && <TianCross/>}
      {ch && cell.kind === 'trace' && <HanziInCell ch={ch} data={data} side={CELL_UNIT} fill={TIAN.trace}/>}
      <KidInk strokes={strokes} width={width}/>
    </BlankZoom>
  </div>;
}
