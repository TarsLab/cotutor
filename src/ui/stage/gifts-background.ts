/**
 * 《纸船和风筝》的通栏山坡。两页以裁底后的接缝为原点。镜头能在两家间自由往返，
 * 水流、船和风筝各有自己的方向，只有朗读改变朋友们是否互送礼物。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease } from './garden-art.ts';

type Art = Extract<LandscapeDesign, { renderer: 'gifts' }>['art'];
type Pen = CanvasRenderingContext2D;
const { sin, cos, PI } = Math;

function boat(c: Pen, x: number, y: number, t: number) {
  c.save();
  c.translate(x, y + 4 * sin(3 * t));
  c.rotate(.044 * sin(t * 2.2));
  c.fillStyle = '#05578259';
  c.beginPath();
  c.ellipse(0, 6, 58, 6, 0, 0, 2 * PI);
  c.fill();
  c.lineWidth = 2;
  c.strokeStyle = '#993f30';
  for (const [path, color] of [
    ['M-63 -33L-5 -26L64 -33L36 0H-29Z', '#ed6550'],
    ['M-34 -14L-6 -53L23 -16Z', '#ffdf9c'],
    ['M-63 -33L-29 0H12Z', '#cb4231'],
    ['M64 -33L36 0H-29Z', '#ff7c58'],
  ]) {
    const fold = new Path2D(path);
    c.fillStyle = color;
    c.fill(fold);
    c.stroke(fold);
  }
  c.restore();
}

function kite(c: Pen, x: number, y: number, t: number) {
  c.save();
  c.translate(x, y + sin(t * 2) * 9);
  c.rotate(-.23 + .14 * cos(t * 1.4));
  c.strokeStyle = '#996038';
  c.lineWidth = 1.6;
  c.beginPath();
  c.moveTo(0, 69);
  for (let j = 1; j < 36; j++) c.lineTo(j * 3.1, 69 + j * 3 + 18 * sin(j / 5) * cos(t * 2 - j / 6));
  c.stroke();
  c.fillStyle = '#cf4a2c';
  c.fill(new Path2D('M0 -49L-55 0L0 70L55 0Z'));
  c.fillStyle = '#f6c854';
  c.fill(new Path2D('M0 -49L-55 0H0V70L55 0H0Z'));
  c.stroke(new Path2D('M0 -49L-55 0L0 70L55 0ZM0 -49V70M-55 0H55'));
  c.restore();
}

export function createGiftsPainter(canvas: HTMLCanvasElement, ink: HTMLImageElement, art: Art, offset: number, firstHeight: number) {
  canvas.width = 1250;
  canvas.height = 1766;
  const c = canvas.getContext('2d')!;
  c.scale(1.25, 1.25);
  const top = offset ? -400 : firstHeight - 400;
  const tint = c.createLinearGradient(0, top, 0, top + 654);
  for (const [at,a] of [[0,1],[.21,.68],[.34,0],[.8,0],[.955,1],[1,1]]) tint.addColorStop(at, 'rgba(255,251,240,' + a + ')');
  const river = (x: number) => 433 + .084 * x + 7 * sin(x * .01);
  return (time: number, t: number, d: number, manual: boolean) => {
    c.fillStyle = '#fffbf0';
    c.fillRect(0, 0, 1000, 1414);
    c.save();
    const scale = .87;
    c.translate(-(scale * art.width - 1000) * d, top);
    c.scale(scale, scale);
    c.drawImage(ink, 0, 0);
    const dusk = ease(art.letter, art.reunion, time);
    c.fillStyle = 'rgba(239,111,56,' + (.17 * dusk) + ')';
    c.fillRect(0, 0, art.width, art.height);
    c.fillStyle = 'rgba(56,80,123,' + (.24 * ease(art.quarrel, art.quarrel + 1, time) * (1 - dusk)) + ')';
    c.fillRect(0, 0, art.width, art.height);
    for (let i = 0; i < 113; i++) {
      const x = 323 + (i * 331.38 + t * (28 + 12 * cos(i))) % 1850;
      c.fillStyle = 'rgba(255,255,239,' + (.32 + .3 * sin(i + t * 3)) + ')';
      c.beginPath();
      c.ellipse(x, river(x) + 33 * sin(i * 17), 9 + 6 * sin(i), 1.8, .08, 0, PI * 2);
      c.fill();
    }
    const friends = time < art.quarrel && (manual || time === 0 || time > art.kite[1]);
    const send = (f: number) => {
      const x = 456 + 1340 * f;
      boat(c, x, river(x), t);
    };
    const fly = (f: number) => kite(c, 1770 - f * 1300, 263 - sin(f * PI) * 59, t);
    if (friends || time >= art.reunion) {
      // 礼物到岸才隐去。和好时先见到风筝，再看到松鼠把屋顶的船放回水中。
      const count = friends ? 1 : 3;
      for (let i = 0; i < count; i++) {
        const f = (t / 16 + (i + .28) / count) % 1;
        c.globalAlpha = ease(0,.08,f) * (1 - ease(.92,1,f));
        if (friends || time >= art.reunion + 3) send(f);
        fly(f);
      }
      c.globalAlpha = 1;
    } else if (time >= art.letter) send(ease(art.letter, art.reunion, time));
    else if (time >= art.quarrel) {
      // 溪水和风没有停。纸船留在屋顶，风筝挂在树上。
      c.save();
      c.translate(218, 168);
      c.scale(.68,.68);
      if (time >= art.quarrel + 9) boat(c,0,0,0);
      c.restore();
      if (time >= art.quarrel + 6) kite(c,2030,205,.25 * sin(t));
    }
    else if (time >= art.kite[0] && time < art.quarrel) fly(ease(...art.kite, time));
    else if (time >= art.boat[0] && time < art.kite[0]) send(ease(...art.boat, time));
    c.restore();
    c.fillStyle = tint;
    c.fillRect(0, top, 1000, 660);
    // 近处的落叶和远山错开移动。
    for (let i = 0; i < 17; i++) {
      const a = (i * .55 + t * .055) % 1;
      const x = (i * 75 - 220 * d + 54 * sin(i + a * 9) + 1200) % 1200 - 80;
      c.save();
      c.translate(x, top + 26 + a * 531);
      c.rotate(a * 9 + i);
      c.fillStyle = i % 3 === 0 ? '#cd542792' : '#e7a53d90';
      c.beginPath();
      c.ellipse(0, 0, 9, 4, 0, 0, PI * 2);
      c.fill();
      c.restore();
    }
  };
}
