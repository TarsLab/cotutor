/**
 * 课本的方格切拼。舞台和给老师看的题图共用画法，拖动中只在本地预览，
 * 松手才按格送一步，避免把手指经过的每个位置都记成孩子的尝试。
 */
import { useLayoutEffect, useRef, type PointerEvent } from 'react';
import { cutStart, cutTiles } from '../../chalk/kit/book-cut.ts';
import type { BookCutAction, BookCutPose, BookCutState } from '../../schema/index.ts';
import './book-cut.css';

const cols = 11, rows = 7;
export const cutHeight = (width: number) => width * rows / cols;
const atStart = (p: BookCutPose) => p.x === cutStart.x && p.y === cutStart.y && p.turns === cutStart.turns;
const blue = '#65a4e5', orange = '#f69a43';

function drawTiles(ctx: CanvasRenderingContext2D, pose: BookCutPose, angle = 0) {
  const { fixed, moving, overlap } = cutTiles(pose);
  ctx.fillStyle = '#fff';
  ctx.fillRect(-1, -1, cols, rows);
  ctx.fillStyle = '#cedbd8';
  for (let x = 0; x < cols; x++) for (let y = 0; y < rows; y++) {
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

/** 题图左上角为 (x,y)，原图四周各留一格。 */
export function drawCut(ctx: CanvasRenderingContext2D, pose: BookCutPose, x: number, y: number, width: number, angle = 0) {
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
  const { pose } = state;
  const canvas = useRef<HTMLCanvasElement>(null);
  const previous = useRef(pose);
  const frame = useRef(0);
  const drag = useRef<{ id: number; x: number; y: number; unit: number } | null>(null);
  function paint(p: BookCutPose, angle = 0) {
    const c = canvas.current, ctx = c?.getContext('2d');
    if (c && ctx) drawCut(ctx, p, 0, 0, c.width, angle);
  }
  useLayoutEffect(() => {
    const old = previous.current;
    previous.current = pose;
    drag.current = null;
    if (old.x === pose.x && old.y === pose.y && (old.turns + 1) % 4 === pose.turns &&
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
  }, [pose.x, pose.y, pose.turns, readonly, state.revision]);

  function down(e: PointerEvent<HTMLCanvasElement>) {
    if (readonly || drag.current || e.button !== 0) return;
    const rect = e.currentTarget.getBoundingClientRect(), unit = rect.width / cols;
    const x = (e.clientX - rect.left) / unit - 1, y = (e.clientY - rect.top) / unit - 1;
    if (!cutTiles(pose).moving.some(([a, b]) => x >= a && x < a + 1 && y >= b && y < b + 1)) return;
    cancelAnimationFrame(frame.current);
    paint(pose);
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, unit };
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* 合成笔事件没有可捕获的指针 */ }
  }

  function move(x: number, y: number, commit: boolean) {
    x = Math.min(6, Math.max(-1, Math.round(x)));
    y = Math.min(2, Math.max(-1, Math.round(y)));
    if (!commit) paint({ ...pose, x, y });
    else if (x !== pose.x || y !== pose.y) onAction({ op: 'move', x, y });
  }
  function follow(e: PointerEvent<HTMLCanvasElement>) {
    const d = drag.current;
    if (!d || e.pointerId !== d.id) return;
    const up = e.type === 'pointerup';
    if (up) { drag.current = null; paint(pose); }
    move(pose.x + (e.clientX - d.x) / d.unit, pose.y + (e.clientY - d.y) / d.unit, up);
  }
  function cancel(e: PointerEvent<HTMLCanvasElement>) {
    if (drag.current?.id !== e.pointerId) return;
    drag.current = null;
    paint(pose);
  }
  const overlap = cutTiles(pose).overlap.length;
  const stop = (e: PointerEvent) => e.stopPropagation();
  return <div className="bk-cut-backdrop" onPointerDown={stop} onPointerMove={stop} onPointerUp={stop}
    onPointerCancel={stop} onWheel={e => e.stopPropagation()}>
    <section className="bk-cut-panel" aria-label="方格切拼">
      <div className="bk-cut-head">
        <span>{readonly ? '方格切拼' : '拖动橙色块，拼成正方形'}</span>
        {!readonly && <button type="button" className="bk-cut-close" onClick={() => onAction({ op: 'close' })}>收起</button>}
      </div>
      <canvas ref={canvas} className="bk-cut-grid" width={cols * 100} height={rows * 100}
        data-x={pose.x} data-y={pose.y} data-turns={pose.turns} data-overlap={overlap}
        aria-label={readonly ? '方格拼图' : '拖动橙色块，也可以用方向键移动'} tabIndex={readonly ? -1 : 0}
        onPointerDown={down} onPointerMove={follow} onPointerUp={follow} onPointerCancel={cancel} onLostPointerCapture={cancel}
        onKeyDown={e => {
          if (readonly || drag.current) return;
          const dx = +(e.key === 'ArrowRight') - +(e.key === 'ArrowLeft');
          const dy = +(e.key === 'ArrowDown') - +(e.key === 'ArrowUp');
          if (dx || dy) { e.preventDefault(); move(pose.x + dx, pose.y + dy, true); }
        }} />
      {!readonly && <div className="bk-cut-tools" data-hint={!!onHint}>
        <button type="button" className="bk-cut-turn" onClick={() => onAction({ op: 'turn' })}>转一转</button>
        <button type="button" className="bk-cut-undo" disabled={!state.history.length} onClick={() => onAction({ op: 'undo' })}>退一步</button>
        <button type="button" className="bk-cut-reset" disabled={atStart(pose)} onClick={() => onAction({ op: 'reset' })}>重来</button>
        {onHint && <button type="button" className="bk-cut-hint" data-suggested={suggestion === 'hint' || undefined} onClick={onHint}>给点提示</button>}
        <button type="button" className="bk-cut-demo" data-suggested={suggestion === 'example' || undefined} onClick={onDemo}>看示范</button>
      </div>}
    </section>
  </div>;
}
