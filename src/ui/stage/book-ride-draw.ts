/**
 * 随书换乘教具。轿厢、等候区和车上始终是同一批小朋友，帽子和衣服保留原来的舱色。
 * 讲解、孩子操作和给老师的题图共用坐标与画法。离线讲解也要直接取用，绘制层不引入页面组件。
 */
import { rideLeft } from '../../chalk/kit/book-cut.ts';
import type { BookGridPose, BookMathTool } from '../../schema/index.ts';

export type Tool = Extract<BookMathTool, { mode: 'ride' }>;
export type Pose = Extract<BookGridPose, { cars: number[][] }>;
type Ctx = CanvasRenderingContext2D;
export type Box = { x: number; y: number; w: number; h: number };
type Point = { x: number; y: number };

export const W = 1100, H = 700;
const colors = ['#ec6257', '#418bde', '#22a288', '#9668ce', '#e89524'];
export const waiting = { x: 16, y: 10, w: W - 32, h: 294 };
const dark = '#354d66';

function rect(ctx: Ctx, x: number, y: number, w: number, h: number, radius: number, color: string) {
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x, y, w, h, radius);
  else ctx.rect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fill();
}

function oval(ctx: Ctx, x: number, y: number, rx: number, ry: number, color: string) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, 2 * Math.PI);
  ctx.fillStyle = color;
  ctx.fill();
}

function child(ctx: Ctx, cabin: number, x: number, y: number, size: number) {
  const color = colors[cabin], hair = '#573b34', skin = '#ffce9b';
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 100, size / 100);
  rect(ctx, -35, 13, 70, 34, 17, color);
  oval(ctx, 0, 21, 13, 9, '#fff4dd');
  oval(ctx, 0, -8, 41, 36, hair);
  for (const side of [-1, 1]) oval(ctx, side * 36, -2, 8, 10, skin);
  oval(ctx, 0, -5, 36, 31, skin);
  for (const side of [-1, 1]) {
    oval(ctx, side * 13, -4, 3.6, 5.2, '#3b312e');
    oval(ctx, side * 22, 6, 6, 3.5, '#f59b85');
  }
  ctx.beginPath();
  ctx.moveTo(-7, 7);
  ctx.quadraticCurveTo(0, 15, 7, 7);
  ctx.strokeStyle = hair;
  ctx.lineWidth = 3.3;
  ctx.stroke();
  oval(ctx, 0, -28, 37, 19, color);
  rect(ctx, -39, -28, 80, 9, 5, color);
  rect(ctx, -13, -40, 26, 6, 3, '#ffffff88');
  ctx.restore();
}

export function cabins(n: number) {
  const gap = (W - 22) / n, w = Math.min(354, gap - 14);
  return Array.from({ length: n }, (_, i) => ({
    x: 11 + gap * (i + .5) - w / 2, y: 50, w, h: 235,
  }));
}

function cabin(ctx: Ctx, b: Box, index: number, left: number, each: number) {
  const { x, y, w, h } = b, mid = x + w / 2, color = colors[index];
  rect(ctx, mid - 8, 23, 16, 50, 6, dark);
  oval(ctx, mid, 25, 15, 15, dark);
  oval(ctx, mid, 25, 6, 6, '#fff');
  rect(ctx, x + 7, y + 7, w - 14, h, 50, '#354d6626');
  rect(ctx, x + 7, y, w - 14, h - 6, 50, color);
  rect(ctx, x + 19, y + 26, w - 38, h - 66, 32, '#fff');
  rect(ctx, x + 5, y + 18, w - 10, 16, 8, color);
  rect(ctx, mid - 34, y + h - 30, 68, 10, 5, '#ffffffb3');
  const cols = each > 4 || (w < 260 && each > 3) ? Math.ceil(each / 2) : each;
  const rows = Math.ceil(each / cols), size = Math.min(112, (w - 48) / cols, 153 / rows);
  for (let i = 0; i < left; i++) {
    const row = Math.floor(i / cols), count = Math.min(cols, each - row * cols);
    child(ctx, index, mid + (i % cols - (count - 1) / 2) * size, y + 117 + (row - (rows - 1) / 2) * size, size);
  }
}

/** 等候区按舱号依次排队，不另分栏。拖动时从手指落下的那位取原舱号。 */
export function queue(left: number[]) {
  const people = left.flatMap((n, i) => Array<number>(n).fill(i));
  const rows = Math.max(1, Math.ceil(people.length / 12)), cols = Math.ceil(people.length / rows);
  const size = Math.min(108, 1010 / Math.max(1, cols), 218 / rows);
  return people.map((source, i) => {
    const row = Math.floor(i / cols), n = Math.min(cols, people.length - row * cols);
    return { source, x: W / 2 + (i % cols - (n - 1) / 2) * size, y: 175 + (row - (rows - 1) / 2) * size, size };
  });
}

export function cars(n: number): Box[] {
  const cols = n < 4 ? n : Math.ceil(n / 2), rows = Math.ceil(n / cols);
  const w = Math.min(373, (W - 16) / cols), h = 376 / rows;
  return Array.from({ length: n }, (_, i) => {
    const row = Math.floor(i / cols), count = Math.min(cols, n - row * cols);
    return { x: (W - w * count) / 2 + i % cols * w, y: 317 + row * h, w, h };
  });
}

function bumper(ctx: Ctx, b: Box, passengers: number[], seats: number) {
  const w = Math.min(b.w - 15, b.h * .91 * (1.55 + .19 * (seats - 2)));
  const h = Math.min(b.h * .91, w * .68), x = b.x + (b.w - w) / 2, y = b.y + (b.h - h) / 2;
  oval(ctx, x + w / 2, y + h * .94, w / 2, h * .08, '#4e5b7520');
  rect(ctx, x + .06 * w, y + h * .22, w * .88, h * .58, h * .16, dark);
  const pitch = w * .82 / seats, size = Math.min(h * .55, pitch * .95);
  for (let i = 0; i < seats; i++) {
    const cx = x + w * .09 + pitch * (i + .5);
    rect(ctx, cx - pitch * .47, y + h * .085, pitch * .94, h * .53, pitch * .18, '#8badbe');
    rect(ctx, cx - pitch * .42, y + h * .125, pitch * .84, h * .47, pitch * .14, '#e8f4f8');
    if (i < passengers.length) child(ctx, passengers[i], cx, y + .27 * h, size);
    else {
      rect(ctx, cx - size * .17, y + .30 * h - 3, size * .34, 6, 3, '#85a5b6');
      rect(ctx, cx - 3, y + .30 * h - size * .17, 6, size * .34, 3, '#85a5b6');
    }
  }
  rect(ctx, x + .024 * w, y + h * .5, w * .952, h * .42, h * .2, '#e58730');
  rect(ctx, x + .024 * w, y + h * .47, w * .952, h * .34, h * .18, '#ffc451');
  rect(ctx, x + .3 * w, y + h * .51, w * .4, h * .048, h * .024, '#ffe8a3');
  for (const t of [.17, .83]) {
    oval(ctx, x + w * t, y + h * .68, h * .096, h * .09, '#db8122');
    oval(ctx, x + w * t, y + h * .67, h * .074, h * .065, '#fffbe3');
  }
  rect(ctx, x, y + h * .81, w, h * .15, h * .08, dark);
  rect(ctx, x + w * .18, y + h * .84, w * .64, h * .03, h * .015, '#758fa2');
}

function scene(ctx: Ctx, tool: Tool, pose: Pose, preview?: Point & { source: number }) {
  const left = rideLeft(tool, pose);
  if (preview) left[preview.source]--;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, W, H);
  rect(ctx, 6, 6, W - 12, 300, 40, '#edf7ff');
  rect(ctx, 6, 317, W - 12, 377, 40, '#f4f7f5');
  if (pose.gathered) {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#41647a';
    ctx.font = 'bold 40px -apple-system, sans-serif';
    ctx.fillText('等候区', W / 2, 54);
    for (const p of queue(left)) child(ctx, p.source, p.x, p.y, p.size);
  } else {
    rect(ctx, 28, 20, W - 56, 10, 5, '#879eaf');
    cabins(tool.cabins).forEach((b, i) => cabin(ctx, b, i, left[i], tool.each));
  }
  cars(pose.cars.length).forEach((b, i) => bumper(ctx, b, pose.cars[i], tool.seats));
  if (preview) child(ctx, preview.source, preview.x, preview.y, 105);
}

export function drawRide(ctx: Ctx, tool: Tool, pose: Pose, x: number, y: number, width: number, preview?: Point & { source: number }) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(width / W, width / W);
  ctx.lineCap = 'round';
  ctx.textBaseline = 'alphabetic';
  ctx.setLineDash([]);
  scene(ctx, tool, pose, preview);
  ctx.restore();
}
