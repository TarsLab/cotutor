/**
 * 《美丽的小兴安岭》用原书的雾林、雪林作背景，近处四季共用同一对树和一条溪。
 * 白桦春天抽枝、秋天落叶时，松针仍绿。夏雾随朗读散去，手动可以停在升雾和透光之间。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, layer } from './garden-art.ts';
import { birchTree, evergreen, deer } from './birch-grove.ts';
import { brush, dot, grain, leaf, ring, seed, shape, stroke, wash } from './scene-watercolor.ts';

type Art = Extract<LandscapeDesign, { renderer: 'birch' }>['art'];
const { sin, cos } = Math;
const bed = 'M443 299C641 311 729 345 532 368C373 389 402 438 569 448C765 460 794 511 875 567H137Q475 503 347 475Q154 419 483 353C642 327 490 326 397 306Z';

// 同一个书页组共用一张解码图。翻页交接时只画一遍森林，两页各按自己的位置和透明度取用。
const groves = new WeakMap<HTMLImageElement, ReturnType<typeof createGrove>>();

function createGrove(ink: HTMLImageElement, a: Art) {
  const pine = evergreen(), birch = birchTree();
  const snowy = layer(1040, 583), photo = layer(1020, 541);
  photo.drawImage(ink, 0, 0, 746, 406, 0, 0, 1020, 551);
  snowy.drawImage(ink, 0, 406, 745, 426, 0, 0, 1040, 588);
  const forest = layer(1240, 677), sky = wash(forest, 0, 383, '#d7e9f3', '#edf4dd', '#fbf6c8');
  forest.scale(1.24, 1.24);
  const creek = new Path2D(bed);
  let last: { time: number; t: number; d: number; manual: boolean } | undefined;
  const draw = (time: number, t: number, d: number, manual: boolean, green: number, gold: number, frost: number) => {
    if (last?.t === t && last.time === time && last.d === d && last.manual === manual) return forest.canvas;
    last = { time, t, d, manual };
    const color = green * (1 - gold), fall = gold * (1 - ease(.74, a.snow, d));
    const snow = ease(a.snow - .045, .969, d);
    const fog = color * (manual ? ease(.26, a.summer, d) * (1 - ease(a.summer, .407, d)) :
      ease(a.mist[0], a.mist[0] + 2, time) * (1 - ease(a.mist[1] - 1.8, a.mist[1], time)));
    const glow = color * (manual ? ease(a.summer, .402, d) : ease(a.mist[1] - 1.7, a.mist[1] + .6, time));
    const p = forest;
    p.fillStyle = sky; p.fillRect(0, 0, 1001, 549);
    p.save(); p.globalAlpha = (1 - .99 * frost) * (.77 - .27 * gold);
    p.drawImage(photo.canvas, -10, 0);
    p.restore();
    p.save(); p.globalAlpha = frost * .92; p.drawImage(snowy.canvas, -12, -49); p.restore();
    for (let j = 0; j < 12; j++) {
      const x = j * 94 + 7;
      p.save(); p.globalAlpha = .38 + .13 * seed(j);
      pine(p, x, 320 + 31 * seed(4 + j), .31 + .234 * seed(j + 71), snow); p.restore();
    }
    for (let j = 0; j < 2; j++) {
      p.save(); p.globalAlpha = (j ? gold : 1) * (1 - frost);
      shape(p, 'M-3 247Q153 328 388 294Q729 319 1003 233V557H-3Z',
        j ? wash(p, 302, 554, '#b48d2f', '#e6b452', '#c88635') : wash(p, 308, 559, '#699850', '#92b441', '#c1cb5f'));
      p.restore();
    }
    if (frost > 0) {
      p.save(); p.globalAlpha = frost;
      shape(p, 'M-6 248Q142 309 415 291Q672 333 1004 253V567H-6Z',
        wash(p, 267, 548, '#adcada', '#f4f9fc', '#d4e7f4', '#e6f3fc'));
      p.restore();
    }
    // 水面和倒影在相同的弯道里裁切。冬天的积雪先从岸边盖过来。
    shape(p, creek, wash(p, 299, 551, '#85c7c9', '#b6decd', '#c5eeef', '#4b9ba5'), '#eff6d4', 5);
    const fawn = 1 - ease(.15, .246, d);
    const lean = manual ? .49 + .49 * sin(1.15 * t) : ease(14.4, 15.71, time) * (1 - ease(16.44, 17, time));
    p.save(); p.clip(creek);
    if (fawn > .01) {
      p.save(); p.globalAlpha = .36 * fawn; p.translate(0, 543); p.scale(1, -.46);
      deer(p, 363, 370, lean); p.restore();
    }
    for (let j = 0; j < 87; j++) {
      const f = (seed(j + 132) + .16 * t) % 1, y = 302 + 254 * f;
      const x = 470 + sin(6 * f) * 108 + 341 * (seed(j + 4) - .5);
      dot(p, x, y, 6 + 27 * seed(j), 1.38, '#f4fffabe', .075 * sin(y + t));
    }
    ring(p, 425, 387, 32, 8, t * .61, '#e3ffff');
    p.globalAlpha = frost * .95; p.fillStyle = wash(p, 304, 523, '#cfe1f0', '#e7f9fc', '#c7ddea'); p.fillRect(0, 290, 1001, 278);
    p.restore();
    if (fawn > 0) {
      p.save(); p.globalAlpha = fawn; deer(p, 363, 370, lean); p.restore();
    }
    if (fog > 0) {
      p.save(); p.globalAlpha = .57 * fog;
      for (let j = 0; j < 10; j++) {
        const x = 193 * seed(j) + j * 93 + 66 * sin(.32 * t + .4 * j) - 100;
        const y = 313 - 161 * fog + 66 * sin(j * 9 + .18 * t);
        const g = p.createRadialGradient(x, y, 7, x, y, 216);
        g.addColorStop(0, '#f4fcff'); g.addColorStop(1, '#f4fcff00');
        dot(p, x, y, 307, 157, g);
      }
      p.restore();
    }
    // 从树冠和几棵细小的白桦之间看入林间。主树的位置和溪弯不随换季移动。
    p.save(); p.translate(280, 323); p.scale(-.6, .64); birch(p, 0, 0, t, d, green, gold, snow); p.restore();
    pine(p, 141, 442, .892, snow);
    pine(p, 925, 373, .78, snow);
    birch(p, 748, 467, t, d, green, gold, snow);
    if (glow > 0) {
      p.save(); p.globalAlpha = glow * .36;
      for (let j = 0; j < 11; j++) {
        const x = 299 + seed(j) * 319 + sin(t * .35) * 7, dx = seed(j + 39) * 47;
        p.save(); p.translate(x, 0); p.transform(1, 0, -.4, 1, 0, 0);
        shape(p, 'M0 -8H' + dx + 'L' + (dx + 29) + ' 504H-9Z', wash(p, -10, 485, '#ffffd0', '#ffffb285'));
        p.restore();
      }
      p.restore();
    }
    // 岸草在秋末保持枯黄，积雪盖过来时逐渐看不见。
    p.save(); p.globalAlpha = 1 - frost;
    for (let j = 0; j < 144; j++) {
      const x = j % 2 ? 724 + seed(j + 61) * 303 : seed(j + 29) * 325;
      const y = 409 + seed(j + 16) * 153;
      leaf(p, x, y, 19 + 29 * seed(4 * j), 7 + 8 * seed(7 * j), -1.77 + .85 * sin(j + .72 * t),
        gold > .58 ? '#b2782d' : j % 2 ? '#6d952a' : '#4d7d34');
      if (j % 5 === 0 && glow > .02) {
        p.save(); p.globalAlpha *= glow;
        for (let h = 0; h < 5; h++)dot(p, x + 6 * cos(h * 1.257), y - 29 + 6 * sin(h * 1.257), 5, 4,
          ['#e55a43', '#fffef8', '#e9b732', '#a466b4'][j % 4], h * 1.257);
        dot(p, x, y - 29, 3, 3, '#efa235'); p.restore();
      }
    }
    p.restore();
    if (fall > 0) {
      p.save(); p.globalAlpha = fall;
      for (let j = 0; j < 35; j++) {
        const u = (seed(51 + j) + t * (.135 + .051 * seed(j))) % 1;
        const x = 798 - 471 * u + 87 * sin(8 * u + j) + 161 * (seed(j + 68) - .55);
        leaf(p, x, 566 * u, 14 + 13 * seed(j + 17), 8 + 8 * sin(t + j) ** 2, 2 * t + j, j % 2 ? '#f3ac22' : '#e57c18');
      }
      p.restore();
    }
    if (frost > 0) {
      p.save(); p.globalAlpha = frost;
      for (let j = 0; j < 142; j++) {
        const x = (seed(j) * 1250 + 27 * t) % 1250 - 90;
        const y = ((seed(j * 9 + 28) + t * (.125 + .2 * seed(j + 71))) % 1) * 582;
        const r = 1.1 + seed(j + 84) * 4.63;
        dot(p, x + 19 * sin(t + j), y, r, r * .82, '#ffffffef');
      }
      p.restore();
    }
    return forest.canvas;
  };
  return { art: a, draw, photo: photo.canvas, snowy: snowy.canvas };
}

export function createBirchPainter(canvas: HTMLCanvasElement, ink: HTMLImageElement, a: Art, page: number) {
  const c = brush(canvas), paper = grain(c);
  const cached = groves.get(ink);
  const grove = cached?.art === a ? cached : createGrove(ink, a);
  groves.set(ink, grove);
  const { draw, photo, snowy } = grove;
  return (time: number, t: number, d: number, manual: boolean, presence = 1) => {
    const green = ease(.18, a.summer, d), gold = ease(.465, a.autumn, d);
    const frost = ease(.742, .964, d), color = green * (1 - gold);
    c.fillStyle = '#fff'; c.fillRect(0, 0, 1000, 1414);
    // 纸张翻过去时，第二张露在页首的近景要能和底下的正文同窗。
    const y = page ? 0 : 931, h = page ? 550 : 485;
    if (presence < 1) {
      c.save();
      c.globalAlpha = .64;
      c.drawImage(photo, 0, y, 1000, h);
      c.globalAlpha = frost;
      c.drawImage(snowy, 0, y, 1000, h);
      c.restore();
    }
    if (presence > 0) {
      c.save(); c.globalAlpha = presence;
      c.drawImage(draw(time, t, d, manual, green, gold, frost), 0, y, 1000, h);
      c.restore();
    }
    c.fillStyle = page ? wash(c, 489, 551, '#fff0', '#fff') : wash(c, y, y + 53, '#fff', '#fff0');
    c.fillRect(0, page ? 489 : y, 1000, page ? 63 : 54);
    // 一侧的梢头延伸到长段落的页边，读到中间也看得出叶色。
    const start = page ? 558 : 0, length = page ? 847 : 861;
    for (let j = 0; j < 2; j++) {
      c.save(); c.translate(j ? 1018 : -18, start); c.scale(j ? -1 : 1, 1);
      c.globalAlpha = .48;
      stroke(c, 'M0 0Q112 ' + length * .26 + ' -16 ' + length, '#735133', 2.9);
      for (let k = 0; k < 26; k++) {
        const u = k / 26;
        const x = 224 * u * (1 - u) - 16 * u, y = length * (.52 * u + .48 * u * u);
        leaf(c, x, y, (12 + 21 * seed(k)) * (.61 + .5 * green), 12 + 9 * seed(k + 5),
          (k % 2 ? .77 : -1.5) + .13 * sin(t + k), frost > .5 ? '#b2cdde' : gold > .47 ? '#e3a32a' : color > .45 ? '#5a9435' : '#98b746');
      }
      c.restore();
    }
    c.fillStyle = paper; c.fillRect(0, 0, 1000, 1414);
  };
}
