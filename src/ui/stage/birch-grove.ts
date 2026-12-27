/**
 * 小兴安岭的林间近景。白桦的枝条、叶柄和积雪都认同一组枝杈，红松四季保留针叶。
 * 小鹿只沿溪边低头或抬头，倒影由溪面翻下。换季不更换观察位置。
 */
import { ease, layer } from './garden-art.ts';
import { dot, leaf, mix, seed, shape, stroke, wash, type Pen } from './scene-watercolor.ts';
const { sin, cos } = Math;

export function evergreen() {
  const p = layer(388, 525), white = layer(388, 525);
  p.lineCap = white.lineCap = 'round';
  p.translate(194, 9); white.translate(194, 9);
  shape(p, 'M-3 21Q-5 257 -15 516L15 516Q4 252 4 21Z', '#694732', '#3c4637', 2);
  for (let k = 0; k < 28; k++) {
    const y = 475 - 16 * k, length = 37 + (.22 + .08 * seed(k)) * y;
    for (const sign of [-1, 1]) {
      p.save(); p.scale(sign, 1); white.save(); white.scale(sign, 1);
      const h = length * (.77 + seed(k + 65) * .28);
      const slope = 18 + 38 * seed(k + 33);
      const x0 = k % 6 * 1.77;
      const yy = (u: number) => y + slope * u - 20 * u ** 5 + 5 * sin(6 * u + k);
      stroke(p, 'M-3 ' + y + 'Q' + h * .67 + ' ' + (y + slope * .9) + ' ' + h + ' ' + yy(1), '#293c31', 5);
      const snowy = new Path2D();
      for (let j = 0; j < 29; j++) {
        const u = j / 29, v = yy(u), x = x0 + u * h;
        snowy.lineTo(x, v - 5 - 8 * seed(k * j + 13));
        const angle = -.94 + .64 * sin(k * 6 + j * 2.7), b = 17 + 19 * seed(k * 56 + j);
        stroke(p, 'M' + x + ' ' + v + 'l' + b * cos(angle) + ' ' + b * sin(angle),
          ['#163f38', '#27634c', '#386746', '#2d5031', '#456738'][k % 5], 6 + 4 * seed(k + j));
        for (let r = 0; r < 5; r++) {
          const a = angle + 1.24 * sin(j + r), w = b * (.27 + .5 * seed(j * r + k));
          p.strokeStyle = r < 3 ? '#163d32ba' : '#8aaf59b6'; p.lineWidth = 1.46;
          p.beginPath(); p.moveTo(x, v); p.lineTo(x + w * cos(a), v + w * sin(a)); p.stroke();
        }
      }
      stroke(white, snowy, '#9fc5db', 11);
      white.save(); white.translate(-1, -4); stroke(white, snowy, '#f6fbff', 9); white.restore();
      p.restore(); white.restore();
    }
  }
  return (c: Pen, x: number, y: number, k: number, snow: number) => {
    c.save(); c.translate(x, y); c.scale(k, k);
    c.drawImage(p.canvas, -194, -520);
    if (snow > 0) { c.globalAlpha *= snow; c.drawImage(white.canvas, -194, -520) }
    c.restore();
  };
}

export function birchTree() {
  const p = layer(493, 556); p.translate(215, 548);
  shape(p, 'M-27 0C-16 -67 -31 -230 1 -338Q14 -396 2 -573L19 -573C37 -310 -5 -219 19 -42L29 -1Z',
    wash(p, -555, 0, '#e3dcd0', '#fff8e0', '#fffcec', '#d9d3be'), '#63594c', 2.4);
  const shoots: number[][] = [];
  for (let j = 0; j < 57; j++) {
    const y = -seed(j + 12) * 493, x = 14 - 21 * ease(-459, -195, y) - 7 * sin(y * .018);
    dot(p, x + 13 * (j % 2 ? 1 : -1), y, 3 + seed(j + 61) * 8, .7 + seed(j) * 3.2, '#584e44cf', -.22);
  }
  for (let j = 0; j < 14; j++) {
    const y = -143 - 24 * j, sign = j % 2 ? 1 : -1;
    const origin = y < -308 ? 11 : -5;
    const x = sign * (68 + 114 * seed(j + 14)), h = y - 61 - 42 * seed(j + 31);
    const path = 'M' + origin + ' ' + y + 'Q' + (.77 * x + origin) + ' ' + (y - 23) + ' ' + x + ' ' + h;
    stroke(p, path, '#604d3d', 5); stroke(p, path, '#d7c3a1', 2.3);
    for (let k = 0; k < 5; k++) {
      const q = k * .14 + .438;
      const begin = x * q, top = y + (h - y) * (.51 * q + .49 * q * q);
      const end = begin + 22 * sign + 48 * (seed(j * 24 + k) - .5), tip = top - 8 - 48 * seed(77 * j + k);
      stroke(p, 'M' + begin + ' ' + top + 'L' + end + ' ' + tip, '#6e5339', 1.9);
      shoots.push([end, tip, sign, seed(31 * j + k)]);
    }
  }
  const sprites = ['#acd141', '#4f9439', '#e6ae24', '#e98527'].map((color, k) => {
    const q = layer(112, 88);
    for (let r = 0; r < 23; r++) {
      const x = 51 + 47 * seed(r * 21) * cos(r * 2.4), y = 39 + 28 * seed(51 + r) * sin(r * 2.4);
      leaf(q, x, y, 12 + 16 * seed(r), 11 + 9 * seed(r + 702), .84 + r * 2.4,
        r % 4 === 1 ? ['#e5ea72', '#8eb83a', '#ffdc3e', '#fdd04b'][k] : color);
    }
    return q.canvas;
  });
  return (c: Pen, x: number, y: number, t: number, d: number, green: number, gold: number, snow: number) => {
    c.save(); c.translate(x, y);
    c.drawImage(p.canvas, -215, -548);
    const grow = ease(0, .121, d), shed = ease(.685, .863, d);
    for (const [x0, y0, sign, k] of shoots) {
      const f = grow * (1 - shed), len = (9 + 34 * k) * grow;
      const x = x0 + len * sign * .57 + sin(t * 1.91 + 7 * k) * f * (2 + 6 * gold), y = y0 - len;
      const sprig = 'M' + x0 + ' ' + y0 + 'L' + x + ' ' + y;
      stroke(c, sprig, d < .131 ? '#81a94a' : '#6a5943', 2);
      if (snow > 0) { c.save(); c.globalAlpha *= snow; stroke(c, sprig, '#f8ffff', 4); c.restore() }
      if (f < .002) continue;
      const size = f * (.39 + green * .65 + .16 * k);
      c.save(); c.translate(x, y); c.rotate(sign * .46 + .11 * sin(t * 2 + 9 * k)); c.scale(size, size);
      c.drawImage(sprites[k < green ? 1 : 0], -54, -42);
      if (gold > 0) { c.globalAlpha *= ease(k * .43, .41 + k * .59, gold); c.drawImage(sprites[k > .62 ? 3 : 2], -54, -42) }
      c.restore();
    }
    c.restore();
  };
}

export function deer(c: Pen, x: number, y: number, lean: number) {
  c.save(); c.translate(x, y); c.scale(.81, .81);
  for (const k of [0, 1]) {
    const pos = k ? 29 : -30;
    for (const off of [-8, 6]) {
      c.save(); c.translate(pos + off, -58);
      if (!k) c.rotate(off * .029);
      shape(c, 'M-7 -3Q-1 9 -4 27L2 58L7 58L4 25L9 -7Z', off < 0 ? '#79503b' : '#a66e41');
      dot(c, 4, 58, 5.6, 2.5, '#433e36'); c.restore();
    }
  }
  shape(c, 'M-41 -91Q-27 -100 12 -88Q36 -92 42 -73Q44 -54 14 -53Q-20 -55 -38 -58Q-55 -71 -41 -91Z',
    wash(c, -94, -54, '#83412b', '#b97535', '#ffcb76', '#fee7bd'));
  leaf(c, -44, -81, 22, 17, -2.45, '#f8ecbb');
  for (let k = 0; k < 11; k++)dot(c, seed(k * 16 + 2) * 53 - 31, -69 - 16 * seed(k + 4), 2, 1.5, '#ffecbb');
  c.save(); c.translate(30, -72); c.rotate(mix(-.81, 1.04, lean));
  shape(c, 'M-7 -14L57 -8L59 3Q12 8 5 18Z', wash(c, -16, 12, '#9f5a2c', '#e3a859', '#f7d9a7'));
  c.translate(56, -3); c.rotate(mix(1.09, -.41, lean));
  leaf(c, -6, -11, 27, 14, -2.57, '#a66c40');
  leaf(c, 0, -9, 22, 11, -1.47, '#be743e');
  shape(c, 'M-12 0Q-16 -13 1 -14L28 -3Q32 6 24 7L-3 11Z', '#b66d3e');
  dot(c, 24, 4, 7, 5, '#fce2b6'); dot(c, 29, 1, 4, 3, '#342a29');
  dot(c, 6, -4, 3.1, 3.1, '#191a1c'); dot(c, 7, -5, 1, 1, '#fff');
  c.restore(); c.restore();
}
