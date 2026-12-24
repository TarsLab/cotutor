/**
 * 小导游、数线段和点连接头。孩子操作、老师示范和交图共用画布坐标，触点也在绘图时取出。
 * 拖动中的影子、两端中先点的那一端只留在本机，松开确认后才改变课状态。
 */
import { useLayoutEffect, useRef, useState, type PointerEvent } from 'react';
import type { RouteTool } from '../../schema/book-route.ts';
import { legacyRouteGrid, routePiece, routeTurnDelta } from '../../schema/book-route-moves.ts';
import './book-route.css';

type P = [number, number];
type Hit = { xy: P; w: number; h: number; name: string; angle?: number } & (
  | { type: 'action'; input: number[] }
  | { type: 'token' | 'room' | 'join' | 'cut' | 'piece'; id: number }
);
type Props = { tool: RouteTool; values: number[]; send: (input: number[]) => void; readonly?: boolean; paper?: HTMLCanvasElement; pageRatio?: number };
const ink = '#23423f', mint = '#187565', blue = '#2670a3', gold = '#b56216';
const center: P = [550, 350];
const cross: P[] = [[550, 95], [853, 350], [550, 605], [247, 350]];
const compass = ['北', '东', '南', '西'];

function splitBoard({ cols, rows } = legacyRouteGrid) {
  const side = Math.min(760 / cols, 380 / rows);
  const point = (x: number, y: number): P => [550 + side * (x - cols / 2), 350 + side * (y - rows / 2)];
  return { side, point, cols, rows, count: cols + rows - 2 };
}

function board(ctx: CanvasRenderingContext2D, tool: RouteTool, v: number[], pick?: Hit, ghost?: P, paper?: HTMLCanvasElement) {
  const m = tool.map, hits: Hit[] = [];
  function box([x, y]: P, w: number, h: number, fill: string, border = '', radius = 24) {
    ctx.beginPath();
    ctx.roundRect(x - w / 2, y - h / 2, w, h, radius);
    ctx.fillStyle = fill;
    ctx.fill();
    if (border) {
      ctx.strokeStyle = border;
      ctx.lineWidth = 4;
      ctx.stroke();
    }
  }
  function dot([x, y]: P, radius: number, fill: string) {
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
  }
  function text([x, y]: P, value: string, size = 42, fill = ink, max = 1060) {
    ctx.font = '600 ' + size + 'px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = fill;
    ctx.fillText(value, x, y, max);
  }
  function line([x, y]: P, [a, b]: P, fill = ink, w = 8) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(a, b);
    ctx.strokeStyle = fill;
    ctx.lineWidth = w;
    ctx.lineCap = 'round';
    ctx.stroke();
  }
  function action(xy: P, w: number, h: number, name: string, input: number[]) {
    hits.push({ xy, w, h, name, type: 'action', input });
  }
  function compassNorth(x: number, y: number) {
    line([x, y], [x, y + 52], '#b94238', 7);
    line([x, y], [x - 15, y + 28], '#b94238', 7);
    line([x, y], [x + 15, y + 28], '#b94238', 7);
    text([x, y - 32], '北', 36, '#98352d');
  }
  function arrow(from: P, to: P, width: number, height: number) {
    const r = Math.atan2(to[1] - from[1], to[0] - from[0]);
    const inset = Math.min(width / Math.abs(Math.cos(r)), height / Math.abs(Math.sin(r))) / 2 + 5;
    const pt = (d: number, bias = 0): P => [to[0] - d * Math.cos(r + bias), to[1] - d * Math.sin(r + bias)];
    const head = pt(inset);
    line(from, head, '#fff', 18);
    line(from, head, gold, 10);
    line(head, pt(inset + 22, .2), gold, 10);
    line(head, pt(inset + 22, -.2), gold, 10);
  }
  function trace(path: number[], positions: P[], width: number, height: number) {
    for (let j = 1; j < path.length; j++) arrow(positions[path[j - 1]], positions[path[j]], width, height);
  }
  box(center, 1100, 700, '#f2f8f6', '', 30);
  if (m.kind === 'face' || m.kind === 'compass' || m.kind === 'cube') {
    for (const delta of [-1, 1]) {
      const xy: P = [delta < 0 ? 140 : 960, 592], title = delta < 0 ? '↶ 左转' : '右转 ↷';
      box(xy, 224, 110, '#fff', mint, 52);
      text(xy, title, 43, mint);
      action(xy, 238, 155, title, [routeTurnDelta(tool, delta)]);
    }
    if (m.kind === 'face') {
      const facing = v[0];
      cross.forEach((p, i) => {
        box(p, 244, 108, '#fff', '#96bab0');
        text(p, m.places[i], 46, ink, 220);
      });
      // 小导游面朝箭头。伸手以本人左右为准，转身时校园始终不动。
      ctx.save();
      ctx.translate(...center);
      ctx.rotate(facing * Math.PI / 2);
      line([0, -72], [0, -144], mint, 18);
      line([0, -144], [-28, -112], mint, 14);
      line([0, -144], [28, -112], mint, 14);
      for (const hand of [0, 1]) {
        const dir = hand ? 1 : -1, side = (facing + (hand ? 1 : 3)) % 4;
        const isOut = v[1] === hand;
        line([dir * 54, 0], [dir * 132, 0], isOut ? gold : '#92c7b6', 29);
        dot([dir * 130, 0], 31, isOut ? gold : '#b4dccc');
        const xy: P = [550 + [0, 130, 0, -130][side], 350 + [-130, 0, 130, 0][side]];
        action(xy, 158, 158, hand ? '伸右手' : '伸左手', [0, hand]);
      }
      dot([0, 0], 78, mint);
      dot([0, -9], 61, '#f7cd99');
      dot([0, 10], 56, '#614934');
      ctx.restore();
    } else if (m.kind === 'compass') {
      box(center, 626, 626, '#fffcf0', '#b2cbbf');
      cross.forEach((p, i) => {
        const xy: P = [550 + (p[0] - 550) * .8, 350 + (p[1] - 350) * .97];
        const title = compass[(v[0] + i) % 4];
        line(center, xy, '#9fb4ac', 5);
        dot(xy, 67, v[1] === i ? mint : '#e2efea');
        text(xy, title, 60, v[1] === i ? '#fff' : ink);
        action(xy, 167, 167, title, [0, i]);
      });
      dot(center, 17, ink);
    } else {
      // 绕竖轴转动，编号跟着顶点走。斜投影让背面的角也能点到。
      const view: P[] = [[425, 245], [825, 188], [675, 62], [275, 119]];
      const points = Array.from({ length: 8 }, (_, i): P => {
        const [x, y] = view[(i + v[0]) % 4];
        return [x, y + (i >= 4 ? 390 : 0)];
      });
      for (let i = 0; i < 4; i++) {
        line(points[i], points[i + 4], '#87ae81', 14);
        for (const base of [0, 4]) line(points[i + base], points[(i + 1) % 4 + base], '#739b75', 15);
      }
      points.forEach((p, i) => {
        const n = v.slice(1).indexOf(i);
        dot(p, 45, n < 0 ? '#578f84' : gold);
        dot(p, 36, n < 0 ? '#fffcf4' : '#ffead2');
        if (n >= 0) text(p, String(n + 1), 43, '#824219');
        action(p, 142, 142, (i < 4 ? '上框' : '下框') + '第' + (i % 4 + 1) + '个角', [0, i]);
      });
    }
  } else if (m.kind === 'walk') {
    const river = m.view === 'river', floor = m.view === 'floor';
    const positions = m.points.map(([x, y]): P => [x, y]);
    const w = river ? 234 : floor ? 108 : 215, h = river ? 98 : floor ? 78 : 104;
    if (river) {
      box([550, 433], 1060, 482, '#d5f0fa');
      for (let i = 0; i < 12; i++) line([47 + i * 84, 193], [72 + i * 84, 193], '#83b9dc', 6);
    } else if (floor) {
      // 原图印有箭头，动手时保留，用手指选位置。在没有原页的交图上用相同位置的地名。
      if (paper?.width && paper.height && m.crop) {
        const [x, y, right, bottom] = m.crop;
        ctx.drawImage(paper, x * paper.width / 1000, y * paper.height / 1000, (right - x) * paper.width / 1000,
          (bottom - y) * paper.height / 1000, 15, 134, 1070, 401);
      } else {
        box([550, 333], 1070, 422, '#deeff5');
        box([578, 335], 992, 123, '#fff');
      }
      compassNorth(983, 59);
      text([550, 627], '只读书上的示意图', 37);
    } else {
      compassNorth(1054, 240);
      box(center, 385, 608, '#d9ede0', '', 164);
      box(center, 325, 548, '#c4e6d0', '#fff', 130);
    }
    trace(v, positions, w, h);
    m.points.forEach(([x, y, name], i) => {
      const p: P = [x, y], chosen = v.at(-1) === i, step = v.lastIndexOf(i);
      const tint = chosen ? '#fedcb4' : step >= 0 ? '#d0f1e4' : '#fff';
      if (!floor || !m.crop || !paper?.width || step >= 0) {
        box(p, w, h, tint, chosen ? gold : step >= 0 ? mint : '#9bb8bb', river ? 45 : 16);
        text(p, name, floor ? 32 : 41, ink, w - 12);
      } else {
        // 走廊两旁的地名印在房间正中。蓝点移到字的上方，仍在同一个触区内。
        const pin: P = [x, Math.abs(y - 335) > 60 ? y - 34 : y];
        dot(pin, 15, '#ffffffcf');
        dot(pin, 10, blue);
      }
      if (step >= 0) {
        const badge: P = [x - w / 2 + 4, y - h / 2 + 4];
        dot(badge, 24, gold);
        text(badge, String(step + 1), 30, '#fff');
      }
      action(p, w, floor ? 96 : 141, name, [i]);
    });
  } else if (m.kind === 'plan' || m.kind === 'homes') {
    const home = m.kind === 'homes';
    const slots: P[] = home ? [[374, 118], [613, 351], [374, 584], [135, 351]]
      : Array.from({ length: 9 }, (_, i) => [137 + (i % 3) * 234, 139 + Math.floor(i / 3) * 210]);
    compassNorth(767, 90);
    if (home) {
      box([374, 351], 202, 111, '#fce8c1', gold);
      text([374, 351], m.center, 45);
    } else trace(v.slice(9), slots, 196, 139);
    slots.forEach((p, i) => {
      const id = v[i], title = m.places[id];
      const step = home ? -1 : v.slice(9).lastIndexOf(i);
      box(p, 196, 139, step >= 0 ? '#c7eade' : '#fff', step >= 0 ? mint : '#9ebbb3');
      if (title) text(p, title, 44, ink, 184);
      if (step >= 0) {
        dot([p[0] - 74, p[1] - 66], 26, gold);
        text([p[0] - 74, p[1] - 66], String(step + 1), 31, '#fff');
      }
      hits.push({ type: 'room', id: i, name: title ?? '空位' + (i + 1), xy: p, w: 206, h: 161 });
    });
    m.places.forEach((name, i) => {
      const gap = 664 / m.places.length, height = Math.min(112, gap - 14);
      const p: P = [948, 18 + gap * (i + .5)];
      box(p, 244, height, pick?.type === 'token' && pick.id === i ? '#ffd498' : v.slice(0, slots.length).includes(i) ? '#d5ece2' : '#fff', mint);
      text(p, name, 42, ink, 222);
      hits.push({ type: 'token', id: i, name, xy: p, w: 250, h: gap - 2 });
    });
  } else if (m.kind === 'edges' || m.kind === 'join') {
    const points = m.points.map(([x, y]): P => [x, y]);
    if (m.kind === 'edges') {
      m.segments.forEach(([a, b], i) => {
        const from = points[a], to = points[b], n = v.indexOf(i);
        line(from, to, n < 0 ? ink : mint, n < 0 ? 9 : 18);
        const xy: P = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2];
        if (n >= 0) {
          dot(xy, 35, mint);
          text(xy, String(n + 1), 39, '#fff');
        }
        // 触区沿线段铺开，在两端给相邻的边让出一点位置。
        const dx = to[0] - from[0], dy = to[1] - from[1];
        hits.push({ xy, w: Math.max(90, Math.hypot(dx, dy) - 124), h: 122, angle: Math.atan2(dy, dx),
          type: 'action', input: [i], name: m.points[a][2] + '到' + m.points[b][2] });
      });
    } else {
      for (const k of v) line(points[Math.floor(k / points.length)], points[k % points.length], mint, 14);
      points.forEach((xy, id) => hits.push({ xy, type: 'join', id, name: m.points[id][2], w: 170, h: 170 }));
    }
    points.forEach((xy, i) => {
      if (pick?.type === 'join' && pick.id === i) dot(xy, 50, '#f9c687');
      dot(xy, m.kind === 'join' ? 25 : 13, ink);
    });
  } else {
    const { side, point, cols, rows, count } = splitBoard(m.grid);
    box(center, cols * side, rows * side, '#fff', blue, 0);
    const pts: P[] = [], names: string[] = [];
    for (const far of [false, true]) {
      for (let x = 1; x < cols; x++) {
        pts.push(point(x, far ? rows : 0));
        names.push((far ? '下' : '上') + '边第' + x + '点');
      }
      for (let y = 1; y < rows; y++) {
        pts.push(point(far ? cols : 0, y));
        names.push((far ? '右' : '左') + '边第' + y + '点');
      }
    }
    const cuts = v.slice(3);
    for (const k of cuts) line(pts[k], pts[k + count], mint, Math.min(11, side * .12));
    if (pick?.type === 'piece' && !ghost) {
      const { x, y, w, h } = routePiece(cuts, pick.id, m.grid);
      box(point(x + w / 2, y + h / 2), side * w - 8, side * h - 8, '#c2e6db8a', mint, 0);
    }
    if (v[0] >= 0) {
      const { w, h } = routePiece(cuts, v[0], m.grid);
      box(point(v[1] + w / 2, v[2] + h / 2), side * w - 8, side * h - 8, '#efa43d78', gold, 0);
    }
    for (let i = 0; i < cols * rows; i++) {
      hits.push({ type: 'piece', id: i, xy: point(i % cols + .5, Math.floor(i / cols) + .5),
        name: '第' + (i + 1) + '格的拼块', w: side * .94, h: side * .94 });
    }
    pts.forEach((xy, i) => {
      const radius = Math.min(22, side / 5);
      if (pick?.type === 'cut' && pick.id === i) dot(xy, 2 * radius, '#f9c687');
      dot(xy, radius, blue);
      hits.push({ xy, type: 'cut', id: i, name: names[i], w: side * .8, h: side * .8 });
    });
    text([550, 68], '平均分成 ' + m.parts + ' 个', 46);
    text([550, 638], '拖动一块，叠起来比一比', 39, mint);
  }
  if (ghost && pick) {
    if (pick.type === 'token' && (m.kind === 'plan' || m.kind === 'homes')) {
      box(ghost, 210, 107, '#ffe4bf', gold);
      text(ghost, m.places[pick.id], 44, ink, 193);
    } else if (pick.type === 'piece' && m.kind === 'split') {
      const { side, point } = splitBoard(m.grid);
      const { x, y, w, h } = routePiece(v.slice(3), pick.id, m.grid);
      const [cx, cy] = point(x + w / 2, y + h / 2);
      box([cx + ghost[0] - pick.xy[0], cy + ghost[1] - pick.xy[1]], w * side, h * side, '#ffda95cd', gold, 0);
    } else if (pick.type === 'cut' || pick.type === 'join') line(pick.xy, ghost, gold, 8);
  }
  return hits;
}

/** 交图和讲解中的局面不含尚未松手的拖影。 */
export function drawRoute(ctx: CanvasRenderingContext2D, tool: RouteTool, values: number[], x: number, y: number, width: number,
  paper?: HTMLCanvasElement, _pageRatio?: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(width / 1100, width / 1100);
  board(ctx, tool, values, undefined, undefined, paper);
  ctx.restore();
}

export function RouteCanvas({ tool, values, send, readonly, paper }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const drag = useRef<{ id: number; from: Hit; at: P }>();
  const [hits, setHits] = useState<Hit[]>([]), [pick, select] = useState<Hit>(), [ghost, preview] = useState<P>();
  const key = JSON.stringify([tool.map, values, readonly]);
  useLayoutEffect(() => {
    drag.current = undefined;
    select(undefined);
    preview(undefined);
  }, [key]);
  useLayoutEffect(() => {
    const ctx = canvas.current?.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, 1100, 700);
    const controls = board(ctx, tool, values, pick, ghost, paper);
    if (!ghost) setHits(controls);
  }, [tool, values, pick, ghost, paper]);

  function local(e: PointerEvent): P {
    const r = canvas.current!.getBoundingClientRect();
    return [(e.clientX - r.left) * 1100 / r.width, (e.clientY - r.top) * 700 / r.height];
  }
  function apply(hit: Hit, first?: Hit) {
    if (readonly) return;
    select(undefined);
    if (hit.type === 'action') return send(hit.input);
    if (first && hit.type === first.type && hit.id === first.id) {
      if (hit.type === 'piece' || hit.type === 'join' || hit.type === 'cut' || hit.type === 'token') return;
    }
    if (hit.type === 'room') {
      if (first?.type === 'token') return send([first.id, hit.id]);
      if (tool.map.kind === 'plan') return send([hit.id]);
      const placed = values[hit.id];
      if (placed >= 0) select(hits.find(h => h.type === 'token' && h.id === placed));
      return;
    }
    if (hit.type === 'join' && first?.type === 'join') return send([first.id, hit.id]);
    if (tool.map.kind === 'split') {
      const { cols, rows, count } = splitBoard(tool.map.grid);
      if (hit.type === 'cut' && first?.type === 'cut' && hit.id % count === first.id % count) return send([hit.id % count]);
      if (hit.type === 'piece' && first?.type === 'piece') {
        const { x, y, w, h } = routePiece(values.slice(3), first.id, tool.map.grid);
        const toX = Math.max(0, Math.min(cols - w, x + hit.id % cols - first.id % cols));
        const toY = Math.max(0, Math.min(rows - h, y + Math.floor(hit.id / cols) - Math.floor(first.id / cols)));
        return send([first.id, toX, toY]);
      }
    }
    select(hit);
  }
  function down(e: PointerEvent<HTMLButtonElement>, from: Hit) {
    if (readonly || e.button !== 0 || !e.isPrimary) return;
    drag.current = { id: e.pointerId, from, at: local(e) };
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function move(e: PointerEvent<HTMLButtonElement>) {
    const d = drag.current;
    if (!d || d.id !== e.pointerId || d.from.type === 'action' || d.from.type === 'room') return;
    const xy = local(e);
    if (Math.hypot(xy[0] - d.at[0], xy[1] - d.at[1]) > 28) {
      select(d.from);
      preview(xy);
    }
  }
  function up(e: PointerEvent<HTMLButtonElement>) {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = undefined;
    preview(undefined);
    const xy = local(e);
    if (Math.hypot(xy[0] - d.at[0], xy[1] - d.at[1]) <= 40) return apply(d.from, pick);
    const target = d.from.type === 'token' ? 'room' : d.from.type;
    const end = hits.find(h => h.type === target && Math.abs(h.xy[0] - xy[0]) < h.w * .56 && Math.abs(h.xy[1] - xy[1]) < h.h * .56);
    if (end && (target === 'room' || target === 'piece' || target === 'cut' || target === 'join')) apply(end, d.from);
    else select(undefined);
  }
  return <div className="bk-route-board" data-map={tool.map.kind}>
    <canvas ref={canvas} width={1100} height={700} aria-label={tool.instruction} />
    {!readonly && hits.map((h, i) => <button type="button" key={i} aria-label={h.name} data-route={i}
      style={{ left: (h.xy[0] - h.w / 2) / 11 + '%', top: (h.xy[1] - h.h / 2) / 7 + '%', width: h.w / 11 + '%',
        height: h.h / 7 + '%', transform: h.angle ? 'rotate(' + h.angle + 'rad)' : undefined }}
      onPointerDown={e => down(e, h)} onPointerMove={move} onPointerUp={up}
      onPointerCancel={() => { drag.current = undefined; select(undefined); preview(undefined); }}
      onClick={e => { if (!e.detail) apply(h, pick); }} />)}
  </div>;
}
