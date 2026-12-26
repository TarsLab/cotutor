/**
 * 《快乐的小河》两页共用一条有纵深的水道。滑杆沿河移动视点，山、泉口和瀑布
 * 固定在岸上。涟漪和飞溅的时间另算，往回看时河水依然流向下游。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, layer } from './garden-art.ts';

type Art = Extract<LandscapeDesign, { renderer: 'river' }>['art'];
type Pen = CanvasRenderingContext2D;
const { sin, cos, PI, max, min } = Math;

function oval(c: Pen, x: number, y: number, w: number, h: number, color: string, a = 0) {
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(x, y, w, h, a, 0, 2 * PI);
  c.fill();
}

function wash(c: Pen, y1: number, y2: number, ...colors: string[]) {
  const g = c.createLinearGradient(0, y1, 0, y2);
  colors.forEach((color, k) => g.addColorStop(k / (colors.length - 1), color));
  return g;
}

// 第 102 页的笑脸、花和水草。只在进入时分离原图中的青色水面和黄绿色河岸。
function detail(ink: HTMLImageElement, x: number, y: number, w: number, h: number, face = false) {
  const c = layer(w, h);
  c.drawImage(ink, x, y, w, h, 0, 0, w, h);
  const pixels = c.getImageData(0, 0, w, h), rgba = pixels.data;
  for (let i = 0; i < rgba.length; i += 4) {
    const r = rgba[i], g = rgba[i + 1], b = rgba[i + 2];
    const edge = min(1, (i / 4 % w) / 38, (w - i / 4 % w) / 38, (h - i / (4 * w)) / 32, i / (4 * w * 46));
    const opacity = face ? max(ease(185, 240, r), ease(203, 172, g)) :
      edge * ease(173, 97, b) * max(ease(189, 125, g), ease(186, 231, r), ease(28, 69, g - r));
    rgba[i + 3] *= opacity;
  }
  c.putImageData(pixels, 0, 0);
  return c.canvas;
}

function grass() {
  const c = layer(230, 127);
  for (let i = 0; i < 43; i++) {
    const x = 115 + sin(2 * i) * 64, h = 31 + 69 * cos(i) ** 2;
    const d = 29 * sin(i * 13) + (x - 115) * .25;
    c.beginPath(); c.moveTo(x, 127);
    c.quadraticCurveTo(x + d * .21, 128 - .87 * h, x + d, 127 - h);
    c.quadraticCurveTo(x + d * .33 + 3, 128 - .63 * h, x + 6, 127);
    c.fillStyle = ['#7ca451', '#becc55', '#508755', '#90b431'][i % 4];
    c.fill();
    if (i % 5 === 1) {
      for (let j = 0; j < 5; j++) {
        const a = 2 * PI * j / 5;
        oval(c, x + d + 6 * cos(a), 127 - h + 6 * sin(a), 5.4, 3.8, i % 2 ? '#fff9e7' : '#ffd059', a);
      }
      oval(c, x + d, 127 - h, 3.1, 3.1, '#d98e1e');
    }
  }
  c.globalCompositeOperation = 'destination-in';
  c.fillStyle = wash(c, 103, 127, '#000', '#0000');
  c.fillRect(0, 0, 230, 127);
  return c.canvas;
}

// 反复使用的山石先在离屏画布上画好。岩层迎光的一面与坡脚分别保留暖色和水色。
function rock() {
  const c = layer(420, 370);
  c.clip(new Path2D('M9 347Q21 236 72 173Q92 64 158 35Q213 2 282 16Q322 31 334 103L375 147Q396 187 407 343Q280 366 9 347'));
  c.fillStyle = wash(c, 0, 365, '#ffe9b9', '#eed7b7', '#c6bcb3', '#9cb9b1');
  c.fillRect(0, 0, 420, 370);
  for (const [shape, color] of [
    ['M279 0L205 72L184 192L122 277L126 370H0V0Z', '#fff6ce93'],
    ['M270 360L266 295L310 174L310 102L333 72L450 104V370Z', '#799ba835'],
    ['M160 367L183 266L238 208L251 137L293 106L253 225Z', '#60849720'],
    ['M99 288L116 189L163 83L116 208Z', '#fffaf4b0'],
  ]) {
    c.fillStyle = color;
    c.fill(new Path2D(shape));
  }
  for (let i = 0; i < 520; i++) {
    oval(c, (i * 219.21) % 420, (i * 119.42) % 370, 2 + i % 7, 1 + i % 3,
      i % 3 ? '#fffbdd2b' : '#708e9d16', -1.3 + .45 * sin(i));
  }
  for (let i = 0; i < 52; i++) {
    const x = (i * 51.74) % 420, y = 13 + (i * 14.3) % 42 + 60 * (1 + cos(x * .014));
    oval(c, x, y, 8 + i % 12, 8 + i % 7, i % 3 ? '#b3ce6d9c' : '#78a67999', -.7);
  }
  return c.canvas;
}

function spray(c: Pen, t: number, x: number, y: number, size: number, count: number) {
  c.save();
  c.translate(x, y);
  c.scale(size, size);
  const alpha = c.globalAlpha;
  for (let i = 0; i < count; i++) {
    const p = (i * .618 + t * (.71 + (i % 6) * .09)) % 1;
    const dx = sin(23 * i + 1) * (28 + 149 * p);
    const dy = -p * (1 - p) * (160 + (i * 13) % 490);
    c.globalAlpha = alpha * sin(PI * p);
    oval(c, dx, dy, 2 + i % 5, 5 + i % 8, '#bcf0ff', dx * .006);
    oval(c, dx - 1, dy - 2, 1.8, 3.4, '#fff');
  }
  c.restore();
}

// 沿着两岸画出水痕，倒影在岸边汇成带，靠近时才分成一簇簇水花。
function border(c: Pen, bank: Path2D, scale: number) {
  for (const [w, color] of [[41, '#c4ec9d66'], [21, '#72bd9f3d'], [9, '#76c5c84d'], [4, '#f5ffdb92']] as const) {
    c.strokeStyle = color;
    c.lineWidth = scale * w;
    c.stroke(bank);
  }
}

// 瀑布一落到底，泉水则沿三块石阶跳下来。水线在离开崖口后加速。
function cascade(c: Pen, t: number, x: number, y: number, w: number, h: number) {
  c.save();
  c.translate(x, y);
  const fall = (q: number) => q * q * h;
  c.beginPath();
  c.moveTo(-w * .55, 0);
  c.bezierCurveTo(-w * .37, -.02 * h, w * .25, .03 * h, w * .45, h);
  c.lineTo(w * 1.49, h);
  c.bezierCurveTo(w * 1.12, .04 * h, w * .73, 0, w * .45, 0);
  c.fillStyle = wash(c, 0, h, '#fffef2', '#91e4f1', '#94ddf8', '#d3f9ff');
  c.fill();
  for (let i = 0; i < 80; i++) {
    const p = (t * .91 + i * .734) % 1;
    const q = min(1, p + .08 + (i % 7) * .022);
    const dx = .51 * sin(i * 19) + .07 * sin(5 * t + i);
    const at = (u: number) => w * (dx + u + .04 * sin(u * 13 + i) * u);
    c.beginPath();
    c.moveTo(at(p), fall(p));
    c.lineTo(at(q), fall(q));
    c.strokeStyle = i % 4 ? '#ffffffa9' : '#7fcfe68c';
    c.lineWidth = 1.5 + i % 6;
    c.stroke();
  }
  for (let i = 0; i < 19; i++) {
    const a = i * 5.6 + t * 4;
    oval(c, w + w * .74 * sin(12 * i), h - 12 * cos(a), 17 + i % 12, 9 + i % 7, '#fcfffee0');
  }
  c.restore();
}

function landmark(c: Pen, stone: HTMLCanvasElement, t: number, i: number) {
  const boulder = (x: number, y: number, w: number, h: number) => c.drawImage(stone, x, y - h, w, h * 1.03);
  oval(c, -80, 4, 270, 29, '#4791a331');
  if (i === 1) {
    boulder(-557, 0, 622, 409);
    for (let k = 0; k < 3; k++) {
      boulder(-402 + k * 64, -219 + 110 * k, 363, 117);
    }
    for (let k = 0; k < 3; k++) {
      cascade(c, t + k, -137 + 61 * k, -329 + 110 * k, 67, 112);
    }
    boulder(-112, 26, 116, 73);
  } else {
    boulder(-836, 0, 605, 621);
    boulder(-561, 0, 492, 848);
    boulder(-347, 0, 380, i ? 737 : 505);
    boulder(-215, 0, 301, 283);
    if (i === 2) cascade(c, t, -188, -702, 141, 713);
    boulder(-192, 20, 157, 112);
    boulder(-59, 18, 101, 67);
  }
  for (let k = 0; k < 13; k++) {
    oval(c, 21 + 118 * cos(k * 5.51), 22 + k * 3.1 + 5 * sin(t * 3 + k),
      18 + k * 3, 1 + k % 3, '#fffefaac');
  }
  spray(c, t, i === 2 ? -21 : 46, 18, i === 1 ? .63 : 1.1, 39);
}

export function createRiverPainter(canvas: HTMLCanvasElement, ink: HTMLImageElement, art: Art, page: number) {
  canvas.width = 1250;
  canvas.height = 1766;
  const c = canvas.getContext('2d')!;
  c.scale(1.25, 1.25);
  c.lineCap = 'round';
  const smile = detail(ink, 380, 690, 163, 117, true);
  const flowers = detail(ink, 342, 884, 404, 176);
  const reeds = grass();
  const stone = rock();
  // 河流坐标是沿水道的进深，岸上的东西越近，投影越大、掠过眼前越快。
  const channel = (s: number) => (1.55 * sin(s * .23 + .2) + 1.4 * cos(s * .31)) * (1 - .72 * ease(54, 66, s));
  const width = (s: number) => 2.55 + .34 * sin(.4 * s);
  const stops = [art.bend, art.spring, art.falls];
  return (_time: number, t: number, z: number, manual: boolean) => {
    const u = 64 * z, eye = channel(u), angle = .75 * (channel(u + 6) - eye) / 6;
    const view = (d: number, side = 0) => 500 + 730 * ((channel(u + d) + side - eye) / d - angle);
    const lift = ease(art.falls - .17, art.falls, z) - ease(art.falls, art.falls + .14, z);
    const horizon = (page ? 785 : 536) + 147 * lift + 3 * sin(t * 1.4);
    const level = (d: number) => horizon + 1530 / d;
    const joined = [1, ease(art.spring, art.spring + .045, z), ease(art.falls + .05, art.falls + .16, z)];
    c.fillStyle = wash(c, 0, horizon, '#b4e5fa', '#ecf8f5', '#ffefc7');
    c.fillRect(0, 0, 1000, 1414);
    const sun = 782 - 286 * angle - 66 * z;
    const light = c.createRadialGradient(sun, 152, 40, sun, 152, 241);
    light.addColorStop(0, '#fff7c5');
    light.addColorStop(1, '#fff4bb00');
    c.fillStyle = light;
    c.fillRect(sun - 241, 0, 482, 393);
    oval(c, sun, 152, 54, 54, '#fffce2');
    for (let i = 0; i < 7; i++) {
      const x = ((i * 323 + t * 4 + 1800) % 1810) - 395 - 375 * angle;
      const y = 99 + 47 * cos(i * 7) + 33 * (i % 4);
      for (let j = -2; j <= 2; j++) {
        oval(c, x + j * 32, y + 6 * j * j, 33 + 14 * cos(j), 24 - 5 * j * j, '#fffef684');
      }
    }
    for (let row = 0; row < 3; row++) {
      const y = horizon + 57;
      c.beginPath();
      c.moveTo(0, y);
      for (let x = 0; x <= 1000; x += 5) {
        const s = x + u * (2 + row) + 730 * angle + row * 347;
        const h = (2.3 + sin(.011 * s) + .79 * sin(.021 * s) + .03 * sin(.14 * s) + .09 * sin(.056 * s)) * (106 - row * 31);
        c.lineTo(x, y - h);
      }
      c.lineTo(1000, y);
      c.fillStyle = wash(c, y - 422 + row * 105, y, ['#accaee', '#a9d8bf', '#9acb98'][row], '#e4f0bf');
      c.fill();
    }
    c.fillStyle = wash(c, horizon, 1413, '#e4f0bf', '#d7e98a', '#eced93', '#bfd576');
    c.fillRect(0, horizon + 1, 1000, 1414);
    for (let i = 0; i < 130; i++) {
      const v = 1 + (i * 2.571 % 12);
      const x = (i * 436.1 + 2400 - u * v) % 1270 - 123 - 460 * angle;
      const y = horizon + .94 * v * v;
      oval(c, x, y, 14 + v * 5, 1.5 + v * .46, i % 2 ? '#a9cf7747' : '#fffda076');
    }
    const banks = new Path2D();
    for (const side of [-1, 1]) {
      for (let k = 0; k <= 119; k++) {
        const d = 1530 / (50 + 8 * (side === 1 ? 119 - k : k));
        banks.lineTo(view(d, side * width(u + d)), level(d));
      }
    }
    banks.closePath();
    border(c, banks, 1);
    c.save();
    c.clip(banks);
    c.fillStyle = wash(c, horizon, 1414, '#e2f8eb', '#a3e8ef', '#91daf3', '#65c2de');
    c.fillRect(0, horizon, 1000, 1414);
    border(c, banks, 1.55);
    // 伙伴们汇入之后，水面仍能看出三路向前的波纹。它们和第二页的笑脸共用位置。
    for (const [i, side] of [0, 1, -1].entries()) {
      if (!joined[i]) continue;
      c.globalAlpha = joined[i] * .26;
      c.beginPath();
      for (const edge of [-1, 1]) {
        for (let j = 0; j <= 46; j++) {
          const y = 62 + 20 * (edge === 1 ? j : 46 - j);
          const d = 1530 / y;
          const drift = .09 * sin(y / 55 + 2.6 * t + side * 3);
          c.lineTo(view(d, side * (1.86 - .51 * joined[i]) + .52 * edge + drift), horizon + y);
        }
      }
      c.fillStyle = ['#68bced', '#69e0ce', '#d0fffc'][i];
      c.fill();
    }
    c.globalAlpha = 1;
    for (let i = 0; i < 178; i++) {
      const p = i * .6121 - t * .105;
      const q = p - Math.floor(p);
      const d = 1530 / (57 + q * q * (1470 - horizon));
      const x = view(d, sin(53 * i) * width(u + d));
      const y = level(d);
      oval(c, x, y + 4 * sin(i + 2 * t), (4 + (i % 10)) * 10 / d, 1 + (i % 6) / d,
        i % 4 ? '#fffef49e' : '#198cb12b', .07 * sin(i));
    }
    for (let i = 0; i < 54; i++) {
      const f = t * .16 + i * .618, q = 1 - (f % 1);
      const side = .95 * sin(i * 5.1);
      c.globalAlpha = .52 * sin(PI * q);
      c.strokeStyle = i % 4 ? '#fff' : '#59aec0';
      c.lineWidth = .7 + q * (i % 8);
      c.beginPath();
      for (let j = 0; j < 11; j++) {
        const d = 1530 / (75 + (q * q + j * .012) * (1460 - horizon));
        const x = view(d, side * width(u + d)) + 12 * cos(t * 2 + i + j * .37);
        c.lineTo(x, level(d));
      }
      c.stroke();
    }
    c.restore();
    c.fillStyle = wash(c, horizon, horizon + 108, '#e0eec0', '#e0eec0', '#e0eec000');
    c.fillRect(0, horizon, 1000, 108);
    // 岸边的小石头、近处的花枝和三处落水点按同一深度从后向前画。
    let index = stops.length - 1;
    for (let k = Math.ceil(u + 31); k >= Math.ceil(u + 1); k--) {
      const d = k - u;
      while (index >= 0 && stops[index] * 64 + 6.8 >= k) {
        const post = stops[index] * 64 + 6.8, r = post - u, side = index === 1 ? 1 : -1;
        if (r < 30.6) {
          c.save();
          c.globalAlpha = ease(30.6, 24, r);
          c.translate(view(r, side * (width(post) - (index === 1 ? .82 : .35))), level(r));
          c.scale(-side * 7.3 / r, 7.3 / r);
          landmark(c, stone, t, index);
          c.restore();
        }
        index--;
      }
      for (const side of [-1, 1]) {
        const x = view(d, side * (width(k) + .18 * cos(k * 4 + side)));
        const y = level(d), s = 6 / d;
        if (x < -380 || x > 1380) continue;
        const w = s * (55 + 31 * cos(k * 32 + side));
        c.globalAlpha = ease(31, 19, d) * (page ? .92 : .34 + .59 * ease(338, 452, Math.abs(x - 500)));
        oval(c, x, y, w, 4 * s, '#4c928c44');
        if ((k + side) % 3) {
          const blossom = k % 2 ? flowers : reeds;
          const h = (69 + 23 * sin(k * 7)) * s;
          c.drawImage(blossom, x - h * (1.2 - .64 * side) + sin(t + k) * 3, y - h * 1.22, h * 2.4, h);
        }
        c.drawImage(stone, x - w / 2, y - w * .48, w, w * .5);
        if (k % 2) {
          const h = (85 + 36 * sin(k)) * s;
          const fieldX = x + side * h * 1.88;
          c.drawImage(reeds, fieldX - h + 3 * sin(t + k), y - h, h * 2, h);
        }
        c.globalAlpha = 1;
      }
    }

    // 手动在第一页走到尽头时也让三股水相遇，给正文最后一行与脚注留出空间。
    if (!page && manual && z > .89) {
      c.save();
      c.globalAlpha = ease(.89, .98, z);
      for (const side of [-1, 0, 1]) {
        c.save();
        c.translate(647 + side * 133 + 10 * sin(t * 1.8 + side), 1259 + 15 * cos(t * 3 + side * 2));
        c.rotate(-.4 + side * .19);
        c.drawImage(smile, -56, -40, 112, 80);
        c.restore();
      }
      c.restore();
    }
    // 第二页沿用原画的小河笑脸。泉水和瀑布从各自所在的一岸加入。
    if (page) {
      const belowSteps = ease(art.spring - .05, art.spring, z) * ease(art.spring + .101, art.spring + .056, z);
      for (const [i, side] of [0, 1, -1].entries()) {
        const enter = joined[i];
        if (!enter) continue;
        const jump = ease(.89, .98, z) * max(0, sin(t * 4 + i * 2.3));
        const y = 1146 - (i ? 56 : 0) + 11 * cos(t * 2 + i) + 94 * lift + (i ? 128 * belowSteps : 0);
        const d = 1530 / (y - horizon);
        const x = view(d, side * (1.86 - .51 * enter - .48 * belowSteps)) - 111 * belowSteps + 12 * sin(t + i * 3);
        c.save();
        c.globalAlpha = enter;
        c.translate(x, y);
        if (i) c.scale(.82, .82);
        for (let k = 0; k < 3; k++) {
          c.beginPath();
          c.ellipse(0, 56, 78 + 10 * k + 6 * cos(t + k), 26 + k * 8, .06, .22 + k, 2.69);
          c.strokeStyle = '#fff9'; c.lineWidth = 3 - .67 * k; c.stroke();
        }
        if (jump > .03) spray(c, t + i, side * 86, 21, .67 * jump, 15);
        c.translate(0, -jump * 38);
        c.rotate(-.42 + .12 * side + .06 * cos(t * 1.5 + i));
        c.drawImage(smile, -82, -59);
        c.restore();
      }
    }
    for (const side of [-1, 1]) {
      const strength = ease(.12, 0, Math.abs(z - art.bend)) + .8 * lift;
      const x = 500 + side * (411 + 78 * cos(19 * z)) - angle * 105;
      spray(c, t, x, 1370, .58 + .96 * strength, 21);
      if (strength > .1) spray(c, t + .31, 500 + side * 508, horizon + 368 + 47 * sin(z * 21), strength, 23);
    }
  };
}
