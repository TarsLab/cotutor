/**
 * 分类、计数和装盒共用的实物盘。原图每件保留一个位置，可指回已经数过的那件。
 * 选中、悬停只在面板预览。落入一栏才送一步，老师附图和回放只画已经执行的动作。
 */
import { useLayoutEffect, useRef, useState, type PointerEvent } from 'react';
import type { SortTool } from '../../schema/book-sort.ts';
import { sortView } from '../../schema/book-sort-moves.ts';
import './book-sort.css';

type Props = {
  tool: SortTool; values: number[]; send: (input: number[]) => void;
  readonly?: boolean; paper?: HTMLCanvasElement; pageRatio?: number;
};
type Rect = { x: number; y: number; w: number; h: number };
type Drag = { id: number; from: number; x: number; y: number; moving: boolean };
type Ctx = CanvasRenderingContext2D;
const colors = ['#06766d', '#4258a2', '#ac5d16', '#8b458a', '#326d98', '#7b5c40', '#626699', '#12647c', '#975122', '#62588c'];
const W = 1100, H = 700;

function geometry(t: SortTool, values: number[], height: number) {
  const view = sortView(t, values), n = t.tokens.length, count = view.bins.length;
  const chart = t.style === 'chart', circle = t.style === 'circle', direct = circle || chart;
  const portrait = height > H;
  const columns = chart ? count : circle ? 4 : portrait ? Math.min(5, n) : Math.ceil(n / (n <= 16 ? 2 : n <= 21 ? 3 : 4));
  const binsTop = direct ? height - (portrait ? 122 : 94) : Math.round(height * 39 / 70);
  const cells = (length: number, cols: number, top: number, height: number): Rect[] => {
    const w = W / cols, h = height / Math.ceil(length / cols);
    return Array.from({ length }, (_, i) => ({ x: i % cols * w, y: top + Math.floor(i / cols) * h, w, h }));
  };
  const cards = t.lineSizes ? t.lineSizes.flatMap((size, row, lines) => {
    const h = (binsTop - 12) / lines.length;
    return cells(size, portrait && size > 6 ? Math.ceil(size / 2) : size, row * h, h);
  }) : cells(n, columns, 0, binsTop - 12);
  const binCols = direct || count <= 5 ? count : Math.ceil(count / 2);
  const targets = cells(count, binCols, binsTop, height - binsTop);
  return { ...view, portrait, chart, direct, cards, targets };
}

function tile(ctx: Ctx, { x, y, w, h }: Rect, fill: string, line = fill) {
  ctx.beginPath();
  ctx.roundRect(x + 4, y + 4, w - 8, h - 8, Math.min(18, h / 5));
  ctx.lineWidth = 3;
  ctx.strokeStyle = line;
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.stroke();
}

function text(ctx: Ctx, label: string, x: number, y: number, size: number, color: string, width: number) {
  ctx.font = '600 ' + size + 'px -apple-system, sans-serif';
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x, y, width);
}

function token(ctx: Ctx, t: SortTool, i: number, b: Rect, turn: number, paper?: HTMLCanvasElement, pageRatio?: number) {
  const { box, name } = t.tokens[i];
  ctx.save();
  ctx.translate(b.x + b.w / 2, b.y + b.h / 2);
  ctx.rotate(turn * Math.PI / 4);
  const w = Math.max(1, b.w - 14), h = Math.max(1, b.h - 14);
  if (box && paper?.width) {
    const [l, top, r, bottom] = box, dx = paper.width / 1000, dy = dx * (pageRatio ?? paper.height / paper.width);
    const sw = (r - l) * dx, sh = (bottom - top) * dy;
    const a = Math.abs(Math.cos(turn * Math.PI / 4)), c = Math.abs(Math.sin(turn * Math.PI / 4));
    const scale = Math.min(w / (a * sw + c * sh), h / (c * sw + a * sh));
    ctx.drawImage(paper, l * dx, top * dy, sw, sh, -sw * scale / 2, -sh * scale / 2, sw * scale, sh * scale);
  } else {
    text(ctx, name, 0, 0, Math.min(35, h * .66), '#20453f', w);
  }
  ctx.restore();
}

function paint(ctx: Ctx, tool: SortTool, values: number[], paper?: HTMLCanvasElement, pageRatio?: number,
  selected?: number, drag?: Drag, height = H) {
  const g = geometry(tool, values, height);
  ctx.save();
  ctx.setLineDash([]);
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, W, height);
  for (const [i, b] of g.cards.entries()) {
    const bin = g.positions[i], ink = bin < 0 ? '#49635e' : colors[bin], chosen = selected === i;
    ctx.save();
    if (!g.visible[i]) ctx.globalAlpha = .16;
    tile(ctx, b, chosen ? '#ffedbc' : '#fff', chosen ? '#c17a1e' : g.chart ? '#fff' : '#dce8e6');
    token(ctx, tool, i, b, g.angles[i] ?? 0, paper, pageRatio);
    if (bin >= 0) {
      if (g.direct) {
        ctx.beginPath();
        const radius = Math.min(b.w, b.h) * .47;
        ctx.ellipse(b.x + b.w / 2, b.y + b.h / 2, g.chart ? radius : b.w / 2 - 12,
          g.chart ? radius : b.h / 2 - 4, 0, 0, 2 * Math.PI);
        ctx.strokeStyle = '#245dba';
        ctx.lineWidth = 6;
        ctx.stroke();
      } else {
        ctx.fillStyle = ink;
        ctx.beginPath();
        ctx.arc(b.x + b.w - 22, b.y + 23, 19, 0, 2 * Math.PI);
        ctx.fill();
        text(ctx, String(bin + 1), b.x + b.w - 22, b.y + 24, 29, 'white', 30);
      }
    }
    ctx.restore();
  }
  for (const [i, b] of g.targets.entries()) {
    const { x, y, w, h } = b, ink = colors[i], list = g.groups[i];
    const hovering = drag?.moving && inside(b, drag.x, drag.y);
    tile(ctx, b, hovering ? '#ffedbc' : ink + '0d', ink);
    const label = g.direct ? g.bins[i] : (i + 1) + ' ' + g.bins[i];
    if (g.direct) {
      if (g.portrait) {
        text(ctx, label, x + w / 2, y + 34, 49, ink, w - 12);
        text(ctx, String(list.length), x + w / 2, y + h - 33, 49, ink, w - 12);
      } else text(ctx, label + '  ' + list.length, x + w / 2, y + h / 2, 42, ink, w - 24);
    } else {
      text(ctx, label, x + w / 2, y + 34, g.portrait ? 49 : 35, ink, w - 24);
      text(ctx, String(list.length), x + w / 2, y + h - 34, 46, ink, w - 22);
      if (tool.style === 'dots') {
        // 底线对齐，列高至少留六个圈，超过后一起缩小。
        const rows = Math.max(6, ...g.groups.map(a => a.length)), pitch = (h - 116) / rows;
        for (let j = 0; j < list.length; j++) {
          ctx.beginPath();
          ctx.arc(x + w / 2, y + h - 58 - (j + .5) * pitch, pitch * .41, 0, 2 * Math.PI);
          ctx.fillStyle = ink;
          ctx.fill();
        }
      } else if (list.length) {
        const high = h - 112, cols = Math.min(list.length, Math.max(1, Math.ceil(Math.sqrt(list.length * w / high))));
        const cw = (w - 20) / cols, ch = high / Math.ceil(list.length / cols);
        list.forEach((j, k) => token(ctx, tool, j, {
          x: x + 10 + (k % cols) * cw, y: y + 56 + Math.floor(k / cols) * ch, w: cw, h: ch,
        }, g.angles[j] ?? 0, paper, pageRatio));
      }
    }
  }
  if (drag?.moving) {
    const b = { x: drag.x - 60, y: drag.y - 54, w: 120, h: 108 };
    tile(ctx, b, '#fff7d7', '#c17a1e');
    token(ctx, tool, drag.from, b, g.angles[drag.from] ?? 0, paper, pageRatio);
  }
  ctx.restore();
}

/** 示范和交题用同样的编号。抬头指明切换过的标准和保留下来的那一类。 */
export function drawSort(ctx: Ctx, tool: SortTool, values: number[], x: number, y: number, width: number,
  paper?: HTMLCanvasElement, pageRatio?: number) {
  const scope = tool.rules.flatMap((r, i) => values[2 + i] < 0 ? [] : [r.bins[values[2 + i]]]);
  const title = (scope.length ? scope.join('、') + '里面 · ' : '') + tool.rules[values[0]].name;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(width / W, width / W);
  ctx.fillStyle = 'white';
  ctx.fillRect(0, 0, W, H);
  text(ctx, title, W / 2, 25, 38, '#24524b', W - 12);
  ctx.translate(0, 50);
  ctx.scale(1, (H - 50) / H);
  paint(ctx, tool, values, paper, pageRatio);
  ctx.restore();
}

function inside(b: Rect, x: number, y: number) {
  return x >= b.x && y >= b.y && x < b.x + b.w && y < b.y + b.h;
}

const style = (b: Rect, height: number) => ({
  left: b.x / W * 100 + '%', top: b.y / height * 100 + '%', width: b.w / W * 100 + '%', height: b.h / height * 100 + '%',
});

export function SortCanvas({ tool, values, readonly, send, paper, pageRatio }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null), drag = useRef<Drag>();
  const [selected, select] = useState<number>();
  // 窄屏把图卡区加高，仍按原比例画每张卡。示范与交图保持横版。
  const [height, setHeight] = useState(H);
  useLayoutEffect(() => {
    const phone = matchMedia('(max-width: 575px) and (min-height: 650px)');
    const adjust = () => setHeight(phone.matches ? 1500 : H);
    adjust();
    phone.addEventListener('change', adjust);
    return () => phone.removeEventListener('change', adjust);
  }, []);
  const key = values.join(','), g = geometry(tool, values, height);
  const controls = tool.rules.length > 1 || tool.rotate || tool.style === 'boxes';
  const active = selected !== undefined && g.visible[selected] ? selected : undefined;
  function draw(d?: Drag) {
    const ctx = canvas.current?.getContext('2d');
    if (ctx) paint(ctx, tool, values, paper, pageRatio, d ? d.from : active, d, height);
  }
  useLayoutEffect(() => { drag.current = undefined; select(undefined); }, [tool, key, readonly, height]);
  useLayoutEffect(() => { draw(); }, [tool, key, active, paper, pageRatio, height]);
  function move(input: number[]) {
    if (readonly) return;
    select(undefined);
    send(input);
  }
  function card(i: number) {
    if (readonly || !g.visible[i]) return;
    if (g.direct) move([0, i, g.positions[i] < 0 ? i % g.bins.length : -1]);
    else if (active !== i) select(i);
    else if (g.positions[i] >= 0) move([0, i, -1]);
    else select(undefined);
  }
  function drop(i: number, bin: number) {
    if (g.positions[i] === bin) select(undefined);
    else move([0, i, bin]);
  }
  function update(e: PointerEvent, d: Drag) {
    const rect = canvas.current!.getBoundingClientRect();
    d.x = (e.clientX - rect.left) / rect.width * W;
    d.y = (e.clientY - rect.top) / rect.height * height;
    d.moving = !g.direct && !inside(g.cards[d.from], d.x, d.y);
  }
  function start(e: PointerEvent<HTMLDivElement>) {
    if (readonly || drag.current || e.button !== 0) return;
    const point = { id: e.pointerId, x: 0, y: 0, moving: false, from: 0 };
    update(e, point);
    point.from = g.cards.findIndex(b => inside(b, point.x, point.y));
    if (point.from < 0) {
      const bin = g.targets.findIndex(b => inside(b, point.x, point.y));
      if (bin >= 0 && active !== undefined) drop(active, bin);
      return;
    }
    if (!g.visible[point.from]) return;
    point.moving = false;
    drag.current = point;
    e.currentTarget.setPointerCapture(e.pointerId);
    draw(point);
  }
  function track(e: PointerEvent<HTMLDivElement>) {
    const d = drag.current;
    if (d?.id !== e.pointerId) return;
    update(e, d);
    if (e.type === 'pointermove') { draw(d); return; }
    drag.current = undefined;
    draw();
    if (e.type !== 'pointerup') return;
    const bin = g.targets.findIndex(b => inside(b, d.x, d.y));
    if (!g.direct && bin >= 0) drop(d.from, bin);
    else if (inside(g.cards[d.from], d.x, d.y)) card(d.from);
  }
  return <div className="bk-sort-board" data-rule={g.rule} data-sort={tool.style} data-counts={g.groups.map(a => a.length).join(',')}>
    {controls && <div className="bk-sort-options">
      {tool.rules.length > 1 && <select aria-label="分类标准" disabled={readonly} value={g.rule} onChange={e => move([1, Number(e.target.value)])}>
        {tool.rules.map((r, i) => <option key={i} value={i}>{r.name}</option>)}
      </select>}
      {tool.rules.map((r, i) => g.rule !== i && g.placements[i].some(k => k >= 0) && <select key={i} aria-label={'只看' + r.name} disabled={readonly} value={values[2 + i]}
        onChange={e => move([4, i, Number(e.target.value)])}>
        <option value={-1}>{r.name} · 全部</option>
        {r.bins.map((b, j) => <option value={j} key={j} disabled={!g.placements[i].includes(j)}>只看{b}</option>)}
      </select>)}
      {tool.rotate && <button type="button" disabled={readonly || active === undefined}
        onClick={() => active !== undefined && move([2, active])}>转卡</button>}
      {tool.style === 'boxes' && <select aria-label="盒数" value={values[1]} disabled={readonly}
        onChange={e => move([3, Number(e.target.value)])}>
        {tool.tokens.map((_, i) => <option key={i} value={i + 1} disabled={g.positions.some(p => p > i)}>摆 {i + 1} 个盒子</option>)}
      </select>}
    </div>}
    <div className="bk-sort-surface" style={{ width: 'min(100%, calc((var(--work-room) - ' + (controls ? 48 : 0) + 'px) * ' + W / height + '))' }}
      onPointerDown={start} onPointerMove={track} onPointerUp={track}
      onPointerCancel={track} onLostPointerCapture={track}>
      <canvas className="bk-cut-grid" data-mode="sort" ref={canvas} width={W} height={height} aria-label={tool.instruction} />
      {!readonly && <>
        {g.cards.map((b, i) => <button key={i} type="button" data-token={i} style={style(b, height)} disabled={!g.visible[i]}
          aria-label={'第' + (i + 1) + '张' + tool.tokens[i].name + (g.positions[i] < 0 ? '' : '，已放入' + g.bins[g.positions[i]])}
          aria-pressed={g.direct ? g.positions[i] >= 0 : active === i} onClick={e => { if (!e.detail) card(i); }} />)}
        {!g.direct && g.targets.map((b, i) => <button key={'bin' + i} type="button" data-bin={i} style={style(b, height)}
          aria-label={g.bins[i] + '，现有' + g.groups[i].length} onClick={e => { if (!e.detail && active !== undefined) drop(active, i); }} />)}
      </>}
    </div>
  </div>;
}
