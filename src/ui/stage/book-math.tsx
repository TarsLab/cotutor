/**
 * 随书讲解里的整组添减、数轴和实物分配。面板和给老师的题图按同一份摆法绘制，
 * 教师附图不带按钮和拖动预览。用画盘子的方框摆透明按钮，转屏后触点仍跟着盘子。
 */
import { useLayoutEffect, useRef, type KeyboardEvent, type PointerEvent } from 'react';
import type { BookCutAction, BookGridPose, BookGridTool, BookMathTool } from '../../schema/index.ts';

type Tool = Exclude<BookMathTool, BookGridTool | { mode: 'ride' | 'array' }>;
type Props = { tool: Tool; pose: BookGridPose; taking: boolean; onAction: (action: BookCutAction) => void };
type Ctx = CanvasRenderingContext2D;
type Box = { x: number; y: number; w: number; h: number };
const W = 1100, H = 700;
const stock: Box = { x: 20, y: 16, w: 1060, h: 230 };
const blue = '#377ecc', orange = '#db7527', ink = '#254d54';

function card(ctx: Ctx, b: Box, fill: string, stroke: string, radius = 28) {
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(b.x, b.y, b.w, b.h, radius);
  else ctx.rect(b.x, b.y, b.w, b.h);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = stroke;
  ctx.stroke();
}

function dot(ctx: Ctx, x: number, y: number, r: number, color: string) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, 2 * Math.PI);
  ctx.fill();
}

function item(ctx: Ctx, kind: 'cup' | 'counter', x: number, y: number, size: number) {
  if (kind === 'counter') {
    dot(ctx, x, y, size * .42, '#d57725');
    dot(ctx, x, y - size * .04, size * .39, '#ffad4a');
    dot(ctx, x - size * .11, y - size * .18, size * .095, '#ffd895');
    return;
  }
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  ctx.strokeStyle = '#3585ae';
  ctx.lineWidth = .044;
  ctx.fillStyle = '#ade3f8';
  ctx.beginPath();
  ctx.moveTo(-.39, -.36);
  ctx.lineTo(-.27, .37);
  ctx.bezierCurveTo(-.22, .47, .22, .47, .27, .37);
  ctx.lineTo(.39, -.36);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(0, -.36, .39, .095, 0, 0, 2 * Math.PI);
  ctx.fillStyle = '#f0fcff';
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-.23, -.15);
  ctx.lineTo(-.17, .24);
  ctx.lineWidth = .07;
  ctx.strokeStyle = '#fff';
  ctx.stroke();
  ctx.restore();
}

/** 只看此刻有几个来排布，不留暗示每份应有几个的空位。 */
function pack(box: Box, n: number, cap: number, draw: (x: number, y: number, size: number) => void, columns?: number) {
  let cols = 1, size = 0;
  for (let i = columns ?? 1; i <= (columns ?? n); i++) {
    const fit = Math.min((box.w - 32) / i, (box.h - 32) / Math.ceil(n / i));
    if (fit >= size) { cols = i; size = fit; }
  }
  size = Math.min(size, cap);
  for (let i = 0; i < n; i++) {
    const row = Math.floor(i / cols), count = columns ?? Math.min(cols, n - row * cols);
    draw(box.x + box.w / 2 + (i % cols - (count - 1) / 2) * size,
      box.y + box.h / 2 + (row - (Math.ceil(n / cols) - 1) / 2) * size, size);
  }
}

function boxes(count: number, top: number, cols: number, maxWidth: number): Box[] {
  const rows = Math.ceil(count / cols), w = Math.min(maxWidth, (W - 16) / cols), h = (H - top - 8) / rows;
  return Array.from({ length: count }, (_, i) => ({
    x: (W - cols * w) / 2 + i % cols * w + 10, y: top + Math.floor(i / cols) * h + 10, w: w - 20, h: h - 20,
  }));
}

function groups(ctx: Ctx, each: number, from: number, count: number) {
  // 与讲稿的点阵排法一致。先给添一组留位置，孩子添减时原来各组的圆点不重新编排。
  const dots = each <= 8 ? Math.min(4, each) : Math.ceil(Math.sqrt(each));
  const n = Math.max(count, Math.min(12, from + 1));
  const cols = n <= 3 ? n : n <= 6 ? Math.ceil(n / 2) : n <= 9 ? 3 : 4;
  boxes(n, 8, cols, 480).slice(0, Math.max(count, from, 1)).forEach((box, i) => {
    if (n <= 3) { box.h = 300; box.y = (H - box.h) / 2; }
    const added = i >= from, empty = i >= count;
    if (empty) ctx.setLineDash([15, 14]);
    card(ctx, box, empty ? '#fff' : added ? '#fff4df' : '#edf6fe', empty ? '#c8d7d8' : added ? '#efb167' : '#b6d7ee');
    ctx.setLineDash([]);
    if (!empty) pack(box, each, 108, (x, y, size) => dot(ctx, x, y, size * .34, added ? orange : blue), dots);
  });
}

/** 为下一跳留空。数字只写在起点及已经到过的刻度上，往回跳的弧线画在轴下。 */
function numberLine(ctx: Ctx, start: number, stride: number, jumps: number[]) {
  const path = [start, ...jumps], now = path[path.length - 1];
  const first = start % stride, last = first + Math.floor((100 - first) / stride) * stride;
  const low = Math.min(...path), high = Math.max(...path);
  const range = Math.min(last - first, Math.max(stride * 5, high - low + 2 * stride));
  const left = Math.max(first, Math.min(low - stride, last - range));
  const x = (value: number) => 74 + (value - left) * 952 / Math.max(1, range), y = 338;
  const pitch = x(left + stride) - x(left), rise = Math.min(162, 1.05 * pitch);
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.strokeStyle = ink;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(40, y); ctx.lineTo(1066, y);
  ctx.moveTo(1042, y - 18); ctx.lineTo(1066, y); ctx.lineTo(1042, y + 18);
  ctx.stroke();
  for (let v = left; v <= left + range; v++) {
    const big = (v - left) % stride === 0, h = big ? 18 : 8;
    ctx.fillStyle = big ? ink : '#9eb5b6';
    ctx.fillRect(x(v) - (big ? 3 : 1.5), y - h, big ? 6 : 3, h * 2);
  }
  for (let i = 1; i < path.length; i++) {
    const a = x(path[i - 1]), b = x(path[i]), d = Math.sign(b - a);
    const color = i === jumps.length ? orange : blue, end = y - d * 26;
    ctx.lineWidth = Math.min(9, pitch * .09);
    ctx.strokeStyle = color;
    ctx.beginPath();
    ctx.moveTo(a, end);
    ctx.bezierCurveTo(a, end - d * rise, b, end - d * rise, b, end);
    ctx.stroke();
    const arrow = Math.min(14, pitch * .13);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(b, end + d * 5);
    ctx.lineTo(b - arrow, end - d * arrow * 1.55);
    ctx.lineTo(b + arrow, end - d * arrow * 1.55);
    ctx.fill();
  }
  const font = Math.min(64, pitch * .5);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const visited = new Set(path);
  if (visited.size < path.length) {
    // 原路折返时两次同向跳跃的弧线完全重合，补上最近的落点次序。
    const trail = path.length > 9 ? ['…', ...path.slice(-8)] : path;
    ctx.font = '600 50px -apple-system, sans-serif';
    ctx.fillStyle = ink;
    ctx.fillText(trail.join(' → '), W / 2, 86, W - 80);
  }
  ctx.font = 'bold ' + font + 'px -apple-system, sans-serif';
  for (const value of visited) {
    const current = value === now;
    dot(ctx, x(value), y, current ? 20 : 12, current ? orange : blue);
    ctx.fillStyle = current ? '#b85413' : ink;
    ctx.fillText(String(value), x(value), 552);
  }
}

const plates = (count: number) => boxes(count, 264, count < 5 ? count : Math.ceil(count / 2), 540);
const used = (piles: number[]) => piles.reduce((a, b) => a + b, 0);

function share(ctx: Ctx, kind: 'cup' | 'counter', total: number, piles: number[]) {
  card(ctx, stock, '#edf7fb', '#c5e1ee');
  pack(stock, total - used(piles), 100, (x, y, size) => item(ctx, kind, x, y, size));
  plates(piles.length).forEach((b, i) => {
    card(ctx, b, '#e6f1ed', '#87b6a9', 56);
    card(ctx, { x: b.x + 13, y: b.y + 13, w: b.w - 26, h: b.h - 26 }, '#fff', '#c3ded6', 44);
    pack({ x: b.x + 7, y: b.y + 7, w: b.w - 14, h: b.h - 14 }, piles[i], 112, (x, y, size) => item(ctx, kind, x, y, size));
  });
}

export function drawMath(ctx: Ctx, tool: Tool, pose: BookGridPose, x: number, y: number, width: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(width / W, width / W);
  ctx.lineCap = 'butt';
  ctx.lineJoin = 'miter';
  ctx.setLineDash([]);
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, W, H);
  if (tool.mode === 'groups' && 'groups' in pose) groups(ctx, tool.each, tool.from, pose.groups);
  if (tool.mode === 'jump' && 'jumps' in pose) numberLine(ctx, tool.start, tool.stride, pose.jumps);
  if (tool.mode === 'share' && 'piles' in pose) share(ctx, tool.item, tool.total, pose.piles);
  ctx.restore();
}

function canStep(tool: Tool, pose: BookGridPose, delta: 1 | -1) {
  if ('groups' in pose) return pose.groups + delta >= 0 && pose.groups + delta <= 12;
  if (tool.mode !== 'jump' || !('jumps' in pose) || pose.jumps.length >= 20) return false;
  const next = (pose.jumps.at(-1) ?? tool.start) + delta * tool.stride;
  return next >= 0 && next <= 100;
}

export function MathControls({ tool, pose, onAction, taking, setTake }: Props & { setTake: (take: boolean) => void }) {
  if (tool.mode === 'share' && 'piles' in pose) return <>
    {'each' in tool && <button type="button" className="bk-math-plate" disabled={pose.piles.length >= 10}
      onClick={() => onAction({ op: 'plate' })}>添个盘</button>}
    <button type="button" className="bk-math-take" disabled={!pose.piles.some(Boolean)} aria-pressed={taking}
      onClick={() => setTake(!taking)}>{taking ? '取消' : '收一个'}</button>
  </>;
  if (tool.mode === 'share') return null;
  const add = tool.mode === 'groups';
  return <>{([-1, 1] as const).map(delta => <button key={delta} type="button"
    className={add ? delta < 0 ? 'bk-math-remove' : 'bk-math-add' : delta < 0 ? 'bk-math-left' : 'bk-math-right'}
    disabled={!canStep(tool, pose, delta)} onClick={() => onAction({ op: add ? 'group' : 'jump', delta })}>
    {add ? delta < 0 ? '拿一组' : '添一组' : delta < 0 ? '向左跳' : '向右跳'}
  </button>)}</>;
}

function position(b: Box) {
  return { left: b.x / W * 100 + '%', top: b.y / H * 100 + '%', width: b.w / W * 100 + '%', height: b.h / H * 100 + '%' };
}

const keys = {
  groups: '加号添一组，减号拿走一组',
  jump: '用左右方向键跳一步',
  share: '按数字键放一个，按住 Shift 和数字键收回一个，0 代表第十盘',
};

export function MathCanvas({ tool, pose, taking, readonly, onAction }: Props & { readonly?: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const drag = useRef<{ id: number; source: number; x: number; y: number }>();
  const piles = 'piles' in pose ? pose.piles : undefined;
  const rest = tool.mode === 'share' && piles ? tool.total - used(piles) : undefined;
  const targets = piles ? plates(piles.length) : [];
  const jumps = 'jumps' in pose ? pose.jumps.join(',') : undefined;
  const count = 'groups' in pose ? pose.groups : undefined;
  const packed = piles?.join(',');
  function paint() {
    const ctx = canvas.current?.getContext('2d');
    if (ctx) drawMath(ctx, tool, pose, 0, 0, W);
    return ctx;
  }
  useLayoutEffect(() => {
    drag.current = undefined;
    paint();
  }, [tool, jumps, count, packed, readonly]);

  function deal(pile: number, delta: 1 | -1) {
    if (readonly || !piles || pile < 0 || pile >= piles.length || (delta > 0 ? !rest : !piles[pile])) return;
    onAction({ op: 'deal', pile, delta });
  }
  function onKey(e: KeyboardEvent) {
    if (readonly || drag.current || e.altKey || e.ctrlKey || e.metaKey) return;
    if (tool.mode === 'share' && piles) {
      const digit = /^(Digit|Numpad)[0-9]$/.test(e.code) ? e.code.slice(-1) : e.key;
      if (/^[0-9]$/.test(digit)) deal((Number(digit) || 10) - 1, e.shiftKey || taking ? -1 : 1);
      else if ('each' in tool && (e.key === '+' || e.key === '=') && piles.length < 10) onAction({ op: 'plate' });
      else return;
    } else {
      const add = tool.mode === 'groups';
      const delta = e.key === 'ArrowRight' || (add && ['+', '='].includes(e.key)) ? 1
        : e.key === 'ArrowLeft' || (add && e.key === '-') ? -1 : 0;
      if (!delta) return;
      if (canStep(tool, pose, delta)) onAction({ op: add ? 'group' : 'jump', delta });
    }
    e.preventDefault();
  }
  function down(e: PointerEvent, source: number) {
    if (readonly || drag.current || e.button !== 0) return;
    drag.current = { id: e.pointerId, source, x: e.clientX, y: e.clientY };
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* 合成笔事件没有可捕获的指针 */ }
  }
  function cancel(e: PointerEvent) {
    if (drag.current?.id !== e.pointerId) return;
    drag.current = undefined;
    paint();
  }
  function follow(e: PointerEvent<HTMLDivElement>) {
    const d = drag.current;
    if (!d || e.pointerId !== d.id || tool.mode !== 'share' || !piles) return;
    const bounds = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - bounds.left) * W / bounds.width, y = (e.clientY - bounds.top) * H / bounds.height;
    const inside = (b: Box) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
    const to = targets.findIndex(inside);
    if (e.type === 'pointerup') {
      cancel(e);
      if (d.source === -1) deal(to, 1);
      else if (inside(stock)) deal(d.source, -1);
      else if (d.source === to && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 12) deal(to, taking ? -1 : 1);
      return;
    }
    if (d.source === -1 ? !rest : !piles[d.source]) return;
    const ctx = paint();
    if (!ctx) return;
    const target = d.source === -1 ? targets[to] : inside(stock) ? stock : undefined;
    if (target) card(ctx, target, '#1d8e7710', '#1d8e77', 46);
    item(ctx, tool.item, x, y, 95);
  }
  return <div className="bk-math-board" onKeyDown={onKey} onPointerMove={follow} onPointerUp={follow}
    onPointerCancel={cancel} onLostPointerCapture={cancel}>
    <canvas ref={canvas} className="bk-cut-grid" width={W} height={H} data-mode={tool.mode}
      data-groups={count} data-jumps={jumps} data-piles={packed} data-rest={rest}
      tabIndex={readonly ? -1 : 0} aria-label={readonly ? '教具' : keys[tool.mode]} />
    {!readonly && piles && <>
      <div className="bk-math-stock" style={position(stock)} onPointerDown={e => down(e, -1)} />
      {targets.map((b, i) => <button type="button" key={i} style={position(b)} className="bk-math-pile"
        data-pile={i} aria-label={'第' + (i + 1) + '盘，' + (taking ? '收回一个' : '放一个')}
        onPointerDown={e => down(e, i)} onClick={e => { if (!e.detail) deal(i, taking ? -1 : 1); }} />)}
    </>}
  </div>;
}
