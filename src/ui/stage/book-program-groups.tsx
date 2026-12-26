/**
 * 互动讲稿的 SVG 图形组。孩子的指针只在这里命中、拖动和吸附。
 * 脚本只收到本帧允许的动作名，坐标、手势过程和过渡帧不进入存档。
 */
import { useLayoutEffect, useRef, useState, type PointerEvent } from 'react';
import type { ProgramFrame, ProgramGroup } from '../../schema/book-program.ts';

export function shapes(items: ProgramFrame['shapes']) {
  return items.map((item, i) => {
    const paint = { fill: item.fill, stroke: item.stroke, strokeWidth: item.strokeWidth };
    switch (item.kind) {
      case 'path': return <path key={i} {...paint} d={item.d}/>;
      case 'circle': return <circle key={i} {...paint} cx={item.cx} cy={item.cy} r={item.r}/>;
      case 'rect': return <rect key={i} {...paint} x={item.x} y={item.y} width={item.width} height={item.height} rx={item.rx}/>;
      case 'text': return <text key={i} {...paint} x={item.x} y={item.y} fontSize={item.size}
        fontWeight="700" textAnchor="middle" dominantBaseline="central">{item.text}</text>;
    }
  });
}

type Point = { x: number; y: number };
export type DropStart = Point & { id: string };
type Gesture = {
  id: number; clientX: number; clientY: number; start: Point; group: ProgramGroup; moved: boolean;
};
export type GroupMotion = { from: Map<string, ProgramGroup>; next: ProgramFrame; ms: number };

export function groupMotion(before: ProgramFrame, next: ProgramFrame, placed?: DropStart): GroupMotion | undefined {
  if (!before.groups || !next.groups) return;
  const from = new Map(before.groups.map(g => [g.id, placed?.id === g.id ? { ...g, ...placed } : g]));
  // 过渡时把移动中的组放在最上层，避免穿过邻近图形时被挡住。
  const still: ProgramGroup[] = [], moving: ProgramGroup[] = [];
  for (const g of next.groups) {
    const old = from.get(g.id);
    if (old && (old.x !== g.x || old.y !== g.y || old.face && g.face && old.face !== g.face)) moving.push(g);
    else still.push(g);
  }
  if (moving.length) return { from, next: { ...next, groups: [...still, ...moving] }, ms: placed ? 180 : 340 };
}

function position(e: PointerEvent<SVGGElement>) {
  const matrix = e.currentTarget.ownerSVGElement?.getScreenCTM();
  if (matrix) return new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix.inverse());
}

function contains(g: ProgramGroup, p: Point) {
  return p.x >= g.x && p.x < g.x + g.width && p.y >= g.y && p.y < g.y + g.height;
}

function landing(groups: ProgramGroup[], source: ProgramGroup, p: Point) {
  // 重叠时依照画面堆叠顺序，只认当前拖动物允许的落点。
  for (let i = groups.length - 1; i >= 0; i--) {
    const target = groups[i];
    if (!contains(target, p)) continue;
    const drop = source.drops?.find(d => d.target === target.id);
    if (drop) return drop;
  }
}

function artwork(g: ProgramGroup, old: ProgramGroup | undefined, t: number) {
  if (!old || t >= 1) return shapes(g.items);
  const flip = old.face && g.face && old.face !== g.face;
  const face = flip && t < .5 ? old : g;
  const progress = 1 - (1 - t) ** 3;
  const dx = (old.x - g.x) * (1 - progress), dy = (old.y - g.y) * (1 - progress);
  const w = old.width + (g.width - old.width) * progress;
  const h = old.height + (g.height - old.height) * progress;
  const scale = flip ? Math.abs(Math.cos(Math.PI * t)) : 1;
  return <g transform={`translate(${dx + w * (1 - scale) / 2} ${dy}) scale(${scale * w / face.width} ${h / face.height})`}>
    {shapes(face.items)}
  </g>;
}

export function ProgramGroups({ groups, busy, motion, act }: {
  groups: ProgramGroup[]; busy: boolean; motion?: GroupMotion; act(id: string, placed?: DropStart): void;
}) {
  const held = useRef<Gesture>();
  const [drag, move] = useState<{ group: ProgramGroup; point: Point; over?: string }>();
  const [time, tick] = useState(1);
  const cancel = () => { held.current = undefined; move(undefined); };
  useLayoutEffect(() => {
    held.current = undefined;
    if (!busy || motion) move(undefined);
  }, [busy, motion, groups]);
  useLayoutEffect(() => {
    window.addEventListener('blur', cancel);
    window.addEventListener('resize', cancel);
    return () => {
      window.removeEventListener('blur', cancel);
      window.removeEventListener('resize', cancel);
    };
  }, []);
  useLayoutEffect(() => {
    if (!motion) return;
    const start = performance.now();
    let handle: number;
    const advance = (stamp: number) => {
      const t = Math.max(0, (stamp - start) / motion.ms);
      tick(t);
      if (t < 1) handle = requestAnimationFrame(advance);
    };
    tick(0);
    handle = requestAnimationFrame(advance);
    return () => cancelAnimationFrame(handle);
  }, [motion]);

  function down(e: PointerEvent<SVGGElement>, g: ProgramGroup) {
    if (busy || held.current || !e.isPrimary || e.button !== 0) return;
    const start = position(e);
    if (!start) return;
    held.current = { id: e.pointerId, clientX: e.clientX, clientY: e.clientY, start, group: g, moved: false };
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function update(e: PointerEvent<SVGGElement>, end: boolean) {
    const h = held.current;
    if (busy || !h || e.pointerId !== h.id) return;
    const p = position(e);
    if (!p) return cancel();
    const g = h.group;
    if (end) held.current = undefined;
    if (Math.hypot(e.clientX - h.clientX, e.clientY - h.clientY) >= 7) h.moved = true;
    if (!h.moved) {
      if (end && g.tap && contains(g, p)) act(g.tap);
      return;
    }
    if (!g.drops) return;
    const point = { x: g.x + p.x - h.start.x, y: g.y + p.y - h.start.y };
    const drop = landing(groups, g, p);
    if (end && !drop) return cancel();
    move({ group: g, point, over: drop?.target });
    if (end && drop) act(drop.action, { id: g.id, ...point });
  }

  const lost = (e: PointerEvent<SVGGElement>) => { if (held.current?.id === e.pointerId) cancel(); };
  return <>
    {groups.map(g => {
      const active = !!(g.tap || g.drops);
      return <g key={g.id} data-group={g.id} transform={`translate(${g.x} ${g.y})`}
        aria-label={g.label} role={g.tap ? 'button' : undefined} aria-disabled={active && busy || undefined}
        tabIndex={g.tap ? 0 : undefined} data-drag={g.drops ? '' : undefined} data-over={drag?.over === g.id || undefined}
        opacity={drag?.group === g ? .25 : 1}
        onPointerDown={active ? e => down(e, g) : undefined}
        onPointerMove={active ? e => update(e, false) : undefined} onPointerUp={active ? e => update(e, true) : undefined}
        onPointerCancel={lost} onLostPointerCapture={lost}
        onKeyDown={e => {
          if (g.tap && !busy && !held.current && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault();
            if (!e.repeat) act(g.tap);
          }
        }}
        onClick={e => { if (!busy && !e.detail && g.tap && !held.current) act(g.tap); }}>
        <g pointerEvents="none">{artwork(g, motion?.from.get(g.id), time)}</g>
        <rect className="bk-program-hit" width={g.width} height={g.height} rx={8}
          fill="transparent" pointerEvents={active && !busy ? 'all' : 'none'}/>
      </g>;
    })}
    {drag && <g pointerEvents="none" transform={`translate(${drag.point.x} ${drag.point.y})`}>{shapes(drag.group.items)}</g>}
  </>;
}
