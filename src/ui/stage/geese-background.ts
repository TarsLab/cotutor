/**
 * 《听听，秋的声音》用原书的两种天空和领雁。仰头时草穗先退出，雁阵先掠近再远去。
 * 翼根留在背上，前后翼错开拍动，身体、颈和喙始终沿飞行方向。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, layer } from './garden-art.ts';
import { autumnLeaf } from './autumn-leaf.ts';
import { brush, cut, dot, grain, leaf, seed, stroke, wash, type Pen } from './scene-watercolor.ts';

type Art = Extract<LandscapeDesign, { renderer: 'geese' }>['art'];
const { sin, cos, PI } = Math;

// 天空上只取走鸟的像素，用同一行的天色接上，保留晚霞和白云原来的深浅。
function openSky(ink: HTMLImageElement, page: number) {
  const sky = cut(ink, page ? 746 : 0, 0, page ? 744 : 746, page ? 1057 : 1056);
  const c = sky.getContext('2d')!, px = c.getImageData(0, 0, sky.width, sky.height), p = px.data;
  for (const [x, y, w, h] of (page ? [[527, 56, 208, 127], [29, 242, 254, 264]] : [[497, 18, 196, 128]])) {
    for (let j = y; j < y + h; j++) {
      const first = (j * sky.width + x) * 4, last = first + w * 4;
      for (let k = 0; k < w; k++) {
        const q = first + k * 4;
        if (!page && p[q + 2] > 206 && p[q + 1] > 201) continue;
        const v = ease(0, 12, Math.min(k, w - k, j - y, y + h - j));
        for (let m = 0; m < 3; m++) {
          const bg = p[first + m] + (p[last + m] - p[first + m]) * k / w;
          p[q + m] += v * (bg - p[q + m] + (seed(q) - .5) * 3);
        }
      }
    }
  }
  c.putImageData(px, 0, 0);
  return sky;
}

function leader(ink: HTMLImageElement) {
  const bird = cut(ink, 746 + 161, 271, 90, 78);
  const ctx = bird.getContext('2d')!, pic = ctx.getImageData(0, 0, 90, 78), p = pic.data;
  for (let j = 0; j < p.length; j += 4)p[j + 3] *= 1 - ease(124, 202, p[j + 2]);
  ctx.putImageData(pic, 0, 0);
  const part = (contour: string) => {
    const l = layer(90, 78); l.clip(new Path2D(contour)); l.drawImage(bird, 0, 0); return l.canvas;
  };
  const wing = part('M13 0L55 2L51 57L33 64L22 57L27 49Z');
  const rear = part('M7 28L25 27L33 60L17 63Z');
  const body = part('M0 59L27 61L48 54L90 50L90 78H0Z');
  return (c: Pen, beat: number) => {
    const flap = sin(beat);
    c.save(); c.translate(-.7, 1.2); c.transform(.97, 0, -.082, .68 * sin(beat - .49), 0, 0);
    c.drawImage(rear, -37, -59); c.restore();
    c.drawImage(body, -37, -59);
    c.save(); c.transform(1, 0, .102 * cos(beat), flap * .84 + .16, 0, 0);
    c.drawImage(wing, -37, -59); c.restore();
  };
}

function stalk(c: Pen, x: number, y: number, size: number, bend: number, phase: number) {
  c.save(); c.translate(x, y); c.scale(size, size); c.rotate(.17 * bend);
  stroke(c, 'M0 0Q-29 -214 98 -270Q131 -282 162 -237', '#b18940', 4);
  for (let i = 0; i < 19; i++) {
    const f = i / 18;
    const x = 94 + 76 * f + 6 * phase * f * f, y = -270 - 46 * f + 104 * f * f;
    const z = i % 2 ? 1 : -1;
    dot(c, x + 7 * z, y, 5, 14, i % 3 ? '#e2ad46' : '#ffe37e', .39 * z - .64 + f * 1.47);
  }
  leaf(c, 1, -61, 192, 33, -.44 - .12 * bend, '#b8954a');
  leaf(c, 3, -25, 177, 41, -1.84 - .1 * bend, '#9c863d');
  c.restore();
}

export function createGeesePainter(canvas: HTMLCanvasElement, ink: HTMLImageElement, a: Art, page: number) {
  const c = brush(canvas), sky = openSky(ink, page), flight = leader(ink), paper = grain(c);
  const stubble = layer(744, 177);
  if (page) {
    stubble.drawImage(sky, 0, 880, 744, 177, 0, 0, 744, 177);
    stubble.globalCompositeOperation = 'destination-in';
    stubble.fillStyle = wash(stubble, 0, 86, '#fff0', '#fff');
    stubble.fillRect(0, 0, 744, 177);
  }
  const yellow = autumnLeaf('plane', 1), fan = autumnLeaf('fan');
  return (time: number, t: number, d: number, manual: boolean) => {
    const rise = ease(a.field - .2, .93, d), distant = ease(a.sky, 1, d);
    const farewell = manual ? 0 : ease(...a.quiet, time);
    c.fillStyle = page ? '#f6feff' : '#fff5de'; c.fillRect(0, 0, 1000, 1414);
    c.drawImage(sky, -54 - 65 * d, 148 * rise - 177, 1140, 1610);
    if (page) {
      c.save(); c.globalAlpha = .76;
      c.drawImage(stubble.canvas, -159 * rise, 987 + 89 * rise, 1170, 218);
      c.restore();
    }
    // 远处的小群先入画。近雁只走过留白的一侧，不能遮住拟声词和朗读提示。
    for (let group = 0; group < 2; group++) {
      const far = group === 0;
      const cross = ease(.51, a.sky, d);
      const scale = far ? .28 + .15 * rise : (.44 + 1.09 * cross) * (1 - .74 * distant);
      const cx = far ? 826 + 103 * d : 103 + 114 * cross - 8 * distant;
      const cy = far ? 105 + 16 * rise : 631 - 106 * rise - 385 * distant + 86 * page;
      for (let j = 0; j < (far ? 7 : 5); j++) {
        const row = Math.ceil(j / 2), side = j % 2 ? -1 : 1;
        const beat = 4.83 * t + .89 * j + group;
        c.save();
        c.globalAlpha = (far ? .75 : .17 + .79 * ease(.245, a.sky, d)) * (1 - .75 * farewell) * (1 - .21 * distant);
        c.translate(cx + (-59 * row + 11 * sin(.37 * t + j)) * scale, cy + scale * (side * 44 * row + 4 * cos(beat)) + 6 * sin(t * .6 + j));
        c.rotate(-.083 + .034 * cos(beat));
        const size = scale * (1 - .123 * row);
        c.scale(size, size);
        flight(c, beat); c.restore();
      }
    }
    const bottom = page ? 1114 : 1413;
    // 黄叶离枝，麦穗随风朝同一个方向弯。抬头后只剩很小的剪影。
    c.save(); c.globalAlpha = (page ? .73 : .87) * (1 - ease(a.field, .83, d)) * (1 - farewell);
    for (let j = 0; j < 16; j++) {
      const x = j < 8 ? -143 + j * 28 : 1114 - (j - 8) * 26;
      const size = .46 + .48 * seed(j + 19) + .39 * ease(.08, a.field, d);
      c.save(); c.translate(x, bottom + (page ? 103 : 74) + rise * 219);
      if (j >= 8) c.scale(-1, 1);
      stalk(c, 0, 0, size * (page ? .83 : 1), sin(1.49 * t + .012 * x), cos(t + j));
      c.restore();
    }
    c.restore();
    c.save();
    c.globalAlpha = 1 - ease(.045, .445, d);
    const branch = 407 * d;
    c.translate(-branch, 0);
    stroke(c, 'M-20 311Q51 386 207 392M52 359Q100 417 128 464', '#896754', 5);
    for (let j = 0; j < 6; j++) {
      c.save(); c.translate(28 + j * 33, 370 + 96 * seed(j + 30));
      c.rotate(PI + sin(j * 3) * .77 + .18 * sin(t * 2 + j));
      const k = .45 + .16 * seed(43 + j);
      c.scale(k, k); c.drawImage(j % 2 ? yellow : fan, -121, -131); c.restore();
    }
    for (let j = 0; j < 4; j++) {
      const v = (t * (.121 + j * .013) + seed(j + 91)) % 1;
      c.save(); c.globalAlpha *= ease(0, .099, v) * (1 - ease(.83, 1, v));
      const y = 423 + (bottom - 412) * v;
      c.translate(96 + 100 * v + 57 * sin(9 * v + j * 5), y);
      c.rotate(5 * v + sin(v * 10 + j)); c.scale(.42 + .38 * v, .33 + .2 * sin(17 * v + j));
      c.drawImage(j % 2 ? yellow : fan, -120, -150); c.restore();
    }
    c.restore();
    if (page) { c.fillStyle = wash(c, 1027, 1115, '#f9ffff00', '#f7fdff'); c.fillRect(0, 1027, 1000, 89) }
    c.fillStyle = paper; c.fillRect(0, 0, 1000, bottom);
  };
}
