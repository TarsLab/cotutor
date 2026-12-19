/**
 * 随书原图圈组。面板和交题共用原页坐标，手指按住时只在面板预览，松手才送出整笔。
 * 路段和树各成一排，按下后只沿这一排取点，避免拖过树根时把树和路混在同一笔里。
 */
import { useLayoutEffect, useRef, type PointerEvent } from 'react';
import { markStroke } from '../../chalk/kit/book-cut.ts';
import type { BookCutAction, BookGridPose, BookMathTool, Box } from '../../schema/index.ts';

type Tool = Extract<BookMathTool, { mode: 'mark' }>;
type Pose = Extract<BookGridPose, { marks: number[] }>;
type Props = {
  tool: Tool;
  pose: Pose;
  paper?: HTMLCanvasElement;
  pageRatio?: number;
  readonly?: boolean;
  onAction: (action: BookCutAction) => void;
};

const units = { week: '排', keys: '组琴键', fish: '条小鱼', blocks: '组积木', sets: '组', road: '段路' };
export function markInstruction({ subject }: Tool) {
  if (subject === 'road') return '圈树或路，再点擦掉';
  return '点一' + units[subject] + '，也能' + (subject === 'week' ? '上下' : '左右') + '划';
}

/** 折回原页时只留下孩子的圈。横排很矮，圈线不能压住日期或路程数字。 */
export function drawMarkInk(ctx: CanvasRenderingContext2D, tool: BookMathTool, pose: BookGridPose, sy: number) {
  if (tool.mode !== 'mark' || !('marks' in pose)) return;
  ctx.save();
  ctx.setLineDash([]);
  const boxes = [...tool.items, ...(tool.trees ?? [])];
  for (const index of pose.marks) {
    const [l, t, r, b] = boxes[index];
    const tree = index >= tool.items.length, road = tool.subject === 'road' && !tree;
    const size = Math.min(r - l, (b - t) * sy);
    const stroke = Math.min(4, size * (road ? .16 : .10));
    const pad = Math.min(size / 4, tool.subject === 'week' ? 1.3 : road ? 2 : tool.subject === 'keys' ? 3 : -4);
    // 只圈到树冠下沿，留出树根旁的「5 米」。
    const w = r - l - 2 * pad, h = ((b - t) * sy - 2 * pad) * (tree ? .8 : 1);
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(l + pad, t * sy + pad, w, h, Math.min(w, h) * (tree ? .5 : .32));
    else ctx.rect(l + pad, t * sy + pad, w, h);
    ctx.fillStyle = tree ? '#f9ab3538' : '#31c1aa38';
    ctx.fill();
    ctx.lineWidth = stroke * 1.8;
    ctx.strokeStyle = '#ffffffc0';
    ctx.stroke();
    ctx.lineWidth = stroke;
    ctx.strokeStyle = tree ? '#af571b' : '#087b71';
    ctx.stroke();
  }
  ctx.restore();
}

export function MarkCanvas({ tool, pose, paper, pageRatio, readonly, onAction }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const drag = useRef<{ id: number; indices: number[]; last: number }>();
  const sy = pageRatio ?? (paper ? paper.height / paper.width : 1);
  const [l, t, r, b] = tool.box, w = r - l, h = b - t;
  const vertical = tool.subject === 'week';
  const scale = 1600 / Math.max(w, h * sy);
  const packed = pose.marks.join(',');

  function draw(marks = pose.marks) {
    const c = canvas.current, ctx = c?.getContext('2d');
    if (!c || !ctx || !paper?.width) return;
    // 原书底图裁过页脚，横纵都按页宽换算像素。
    const k = paper.width / 1000;
    ctx.save();
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(paper, l * k, t * sy * k, w * k, h * sy * k, 0, 0, c.width, c.height);
    ctx.scale(c.width / w, c.height / (h * sy));
    ctx.translate(-l, -t * sy);
    drawMarkInk(ctx, tool, { marks }, sy);
    ctx.restore();
  }
  useLayoutEffect(() => {
    drag.current = undefined;
    draw();
  }, [tool, packed, sy, paper, readonly]);

  function down(e: PointerEvent<HTMLDivElement>) {
    if (readonly || e.button !== 0 || drag.current) return;
    // 窄屏上浏览器可能把触摸吸到相邻按钮，按实际落点辨认起点。
    const hit = document.elementFromPoint(e.clientX, e.clientY);
    if (!(hit instanceof HTMLButtonElement) || !e.currentTarget.contains(hit) || hit.dataset.index === undefined) return;
    const i = Number(hit.dataset.index);
    drag.current = { id: e.pointerId, indices: [i], last: i };
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* 合成笔事件没有可捕获的指针 */ }
    draw(markStroke(pose.marks, [i]));
  }
  function cancel(e: PointerEvent) {
    if (drag.current?.id !== e.pointerId) return;
    drag.current = undefined;
    draw();
  }
  function follow(e: PointerEvent<HTMLDivElement>) {
    const d = drag.current;
    if (d?.id !== e.pointerId) return;
    const hit = document.elementFromPoint(e.clientX, e.clientY);
    const i = hit instanceof HTMLButtonElement && e.currentTarget.contains(hit) ? Number(hit.dataset.index) : NaN;
    if (Number.isInteger(i) && d.last !== i && (i < tool.items.length) === (d.last < tool.items.length)) {
      // 快划时两次指针事件之间可能隔了好几组。按滑动次序补上，来回经过同一组只算一次。
      const step = Math.sign(i - d.last);
      while (d.last !== i) {
        d.last += step;
        if (!d.indices.includes(d.last)) d.indices.push(d.last);
      }
      draw(markStroke(pose.marks, d.indices));
    }
    if (e.type === 'pointerup') {
      drag.current = undefined;
      onAction({ op: 'mark', indices: d.indices });
    }
  }
  function item([x, y, a, z]: Box, i: number, boxes: Box[]) {
    const tree = boxes === tool.trees;
    const index = i + (tree ? tool.items.length : 0);
    const name = '第' + (i + 1) + (tree ? '棵树' : units[tool.subject]);
    // 路段从两树之间一直铺到标尺下方。树按钮在上层，树冠稍微放宽，靠近树根收窄。
    const road = tool.subject === 'road' && !tree;
    let left = road ? x : l, right = road ? a : r;
    if (!vertical && !road) {
      if (i) left = (boxes[i - 1][2] + x) / 2;
      if (i + 1 < boxes.length) right = (boxes[i + 1][0] + a) / 2;
      if (tree) { left = (left + x) / 2; right = (right + a) / 2; }
    }
    const top = vertical ? y : t;
    const bottom = vertical || tree ? z : b;
    return <button key={index} type="button" className="bk-mark-item" data-index={index} data-kind={tree ? 'tree' : road ? 'road' : undefined}
      aria-label={name} aria-pressed={pose.marks.includes(index)}
      style={{ left: (left - l) / w * 100 + '%', top: (top - t) / h * 100 + '%',
        width: (right - left) / w * 100 + '%', height: (bottom - top) / h * 100 + '%',
        minHeight: vertical || tool.trees ? 0 : 44 }}
      onClick={e => { if (!e.detail) onAction({ op: 'mark', indices: [index] }); }} />;
  }
  return <div className="bk-mark-board" data-subject={tool.subject}
    style={{ width: 'min(100%, calc(var(--garden-room) * ' + w / (h * sy) + '))' }}
    onPointerDown={down} onPointerMove={follow} onPointerUp={follow} onPointerCancel={cancel} onLostPointerCapture={cancel}>
    <canvas ref={canvas} className="bk-cut-grid" data-mode="mark" data-subject={tool.subject} data-marks={packed}
      width={Math.round(w * scale)} height={Math.round(h * sy * scale)} aria-label={units[tool.subject] + '圈选图'} />
    {!readonly && paper && <>{tool.items.map(item)}{tool.trees?.map(item)}</>}
  </div>;
}
