/**
 * 《富饶的西沙群岛》。同一处缺口礁从浅色水带露出，视点穿过水面后，礁脚和深沟才显出来。
 * 海面和水下共用一条随浪起伏的边缘。两页分别望向同一片海的左右侧，鱼群在珊瑚前后穿行。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, layer } from './garden-art.ts';
import { brush, dot, grain, seed, shape, stroke, wash, type Pen } from './scene-watercolor.ts';
import { coral, crawl, fish, lobster } from './reef-life.ts';

type Art = Extract<LandscapeDesign, { renderer: 'reef' }>['art'];
const { sin, cos } = Math;

function ledge() {
  const p = layer(530, 590);
  const face = new Path2D('M-5 16L23 27L83 15L147 21L193 4L229 21L246 68Q268 93 299 71L329 43L367 54L383 104L435 120L423 163L468 205L461 264L482 277L476 353L510 421L545 493V618H-5Z');
  shape(p, face, wash(p, 0, 590, '#89a876', '#43837b', '#235672', '#17365f'));
  p.save(); p.clip(face);
  for (let j = 0; j < 1530; j++) {
    const x = 531 * seed(j + 3411), y = 551 * seed(j * 2 + 3);
    dot(p, x, y, 4 + 26 * seed(j), 2 + 14 * seed(j + 511), ['#18385847', '#39736386', '#bfd6a942', '#24476699'][j % 4], sin(j) * .63);
  }
  p.restore();
  stroke(p, 'M-1 15L23 27L83 15L147 21L193 4L229 21L246 68Q268 93 299 71L329 43L367 54L383 104L435 120', '#d9dfb6', 6);
  for (let j = 0; j < 220; j++) {
    const x = seed(j + 66) * 372, y = 23 + 17 * seed(j) + 58 * ease(211, 261, x) - 30 * ease(315, 357, x);
    dot(p, x, y, 2 + 7 * seed(j), 1 + 5 * seed(j + 43), j % 3 ? '#b9bc6e' : '#e4e9b5');
  }
  return p.canvas;
}

function surface(c: Pen, ink: HTMLImageElement, page: number, t: number, near: number, birds: number) {
  const y = 899 - 57 * near;
  c.fillStyle = '#fff'; c.fillRect(0, 0, 1000, 1414);
  c.drawImage(ink, 746 * page, 0, 746, 867, -68 * near, y - 654, 1000 + 110 * near, 1186);
  // 潮水有不同的深浅，沙洲留在同一侧。树影和礁石的运动速度与远处浪带不同。
  c.save(); c.globalAlpha = near;
  c.fillStyle = wash(c, y, y + 525, '#195d99', '#247bb7', '#199faa', '#5dd1c2', '#9eded5', '#f2d98d');
  c.fillRect(0, y, 1000, 720);
  for (let j = 0; j < 11; j++) {
    const u = j * 47 + y + 22;
    c.save(); c.translate(0, u + 4 * sin(t * .3 + j)); c.scale(1, .39);
    const tint = ['#17488466', '#49c2cc72', '#84e7d684', '#f3de9095'][Math.min(3, Math.floor(j * .37))];
    shape(c, 'M-5 45Q151 18 254 -13T512 4Q742 83 1007 -8V99Q671 143 542 71T-5 118Z', tint); c.restore();
  }
  c.restore();
  c.save(); c.globalAlpha = .34 + .62 * near;
  for (let j = 0; j < 205; j++) {
    const f = seed(j * 2 + 98), x = seed(j * 3 + 186) * 1046 - 15;
    const y1 = y + 11 + f * (99 + 449 * near);
    if (near < .44 && !page && x > 251 && x < 353 && f > .23) continue;
    dot(c, x + 11 * sin(t * .71 + j), y1, 1 + f * (10 + 26 * seed(j)), .53 + f * 1.63, j % 4 ? '#e3ffffa8' : '#02678765', .016 * cos(j));
  }
  c.restore();
  if (birds > .003) {
    c.save(); c.globalAlpha = birds;
    for (let j = 0; j < 10; j++) {
      const x = 100 + 810 * seed(38 + j) + 66 * sin(t * .22 + j), h = y - 75 - seed(j + 54) * 127 + 15 * sin(t * .84 + j);
      const s = .43 + seed(j) * .65, flap = sin(j * 1.72 + t * 4.9);
      c.save(); c.translate(x, h); c.scale(s, s * (.47 + .65 * flap));
      stroke(c, 'M-31 -8Q-12 -16 0 1Q10 -12 32 -12', '#335773', 6);
      stroke(c, 'M-31 -10Q-12 -18 0 -1Q10 -14 32 -14', '#fff', 4);
      c.restore();
    }
    c.restore();
  }
}

export function createReefPainter(canvas: HTMLCanvasElement, ink: HTMLImageElement, a: Art, page: number) {
  const c = brush(canvas), paper = grain(c);
  const corals = [0, 1, 2, 3].map(coral), bench = ledge(), swim = [0, 1, 2, 3, 4, 5].map(fish);
  const low = layer(530, 245);
  low.drawImage(bench, 0, 0);
  low.globalCompositeOperation = 'destination-in';
  low.fillStyle = wash(low, 0, 227, '#fff', '#fffb', '#fff1', '#fff0');
  low.fillRect(0, 0, 530, 245);
  const sand = layer(1000, 244);
  shape(sand, 'M-5 19Q141 93 305 55T671 81T1004 16V262H-5Z',
    wash(sand, 25, 244, '#70bbba', '#a2d4c5', '#dfdebb', '#eddfae'));
  for (let j = 0; j < 1260; j++) {
    const x = seed(j + 27) * 1000, y = 92 + seed(76 + j) * 148;
    dot(sand, x, y, 1 + seed(j) * 6, seed(j + 45) * 1.54, j % 3 ? '#9b844739' : '#fafff876');
  }
  const distant = layer(1290, 628);
  for (let j = 0; j < 3; j++) {
    const p = new Path2D(); p.moveTo(-1, 630);
    for (let k = -1; k < 1320; k += 7) {
      const y = 190 + j * 93 + 51 * sin(k * .0098 + j) + 46 * cos(k * .021) + 12 * sin(k * .055 + j) + 16 * seed(k + 11);
      p.lineTo(k, y);
    }
    p.lineTo(1310, 633); p.closePath();
    shape(distant, p, ['#3c9eae7e', '#2a889eae', '#196487c6'][j]);
  }
  const drawFish = (x: number, y: number, k: number, direction: number, kind: number, t: number, phase: number, puff = 0) => {
    c.save(); c.translate(x, y + 10 * sin(phase + t * 1.1)); c.scale(k * direction, k);
    c.rotate(.087 * cos(t * 1.68 + phase));
    if (kind === 3) c.scale(1 + .044 * puff, .55 + .57 * puff);
    swim[kind](c, t * 4.8 + phase); c.restore();
  };
  return (time: number, t: number, d: number, manual: boolean) => {
    const near = ease(.027, a.surface - .08, d), through = ease(a.surface - .13, a.surface + .141, d);
    const dive = ease(a.surface - .084, a.coral, d), approach = ease(a.coral - .035, a.school + .2, d);
    const school = ease(a.coral, a.school + .138, d);
    const edge = 1493 - through * 1622;
    const wave = new Path2D();
    for (let x = -7; x <= 1010; x += 9) {
      const h = edge + 11 * sin(.012 * x + 2.1 * t) + 4 * sin(.057 * x - 1.2 * t) + 3 * sin(.141 * x + 3 * t);
      if (x < 0) wave.moveTo(x, h); else wave.lineTo(x, h);
    }
    if (through < 1) surface(c, ink, page, t, near, manual ? 0 : ease(...a.shore, time));
    const shelf = page ? 1 : -1;
    const reefX = page ? 1023 : -23;
    const top = 1119 - 102 * near + 12 * dive + 10 * approach;
    if (through > 0) {
      c.save();
      const below = new Path2D(wave); below.lineTo(1010, 1440); below.lineTo(-7, 1440); below.closePath(); c.clip(below);
      c.fillStyle = wash(c, 0, 1420, '#b4efe9', '#d5f6f3', '#bee9ed', '#80ced6', '#38a4b7', '#116a91', '#164870');
      c.fillRect(0, 0, 1000, 1415);
      // 斜射的日光从水面透下，越深越弱。近处比远处移动得快。
      for (let j = 0; j < 9; j++) {
        const x = 1430 * seed(j + 8) - 130 + 34 * sin(.32 * t + j) - 64 * approach;
        c.save(); c.translate(x, 0); c.transform(1, 0, -.29 + .14 * sin(j), 1, 0, 0);
        shape(c, 'M0 -40L76 -30L247 1280H-25Z', wash(c, 0, 1280, '#ffffff48', '#fbfffa24', '#e2ffc500'));
        c.restore();
      }
      for (let j = 0; j < 93; j++) {
        const x = seed(j + 72) * 1096 - 30 + 21 * sin(.54 * t + j), y = seed(j + 391) * 213;
        dot(c, x, y, .5 + 48 * seed(j), 1 + 2 * sin(j) ** 2, j % 4 ? '#ffffff5c' : '#49b9c051', .047 * sin(j + t * .36));
      }
      c.drawImage(distant.canvas, -96 + (page ? -37 : 23) - 67 * approach, 696 + 56 * dive, 1247, 682);
      c.save(); c.globalAlpha = .27;
      c.translate(page ? 0 : 1000, 907 + 57 * dive);
      c.scale(page ? 1 : -1, 1); c.drawImage(bench, 0, 0, 332, 538); c.restore();
      // 先穿过深处的鱼群，最近的鱼从礁石缺口和前景珊瑚之间游过。
      c.save(); c.globalAlpha = .28 + .5 * school;
      for (let j = 0; j < 29; j++) {
        const x = ((seed(j + 85) + .037 * t) % 1) * 1230 - 90,
          y = 810 + seed(j + 23) * 240 + 36 * sin(x * .008 + page * 3) - 45 * approach;
        drawFish(x, y, .14 + seed(j + 77) * .23, 1, j % 3 ? 4 : 5, t, j);
      }
      c.restore(); c.restore();
      if (through < 1) {
        stroke(c, wave, '#138ca087', 23); stroke(c, wave, '#a4f1edcc', 14); stroke(c, wave, '#f2ffffee', 4.4);
      }
    }
    // 水下的礁面隔水可见，露出水面时只看得见同一块凹口的顶部。
    if (near > 0) {
      c.save(); c.globalAlpha = near;
      c.translate(reefX, top); c.scale(-shelf, 1);
      c.scale(.72 + .31 * dive + .21 * approach, .81 + .2 * dive);
      if (through < 1) {
        c.save(); c.globalAlpha *= .83; c.drawImage(low.canvas, 0, 0); c.restore();
        c.globalAlpha *= .38; stroke(c, 'M-4 13L138 19L189 1L221 17Q251 126 307 51L342 46L433 104', '#f6ffda', 6.1);
      }
      if (through > 0) {
        c.globalAlpha = through;
        c.drawImage(bench, 0, 0);
        c.drawImage(corals[page ? 1 : 0], -32, -182, 246, 205);
        c.drawImage(corals[2], 208, -36, 149, 125);
        if (!page) {
          c.save(); c.translate(177, 39); c.scale(.85, .85); crawl(c, t); c.restore();
          c.save(); c.translate(271 + 31 * sin(t * .86), 155 + 8 * cos(1.91 * t));
          c.rotate(-.17 + .076 * sin(t)); c.scale(.92, .81); lobster(c, t); c.restore();
        }
      }
      c.restore();
    }
    if (through > 0) {
      c.save(); c.globalAlpha = through;
      if (!page) c.drawImage(sand.canvas, 0, 1170);
      for (let j = 0; j < 14; j++) {
        const speed = .052 + .018 * seed(j), dir = j % 3 ? -1 : 1;
        const u = (seed(j + 216) + t * speed + .09 * approach) % 1;
        drawFish((dir > 0 ? u : 1 - u) * 1405 - 198, 935 + seed(j + 322) * (page ? 298 : 243), .3 + (.24 + .18 * school) * seed(j), dir, j % 2 ? 4 : 5, t, j);
      }
      c.save(); c.globalAlpha *= ease(a.school - .086, a.school + .021, d);
      for (let j = 0; j < 4; j++) {
        const x = [148, 370, 586, 823][j] + 46 * sin(t * .62 + j * 3) + 27 * (1 - approach),
          y = [946, 1082, 966, 1110][j] - 30 * approach + 24 * cos(t * .7 + j);
        const puff = manual ? ease(.847, .99, d) : ease(36.7, 38.95, time);
        const selected = manual ? 0 : ease(31.4 + 1.56 * j, 32.16 + 1.56 * j, time) * (1 - ease(34 + 1.56 * j, 35 + 1.56 * j, time));
        drawFish(x, y, 1.03 + .24 * approach + .25 * selected, j === 2 || j === 3 ? -1 : 1, j, t, j, puff);
      }
      c.restore();
      const plants = page ? [1, 2, 0, 3, 1] : [3, 0, 1, 2, 0];
      for (let j = 0; j < 5; j++) {
        const w = (283 + 155 * seed(j + 17)) * (.68 + approach * .42);
        const x = j * 281 - 110 + (page ? 1 : -1) * 109 * approach + 21 * sin(j);
        c.drawImage(corals[plants[j]], x - w / 2, (page ? 1493 : 1669) - w * .83, w, w * .86);
      }
      for (let j = 0; j < 76; j++) {
        const v = (seed(j + 23) + t * (.03 + .059 * seed(j))) % 1;
        const x = 991 * seed(j + 62) + 16 * sin(15 * v + j), y = 1441 - 914 * v;
        const r = .9 + 4 * seed(j * 2 + 8);
        dot(c, x, y, r, r * 1.08, '#c4fffc4a'); dot(c, x - .34 * r, y - .31 * r, r * .36, r * .32, '#ffffffe0');
      }
      c.restore();
    }
    if (!page && near < 1) {
      c.save(); c.globalAlpha = 1 - near;
      c.fillStyle = wash(c, 1206, 1414, '#faf2cd00', '#f5f1dcb8', '#ece7ccbf', '#d5d69255');
      c.fillRect(0, 1206, 1000, 208); c.restore();
    }
    c.fillStyle = paper; c.fillRect(0, 0, 1000, 1414);
  };
}
