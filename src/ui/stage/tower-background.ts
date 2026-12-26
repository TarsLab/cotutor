/**
 * 《登鹳雀楼》原页画笔。印刷时插图左右翻过一次，遮罩和笔触均留在原画坐标，最后与透明原字对齐。
 * 屋檐移开时露出的河湾、沙洲和帆是对画外景物的想象。河岸的纸纹取自同一张画，分层只做一次。
 */
import type { LandscapeDesign } from '../../schema/index.ts';

type Art = Extract<LandscapeDesign, { renderer: 'tower' }>['art'];
type Pen = CanvasRenderingContext2D;
const { sin, PI } = Math;
const ease = (a: number, b: number, x: number) => {
  const q = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return q * q * (3 - 2 * q);
};

function layers(ink: HTMLImageElement, art: Art, random: () => number) {
  const { width, height, tower, river } = art;
  function layer() {
    const sheet = document.createElement('canvas');
    sheet.width = width;
    sheet.height = height;
    return sheet.getContext('2d')!;
  }
  function feather(c: Pen, y: number, end: number) {
    const gradient = c.createLinearGradient(0, y, 0, end);
    gradient.addColorStop(0, '#fff0');
    gradient.addColorStop(1, '#fff');
    c.globalCompositeOperation = 'destination-in';
    c.fillStyle = gradient;
    c.fillRect(0, 0, width, height);
  }
  const front = layer(), sky = layer(), land = layer(), bank = layer();
  front.save();
  front.clip(new Path2D(tower.edge));
  front.drawImage(ink, 0, 0);
  front.restore();
  // 楼下的树和近岸一起向下退。天上的印刷太阳用旁边的天色补齐，避免日落时留下第二轮。
  bank.drawImage(ink, 0, 0);
  feather(bank, 291, 332);
  front.drawImage(bank.canvas, 0, 0);
  sky.drawImage(ink, 0, 0);
  sky.drawImage(ink, 155, 85, 33, 32, 195, 85, 33, 32);
  land.drawImage(sky.canvas, 0, 0);
  land.save();
  land.translate(840, 0);
  land.scale(-1, 1);
  land.drawImage(sky.canvas, 218, 183, 202, 144, 95, 183, 325, 144);
  land.restore();

  const far = layer();
  far.drawImage(ink, 3, 270, 397, 56, 0, 278, width, 108);
  far.drawImage(ink, 16, 269, 375, 55, 0, 386, width, 160);
  feather(far, 278, 314);
  land.drawImage(far.canvas, 0, 0);
  const bend = new Path2D(river.bend), broad = new Path2D(river.broad);
  land.fillStyle = '#fffefa';
  land.fill(bend);
  land.lineWidth = 2.6;
  land.strokeStyle = '#fffefa80';
  land.stroke(bend);
  land.fillStyle = '#fffcf5';
  land.fill(broad);
  land.stroke(broad);
  land.save();
  land.clip(new Path2D(river.spit));
  land.drawImage(ink, 2, 290, 325, 32, 284, 352, 331, 35);
  land.restore();
  // 沙洲边缘补淡墨，固定笔触不随每帧闪动。
  land.lineCap = 'round';
  for (let i = 0; i < 580; i++) {
    const x = random() * 750, y = 336 + random() * 65;
    land.lineWidth = .2 + random() * .87;
    land.strokeStyle = random() < .42 ? '#e7cfb7' : '#fffaf4';
    land.globalAlpha = .1 + .3 * random();
    land.beginPath();
    land.moveTo(x, y);
    land.lineTo(x + 6 + 25 * random(), y - .7 + random());
    land.stroke();
  }
  for (let i = 0; i < 80; i++) {
    if (i % 15 > 7) continue;
    const x = 42 + i * 8.4, y = 344 + 8 * sin(x * .011 - .6);
    for (let j = 0; j < 5; j++) {
      land.globalAlpha = .09 + .15 * random();
      land.fillStyle = '#75684b';
      land.beginPath();
      land.ellipse(x + 8 * random(), y - 5 * random(), .8 + 2.2 * random(), .3 + 2.8 * random(), random() * .6, 0, PI * 2);
      land.fill();
    }
  }
  return { sky: sky.canvas, land: land.canvas, front: front.canvas };
}

function wash(c: Pen, x: number, y: number, r: number, color: string, alpha: number) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, color + '00');
  c.save();
  c.globalAlpha = alpha;
  c.fillStyle = g;
  c.fillRect(x - r, y - r, 2 * r, 2 * r);
  c.restore();
}

function sail(c: Pen, [x, y]: Art['river']['sail'], t: number) {
  const wave = sin(.12 * t);
  c.save();
  c.translate(x - 6 * wave, y + 1.9 * wave + .38 * sin(t * 1.7));
  c.scale(1.06, 1.06);
  c.rotate(.024 * sin(t * 1.6));
  c.fillStyle = '#79563a';
  c.beginPath(); c.moveTo(-11, -2); c.quadraticCurveTo(1, .3, 12, -2.5);
  c.lineTo(8, .7); c.lineTo(-7, 1); c.closePath(); c.fill();
  c.strokeStyle = '#7d543b'; c.lineWidth = .85;
  c.beginPath(); c.moveTo(0, 0); c.lineTo(.5, -21); c.stroke();
  c.beginPath(); c.moveTo(1, -19); c.quadraticCurveTo(8, -14, 9, -5);
  c.lineTo(1, -4); c.closePath(); c.fillStyle = '#fff9e3'; c.fill(); c.lineWidth = .52; c.stroke();
  c.fillStyle = '#e0b47c';
  c.beginPath(); c.moveTo(-1, -14); c.quadraticCurveTo(-5, -10, -7, -5); c.lineTo(-1, -4); c.closePath(); c.fill();
  c.fillStyle = '#b54e26'; c.fillRect(0, -22, 4, 1.6);
  c.strokeStyle = '#b6926e88';
  for (let i = 0; i < 3; i++) {
    c.beginPath(); c.moveTo(-8 + i * 2 + sin(t * 2 + i), 3 + i * 1.6); c.lineTo(10 - i * 3, 3 + i * 1.6); c.stroke();
  }
  c.restore();
}

export function createTowerPainter(canvas: HTMLCanvasElement, ink: HTMLImageElement, art: Art) {
  const { width, height, paper, tower, ridge, sun, river } = art;
  if (ink.naturalWidth !== width || ink.naturalHeight !== height || width !== 745 || height !== 586 ||
    !Number.isInteger(river.gleams) || river.gleams < 1 || river.gleams > 600 || river.course.length > 64) throw new Error('art');
  canvas.width = 814;
  canvas.height = Math.round(canvas.width * paper.h / paper.w);
  const c = canvas.getContext('2d')!;
  let seed = 54;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const gleams = Array.from({ length: river.gleams }, () => [random(), random(), random(), random()]);
  const { land, front, sky } = layers(ink, art, random);
  const edge = new Path2D(ridge.edge);
  const [a, b, d, e] = river.light, { course } = river;
  const [left] = course[0], [right] = course[course.length - 1];
  // 读到第二句，反光顺着河道行进。细水纹和帆沿自然时间摆动，暂停或跳读不会倒流。
  function flow(time: number, t: number, z: number) {
    const lit = ease(a, b, time) * (1 - ease(d, e, time)), phase = ease(...river.travel, time);
    c.save();
    c.lineCap = 'round';
    for (const [start, v, w, j] of gleams) {
      const u = (start + .032 * t * (.65 + w * .45)) % 1;
      const x = right - (.02 + .96 * u) * (right - left);
      let k = 1;
      while (course[k][0] < x) k++;
      const [x1, y1] = course[k - 1], [x2, y2] = course[k];
      const y = y1 + (x - x1) / (x2 - x1) * (y2 - y1) + (v - .5) * (x < 210 ? 9 : 13);
      const q = lit * Math.exp(-(((u - phase) / .21) ** 2));
      c.lineWidth = .5 + j * .65;
      c.globalAlpha = (.25 + .75 * (sin(t * 2.6 + j * 40) * .5 + .5)) * (.36 + .64 * q) * Math.min(1, u * 18, (1 - u) * 18);
      c.strokeStyle = w < .42 ? '#c18947' : '#ffba57';
      c.beginPath(); c.moveTo(x, y); c.lineTo(x + 1 + 8 * w + q * 5, y + .25); c.stroke();
    }
    if (lit > .01) {
      const x = 411 - 400 * phase;
      c.save();
      c.translate(x, 232 + 29 * ease(235, 376, x));
      c.scale(1, .14);
      wash(c, 0, 0, 94, '#ffc869', .61 * lit);
      c.restore();
    }
    for (const [v, w, u, r] of gleams) {
      const x = (v * width - (5 * t) % width + width) % width, y = 355 + 22 * w;
      c.globalAlpha = (.07 + .24 * (.5 + .5 * sin(t * 1.65 + u * 50))) * z;
      c.strokeStyle = '#cc975d'; c.lineWidth = .65;
      c.beginPath(); c.moveTo(x, y); c.lineTo(x + 12 * r, y + .2); c.stroke();
    }
    c.restore();
    sail(c, river.sail, t);
  }

  return (time: number, elapsed: number, z: number) => {
    const sunset = ease(...sun.set, time), look = ease(...art.look, time), intro = ease(...art.intro, time);
    c.setTransform(canvas.width / paper.w, 0, 0, canvas.height / paper.h, 0, 0);
    c.fillStyle = '#fff';
    c.fillRect(0, 0, paper.w, paper.h);
    c.save();
    c.translate(width, paper.top);
    c.scale(-1, 1);
    // 登高后远山向上，近楼向下。山脚是延展河面的固定轴，重叠一像素防止露白。
    const dy = -ridge.rise * z - ridge.lean * look;
    c.save();
    c.translate(0, 180 + dy);
    c.scale(1, 1 + ridge.stretch * z);
    c.translate(0, -180);
    c.drawImage(land, 0, 180, width, height - 180, 0, 180, width, height - 180);
    flow(time, elapsed, z);
    c.restore();
    c.save();
    c.translate(0, dy);
    c.drawImage(sky, 0, 0, width, 181, 0, 0, width, 181);
    wash(c, 213, 179, 235, '#ffa958', .19 * sunset * (1 - .76 * ease(...sun.afterglow, time)));
    c.clip(edge);
    const sx = sun.from[0] + (sun.to[0] - sun.from[0]) * sunset, sy = sun.from[1] + (sun.to[1] - sun.from[1]) * sunset;
    const glow = (.26 + .21 * intro) * (1 - .68 * sunset);
    wash(c, sx, sy, 172, '#ffbe78', glow);
    wash(c, sx, sy, 48, '#ffd679', glow * .9);
    c.fillStyle = '#e97f42';
    c.beginPath(); c.arc(sx, sy, 6 + 1.8 * intro, 0, PI * 2); c.fill();
    c.fillStyle = '#ffb266';
    c.beginPath(); c.arc(sx - .4, sy - .4, 5.3 + 1.4 * intro, 0, PI * 2); c.fill();
    c.restore();
    const [x, y] = tower.origin, scale = 1 + intro * tower.approach + z * tower.zoom;
    c.translate(x + tower.shift[0] * z, y + tower.shift[1] * z + tower.lean * look);
    c.scale(scale, scale);
    c.translate(-x, -y);
    c.drawImage(front, 0, 0);
    c.restore();
  };
}
