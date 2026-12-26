/**
 * 课本的水彩画笔。补出的树、河岸和纸纹在建景时画进小图层，避免纸纹随帧闪动。
 * 使用页宽 1000 的原书坐标，屏幕上文字、点读框和缩放都由书页负责。
 */
import { layer } from './garden-art.ts';

export type Pen = CanvasRenderingContext2D;
type Paint = string | CanvasGradient | CanvasPattern;
const { sin, cos, PI } = Math;
export const seed = (n: number) => Math.abs(sin(n * 337.91 + 13.2) * 17991.27) % 1;
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;

export function brush(canvas: HTMLCanvasElement) {
  canvas.width = 1350;
  canvas.height = 1908;
  const c = canvas.getContext('2d', { alpha:false })!;
  c.scale(1.35, 1.35);
  c.lineCap = c.lineJoin = 'round';
  return c;
}

export function wash(c: Pen, top: number, bottom: number, ...colors: string[]) {
  const g = c.createLinearGradient(0, top, 0, bottom);
  colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
  return g;
}

export function dot(c: Pen, x: number, y: number, w: number, h: number, color: Paint, angle = 0) {
  c.beginPath();
  c.ellipse(x, y, w, h, angle, 0, 2 * PI);
  c.fillStyle = color;
  c.fill();
}

export function shape(c: Pen, path: string | Path2D, fill: Paint, edge?: Paint, width = 1) {
  const p = typeof path === 'string' ? new Path2D(path) : path;
  c.fillStyle = fill;
  c.fill(p);
  if (edge) {
    c.strokeStyle = edge;
    c.lineWidth = width;
    c.stroke(p);
  }
}

export function stroke(c: Pen, path: string | Path2D, color: Paint, width = 1) {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.stroke(typeof path === 'string' ? new Path2D(path) : path);
}

// 一笔压下再提起，边沿挂住一点深色。细叶、花瓣和挡雨的近枝共用。
export function leaf(c: Pen, x: number, y: number, w: number, h: number, angle: number, color: Paint) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.scale(w, h);
  c.beginPath();
  c.moveTo(0, 0);
  c.bezierCurveTo(.25, -.68, .51, -.52, 1, 0);
  c.bezierCurveTo(.7, .3, .25, .74, 0, 0);
  c.fillStyle = color;
  c.fill();
  c.strokeStyle = '#4a572720';
  c.lineWidth = .024;
  c.stroke();
  c.beginPath();
  c.moveTo(0, 0);
  c.quadraticCurveTo(.25, .08, .77, -.012);
  c.strokeStyle = '#fffbc65f';
  c.lineWidth = .035;
  c.stroke();
  c.restore();
}

// 用同一组枝梢定位远树和近树。先铺湿色，再用干笔叠出迎光的叶缘。
export function crown(size: number, colors: string[]) {
  const p = layer(size, size);
  p.scale(size / 200, size / 200);
  for (let j = 0; j < 55; j++) {
    const k = j * 8, angle = k * 2.4, r = 66 * Math.sqrt(seed(k));
    const x = 100 + r * cos(angle), y = 100 + r * sin(angle);
    const tone = Math.max(0, Math.min(2, Math.floor((y + 22 * seed(k + 3) - x * .29) / 56)));
    p.globalAlpha = .38;
    dot(p, x, y, 15 + 13 * seed(k + 2), 14 + 14 * seed(k + 1), colors[tone], angle);
    for (let i = 0; i < 20; i++) {
      const n = 103 * k + i;
      p.globalAlpha = .28 + .48 * seed(n + 2);
      dot(p, x + 42 * seed(n) - 21, y + 41 * seed(n + 1) - 21,
        2 + seed(n + 6) * 6, 1.5 + seed(n + 4) * 4, colors[i % 6 ? tone : (tone + 1) % 3], n);
    }
  }
  return p.canvas;
}

export function grain(c: Pen) {
  const t = layer(192, 192);
  const im = t.createImageData(192, 192);
  for (let i = 0; i < im.data.length; i += 4) {
    const a = seed(i);
    im.data[i] = im.data[i+1] = im.data[i+2] = a > .5 ? 255 : 55;
    im.data[i+3] = 18 * Math.abs(.5 - a);
  }
  t.putImageData(im, 0, 0);
  return c.createPattern(t.canvas, 'repeat')!;
}

// 同一时间的波纹半径只增不减，换视点时水流也不会倒走。
export function ring(c: Pen, x: number, y: number, radius: number, height: number, phase: number, color: string) {
  const t = phase - Math.floor(phase);
  c.save();
  c.globalAlpha *= Math.min(1, t * 10) * (1 - t);
  c.strokeStyle = color;
  c.lineWidth = 1.6 - .8 * t;
  c.beginPath();
  c.ellipse(x, y, radius * t, height * t, 0, .18, 4.3);
  c.stroke();
  c.restore();
}

// 沿教材原画轮廓分出前景，局部坐标随画笔走，防止相邻插图跟着挪动。
export function cut(ink: HTMLImageElement, x: number, y: number, w: number, h: number, path?: string, flip = false) {
  const p = layer(w, h);
  if (path) p.clip(new Path2D(path));
  if (flip) { p.translate(w, 0); p.scale(-1, 1); }
  p.drawImage(ink, x, y, w, h, 0, 0, w, h);
  return p.canvas;
}
