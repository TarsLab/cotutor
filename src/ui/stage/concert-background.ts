/**
 * 《大自然的声音》。风吹纸面上方的树叶，动物段回到教材的水塘。手动只沿水路移动。
 * 雨滴、溪流、江面和海浪共用水流方向；原插图的音符、孩子和正文都留在原位。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, layer } from './garden-art.ts';
import { bead } from './autumn-leaf.ts';
import { brush, dot, grain, leaf, mix, ring, seed, shape, stroke, wash, type Pen } from './scene-watercolor.ts';

type Art = Extract<LandscapeDesign, { renderer: 'concert' }>['art'];
const { sin, cos } = Math;
const leafEdge = 'M-30 24Q99 -12 206 87Q256 128 334 130Q295 173 190 165Q58 167 -30 24Z';

function sourceLeaf() {
  const p = layer(402, 219);
  p.translate(29, 16); p.lineCap = 'round';
  shape(p, leafEdge, wash(p, 9, 157, '#207456', '#55a645', '#92c23b', '#e2dc58'), '#5d9743', 2);
  stroke(p, 'M-20 31Q75 92 190 121Q265 140 334 130', '#fff1a1', 3);
  for (let j = 0; j < 7; j++) {
    const x = 34 + j * 32, y = 63 + j * 17 - j * j * .94;
    stroke(p, 'M' + x + ' ' + y + 'q-4 -25 -26 ' + (-41 + 2 * j), '#d7e787a1', 2.16);
    stroke(p, 'M' + x + ' ' + y + 'q-24 8 -48 4', '#d6ea79b3', 1.9);
  }
  bead(p, 91, 75, 9); bead(p, 176, 96, 5); bead(p, 198, 103, 4);
  return p.canvas;
}

// 水道的宽度连续变化。溪石贴着岸线后退，云边和水面高光逐渐取代近处细密的水纹。
function current(p: Pen, t: number, d: number, a: Art, blade: HTMLCanvasElement) {
  const stream = ease(.034, a.brook, d), tide = ease(a.brook + .03, a.sea, d), wave = ease(a.sea - .116, .995, d);
  const y0 = 275 - 81 * stream - 72 * tide;
  p.fillStyle = wash(p, 0, 400, '#f5fbfb', '#d7ede9', '#abddcb', '#76bdab', '#f6f6da'); p.fillRect(0, 0, 1000, 403);
  p.save(); p.globalAlpha = 1 - .84 * tide;
  for (let j = 0; j < 3; j++) {
    const slope = new Path2D(); slope.moveTo(0, 410);
    for (let x = 0; x <= 1010; x += 5) {
      const r = sin((x + 184 * d) * .007 + 1.1 * j);
      slope.lineTo(x, y0 - 47 + 48 * r + 27 * sin(x * .022 + j) + 17 * seed(x + j) + j * 42);
    }
    slope.lineTo(1010, 413);
    shape(p, slope, ['#92bdac', '#6ba780', '#94b85b'][j]);
  }
  p.restore();
  const w = mix(134, 1096, tide), x = 352 + 16 * stream + 132 * tide;
  const channel = new Path2D();
  const shore = (u: number, side: number) => x + 123 * sin(6 * u) * stream * (1 - tide) + side * (w * .5 + 296 * u * u);
  for (let j = 0; j <= 62; j++)channel.lineTo(shore(j / 62, -1), y0 + (423 - y0) * j / 62);
  for (let j = 62; j >= 0; j--)channel.lineTo(shore(j / 62, 1), y0 + (423 - y0) * j / 62);
  channel.closePath();
  shape(p, channel, wash(p, y0, 400, '#4b9eb2', '#76cac9', '#9fd6d7', '#e5f7ef'), '#e9fcef', 5);
  p.save(); p.clip(channel);
  for (let j = 0; j < 127; j++) {
    const f = (seed(j * 2) + t * (.139 + seed(j) * .14)) % 1;
    const y = y0 + f * (417 - y0), x = seed(81 + j) * 1064 - 32 + 14 * sin(t * 1.6 + j);
    dot(p, x, y, (1 + seed(j) * 28) * (1 + tide), .65 + f * 1.6, j % 3 ? '#f5fff9b0' : '#278fa65a', .03 * sin(j));
  }
  if (wave > 0) {
    p.save(); p.globalAlpha = wave;
    for (let k = 0; k < 6; k++) {
      const curve = new Path2D();
      for (let x = -8; x <= 1016; x += 4) {
        const h = 164 + 39 * k + sin(x * .013 + 1.55 * t + k) * 24 + sin(x * .04 + 3 * t) * 9;
        curve.lineTo(x, h);
      }
      curve.lineTo(1016, 414); curve.lineTo(-9, 414);
      shape(p, curve, wash(p, 161 + 39 * k, 226 + 39 * k, '#2489ab', '#78ccd7', '#c7efef'), '#fbffff', 5 + k);
      for (let j = 0; j < 24; j++) {
        const x = seed(j * 8 + k) * 987, y = 153 + 39 * k + 25 * sin(x * .013 + 1.55 * t + k) + sin(x * .04 + 3 * t) * 8;
        dot(p, x, y + 7 * cos(5 * t + j), 2 + seed(k * j) * 3, 2.7, '#ffffffcb');
      }
    }
    p.restore();
  }
  p.restore();
  for (let j = 0; j < 24; j++) {
    const u = seed(j + 37), q = j % 2 ? 1 : -1, x = shore(u, q) + q * 53 * seed(j + 14);
    const y = y0 + u * (404 - y0), size = 18 + seed(j + 1) * 42;
    dot(p, x, y, size, 8 + size * .24, '#496c684f');
    dot(p, x, y - 6, size * .88, size * .53, wash(p, y - size * .6, y, '#afbdab', '#657b79', '#405959'), .24 * sin(j));
    stroke(p, 'M' + (x - 5) + ' ' + (y - 4) + 'q' + (-size) + ' 6 ' + (-size) + ' -3', '#f7feffd7', 2);
  }
  const leave = ease(.132, a.brook, d);
  if (leave < 1) {
    const f = t * .68 % 1, tipX = shore(.24, 0), tipY = 6 + 3 * sin(t * 1.9), landing = y0 + .24 * (423 - y0);
    p.save(); p.globalAlpha = 1 - leave;
    p.drawImage(blade, tipX - 362 - 363 * leave, tipY - 16);
    if (f < .81) {
      const r = 5 + 8 * ease(.01, .34, f);
      const y = mix(tipY + 133 + r, landing, Math.pow(ease(.31, .81, f), 2));
      bead(p, tipX - 363 * leave, y, r);
    }
    ring(p, tipX, landing, 71, 14, f - .81, '#f9ffff');
    ring(p, tipX, landing, 53, 11, f - .865, '#f4fff5');
    p.restore();
  }
}

// 续页的蓝色五线谱和右岸树丛来自教材。溪水从两侧之间展开，到下沿才铺满页宽。
function banks() {
  const p = layer(1140, 460);
  const gap = p.createLinearGradient(0, 0, 1140, 0);
  for (const [pos, alpha] of [[0, 0], [.15, .03], [.29, .82], [.34, 1], [.57, 1], [.78, .07], [1, 0]]) {
    gap.addColorStop(pos, 'rgba(255,255,255,' + alpha + ')');
  }
  p.fillStyle = gap; p.fillRect(0, 0, 1140, 460);
  p.fillStyle = wash(p, 145, 358, '#fff0', '#fff0', '#fff'); p.fillRect(0, 145, 1140, 315);
  return p.canvas;
}

export function createConcertPainter(canvas: HTMLCanvasElement, ink: HTMLImageElement, a: Art, page: number) {
  const c = brush(canvas), paper = grain(c), blade = sourceLeaf();
  const strip = layer(1140, 460), opening = page ? banks() : null;
  strip.scale(1.14, 1.14);
  return (time: number, t: number, d: number, manual: boolean) => {
    const water = manual ? 1 : ease(a.water[0], a.water[0] + 1.5, time) * (1 - ease(a.water[1] - 1.3, a.water[1], time));
    const wind = manual ? 0 : ease(2, 4, time) * (1 - ease(a.water[0] - .71, a.water[0] + .75, time));
    const gust = wind * ease(a.gust[0], a.gust[0] + 1.6, time) * (1 - ease(a.gust[1] - 1.4, a.gust[1], time));
    c.fillStyle = '#fff'; c.fillRect(0, 0, 1000, 1414);
    c.drawImage(ink, 745 * page, 0, 745, 325, 0, 0, 1000, 436);
    if (page) {
      for (let k = 0; k < 7; k++) {
        const x = 64 + 887 * seed(k + 112), y = 347 + seed(k * 8) * 42;
        if (x < 284 || x > 452) ring(c, x, y, 45, 11, t * .58 + seed(k + 99), '#f5ffff');
      }
      if (!manual && time > 48) {
        const leap = ease(49, 50, time) * (1 - ease(51.2, 52.7, time));
        ring(c, 364, 357, 118, 20, t * .91, '#feffff');
        for (const side of [-1, 1]) {
          dot(c, 362 + side * 11, 263, 3 + leap * (3 + 3 * sin(12 * t)), 3.9 + leap * 3.55, '#caed758f');
        }
      }
    }
    // 只动树梢的小叶，孩子和音符不随风晃。
    if (wind > 0) {
      c.save(); c.globalAlpha = wind;
      for (let j = 0; j < 54; j++) {
        const x = j % 2 ? 41 * seed(j) : 488 + 409 * seed(j), y = 124 * seed(j + 48);
        const n = sin(3 * t + j * .36) * (1 + 3 * gust);
        if (x > 564 && x < 740 && y > 38) continue;
        leaf(c, x, y, 24 + 18 * seed(j + 18), 14 + seed(j + 7) * 6, 1.9 + .31 * n,
          j % 3 ? '#77a830bd' : '#457a29c2');
      }
      for (let j = 0; j < 10; j++) {
        const f = (seed(j + 135) + t * (.084 + .148 * gust)) % 1;
        leaf(c, 1109 * f - 55, 207 + sin(6 * f + j) * 33 + 41 * seed(j), 13 + 14 * seed(j + 9), 12, 4 * f + 2 * sin(j + t), '#9ebc387d');
      }
      c.restore();
    }
    if (water > 0) {
      c.save(); c.globalAlpha = water;
      current(strip, t, d, a, blade);
      if (opening) {
        strip.save(); strip.globalCompositeOperation = 'destination-in';
        strip.drawImage(opening, 0, 0, 1000, 404);
        strip.restore();
      }
      const offset = page ? 0 : 1155;
      if (!page) {
        c.save(); c.globalAlpha *= 1 - ease(a.brook, .61, d);
        for (let j = 0; j < 88; j++) {
          const x = seed(j + 114) * 1117, y = ((seed(j) + .68 * t) % 1) * 1167;
          c.beginPath(); c.moveTo(x, y); c.lineTo(x - 4, y + 19);
          c.strokeStyle = '#4c8eac48'; c.lineWidth = 1.26; c.stroke();
        }
        for (let j = 0; j < 10; j++)ring(c, 756 + 221 * seed(j + 87), 336 + 39 * seed(j), 21, 7, t + seed(j + 1), '#ffffff');
        c.restore();
        // 正文很长，页眉和页脚相隔一屏。把叶尖落下的水接到下方溪流中。
        c.save(); c.translate(1000, 224); c.scale(-.54, .54);
        const shift = 416 * ease(.18, .61, d);
        c.translate(-shift, 0); c.drawImage(blade, -29, -16);
        if (shift < 303) {
          const f = t * .68 % 1;
          if (f < .81) bead(c, 333, 139 + 95 * ease(.31, .81, f) ** 2, 5 + 7 * ease(.01, .34, f));
          ring(c, 333, 234, 63, 13, f - .81, '#fff');
        }
        c.restore();
      }
      c.save();
      c.globalAlpha *= page ? 1 : .7;
      c.drawImage(strip.canvas, 0, offset, 1000, page ? 395 : 260);
      c.restore();
      c.fillStyle = page ? wash(c, 329, 421, '#fff0', '#fff') : wash(c, 1154, 1227, '#fff', '#fff0');
      c.fillRect(0, page ? 329 : 1154, 1000, page ? 92 : 74);
      c.restore();
    }
    c.fillStyle = paper; c.fillRect(0, 0, 1000, page ? 622 : 1414);
  };
}
