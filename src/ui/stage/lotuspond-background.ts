/**
 * 《荷花》。岸上的视点从前排叶子间探入。三株白荷各有固定的姿态，横滑只移动视点。
 * “我”跨页时池水还留在上一张纸的底部，风、蜻蜓和鱼分别走朗读稿上的一段。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, layer } from './garden-art.ts';
import { dragonfly, lotusPad } from './lotus-leaves.ts';
import { brush, dot, grain, mix, ring, seed, shape, stroke, wash, type Pen } from './scene-watercolor.ts';

type Art = Extract<LandscapeDesign, { renderer:'lotuspond' }>['art'];
const { sin, cos } = Math;

// 花瓣由中脉向外卷，朝前的瓣压低，露出中间一圈花蕊和小莲蓬。
function lotus(kind: number) {
  const p = layer(452, 312);
  p.translate(226, 232); p.scale(3, 3);
  const petal = (angle: number, length: number, width: number, tip: number, front = false) => {
    p.save(); p.rotate(angle); p.scale(width, length);
    const face = new Path2D(kind === 0 ? 'M0 2C-17 -6 -25 -26 -6 -49Q-2 -54 1 -62C5 -50 26 -34 15 -13Q12 -4 0 2Z' :
      'M0 2C-18 -5 -25 -35 -9 -48Q-2 -54 1 -62C4 -53 14 -50 16 -38C22 -21 11 -4 0 2Z');
    const c = front ? '#fff' : kind === 0 ? '#edd2c8' : '#f7e3dc';
    shape(p, face, wash(p, -61, 4, c, '#fffefa', '#fcfef4', front ? '#d3e2cf' : '#e2ead7'), '#729485a6', .79);
    p.clip(face);
    for (let i = -3; i < 4; i++)
      stroke(p, 'M-1 1 Q' + (i * 8 + tip) + ' -22 1 -60', i % 2 ? '#dfb1a842' : '#84ab9566', .47);
    stroke(p, 'M-8 -8Q-19 -36 0 -56', '#fff', 1.54);
    p.restore();
  };
  if (kind === 0) {
    petal(-.04, 1.12, 1.03, -3);
    petal(.21, .83, .76, 1); petal(-.18, .9, .88, -5, true);
    shape(p, 'M-16 -25Q-16 -6 -5 1Q4 9 13 -6Q18 -17 18 -29Q10 -14 3 -8L-2 -22L-6 -10Z',
      wash(p, -27, 4, '#cad7a4', '#6d9158'), '#58845b');
  } else if (kind === 1) {
    petal(-.1, .95, 1.25, 2); petal(.32, .87, 1.09, -1);
    petal(-.75, .96, 1, 3); petal(.94, .81, 1.2, 1, true); petal(.35, .72, 1.27, 5, true);
    petal(-.37, .63, .93, 3, true);
  } else {
    for (const i of [0,-1,1,2,-2,3,-3,4,-4]) {
      petal(.35 * i + .09 * sin(i + 4), .925 + .111 * cos(i * 2), 1.09, i);
    }
    for (let j = 0; j < 30; j++) {
      const a = j * 2.4, x = cos(a) * (17 + 6 * seed(j)), y = -17 + sin(a) * 6 + 4 * seed(j);
      stroke(p, 'M0 1 Q' + (.91 * x) + ' -5 ' + x + ' ' + y, '#dab34a', 1);
      dot(p, x, y, 1.4, 2.6, j % 2 ? '#f7d04c' : '#f2b742', x * .034);
    }
    shape(p, 'M-12 -20Q-8 -6 -3 -4H4L12 -20Z', wash(p, -21, -5, '#f6d45e', '#eabc41', '#cad46c'));
    dot(p, 0, -20, 12, 5.5, '#ffea84');
    for (let j = 0; j < 8; j++) dot(p, 8 * cos(j * 2.4), -20 + 3 * sin(j * 2.4), 1.28, 1, '#ada44b');
    for (const s of [-1,1]) {
      petal(s * 1.57, .96, .8, 2, true);
      petal(s * 1.91, .69, .83, -1, true);
    }
    shape(p, 'M-31 -10Q-9 -15 0 -7Q16 -14 34 -12Q15 3 1 9Q-16 5 -31 -10Z',
      wash(p, -12, 10, '#fff', '#edf5e8', '#d9e5d8'), '#89a389a8', .8);
    stroke(p, 'M-16 -8L0 7L24 -8M2 6L7 -5', '#abbeb277', .5);
  }
  return p.canvas;
}

function fry(c: Pen, t: number, side: number) {
  c.save();
  c.scale(side, 1);
  c.save();
  c.translate(-21, 0); c.rotate(.43 * sin(t * 6.4));
  shape(c, 'M2 0Q-9 -3 -19 -12L-16 0L-18 10Z', '#7d6857b3');
  c.restore();
  shape(c, 'M-19 -1Q-3 -18 21 -4Q27 1 18 4Q-2 10 -19 1Z',
    wash(c, -9, 8, '#8e7756', '#bb9153', '#f7d49c'), '#754a345e');
  shape(c, 'M6 2L-6 13L-9 2', '#a98551b3');
  dot(c, 16, -2, 2.1, 2.1, '#254341');
  stroke(c, 'M-12 -2Q-3 -8 9 -5', '#f9e7bfaf', 1.26);
  c.restore();
}

export function createLotusPondPainter(canvas: HTMLCanvasElement, ink: HTMLImageElement, a: Art, page: number, bottom: number) {
  const c = brush(canvas), paper = grain(c), leaves = Array.from({ length:4 }, (_, i) => lotusPad(i));
  const flowers = [lotus(0), lotus(1), lotus(2)];
  const water = wash(c, 997, 1413, '#f3f7e800', '#d7eddf9c', '#c2e7d7', '#99c8b2', '#6ca698');
  return (time: number, t: number, d: number, manual: boolean) => {
    const leafView = ease(0, a.pads, d), inPool = ease(a.pads, a.among, d), among = ease(a.among, 1, d);
    const visit = (s: [number, number]) => ease(s[0], s[0] + .36, time) * (1 - ease(s[1] - .36, s[1], time));
    const wind = manual ? .45 * leafView : visit(a.wind);
    const gust = (x: number) => (.11 + wind) * (sin(t * 2.68 - x * .006) + .38 * sin(t * 4.16 - x * .014));
    const leaf = (i: number, x: number, y: number, w: number, slope: number, tilt: number) => {
      c.save();
      const sway = gust(x);
      c.translate(x + 8 * sway, y + 4 * sin(t * .82 + i) + sway * 5);
      c.rotate(tilt + .044 * sway);
      c.drawImage(leaves[i % 4], -w * .5, -w * .5 * slope, w, w * slope);
      c.restore();
    };
    const flower = (kind: number, x: number, y: number, size: number, tilt: number) => {
      const bend = gust(x), move = 25 * bend + 3 * sin(t + x);
      c.save();
      c.translate(x + move, y + 4 * bend);
      const stem = 'M0 0Q' + (tilt * -73) + ' 102 ' + (-move + tilt * 150) + ' 358';
      const stalk = page ? '#557048' : wash(c, 1199 - y, 1314 - y, '#426843', '#99b683', '#9bbd87', '#4b7f53');
      stroke(c, stem, stalk, 4.9 * size); stroke(c, stem, '#aec36f', 1.82 * size);
      c.rotate(tilt + .125 * bend);
      c.scale(size, size);
      c.drawImage(flowers[kind], -75.33, -77.33, 150.67, 104);
      c.restore();
    };
    c.fillStyle = '#fff';
    c.fillRect(0, 0, 1000, 1414);
    c.save();
    // 两页的出血边方向相反。第二页不缩放底图，才能在小练笔下方接上原来的花梗。
    const zoom = page ? 1 : 1 + .038 * leafView + .13 * inPool;
    c.drawImage(ink, page * 717, 0, 717, 1006, page ? -2.08 : 500 - 518.5 * zoom, 1035 - 1036.04 * zoom,
      1020.62 * zoom, 1432.39 * zoom);
    if (page) {
      // 续页只在“小练笔”下方接上另一岸，留住课本里原来那朵花苞。
      leaf(0, 718 + d * 111, 1389, 385 + d * 122, .52, -.07);
      flower(1, 749 - 156 * d, 1316 - d * 41, 1.04 + .94 * d, -.13);
      leaf(2, 555 - 177 * d, 1434, 404 + 168 * d, .48, .17);
      c.restore();
      return;
    }
    const pan = 94 * (ease(.27,.39,d) - 2 * ease(.39,.647,d) + ease(.647,.875,d));
    c.globalAlpha = .33 + .58 * leafView;
    c.fillStyle = water; c.fillRect(0, 988, 1000, 439);
    c.globalAlpha = 1;
    c.globalAlpha = .76;
    for (let i = 0; i < 8; i++) {
      const x = 512 + (i - 3.5) * (151 + d * 24);
      leaf(i, x + pan * .45, 1095 + 47 * sin(i * 8.46), 321 + 91 * sin(i), .47 + .07 * sin(i) + .08 * inPool, .3 * sin(i));
    }
    c.globalAlpha = 1;
    // 三朵一直在同一池里。看一朵时，另外两朵保留在余光里。
    const span = 222 + 89 * leafView + 44 * inPool + 26 * among;
    const size = .93 + .31 * leafView + .77 * inPool + .19 * among;
    const focus = (point: number) => .22 * (1 - ease(.013,.119, Math.abs(point - d)));
    flower(1, 501 - span + pan, 1073 + size * 28, size + focus(.375), -.182);
    flower(0, 487 + span + pan, 1042 + size * 35, size * .91 + focus(.662), .139);
    flower(2, 507 + pan, 1108 + 29 * size, size * 1.155 + focus(.513), -.037);
    // 水面留出一束天光。近叶从小鱼上方退往两侧。
    c.fillStyle = wash(c, 1156, 1342, '#def1d900', '#e1efcd98', '#daefdfb0', '#e0f6cd00');
    c.fillRect(0, 1156, 1000, 186);
    const fish = manual ? ease(.83, .99, d) : visit(a.fish);
    if (fish) {
      const q = manual ? .5 + sin(t * .75) * .29 : ease(...a.fish, time);
      for (const [i, side] of [1,1,-1].entries()) {
        const x = 500 + side * (q - .5) * 603 - i * 77 + 29 * sin(t + i);
        const y = mix(1281, bottom - 4, .24 + i * .274) + 4 * sin(t * 2.2 + i);
        c.save(); c.globalAlpha = fish * .89;
        c.translate(x, y); c.rotate(sin(t * 2.1 + i) * .15);
        c.scale(1.38 - .22 * i, 1.38 - .22 * i); fry(c, t + i, side); c.restore();
      }
    }
    for (let i = 0; i < 7; i++)
      ring(c, 50 + 145 * i, mix(1291, bottom, seed(i)), 78, 12, t * .38 + seed(i), '#fcffffb3');
    leaf(1, -99 - 37 * d, 1298, 406 + 83 * d, .51, .39);
    leaf(0, 986 + d * 97, 1278, 484 + 115 * d, .45, -.4);
    leaf(2, 283 - 250 * d, 1418 - 5 * inPool, 518 + d * 152, .44, -.14);
    leaf(3, 704 + 274 * d, 1401 + d * 55, 571 + d * 218, .46, .134);
    const wings = manual ? ease(.68, .832, d) : visit(a.wings);
    if (wings) {
      const q = manual ? 1 : ease(a.wings[0], a.wings[0] + .74, time);
      c.save(); c.globalAlpha = wings;
      c.translate(mix(-24, 304, q) + 39 * sin(.87 * t), 1063 + 11 * cos(t * 2.49));
      c.scale(1.1, 1.1); dragonfly(c, t); c.restore();
    }
    c.fillStyle = paper; c.fillRect(0, 967, 1000, 449);
    c.restore();
  };
}
