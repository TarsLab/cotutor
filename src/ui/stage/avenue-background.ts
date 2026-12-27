/**
 * 《铺满金色巴掌的水泥道》。把教材中的树廊和地面分开，视线向下时近叶比树廊移得快。
 * 一片带露的叶子在水洼边着地。落下以后跟着路面走，回滑镜头也不会把它吹回树上。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, layer } from './garden-art.ts';
import { autumnLeaf, bead } from './autumn-leaf.ts';
import { brush, dot, grain, mix, ring, seed, shape, stroke, wash, type Pen } from './scene-watercolor.ts';

type Art = Extract<LandscapeDesign, { renderer: 'avenue' }>['art'];
const { sin, cos, PI } = Math;

function shoe(c: Pen, x: number, y: number, size: number, tilt: number) {
  c.save(); c.translate(x, y); c.rotate(tilt); c.scale(size, size);
  // 越过视野下沿的雨靴，从上方只看得见靴尖和裤脚。
  dot(c, 4, 9, 43, 72, '#66341d50', -.14);
  shape(c, 'M-35 99C-44 39 -46 -35 -30 -60Q-1 -88 30 -58C48 -29 28 34 39 105Z',
    wash(c, -71, 66, '#79322b', '#b95029', '#9f4125', '#622e2b'), '#522a20', 3);
  stroke(c, 'M-32 -40Q-21 -73 12 -59', '#e68848', 8);
  stroke(c, 'M-24 -52Q-17 -61 -6 -62', '#fff2b7', 3);
  stroke(c, 'M-34 1Q-4 -17 33 -1', '#772b22', 3);
  dot(c, 0, 36, 38, 25, '#a44324'); dot(c, 0, 36, 33, 22, '#572b26');
  shape(c, 'M-26 35Q-15 16 26 26L31 157L-35 137Z', '#3b556b', '#314552', 2);
  stroke(c, 'M-18 38L-20 137', '#63849a', 3);
  c.restore();
}

function poolSurface(c: Pen, t: number) {
  const p = new Path2D('M-187 21Q-209 8 -158 1T-106 -29Q-34 -42 18 -34Q64 -24 111 -31Q159 -23 156 -5Q207 4 154 22Q128 19 91 34Q6 60 -84 36Q-114 22 -187 21Z');
  shape(c, p, wash(c, -41, 51, '#b0cee1', '#82c4ee', '#e5f6ff'), '#f5dda7', 3.8);
  c.save(); c.clip(p);
  shape(c, 'M-200 7Q-100 -3 -96 22Q-11 1 4 31L123 19Q146 21 200 11V69H-200Z', '#f9fcffc4');
  for (let i = 0; i < 13; i++) {
    const x = -157 + i * 29;
    dot(c, x, -29 + sin(i) * 11, 18, 21 + 11 * seed(i + 7), i % 2 ? '#91823794' : '#f4b93f92');
  }
  for (let i = 0; i < 16; i++)dot(c, 290 * seed(i + 94) - 145, -26 + seed(i) * 60, 1 + 3 * (1 + sin(2 * t + i)), 1.13, '#fffffe');
  ring(c, 39, 5, 75, 19, t * .29, '#ffffff');
  ring(c, 39, 5, 64, 16, t * .29 - .16, '#eaf6ff');
  c.restore();
}

export function createAvenuePainter(canvas: HTMLCanvasElement, ink: HTMLImageElement, a: Art, i: number) {
  const c = brush(canvas), paper = grain(c);
  const leaves = [0, 1, 2].map(k => autumnLeaf('plane', k));
  // 同一批叶子都用路面坐标，四周留出推进镜头时要经过的地面。
  const scatter = Array.from({ length: 344 }, (_, j) => ({
    h: seed(9 + j) * 1.83 + .02, x: seed(j + 234) * 2.94 - 1.47, r: (seed(322 + j) - .5) * 2 * PI, k: j % 3,
  })).sort((x, y) => x.h - y.h);
  const trunk = layer(746, 710);
  trunk.drawImage(ink, 0, 0);
  // 单独提取有纵深的林荫，铺地的叶片投在同一个消失点下方。
  trunk.globalCompositeOperation = 'destination-in';
  trunk.fillStyle = wash(trunk, 533, 708, '#fff', '#fff', '#fff7', '#fff0'); trunk.fillRect(0, 0, 746, 710);
  const carpet = layer(1030, 420);
  carpet.fillStyle = wash(carpet, 0, 420, '#efd56e', '#ffe8a4', '#deceab', '#cbc4ac');
  carpet.fillRect(0, 0, 1030, 420);
  for (let j = 0; j < 3200; j++) {
    const f = seed(328 + j), x = seed(141 + j) * 1030, y = f * 420;
    dot(carpet, x, y, 1 + 22 * seed(j) * f, .5 + 5 * f, j % 3 ? '#b8986130' : '#fff5cf6e', .15 * sin(j));
  }
  carpet.globalCompositeOperation = 'destination-in';
  carpet.fillStyle = wash(carpet, 0, 181, '#fff0', '#fffa', '#fff');
  carpet.fillRect(0, 0, 1030, 420);
  const draw = (x: number, y: number, w: number, angle: number, bend: number, id: number, highlight = false) => {
    c.save(); c.translate(x, y); c.scale(w / 244, bend * w / 244); c.rotate(angle);
    c.drawImage(leaves[id], -121, -138);
    if (highlight) { bead(c, -34, -42, 9); bead(c, 23, -13, 5); bead(c, 9, -55, 4) }
    c.restore();
  };
  return (time: number, t: number, d: number, manual: boolean) => {
    const tilt = ease(.045, .904, d), walk = ease(a.pool, 1, d);
    const horizon = (i ? 1190 : 1226) - (i ? 152 : 274) * tilt;
    const vanishing = 679 - 116 * tilt, scale = 1 + .26 * walk;
    const skyH = (i ? 718 : 650) * scale;
    c.fillStyle = '#fff'; c.fillRect(0, 0, 1000, 1414);
    c.save();
    if (i) {
      c.beginPath(); c.rect(0, 740, 1000, 674); c.clip();
    } else {
      c.fillStyle = wash(c, 0, 829, '#fffbef', '#fff', '#fffcf3'); c.fillRect(0, 0, 1000, 830);
      // 第一页正文占满页心。抬头还看得见林梢，低头时树影退到纸边。
      for (let j = 0; j < 15; j++) {
        const left = j < 8, x = left ? -35 + j * 26 : 1050 - (j - 8) * 24;
        const y = seed(j + 11) * 145 - 31 - 99 * tilt;
        c.save(); c.globalAlpha = .25 + .45 * seed(j + 14);
        draw(x, y, 78 + seed(j + 6) * 54, (left ? 1 : -1) * (1.67 + .32 * seed(j)) + .1 * sin(t + j), .85, j % 3);
        c.restore();
      }
    }
    c.save();
    c.globalAlpha = i ? 1 : .28;
    const y0 = horizon - .745 * skyH;
    c.drawImage(trunk.canvas, vanishing - 674 * scale, y0, 1021 * scale, skyH);
    c.restore();
    const depth = 1414 - horizon;
    c.save(); c.globalAlpha = (i ? .17 : .48) + tilt * (i ? .64 : .08);
    c.drawImage(carpet.canvas, 0, horizon, 1000, depth);
    c.restore();
    c.save(); c.globalAlpha = i ? .84 : .47;
    for (const q of scatter) {
      const s = q.h / (1.97 - .73 * walk * q.h), x = vanishing + q.x * (244 + 413 * s);
      if (s > 1.2 || x < -98 || x > 1097) continue;
      const y = horizon + depth * s, w = 8 + (i ? 92 : 85) * s * (1 + .41 * tilt);
      draw(x, y, w, q.r, .295 + .46 * s, q.k);
    }
    c.restore();
    const edgeX = 713 - 397 * walk, edgeY = horizon + depth * (.566 + .195 * walk);
    if (d > .06) {
      c.save(); c.translate(edgeX, edgeY);
      c.scale(.316 + tilt * .96, .245 + tilt * 1.16); c.globalAlpha = ease(.07, .36, d) * (i ? .97 : .78);
      poolSurface(c, t);
      c.restore();
    }
    // 正文里的水珠随叶下落，只到接触地面的那一刻。手动观察保留落地的结果。
    const fall = manual ? 1 : ease(12.3, 14.88, time), landed = ease(.88, 1, fall);
    const x = 848 - 45 * tilt - 73 * walk + (1 - fall) * (160 * sin(9 * fall + .4) - 89);
    const y = horizon + depth * (.754 - .002 * walk) - (1 - fall) * (i ? 422 : 619);
    const size = 49 + 66 * tilt + 174 * ease(.52, a.leaf + .147, d);
    if (fall || manual) {
      c.save(); c.globalAlpha = .26 * landed;
      dot(c, x + 7, y + 6, .35 * size, .216 * size, '#81521f', .07); c.restore();
      draw(x, y, size, .62 + (1 - fall) * 6, mix(.82 + .16 * sin(22 * fall), .42 + .32 * walk, landed), 0, true);
    }
    for (let j = 0; j < 6; j++) {
      const f = (t * (.088 + .008 * j) + seed(j + 775)) % 1;
      const s = ease(.01, .16, f) * (1 - ease(.79, 1, f));
      c.save(); c.globalAlpha = s * (i ? .92 : .69);
      const x = (j % 2 ? 925 : 91) + 58 * sin(j + 6.8 * f) + 64 * cos(f * 3.55) + 25 * tilt;
      draw(x, horizon - 385 + f * 431, 30 + j * 8, 4 * f + sin(f * 12 + j), .66 + .27 * cos(11 * f + j), j % 3);
      c.restore();
    }
    if (!manual && time >= a.boots[0] && time <= a.boots[1]) {
      const u = ease(...a.boots, time);
      const visible = ease(0, .105, u) * (1 - ease(.88, 1, u));
      for (const k of [1, 0]) {
        const phase = u * 1.65 - k * .5, f = phase - Math.floor(phase);
        const lift = phase < 0 ? 0 : sin(PI * f) ** 2;
        const x = 681 + 158 * k - 26 * u + 9 * lift * (k ? 1 : -1);
        shoe(c, x, 1517 - visible * (112 + 86 * lift), 1.03, -.14 + .33 * k - .12 * lift);
      }
    }
    c.restore();
    if (i) {
      c.fillStyle = wash(c, 739, 847, '#fff', '#ffffff00'); c.fillRect(0, 739, 1000, 108);
    }
    c.fillStyle = paper; c.fillRect(0, 0, 1000, 1414);
  };
}
