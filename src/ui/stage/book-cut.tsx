/**
 * 数学二上第 76 页的点排、平移和切拼。舞台和给老师看的题图共用画法，拖动中只在本地预览，
 * 松手才按格送一步，避免把手指经过的每个位置都记成孩子的尝试。
 */
import { useLayoutEffect, useRef, type KeyboardEvent, type PointerEvent } from 'react';
import { cutStart, cutTiles, gridLabels, gridMode } from '../../chalk/kit/book-cut.ts';
import type { BookCutAction, BookCutState, BookGridPose } from '../../schema/index.ts';
import './book-cut.css';

const cols = 11, rows = 7;
export const cutHeight = (width: number) => width * rows / cols;
// 三图沿用楼梯的格坐标，原点在画布左上向内一格。前两图只有四排，垂直居中。
const rowCount = 4, rowWidth = 8, rowTop = (rows - rowCount) / 2 - 1, rowLeft = (cols - rowWidth) / 2 - 1;
function atStart(p: BookGridPose) {
  if ('rows' in p) return !p.rows.length;
  if ('shift' in p) return p.shift === 0;
  return p.x === cutStart.x && p.y === cutStart.y && p.turns === cutStart.turns;
}
const instruction = {
  rows: '一排一排点亮，数一数',
  slide: '拖动橙色的两排，试着对齐',
  stair: '拖动橙色块，拼成正方形',
};
const keyboard = {
  rows: '用上下键选排，空格键点亮或熄灭',
  slide: '用左右键移动',
  stair: '用方向键移动',
};
const blue = '#65a4e5', orange = '#f69a43';

function drawTiles(ctx: CanvasRenderingContext2D, pose: BookGridPose, angle = 0) {
  ctx.fillStyle = '#fff';
  ctx.fillRect(-1, -1, cols, rows);
  ctx.fillStyle = '#cedbd8';
  const x0 = 'rows' in pose ? rowLeft : 0, y0 = 'turns' in pose ? 0 : rowTop;
  for (let x = x0; x < cols - x0; x++) for (let y = y0; y < rows - y0; y++) {
    ctx.beginPath();
    ctx.arc(x - .5, y - .5, .036, 0, 2 * Math.PI);
    ctx.fill();
  }
  function tile(x: number, y: number, color: string, stacked = false) {
    ctx.save();
    ctx.translate(x, y);
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(.025, .025, .95, .95, .09);
    else ctx.rect(.025, .025, .95, .95);
    ctx.clip();
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, 1, 1);
    if (stacked) {
      // 叠住时仍能看到两种颜色，孩子可以自己分开再摆。
      ctx.strokeStyle = blue;
      ctx.lineWidth = .16;
      ctx.beginPath();
      for (let i = 0; i < 2; i += .4) { ctx.moveTo(i, 0); ctx.lineTo(i - 1, 1); }
      ctx.stroke();
    }
    ctx.fillStyle = '#fff4';
    ctx.fillRect(0, 0, 1, .09);
    ctx.fillStyle = '#30241418';
    ctx.fillRect(0, .88, 1, .12);
    ctx.restore();
  }
  if (!('turns' in pose)) {
    for (let row = 0; row < rowCount; row++) {
      const middle = row === 1 || row === 2;
      const lit = 'rows' in pose ? pose.rows.includes(row) : middle;
      const start = 'rows' in pose ? rowLeft : middle ? pose.shift : 1;
      for (let i = 0; i < rowWidth; i++) tile(start + i, rowTop + row, lit ? orange : blue);
    }
    return;
  }
  const { fixed, moving, overlap } = cutTiles(pose);
  for (const [x, y] of fixed) tile(x, y, blue);
  if (angle) {
    ctx.translate(pose.x + 2, pose.y + 2);
    ctx.rotate(angle);
    ctx.translate(-pose.x - 2, -pose.y - 2);
  }
  for (const [x, y] of moving) tile(x, y, orange, !angle && overlap.some(([a, b]) => a === x && b === y));
  if (!angle && atStart(pose)) {
    ctx.strokeStyle = '#4a5056';
    ctx.lineWidth = .055;
    ctx.setLineDash([.14, .10]);
    ctx.beginPath();
    ctx.moveTo(4, .9);
    ctx.lineTo(4, 5.1);
    ctx.stroke();
  }
}

/** 题图左上角为 (x,y)，三种摆法都占 11 × 7 格。 */
export function drawCut(ctx: CanvasRenderingContext2D, pose: BookGridPose, x: number, y: number, width: number, angle = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(width / cols, width / cols);
  ctx.translate(1, 1);
  drawTiles(ctx, pose, angle);
  ctx.restore();
}

type Props = {
  state: BookCutState;
  onAction: (action: BookCutAction) => void;
  onDemo: () => void;
  onHint?: () => void;
  suggestion?: 'hint' | 'example';
  readonly?: boolean;
};

export function BookCutPanel({ state, onAction, onDemo, onHint, suggestion, readonly }: Props) {
  const { pose } = state, mode = gridMode(pose);
  const stair = 'turns' in pose ? pose : undefined;
  const litRows = 'rows' in pose ? pose.rows.join(',') : undefined;
  const shift = 'shift' in pose ? pose.shift : undefined;
  const canvas = useRef<HTMLCanvasElement>(null);
  const previous = useRef(pose);
  const frame = useRef(0);
  const focusRow = useRef<number>();
  const drag = useRef<{ id: number; x: number; y: number; unit: number; row: number } | null>(null);
  function paint(p: BookGridPose, angle = 0) {
    const c = canvas.current, ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    drawCut(ctx, p, 0, 0, c.width, angle);
    // 键盘焦点只在孩子屏幕上显示，不能画进交给老师的图。
    if ('rows' in p && focusRow.current !== undefined) {
      const unit = c.width / cols;
      ctx.lineWidth = .06 * unit;
      ctx.strokeStyle = '#164c44';
      ctx.strokeRect((1 + rowLeft) * unit, (1 + rowTop + focusRow.current) * unit, rowWidth * unit, unit);
    }
  }
  useLayoutEffect(() => {
    const old = previous.current;
    previous.current = pose;
    drag.current = null;
    if ('turns' in old && 'turns' in pose && old.x === pose.x && old.y === pose.y && (old.turns + 1) % 4 === pose.turns &&
        !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const start = performance.now();
      const turn = () => {
        const left = Math.max(0, 1 - (performance.now() - start) / 210);
        paint(pose, Math.PI / 2 * left * left);
        if (left) frame.current = requestAnimationFrame(turn);
      };
      turn();
    } else paint(pose);
    return () => cancelAnimationFrame(frame.current);
  }, [stair?.x, stair?.y, stair?.turns, litRows, shift, readonly, state.revision]);

  function down(e: PointerEvent<HTMLCanvasElement>) {
    if (readonly || drag.current || e.button !== 0) return;
    const rect = e.currentTarget.getBoundingClientRect(), unit = rect.width / cols;
    const x = (e.clientX - rect.left) / unit - 1, y = (e.clientY - rect.top) / unit - 1;
    const row = Math.floor(y - rowTop);
    if ('rows' in pose) {
      if (row < 0 || row >= rowCount || x < rowLeft || x >= rowLeft + rowWidth) return;
    } else if ('shift' in pose) {
      if ((row !== 1 && row !== 2) || x < pose.shift || x >= pose.shift + rowWidth) return;
    } else if (!cutTiles(pose).moving.some(([a, b]) => x >= a && x < a + 1 && y >= b && y < b + 1)) return;
    cancelAnimationFrame(frame.current);
    focusRow.current = undefined;
    paint(pose);
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, unit, row };
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* 合成笔事件没有可捕获的指针 */ }
  }

  function move(dx: number, dy: number, commit: boolean) {
    if ('shift' in pose) {
      const next = Math.min(2, Math.max(-1, Math.round(pose.shift + dx)));
      if (!commit) paint({ shift: next });
      else if (next !== pose.shift) onAction({ op: 'slide', shift: next });
    } else if ('turns' in pose) {
      const x = Math.min(6, Math.max(-1, Math.round(pose.x + dx)));
      const y = Math.min(2, Math.max(-1, Math.round(pose.y + dy)));
      if (!commit) paint({ ...pose, x, y });
      else if (x !== pose.x || y !== pose.y) onAction({ op: 'move', x, y });
    }
  }
  function follow(e: PointerEvent<HTMLCanvasElement>) {
    const d = drag.current;
    if (!d || e.pointerId !== d.id) return;
    const up = e.type === 'pointerup';
    const dx = (e.clientX - d.x) / d.unit, dy = (e.clientY - d.y) / d.unit;
    if (up) drag.current = null;
    if ('rows' in pose) {
      if (Math.hypot(dx, dy) > .5) drag.current = null;
      else if (up) onAction({ op: 'row', row: d.row });
    } else {
      if (up) paint(pose);
      move(dx, dy, up);
    }
  }
  function cancel(e: PointerEvent<HTMLCanvasElement>) {
    if (drag.current?.id !== e.pointerId) return;
    drag.current = null;
    paint(pose);
  }
  function onKey(e: KeyboardEvent<HTMLCanvasElement>) {
    if (readonly || drag.current || e.ctrlKey || e.altKey || e.metaKey) return;
    const dx = +(e.key === 'ArrowRight') - +(e.key === 'ArrowLeft');
    const dy = +(e.key === 'ArrowDown') - +(e.key === 'ArrowUp');
    if ('rows' in pose) {
      const direct = /^[1-4]$/.test(e.key);
      if (!dy && !direct && e.key !== ' ' && e.key !== 'Enter') return;
      e.preventDefault();
      const row = direct ? Number(e.key) - 1 : Math.min(rowCount - 1, Math.max(0, (focusRow.current ?? 0) + dy));
      focusRow.current = row;
      paint(pose);
      if (!dy && !e.repeat) onAction({ op: 'row', row });
    } else if (dx || (dy && stair)) {
      e.preventDefault();
      move(dx, dy, true);
    }
  }
  const stop = (e: PointerEvent) => e.stopPropagation();
  return <div className="bk-cut-backdrop" onPointerDown={stop} onPointerMove={stop} onPointerUp={stop}
    onPointerCancel={stop} onWheel={e => e.stopPropagation()}>
    <section className="bk-cut-panel" aria-label={gridLabels[mode]}>
      <div className="bk-cut-head">
        <span>{readonly ? gridLabels[mode] : instruction[mode]}</span>
        {!readonly && <button type="button" className="bk-cut-close" onClick={() => onAction({ op: 'close' })}>收起</button>}
      </div>
      <canvas ref={canvas} className="bk-cut-grid" width={cols * 100} height={rows * 100}
        data-mode={mode} data-rows={litRows} data-shift={shift}
        data-x={stair?.x} data-y={stair?.y} data-turns={stair?.turns} data-overlap={stair && cutTiles(stair).overlap.length}
        aria-label={readonly ? gridLabels[mode] : instruction[mode] + '，也可以' + keyboard[mode]} tabIndex={readonly ? -1 : 0}
        onPointerDown={down} onPointerMove={follow} onPointerUp={follow} onPointerCancel={cancel} onLostPointerCapture={cancel}
        onKeyDown={onKey}
        onFocus={e => {
          if (readonly || mode !== 'rows' || !CSS.supports('selector(:focus-visible)') || !e.currentTarget.matches(':focus-visible')) return;
          focusRow.current = 0;
          paint(pose);
        }}
        onBlur={() => { if (focusRow.current !== undefined) { focusRow.current = undefined; paint(pose); } }} />
      {!readonly && <div className="bk-cut-tools" data-count={3 + Number(!!stair) + Number(!!onHint)}>
        {stair && <button type="button" className="bk-cut-turn" onClick={() => onAction({ op: 'turn' })}>转一转</button>}
        <button type="button" className="bk-cut-undo" disabled={!state.history.length} onClick={() => onAction({ op: 'undo' })}>退一步</button>
        <button type="button" className="bk-cut-reset" disabled={atStart(pose)} onClick={() => onAction({ op: 'reset' })}>重来</button>
        {onHint && <button type="button" className="bk-cut-hint" data-suggested={suggestion === 'hint' || undefined} onClick={onHint}>给点提示</button>}
        <button type="button" className="bk-cut-demo" data-suggested={suggestion === 'example' || undefined} onClick={onDemo}>看示范</button>
      </div>}
    </section>
  </div>;
}
