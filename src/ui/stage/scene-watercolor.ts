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

// 整幅底色和纸纹不会随视点改变。先在小一号的纸上铺好，避免翻页时两张大画布逐帧重算渐变。
export function paperWash(height: number, ...colors: string[]) {
  const p = layer(750, Math.ceil(height * .75));
  p.scale(.75, .75);
  p.fillStyle = wash(p, 0, height, ...colors);
  p.fillRect(0, 0, 1000, height);
  p.fillStyle = grain(p);
  p.fillRect(0, 0, 1000, height);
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

// 从浅纸色过渡到透底，保留原画水墨的浓淡。只在建景时处理无字图层。
export function liftPaper(image: HTMLCanvasElement, dark = 194, paper = 239) {
  const p = image.getContext('2d')!, pixels = p.getImageData(0, 0, image.width, image.height);
  const data = pixels.data;
  for (let i = 0; i < data.length; i += 4) {
    const value = Math.min(data[i], data[i+1], data[i+2]);
    if (value <= dark) continue;
    const alpha = Math.max(0, (paper - value) / (paper - dark));
    data[i+3] *= alpha;
    if (data[i+3]) for (let j = i; j < i + 3; j++) data[j] = paper - (paper - data[j]) / alpha;
  }
  p.putImageData(pixels, 0, 0);
  return image;
}

// 细柳的叶片沿弯曲的枝条排布，根部不动，越接近梢头越受风。
export function willow(c: Pen, x: number, y: number, length: number, bend: number, size: number, phase: number) {
  c.save();
  c.translate(x,y);
  const branch = new Path2D();
  const n = Math.ceil(length / (14 * size));
  const sway = (q: number) => bend * q * q + 6 * size * q * sin(5*q + phase);
  branch.moveTo(0,0);
  for (let i = 1; i <= n; i++) {
    const q = i / n, dx = sway(q), dy = length*q;
    branch.lineTo(dx,dy);
    leaf(c, dx, dy, size*(23 + 12*sin(i+phase)), size*(4 + 3*seed(i+18)),
      PI/2 - Math.atan((sway(q) - sway(q-.03)) / (.03*length)) + (i%2 ? .58 : -.55) + .14*sin(phase+i),
      ['#708638a6','#a2b658c4','#4b7139a6','#88a341af'][i%4]);
  }
  stroke(c,branch,'#69763eae',1.4*size);
  c.restore();
}

// 柳梢、桃枝和雪松上方的小鸟。以落脚处为原点，收翅时足尖不离枝，振翅时前后翅错相。
export function songbird(c: Pen, kind: 'warbler'|'magpie'|'cuckoo'|'blue', t: number, flight: number) {
  const [back,breast,wing,edge]={
    warbler:['#c99735','#ffe497','#656545','#4d5035'],
    magpie:['#20384e','#fff9ed','#2f586a','#1c3546'],
    cuckoo:['#727885','#eee5cb','#50596c','#424f5c'],
    blue:['#327e9f','#f4de8e','#195b80','#294c66'],
  }[kind];
  const beat=t*16, spread=sin(beat);
  c.save(); c.translate(0,-19);
  for(const x of [-5,4]) stroke(c,'M'+x+' 5l'+(-3*flight)+' '+(14-14*flight)+'h4',edge,1.8);
  c.rotate(-.25+.24*flight);
  c.save(); c.translate(-12,3); c.rotate(.07*sin(t*3)+.13*flight);
  c.scale(kind==='magpie'?1.67:1,1);
  shape(c,'M0 0L-33 -1L-27 4L-33 7L-1 9Z',wing,edge,.94);
  stroke(c,'M-26 4L-4 4','#ffffff80',1); c.restore();
  if(flight>0) {
    c.save(); c.scale(flight,flight*(.23+.76*sin(beat-.49)));
    shape(c,'M4 0Q5 -31 -18 -45L-17 -39L-22 -42Q-23 -16 -12 1Z',wing,edge,.9);
    c.restore();
  }
  shape(c,'M-26 6Q-6 -14 15 -10Q26 -9 20 5Q13 18 -11 10Z',
    wash(c,-10,11,back,back,breast,breast),edge,.94);
  if(kind==='cuckoo') stroke(c,'M6 3Q13 7 19 4M2 7Q10 11 15 8',edge,1.26);
  c.save(); c.translate(14,-7); c.rotate(.095*sin(t*3.25)+.21);
  dot(c,0,0,10,10,back);
  shape(c,'M8 -1L21 2L8 4Z',kind==='magpie'?edge:'#c67c33');
  dot(c,3,-1,3,3,'#ffeec6'); dot(c,3,-1,2.2,2.2,'#252630'); dot(c,3.5,-2,.78,.78,'#fff');
  c.restore();
  c.save(); c.translate(2,-6); c.rotate(flight*(.36+1.07*spread));
  c.scale(1+.59*flight,1+.38*flight);
  shape(c,'M4 2Q-5 -8 -16 -1L-28 9L-24 9L-28 12Q-1 12 4 2Z',wing,edge,1);
  stroke(c,'M-23 8L-7 3M-18 9L-4 5',kind==='magpie'?'#f7f7e4':'#e6e0abbd',1.5);
  c.restore(); c.restore();
}
