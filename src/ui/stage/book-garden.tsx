/**
 * 随书荷叶连线与梅花染色。整枝和交图保留原页，单朵按原图的瓣心描线，避免把印刷网点放大。
 * 框的纵坐标按完整页高还原，不能用裁过页脚的画布高度。交题只叠加松手后留下的笔迹。
 */
import { petalMask } from '../../schema/book-petals.ts';
import { useLayoutEffect, useRef, type KeyboardEvent, type PointerEvent } from 'react';
import type { BookCutAction, BookGridPose, BookMathTool, Box } from '../../schema/index.ts';

type Links = Extract<BookMathTool, { mode: 'links' }>;
type Petals = Extract<BookMathTool, { mode: 'petals' }>;
type Ctx = CanvasRenderingContext2D;
type Point = { x: number; y: number };
type End = { kind: 'leaf' | 'flower'; index: number };
export type GardenPick = End | undefined;
export type GardenPage = {
  paper?: HTMLCanvasElement;
  pageRatio?: number;
  onFocusStart?: (start: number) => void;
};
type Props = {
  pose: BookGridPose;
  pick: GardenPick;
  select: (end: GardenPick) => void;
  onAction: (a: BookCutAction) => void;
};
const mid = ([l, t, r, b]: Box) => ({ x: (l + r) / 2, y: (t + b) / 2 });
const project = ([l, t, r, b]: Box, sy: number): Box => [l, t * sy, r, b * sy];
function bounds(boxes: Box[], pad = 0): Box {
  return [Math.min(...boxes.map(b => b[0])) - pad, Math.min(...boxes.map(b => b[1])) - pad,
    Math.max(...boxes.map(b => b[2])) + pad, Math.max(...boxes.map(b => b[3])) + pad];
}
function anchor(tool: Links, end: End, sy: number, toward: number) {
  const leaf = end.kind === 'leaf';
  const [l, t, r, b] = (leaf ? tool.leaves : tool.flowers)[end.index].box;
  return { x: (l + r) / 2, y: toward < (t + b) * sy / 2 ? t * sy : b * sy };
}

// 同一片荷叶始终用同一支笔，交叉处留白，让孩子能从一端沿线找到另一端。
const pens = ['#1c7891', '#b56518', '#8854ae', '#197f60', '#ba4263'];
function line(ctx: Ctx, a: Point, b: Point, color: string) {
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.lineWidth = 9;
  ctx.strokeStyle = '#fff';
  ctx.stroke();
  ctx.lineWidth = 4.6;
  ctx.strokeStyle = color;
  ctx.stroke();
  ctx.fillStyle = color;
  for (const p of [a, b]) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, 6, 0, 2 * Math.PI);
    ctx.fill();
  }
}

function petals(flower: Box[], sy: number) {
  const boxes = flower.map(b => project(b, sy)), center = mid(bounds(boxes));
  const parts = boxes.map(b => {
    const p = mid(b);
    const radius = (b[2] - b[0] + b[3] - b[1]) / 4;
    return { ...p, radius, angle: Math.atan2(p.y - center.y, p.x - center.x),
      distance: Math.hypot(p.x - center.x, p.y - center.y) };
  });
  return { center, parts };
}

function tint(ctx: Ctx, flower: Box[], mask: number, sy: number, zoom = false) {
  const { center, parts } = petals(flower, sy);
  parts.forEach(({ x, y, angle, radius, distance }, i) => {
    const red = !!(mask & (1 << i));
    if (!zoom && !red) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(radius, radius);
    // 花瓣在花心一头收窄。正片叠底保留纸上原有的细线和花蕊。
    ctx.beginPath();
    // 原图的瓣间距并不均匀。放大时按两侧实际夹角收束轮廓，花瓣根部汇到同一个花心。
    function breadth(side: number) {
      if (!zoom) return 1;
      const turn = Math.PI * 2;
      const gap = Math.min(...parts.map((p, j) => i === j ? turn : (turn + side * (p.angle - angle)) % turn));
      return Math.min(1.09, distance / radius * Math.sin(gap / 2) * .91);
    }
    const root = zoom ? .45 - distance / radius : -1.82;
    const upper = breadth(-1), lower = breadth(1);
    ctx.moveTo(root, 0);
    ctx.bezierCurveTo(-.72, -.76 * upper, 1, -1.56 * upper, 1, 0);
    ctx.bezierCurveTo(1, 1.56 * lower, -.72, .76 * lower, root, 0);
    if (zoom) {
      const color = ctx.createLinearGradient(root, 0, 1, 0);
      color.addColorStop(0, red ? '#bc1641' : '#ffdfd2');
      color.addColorStop(.68, red ? '#ed3051' : '#fff7ef');
      color.addColorStop(1, red ? '#ff6873' : '#fffdf9');
      ctx.fillStyle = color;
      ctx.strokeStyle = red ? '#b12446' : '#9a6972';
      ctx.lineWidth = .065;
      ctx.lineJoin = 'round';
    }
    ctx.fill();
    if (zoom) ctx.stroke();
    ctx.restore();
  });
  if (!zoom) return;
  ctx.save();
  ctx.translate(center.x, center.y);
  ctx.scale(parts[0].radius, parts[0].radius);
  function dot(x: number, y: number, r: number, color: string) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, 2 * Math.PI);
    ctx.fillStyle = color;
    ctx.fill();
  }
  parts.forEach(({ angle }, i) => {
    const end = i % 2 ? 1.28 : 1.52;
    ctx.save();
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(.85, -.12, end, .06);
    ctx.strokeStyle = '#873a39';
    ctx.lineWidth = .055;
    ctx.stroke();
    dot(end, .06, .122, '#953e2e');
    dot(end, .06, .083, '#ffcf58');
    ctx.restore();
  });
  dot(0, 0, .65, '#8f403f');
  dot(0, 0, .55, '#ffb847');
  dot(-.13, -.16, .19, '#ffe59e');
  ctx.restore();
}

/** 当前坐标系按整页宽 1000、高 1000 × sy 计。 */
export function drawGardenMarks(ctx: Ctx, tool: BookMathTool, pose: BookGridPose, sy: number) {
  ctx.save();
  if (tool.mode === 'links' && 'lines' in pose) {
    ctx.setLineDash([]);
    pose.lines.forEach((flower, leaf) => {
      if (flower < 0) return;
      // 莲花上下都可能有荷叶，两端都从面向对方的一边起笔。
      line(ctx, anchor(tool, { kind: 'leaf', index: leaf }, sy, tool.flowers[flower].box[1] * sy),
        anchor(tool, { kind: 'flower', index: flower }, sy, tool.leaves[leaf].box[1] * sy), pens[leaf % pens.length]);
    });
  } else if (tool.mode === 'petals' && 'paint' in pose) {
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = '#ed2748';
    pose.paint.forEach((mask, i) => { if (i >= tool.printed && mask) tint(ctx, tool.flowers[i], mask, sy); });
  }
  ctx.restore();
}

function frame(tool: Links | Petals, zoom: number | undefined, sy: number): Box {
  if (tool.mode === 'links') return bounds([...tool.flowers, ...tool.leaves].map(t => project(t.box, sy)), 18);
  const flowers = tool.flowers.map(f => bounds(f.map(b => project(b, sy))));
  if (zoom === undefined) {
    const pad = (flowers[0][2] - flowers[0][0]) * .48;
    return bounds(flowers, pad);
  }
  const b = flowers[zoom], { x, y } = mid(b), r = Math.max(b[2] - b[0], b[3] - b[1]) * .58;
  return [x - r, y - r, x + r, y + r];
}

export function gardenInstruction(tool: Links | Petals, pick: GardenPick) {
  function title(first: string, next: string) {
    return <span className="bk-garden-task"><span>{first}</span><span>{next}</span></span>;
  }
  if (tool.mode === 'petals') return pick ? title('第' + (pick.index + 1) + '朵，点花瓣染红，', '再点擦掉') : title('点花瓣染色，', '点梅花放大');
  if (!pick) return title('点荷叶和莲花，', '也能拖着连');
  const leaf = pick.kind === 'leaf', name = (leaf ? tool.leaves : tool.flowers)[pick.index].name;
  return title(name.length <= 7 ? name + '，' : '', leaf ? '找哪朵莲花？' : '找哪片荷叶？');
}

export function GardenControls({ pick, select, pose, onAction, tool }: Props & { tool: Links | Petals }) {
  if (!pick || tool.mode !== 'petals' || !('paint' in pose)) return null;
  const flower = pick.index;
  return <>
    <button type="button" className="bk-garden-back" onClick={() => select(undefined)}>看整枝</button>
    <button type="button" className="bk-garden-bloom" onClick={() => onAction({ op: 'bloom', flower })}>
      {pose.paint[flower] === petalMask(tool.flowers[flower].length) ? '擦整朵' : '染整朵'}
    </button>
  </>;
}

export function GardenCanvas({ tool, pose, readonly, paper, pageRatio, onFocusStart, pick, select, onAction }:
  Props & GardenPage & { tool: Links | Petals; readonly?: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const drag = useRef<{ id: number; from: End; x: number; y: number }>();
  const sy = pageRatio ?? (paper ? paper.height / paper.width : 1);
  const zoom = tool.mode === 'petals' && !readonly ? pick?.index : undefined;
  const [l, t, r, b] = frame(tool, zoom, sy), w = r - l, h = b - t;
  const scale = (tool.mode === 'links' ? 1500 : 960) / Math.max(w, h);
  const lines = 'lines' in pose ? pose.lines.join(',') : undefined;
  const paint = 'paint' in pose ? pose.paint.join(',') : undefined;
  function draw(moving?: { from: End; to: Point }) {
    const c = canvas.current, ctx = c?.getContext('2d');
    if (!c || !ctx || !paper?.width) return;
    ctx.save();
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.scale(c.width / w, c.height / h);
    ctx.translate(-l, -t);
    if (zoom !== undefined && tool.mode === 'petals' && 'paint' in pose) {
      tint(ctx, tool.flowers[zoom], pose.paint[zoom], sy, true);
    } else {
      const k = paper.width / 1000;
      ctx.drawImage(paper, l * k, t * k, w * k, h * k, l, t, w, h);
      drawGardenMarks(ctx, tool, pose, sy);
      if (moving && tool.mode === 'links') line(ctx, anchor(tool, moving.from, sy, moving.to.y), moving.to, '#18675e');
    }
    ctx.restore();
  }
  useLayoutEffect(() => {
    drag.current = undefined;
    draw();
  }, [paper, sy, tool, zoom, lines, paint, readonly]);

  function style(box: Box) {
    const [x, y, a, d] = project(box, sy);
    return { left: ((x + a) / 2 - l) / w * 100 + '%', top: ((y + d) / 2 - t) / h * 100 + '%',
      width: (a - x) / w * 100 + '%', height: (d - y) / h * 100 + '%' };
  }
  // 从瓣心向花蕊延长，靠花心一端收窄，避免盖住相邻花瓣。
  function petalStyle({ x, y, angle, radius }: ReturnType<typeof petals>['parts'][number]) {
    return {
      left: (x - .63 * radius * Math.cos(angle) - l) / w * 100 + '%',
      top: (y - .63 * radius * Math.sin(angle) - t) / h * 100 + '%',
      width: 3.42 * radius / w * 100 + '%', height: 2.12 * radius / h * 100 + '%',
      transform: 'translate(-50%, -50%) rotate(' + angle + 'rad)',
    };
  }
  function connect(from: End, to: End) {
    if (from.kind === 'leaf') onAction({ op: 'link', leaf: from.index, flower: to.index });
    else onAction({ op: 'link', leaf: to.index, flower: from.index, reverse: true });
  }
  function tap(end: End) {
    if (pick && pick.kind !== end.kind) return connect(pick, end);
    if (pick?.index === end.index) return select(undefined);
    select(end);
    if (end.kind === 'leaf' || tool.mode === 'petals') onFocusStart?.(tool.starts[end.index]);
  }
  function down(e: PointerEvent, from: End) {
    if (drag.current || e.button !== 0) return;
    drag.current = { id: e.pointerId, from, x: e.clientX, y: e.clientY };
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* 合成笔事件没有可捕获的指针 */ }
  }
  function cancel(e: PointerEvent) {
    if (drag.current?.id !== e.pointerId) return;
    drag.current = undefined;
    draw();
  }
  function follow(e: PointerEvent) {
    if (zoom !== undefined && e.type === 'pointerup' && e.button === 0) {
      // 窄屏上相邻花瓣的外接矩形会重叠。按松手处的裁剪轮廓取瓣，不靠浏览器替手指吸附的目标。
      const hit = document.elementFromPoint(e.clientX, e.clientY);
      if (hit instanceof HTMLButtonElement && e.currentTarget.contains(hit) && hit.dataset.petal !== undefined)
        onAction({ op: 'petal', flower: zoom, petal: Number(hit.dataset.petal) });
      return;
    }
    const d = drag.current;
    if (d?.id !== e.pointerId || tool.mode !== 'links') return;
    const small = Math.hypot(e.clientX - d.x, e.clientY - d.y) < 9;
    if (e.type !== 'pointerup') {
      const rect = canvas.current!.getBoundingClientRect();
      const to = { x: l + (e.clientX - rect.left) * w / rect.width, y: t + (e.clientY - rect.top) * h / rect.height };
      return draw(small ? undefined : { from: d.from, to });
    }
    cancel(e);
    if (small) return tap(d.from);
    const kind = d.from.kind === 'leaf' ? 'flower' : 'leaf';
    const hit = document.elementFromPoint(e.clientX, e.clientY);
    if (hit instanceof HTMLButtonElement && e.currentTarget.contains(hit) && hit.dataset[kind] !== undefined)
      connect(d.from, { kind, index: Number(hit.dataset[kind]) });
  }
  function key(e: KeyboardEvent) {
    if (e.key === 'Escape' && !readonly) select(undefined);
  }
  function endpoint(kind: End['kind'], { name, box }: Links['leaves'][number], index: number) {
    const end = { kind, index };
    const count = tool.flowers.length;
    const to = kind === 'leaf' && tool.mode === 'links' && 'lines' in pose && tool.flowers[pose.lines[index]];
    return <button key={kind + index} type="button" className={'bk-garden-' + kind}
      style={{ ...style(box), minWidth: 'min(44px, ' + 96 / count + '%)' }}
      data-leaf={kind === 'leaf' ? index : undefined} data-flower={kind === 'flower' ? index : undefined}
      aria-label={(kind === 'leaf' ? '荷叶' : '莲花') + name + (to ? '，已连到' + to.name : '')}
      aria-pressed={pick?.kind === kind && pick.index === index}
      onPointerDown={e => down(e, end)} onClick={e => { if (!e.detail) tap(end); }} />;
  }
  return <div className="bk-garden-board" data-mode={tool.mode}
    style={{ width: 'min(100%, calc(var(--garden-room) * ' + w / h + '))' }}
    onPointerMove={follow} onPointerUp={follow} onLostPointerCapture={cancel} onPointerCancel={cancel} onKeyDown={key}>
    <canvas className="bk-cut-grid" ref={canvas} width={Math.round(w * scale)} height={Math.round(h * scale)}
      data-mode={tool.mode} data-lines={lines} data-paint={paint} data-flower={zoom ?? ''}
      aria-label={tool.mode === 'links' ? '荷叶和莲花' : zoom === undefined ? '整枝梅花' : '放大的梅花'} />
    {!readonly && paper && (tool.mode === 'links' ? <>
      {tool.leaves.map((a, i) => endpoint('leaf', a, i))}
      {tool.flowers.map((a, i) => endpoint('flower', a, i))}
    </> : zoom === undefined ? tool.flowers.map((flower, index) =>
      <button key={'f' + index} type="button" className="bk-garden-flower" data-flower={index} style={style(bounds(flower))}
        aria-label={'第' + (index + 1) + '朵梅花'} disabled={index < tool.printed}
        onClick={() => tap({ kind: 'flower', index })} />) :
      petals(tool.flowers[zoom], sy).parts.map((part, i) =>
        <button key={'p' + i} type="button" className="bk-garden-petal" data-petal={i} style={petalStyle(part)}
          aria-pressed={'paint' in pose && !!(pose.paint[zoom] & (1 << i))} aria-label={'第' + (i + 1) + '瓣'}
          onClick={e => { if (!e.detail) onAction({ op: 'petal', flower: zoom, petal: i }); }} />))}
  </div>;
}
