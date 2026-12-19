/**
 * 随书方格阵列。孩子横划、竖划，或分别点方向和格子来圈一组。方向没有预设值。
 * 题图和孩子端共用印刷格与圈，正在试的方向、手指预览和键盘焦点留在面板上。
 */
import { useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import type { BookCutAction, BookGridPose, BookMathTool } from '../../schema/index.ts';

type Tool = Extract<BookMathTool, { mode: 'array' }>;
type Pose = Extract<BookGridPose, { bands: number[] }>;
type Axis = NonNullable<Pose['axis']>;
type Cell = { row: number; column: number };
type Band = { axis: Axis; index: number };
export type ArrayChoice = Axis | Cell | undefined;
type Props = {
  pose: Pose;
  choice: ArrayChoice;
  choose: (next: ArrayChoice) => void;
  onAction: (action: BookCutAction) => void;
};

function layout(tool: Tool, w: number, h: number) {
  const unit = Math.min(w / (tool.width + .4), h / (tool.height + .4));
  return { unit, left: (w - tool.width * unit) / 2, top: (h - tool.height * unit) / 2 };
}

export function drawArray(ctx: CanvasRenderingContext2D, tool: Tool, pose: Pose, x: number, y: number,
  w: number, h: number, focus?: Band | Cell) {
  const { unit, left, top } = layout(tool, w, h);
  ctx.save();
  ctx.fillStyle = '#fff';
  ctx.fillRect(x, y, w, h);
  ctx.translate(x + left, y + top);
  ctx.scale(unit, unit);
  ctx.setLineDash([]);
  ctx.fillStyle = '#fff2e9';
  ctx.fillRect(0, 0, tool.width, tool.height);
  ctx.lineCap = 'square';
  ctx.lineWidth = .025;
  ctx.strokeStyle = '#f2a499';
  ctx.beginPath();
  for (let i = 0; i <= tool.height; i++) { ctx.moveTo(0, i); ctx.lineTo(tool.width, i); }
  for (let i = 0; i <= tool.width; i++) { ctx.moveTo(i, 0); ctx.lineTo(i, tool.height); }
  ctx.stroke();

  function ring(target: Band | Cell, preview: boolean) {
    const pad = preview ? .025 : .095;
    const [x, y, width, height] = 'row' in target ? [target.column, target.row, 1, 1]
      : target.axis === 'row' ? [0, target.index, tool.width, 1] : [target.index, 0, 1, tool.height];
    const w = width - pad * 2, h = height - pad * 2;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x + pad, y + pad, w, h, .32);
    else ctx.rect(x + pad, y + pad, w, h);
    ctx.lineCap = 'butt';
    ctx.lineWidth = .065;
    ctx.fillStyle = preview ? '#ffcb4366' : '#36bda035';
    ctx.strokeStyle = preview ? '#855303' : '#187972';
    if (preview) ctx.setLineDash([.13, .07]);
    ctx.fill();
    ctx.stroke();
  }
  if (pose.axis) for (const index of pose.bands) ring({ axis: pose.axis, index }, false);
  if (focus) ring(focus, true);
  ctx.restore();
}

export function arrayInstruction(tool: Tool, pose: Pose, choice: ArrayChoice) {
  const task = tool.each ? '每' + tool.each + '格一组，' : '一共有几格？';
  const how = typeof choice === 'object' ? '横着圈？竖着圈？'
    : choice ? '点格子，再点取消'
    : pose.axis ? (tool.each ? '能圈几组？' : '再点同一组取消') : '横划或竖划';
  return <span className="bk-array-task"><span>{task}</span><span>{how}</span></span>;
}

export function ArrayControls({ pose, choice, choose, onAction }: Props) {
  function pick(axis: Axis) {
    if (typeof choice === 'object') onAction({ op: 'band', axis, index: choice[axis] });
    else choose(axis);
  }
  return <>{(['row', 'column'] as const).map(axis =>
    <button type="button" key={axis} className={'bk-array-' + axis} aria-pressed={(choice ?? pose.axis) === axis}
      onClick={() => pick(axis)}>{axis === 'row' ? '横着圈' : '竖着圈'}</button>)}</>;
}

export function ArrayCanvas({ tool, pose, choice, choose, readonly, onAction }: Props & { tool: Tool; readonly?: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const drag = useRef<{ id: number; x: number; y: number; cell: Cell }>();
  const [focus, setFocus] = useState<Band>();
  const w = tool.width * 120 + 48, h = tool.height * 120 + 48;
  const { left, top, unit } = layout(tool, w, h);
  const axis = typeof choice === 'string' ? choice : pose.axis;
  const packed = pose.bands.join(',');
  function paint(target?: Cell | Band) {
    const ctx = canvas.current?.getContext('2d');
    if (ctx) drawArray(ctx, tool, pose, 0, 0, w, h, target);
  }
  useLayoutEffect(() => {
    drag.current = undefined;
    paint(readonly ? undefined : focus ?? (typeof choice === 'object' ? choice : undefined));
  }, [w, h, pose.axis, packed, choice, focus, readonly]);

  function down(e: PointerEvent<HTMLCanvasElement>) {
    if (readonly || drag.current || e.button !== 0) return;
    const b = e.currentTarget.getBoundingClientRect();
    const column = Math.floor(((e.clientX - b.left) * w / b.width - left) / unit);
    const row = Math.floor(((e.clientY - b.top) * h / b.height - top) / unit);
    if (column < 0 || column >= tool.width || row < 0 || row >= tool.height) return;
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, cell: { row, column } };
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* 合成笔事件没有可捕获的指针 */ }
  }
  function follow(e: PointerEvent<HTMLCanvasElement>) {
    const d = drag.current;
    if (d?.id !== e.pointerId) return;
    const dx = Math.abs(e.clientX - d.x), dy = Math.abs(e.clientY - d.y);
    const tap = Math.max(dx, dy) < (e.pointerType === 'touch' ? 10 : 6);
    const direction = tap ? axis : dx > dy * 1.25 ? 'row' : dy > dx * 1.25 ? 'column' : null;
    const band = direction && { axis: direction, index: d.cell[direction] };
    if (e.type !== 'pointerup') return paint(band ?? (tap ? d.cell : undefined));
    drag.current = undefined;
    setFocus(undefined);
    paint(typeof choice === 'object' ? choice : undefined);
    if (band) onAction({ op: 'band', ...band });
    else if (tap) choose(d.cell);
  }
  function cancel(e: PointerEvent<HTMLCanvasElement>) {
    if (drag.current?.id !== e.pointerId) return;
    drag.current = undefined;
    paint(typeof choice === 'object' ? choice : undefined);
  }
  function key(e: KeyboardEvent) {
    if (readonly || drag.current || e.ctrlKey || e.altKey || e.metaKey) return;
    const dx = +(e.key === 'ArrowRight') - +(e.key === 'ArrowLeft');
    const dy = +(e.key === 'ArrowDown') - +(e.key === 'ArrowUp');
    if (dx || dy) {
      const axis = dy ? 'row' : 'column', last = (dy ? tool.height : tool.width) - 1;
      const index = focus?.axis === axis ? Math.max(0, Math.min(last, focus.index + (dx || dy))) : 0;
      setFocus({ axis, index });
    } else if (focus && (e.key === ' ' || e.key === 'Enter')) {
      if (!e.repeat) onAction({ op: 'band', ...focus });
    } else if (e.key === 'Escape') {
      choose(undefined);
      setFocus(undefined);
    } else return;
    e.preventDefault();
  }
  const label = focus && '第' + (focus.index + 1) + (focus.axis === 'row' ? '行' : '列')
    + (pose.axis === focus.axis && pose.bands.includes(focus.index) ? '已圈' : '未圈');
  return <>
    <canvas ref={canvas} className="bk-cut-grid" width={w} height={h} data-mode="array"
      data-left={left} data-top={top} data-unit={unit} data-axis={pose.axis ?? ''} data-bands={packed}
      tabIndex={readonly ? -1 : 0} role={readonly ? 'img' : 'application'}
      aria-label={readonly ? '圈一圈' : '圈一圈。上下键选行，左右键选列。按空格或回车圈选，再按取消。'}
      onPointerDown={down} onPointerMove={follow} onPointerUp={follow}
      onPointerCancel={cancel} onLostPointerCapture={cancel} onKeyDown={key} onBlur={() => setFocus(undefined)} />
    <span className="bk-array-announce" aria-live="polite">{label}</span>
  </>;
}
