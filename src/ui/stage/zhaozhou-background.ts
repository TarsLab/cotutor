/**
 * 《赵州桥》。以原照的迎水面为基准，主拱、四个小拱和前岸分开裁。只折射水面以下的影子。
 * 横屏看不到照片时在页脚接一幅正立面，便于数清照片里被大拱斜边遮住的小洞。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, layer } from './garden-art.ts';
import { brush, dot, mix, seed, stroke, wash, type Pen } from './scene-watercolor.ts';
import { bridgeRail } from './zhaozhou-rail.ts';

type Art = Extract<LandscapeDesign, { renderer:'zhaozhou' }>['art'];
const { sin, cos, PI } = Math;

// 桥底有透视。远侧的水线先出现在洞里，近侧过洞后呈扇形散开。
const arches: [number, number, number, number, string][] = [
  [133, 160, 20, -38, 'M105 142Q113 121 134 122Q149 122 158 136L157 155L125 179Z'],
  [194, 130, 12, -18, 'M181 139Q176 125 190 116Q204 108 215 123Z'],
  [586, 124, 14, 19, 'M561 117Q574 98 593 107Q611 115 609 136Z'],
  [663, 155, 26, 29, 'M632 130Q646 107 672 111Q692 113 704 132L702 196L632 157Z'],
];

// 每股出水从窄到宽，白沫在水面上散开。
function foam() {
  const p = layer(312, 144);
  for (let i = 0; i < 650; i++) {
    const y = seed(i) ** 1.5, shift = 1.97 * seed(i + 97) - 1;
    const x = 156 + (78 + 49 * y) * shift + 8 * sin(29 * y);
    const f = Math.max(0, (1 - y) * (1 - shift ** 2));
    p.globalAlpha = f * (.27 + .7 * seed(i + 540));
    dot(p, x, 9 + y * 124, 2 + 18 * seed(i + 33), 1 + 3 * seed(i + 88),
      i % 6 ? '#f4ffef' : '#73b9bd', .25 * sin(i));
  }
  return p.canvas;
}

function spill(c: Pen, spray: HTMLCanvasElement, x: number, y: number, w: number, drift: number, t: number) {
  c.save();
  c.translate(x, y);
  c.scale(w / 20, 1);
  for (let i = 0; i < 3; i++) {
    const q = (t * .57 + i / 3) % 1;
    const width = 47 + 103 * q;
    const start = drift * q - width / 2;
    c.drawImage(spray, start, q * (12 + 44 * q) - 3, width, 15 + q * 43);
    c.drawImage(spray, start, q * 44 + 1, width * .94, 18 + q * 33);
  }
  const alpha = c.globalAlpha;
  for (let j = 0; j < 37; j++) {
    const f = (t * (.47 + seed(j + 53) * .44) + seed(j)) % 1;
    const dx = (seed(j + 87) - .5) * (29 + 57 * f) + drift * f;
    c.globalAlpha = alpha * (1 - f) * .86;
    dot(c, dx, 2 + f * (46 + seed(j + 14) * 25) - Math.sin(PI * f) * seed(j + 9) * 16,
      1.1 + f * 6, .36 + seed(j + 14) * .82, '#fcffec', .22 * sin(j));
  }
  c.restore();
}

// 低水位时用课本原有倒影。抬升后以新的水面作镜轴，随水流逐行扰动。
function river(ink: HTMLImageElement, a: Art) {
  const c = layer(a.width, a.height);
  const foamBand = foam(), masks = arches.map(h => new Path2D(h[4]));
  const under = new Path2D('M188 207Q280 134 387 122Q506 107 646 206L670 228H158Z');
  const washout = wash(c, 122, 342, '#3e6864', '#62948d', '#87ac9a', '#91b1a5');
  const riffles = layer(764, 346);
  for (let i = 0; i < 6900; i++) {
    const x = seed(i) * 764, y = seed(i + 80) * 346;
    dot(riffles, x, y, 1 + 17 * seed(i + 458), .33 + 1.94 * seed(i + 117),
      ['#bfe3d04d', '#38575336', '#9ec4b580', '#4d706b63'][i % 4], sin(x * .15 + y * .29) * .23);
  }
  const fade = wash(c, 270, 393, '#fff0', '#ffffff49', '#ffffffd9', '#fff');
  return (t: number, d: number) => {
    const flood = ease(.15, .94, d), rush = ease(.54, 1, d);
    const lip = mix(a.low, a.high, d);
    const front = mix(a.low, a.high + 26, d) + sin(t * 2) * .9;
    const level = Math.round(front);
    c.globalAlpha = 1;
    c.drawImage(ink, 0, 0);
    c.save();
    const bank = 175 * ease(0, .43, d);
    c.clip(new Path2D('M0 0H717V214Q' + (682 + bank) + ' 236 ' + (658 + bank) +
      ' 278L' + (635 + bank) + ' 315L' + (612 + bank) + ' 342L' + (575 + bank) + ' 398H0Z'));
    const current = new Path2D();
    current.moveTo(0, 399);
    for (let x = -1; x < 730; x += 6) {
      current.lineTo(x, front + (360 - x) * .018 + (1 + 1.3 * rush) * sin(x * .077 + t * 2.1) + .56 * cos(x * .29 - t * 3.2));
    }
    current.lineTo(720, 399);
    current.closePath();
    // 远岸水经净跨到达桥前。拱腹仍遮住两侧河面。
    c.save();
    c.clip(under);
    c.fillStyle = wash(c, lip - 2, front + 45, '#324f4d', '#58827a', '#769f90');
    c.globalAlpha = flood;
    c.fillRect(0, lip + 2, 717, 112);
    c.drawImage(riffles.canvas, 0, lip + 3, 717, 72);
    for (let j = 0; j < 92; j++) {
      const u = (t * .45 + seed(j)) % 1;
      dot(c, 168 + seed(j + 81) * 491 - 19 * u, lip + 6 + u * 42, 2 + 9 * seed(j + 16), .55, '#e1fff973');
    }
    c.restore();
    c.save();
    c.clip(current);
    c.fillStyle = washout;
    c.globalAlpha = flood;
    c.fillRect(0, level - 10, 717, 295);
    c.globalAlpha = 1 - flood;
    for (let y = level - 8; y < 399 && flood < .998; y += 2) {
      const u = (y - level) / (399 - level);
      const dx = (2 + 3 * u) * sin(.17 * y + t * 1.4) + 2 * cos(.82 * y - t * 1.7);
      const row = Math.max(210, Math.min(397, 218 + u * 181 + (1 + 2 * u) * sin(.33 * y - t * 2)));
      c.drawImage(ink, 0, row, 717, 2, dx - 6, y, 729, 2);
    }
    c.globalAlpha = flood * (.6 - .36 * rush);
    for (let y = level - 9; y < 393 && flood > .001; y += 2) {
      const v = y - level, wave = sin(y * .71 - t * 4.6) + cos(y * .23 - t * 3.51);
      const row = level - v * (.92 - .35 * rush) + wave * (1.3 + 2.5 * rush);
      if (row < 2) break;
      c.globalAlpha = flood * (.58 - .28 * rush) * ease(0, 36, row);
      c.drawImage(ink, 0, row - 2, 717, 2, -17 + wave * (3 + rush * 5), y, 751, 2);
    }
    for (let i = 0; i < 2; i++) {
      const z = (t * .46 + .5 * i) % 1;
      c.globalAlpha = flood * (.51 + .38 * rush) * sin(PI * z);
      c.drawImage(riffles.canvas, -6 - z * 39, level - 106 + 93 * z, 759 + 72 * z, 355 + 72 * z);
    }
    // 小波纹近大远小，沿水流从桥下向下游散开。
    for (let j = 0; j < 260; j++) {
      const f = (seed(j) + t * .183) % 1, u = f * f, x = seed(j + 671) * 770 - 30;
      const y = level - 4 + 204 * u;
      c.globalAlpha = (.13 + .29 * flood) * sin(PI * f);
      dot(c, x + (x - 390) * u * .17 - u * 39, y, (1 + 13 * seed(j + 51)) * (.51 + f),
        .23 + f * .62, j % 3 ? '#f0ffeb' : '#123f47', .072 * sin(j));
    }
    c.restore();
    c.restore();
    for (const [i, [x, y, r, drift]] of arches.entries()) {
      const flow = ease(y + 6, y - (i === 2 ? 7 : 13), lip);
      if (!flow) continue;
      const crest = Math.max(lip, y - (r < 15 ? 7 : 23)) + sin(t * 3.3 + x) * .75;
      const outlet = Math.max(crest + 2, front - 1 + (360 - x) * .018);
      c.save();
      c.clip(masks[i]);
      c.beginPath();
      c.rect(x - 50, crest - 2, 100, outlet - crest + 5);
      c.clip();
      c.globalAlpha = flow;
      c.fillStyle = wash(c, crest - 2, crest + 16, '#496e6b', '#8ab7ad', '#729a91');
      c.fillRect(x - 44, crest - 1, 88, 65);
      c.drawImage(foamBand, x - r * 1.8 + sin(t * 2 + i) * 3, crest + 1, r * 3.6, 17);
      c.restore();
      c.globalAlpha = flow;
      c.drawImage(foamBand, x - r * 2, outlet - 5, r * 4, 23);
      spill(c, foamBand, x, outlet, r, drift, t + i * .53);
    }
    c.globalAlpha = .14 + .71 * flood;
    for (let i = 0; i < 5; i++)
      c.drawImage(foamBand, 144 + 67 * i + sin(t * 3 + i) * 8, front + 5 + 5 * sin(t * 2 + i * 7), 125, 12 + rush * 18);
    c.globalAlpha = 1;
    c.fillStyle = fade;
    c.fillRect(0, 270, 717, 130);
    return c.canvas;
  };
}

// 侧视图不按照片的斜角画，四个小拱的底沿等高。把主拱与小拱留成通透的负形。
function elevation(c: Pen, d: number, t: number, bottom: number) {
  c.save();
  // 原文出处到 1248。裁去页底留白以后，仍给拱下留出一段看水的空间。
  c.translate(500, bottom - 13);
  c.scale(.84, Math.max(.38, (bottom - 1265) / 158));
  const y = -9 - d * 86;
  c.fillStyle = wash(c, -141, 21, '#dff2ed00', '#e3f0ea', '#e7f2e9');
  c.fillRect(-500, -140, 1000, 161);
  c.fillStyle = wash(c, y, 24, '#619d97', '#90cabe', '#dff5ee');
  c.fillRect(-600, y, 1200, 40 - y);
  const line = 'M-455 -95Q0 -178 455 -95L448 24H335Q0 -247 -335 24H-448Z';
  const body = new Path2D(line);
  const holes = [-375,-291,291,375];
  for (const x of holes) {
    const r = Math.abs(x) > 310 ? 31 : 21;
    body.moveTo(x - r, -74);
    body.arc(x, -74, r, PI, 2 * PI);
    body.lineTo(x + r, -68); body.lineTo(x - r, -68); body.closePath();
  }
  c.fillStyle = wash(c, -124, 0, '#d6cebc', '#aaa897', '#908d88');
  c.fill(body, 'evenodd');
  c.save();
  c.clip(body, 'evenodd');
  c.lineWidth = .84;
  c.strokeStyle = '#7773686d';
  c.beginPath();
  for (let j = 0; j < 11; j++) {
    const base = -141 + j * 13;
    c.moveTo(-459, base + 38); c.quadraticCurveTo(0, base - 38, 459, base + 38);
    for (let x = -458 + j % 2 * 23; x < 465; x += 48) {
      const h = base + x * x * .00018;
      c.moveTo(x, h); c.lineTo(x, h + 13);
    }
  }
  c.stroke(); c.restore();
  stroke(c, body, '#656b63', 2);
  stroke(c, 'M-453 -104Q0 -188 453 -104M-455 -93Q0 -177 455 -93', '#9d9586', 4);
  for (let x = -450; x <= 450; x += 30) {
    const h = -143 + x * x * .00019;
    c.fillStyle = '#9f9c8f'; c.fillRect(x - 2, h - 10, 5, 19);
  }
  c.fillStyle = wash(c, y + 2, 0, '#59938975', '#9bcac7d0', '#b4dcd6');
  c.fillRect(-600, y + 3, 1200, 37 - y);
  const light = c.globalAlpha;
  for (const x of [0,...holes]) {
    const flow = x === 0 ? 1 : ease(-67,-89,y);
    if (!flow) continue;
    const w = x === 0 ? 250 - 147 * d : 18;
    for (let j = 0; j < (x ? 23 : 49); j++) {
      const u = (t * .61 + seed(j + x)) % 1;
      c.globalAlpha = light * flow * (1 - u);
      dot(c, x + w * (2 * seed(j + 6) - 1) * (1 + .3 * u), y + 4 + u * (13 - y),
        2 + 9 * seed(j + 8), .6 + .94 * seed(j), '#e2fffa');
    }
  }
  c.restore();
}

export function createZhaozhouPainter(canvas: HTMLCanvasElement, ink: HTMLImageElement, a: Art, page: number, bottom: number) {
  const c = brush(canvas);
  if (page) return bridgeRail(c, a.relief);
  const view = river(ink, a);
  return (time: number, t: number, d: number, manual: boolean, _presence = 1, foot = 0) => {
    c.fillStyle = '#fff';
    c.fillRect(0, 0, 1000, 1414);
    const zoom = manual ? 1 : 1 + .092 * (1 - ease(0, 1, time));
    c.drawImage(view(t, d), 500 - 502 * zoom, -12 - 206 * (zoom - 1), 1004 * zoom, 559 * zoom);
    if (foot > 0) {
      c.globalAlpha = foot;
      elevation(c, d, t, bottom);
      c.globalAlpha = 1;
    }
  };
}
