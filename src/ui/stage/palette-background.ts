/**
 * 《秋天的雨》第二自然段的五处观察。原书上下两幅画之间，近叶、果枝和花头各有自己的景深。
 * 屏幕横放时，上方的近枝和脚边的田野都能提示读到的颜色。学习提示仍由原字层印出。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, layer } from './garden-art.ts';
import { autumnLeaf, bead } from './autumn-leaf.ts';
import { brush, dot, grain, leaf, seed, shape, stroke, wash, type Pen } from './scene-watercolor.ts';

type Art = Extract<LandscapeDesign, { renderer: 'palette' }>['art'];
const { sin, cos, PI } = Math;

function blossom(light: string, shade: string) {
  const p = layer(202, 187);
  p.translate(101, 94);
  // 外瓣平展，中层上卷，花心短密。受雨时整朵花绕花颈点头。
  for (let k = 0; k < 5; k++) {
    const n = 24 - k * 3;
    for (let j = 0; j < n; j++) {
      const u = seed(j + 36 * k);
      p.save(); p.rotate(2 * PI * j / n + k * .36);
      p.scale(.8 + .53 * u, 1.02 - .157 * k + .1 * u);
      const color = wash(p, -79, 0, light, light, shade, shade);
      shape(p, 'M-1 0C-4 -26 -20 -71 -5 -78Q6 -85 11 -76C19 -68 6 -15 -1 0Z', color, shade + '6d', 1.3);
      stroke(p, 'M0 -22Q4 -43 1 -72', '#fffbe888', 1.9);
      p.restore();
    }
  }
  for (let i = 0; i < 62; i++)dot(p, sin(i * 2.4) * Math.sqrt(i) * 1.7, Math.sqrt(i) * 1.4 * cos(i * 2.4), 2.65, 2.35, i % 3 ? '#ec9321' : '#ffdf40');
  bead(p, -32, -12, 6); bead(p, 24, 29, 4);
  return p.canvas;
}

function fruit(p: Pen, x: number, y: number, k: number, flat: boolean) {
  p.save(); p.translate(x, y); p.scale(k, flat ? .91 * k : k);
  const color = p.createRadialGradient(-17, -21, 5, 5, 9, 69);
  color.addColorStop(0, flat ? '#ffbf47' : '#ffef7a'); color.addColorStop(.68, flat ? '#ed6318' : '#ffa214');
  color.addColorStop(1, flat ? '#c93a0e' : '#e67118');
  dot(p, 0, 0, flat ? 59 : 51, 52, color);
  for (let j = 0; j < 70; j++)dot(p, 93 * seed(3 * j) - 46, 60 * seed(j + 45) - 26, .97, .82, j % 2 ? '#fffbb668' : '#b53d0e34');
  if (flat) {
    for (let j = 0; j < 4; j++)leaf(p, -2, -44, 25, 14, j * 1.37, '#7b8632');
    stroke(p, 'M-47 19Q-20 41 1 39Q29 42 44 20', '#b52a121f', 3);
  } else dot(p, 0, -49, 7, 4, '#7e8f38');
  bead(p, -24, -23, 5.4); p.restore();
}

function harvest() {
  const p = layer(1180, 295);
  for (let j = 0; j < 328; j++) {
    const x = 1156 * seed(5 * j) + 8, y = 52 + 212 * seed(j + 20) + sin(x * .02) * 16;
    const h = 12 + .249 * y;
    p.save(); p.translate(x, y); p.scale(h / 81, h / 81);
    p.rotate(.39 * sin(j * 2));
    stroke(p, 'M0 88Q-3 -15 16 -16Q33 -18 48 21', '#bf8d1b', 3);
    for (let k = 0; k < 11; k++) {
      const f = k / 11;
      dot(p, 17 + 35 * f, -14 + 42 * f * f, 3.8, 9, k % 2 ? '#ffd547' : '#efa91c', k % 2 ? -.72 : .35);
    }
    p.restore();
  }
  return p.canvas;
}

export function createPalettePainter(canvas: HTMLCanvasElement, ink: HTMLImageElement, a: Art, i: number) {
  const c = brush(canvas), paper = grain(c);
  const tufts = [autumnLeaf('fan'), autumnLeaf('maple')], crop = harvest();
  const mums = [blossom('#ed70b0', '#a82066'), blossom('#fff18a', '#e99612'), blossom('#fffefa', '#afa873')];
  const spray = (x: number, y: number, bend: number, k: number, p: number) => {
    c.save(); c.translate(x, y); c.rotate(bend); c.scale(k, k);
    c.drawImage(tufts[p], -121, -146);
    bead(c, -21, -37, 5.5); c.restore();
  };
  return (_time: number, t: number, d: number) => {
    const settle = ease(.958, 1, d), field = ease(a.maple + .015, a.field, d) * (1 - ease(a.field + .03, a.fruit, d));
    const orchard = ease(a.field + .023, a.fruit, d) * (1 - ease(.68, a.flowers, d));
    const autumn = ease(.68, a.flowers, d) * (1 - .58 * settle);
    const breeze = sin(t * 1.42);
    c.fillStyle = '#fff'; c.fillRect(0, 0, 1000, 1414);
    if (!i) {
      c.save(); c.globalAlpha = .91 - .39 * ease(.07, .32, d) + .43 * settle;
      c.drawImage(ink, 0, 0, 745, 540, -13 - 51 * d, -12 - 81 * d, 1074, 777);
      c.restore();
      c.save(); c.globalAlpha = .67 + .3 * autumn;
      c.drawImage(ink, 0, 540, 745, 426, -14 - 156 * d, 872 - 58 * field + 28 * d, 1192, 647);
      c.restore();
    }
    // 一次只让当前对象靠近。第一页的标题上下与续页两侧都留给书上的文字。
    for (let j = 0; j < 2; j++) {
      const focus = j ? ease(.067, a.maple, d) * (1 - ease(a.maple + .041, a.field, d)) : 1 - ease(.067, a.maple, d);
      const strength = focus + .26 * settle;
      if (strength < .01) continue;
      const left = j === 0, x = left ? -164 + 350 * strength : 1119 - 323 * strength, y = i ? 37 : 148;
      c.save(); c.globalAlpha = .25 + .75 * strength;
      stroke(c, 'M' + (left ? -7 : 1010) + ' -25Q' + x + ' 14 ' + x + ' ' + (y - 26), '#8c5928', 5);
      for (let n = 0; n < 4; n++) {
        const u = sin(t * 1.82 + n);
        const px = i ? (left ? 48 : 952) + (x - (left ? 186 : 796)) * .39 : x + (left ? -1 : 1) * (22 + 114 * seed(n + 66));
        const py = y - 69 + (i ? 72 : 57) * n;
        stroke(c, 'M' + x + ' ' + (y - 91) + 'Q' + (px + 21) + ' ' + (py - 31) + ' ' + px + ' ' + py, '#a16025', 2.7);
        spray(px, py, PI + (left ? -.68 : .74) + u * .21, (.41 + .32 * strength) * (i ? .39 : 1), j);
      }
      if (!i) {
        const s = (t * .135 + j * .54) % 1;
        c.globalAlpha *= .71 * ease(0, .09, s) * (1 - ease(.76, 1, s));
        spray((left ? 97 : 924) + 45 * sin(s * 7), 274 + s * 1038, 2.92 + s * 6, .43 + .12 * sin(s * 9.7), j);
      }
      c.restore();
    }
    if (field > 0) {
      c.save(); c.globalAlpha = field * .92;
      const y = i ? 440 : 1324;
      for (let j = 0; j < 2; j++) {
        const h = (i ? 66 : 170) + j * (i ? 9 : 61);
        c.drawImage(crop, -103 * field + 12 * sin(t + j * 1.56), y + (i ? 0 : 54) - h * .42, 1147, h);
      }
      c.restore();
    }
    if (orchard > 0) {
      c.save(); c.globalAlpha = orchard;
      const x = 1173 - (i ? 200 : 378) * orchard + 7 * breeze;
      c.translate(x, i ? 41 : 202); c.scale(i ? .53 : 1, i ? .6 : 1);
      stroke(c, 'M366 -238Q194 -118 36 -89T-113 21', '#895227', 10);
      for (let j = 0; j < 6; j++) {
        const px = 175 - 46 * j, py = -154 + 23 * j;
        leaf(c, px, py, 81, 41, -2.9 + .77 * (j % 2) + .22 * sin(t + j), j % 2 ? '#637d3e' : '#91a535');
        leaf(c, px, py, 73, 25, .16 * sin(t + j), j % 2 ? '#9aae42' : '#5e893b');
      }
      for (let j = 0; j < 5; j++) {
        const px = 139 - 54 * j + 5 * sin(t * 1.34 + j), py = -64 + 27 * j + 47 * (j % 2) + 3 * cos(t + j);
        stroke(c, 'M' + (px + 7) + ' ' + (-165 + 25 * j) + 'L' + px + ' ' + (py - 30), '#706735', 3);
        fruit(c, px, py, .79 + .24 * seed(j + 19), j === 2 || j === 3);
      }
      c.restore();
    }
    if (autumn > 0) {
      const base = i ? 486 : 1410;
      for (let j = 0; j < 3; j++) {
        const nod = sin(2.1 * t + j * 2.2), size = autumn * (.39 + .56 * ease(.709 + j * .065, .795 + j * .064, d)) * (i ? .335 : 1);
        const x = 923 - 157 * j + (1 - autumn) * 307 + 12 * nod;
        const y = base - size * (194 + 83 * seed(j)) + 8 * nod + (1 - autumn) * 62;
        stroke(c, 'M' + (x + 35) + ' ' + (base + 1) + 'Q' + (x - 32) + ' ' + (base - 69) + ' ' + x + ' ' + y, '#678c41', 5);
        leaf(c, x + 2, base - 45, 95 * size, 37 * size, -2.55 + .16 * breeze, '#86aa44');
        c.save(); c.translate(x, y); c.rotate(.138 * nod); c.scale(size, size * (.91 + .084 * nod));
        c.drawImage(mums[j], -101, -94);
        c.restore();
      }
    }
    c.beginPath();
    for (let j = 0; j < (i ? 24 : 108); j++) {
      const f = seed(j + 81), y = (seed(j * 3) + (.47 + .46 * f) * t) % 1 * (i ? 430 : 1454);
      const x = seed(j + 10) * 1280 - 137 - y * .14, dy = 8 + 17 * f;
      c.moveTo(x, y); c.lineTo(x - dy * .25, y + dy);
    }
    c.lineWidth = 1.6; c.strokeStyle = '#6597a32f'; c.stroke();
    if (i) { c.fillStyle = wash(c, 421, 476, '#fff0', '#fff'); c.fillRect(0, 421, 1000, 55) }
    c.fillStyle = paper; c.fillRect(0, 0, 1000, i ? 474 : 1414);
  };
}
