/**
 * 《刻舟求剑》的原页画笔。以江底石头为参照，船、刻痕和倒影一起走，入水的剑留在原处。
 * 随读时先落剑再刻舟。手动时固定在刻好之后，孩子能反复把船划回落剑处。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, figure, layer } from './garden-art.ts';

type Art = Extract<LandscapeDesign, { renderer: 'sword' }>['art'];
type Pen = CanvasRenderingContext2D;
const { sin, cos, PI } = Math;
const bedX = 320, bedY = 1156, surface = 1008;

function river(ink: HTMLImageElement, art: Art) {
  const c = layer(1170, 1413);
  const { width, skyBottom } = art;
  c.fillStyle = '#fff7eb';
  c.fillRect(0, 0, 1170, 1413);
  c.globalAlpha = .61;
  c.drawImage(ink, 0, 0, width, 110, 0, 0, 1170, 300);
  c.globalAlpha = 1;
  const bank = layer(1170, 480);
  bank.drawImage(ink, 0, 0, width, skyBottom, 0, 0, 1170, 480);
  bank.globalCompositeOperation = 'destination-in';
  const horizon = bank.createLinearGradient(0, 0, 0, 313);
  horizon.addColorStop(0, '#fff0');
  horizon.addColorStop(.62, '#fff7');
  horizon.addColorStop(1, '#fff');
  bank.fillStyle = horizon;
  bank.fillRect(0, 0, 1170, 480);
  const sky = c.createLinearGradient(0, 0, 0, 300);
  sky.addColorStop(0, '#ebf4ff33');
  sky.addColorStop(1, '#fff7eb');
  c.fillStyle = sky;
  c.fillRect(0, 0, 1170, 300);
  c.drawImage(bank.canvas, 0, 550);
  const water = c.createLinearGradient(0, surface - 25, 0, 1270);
  water.addColorStop(0, '#96dfc000');
  water.addColorStop(.11, '#b7ebd7');
  water.addColorStop(.46, '#5eafaf');
  water.addColorStop(.77, '#87c4ba');
  water.addColorStop(1, '#e5edd4');
  c.fillStyle = water;
  c.fillRect(0, surface - 25, 1170, 454);
  c.globalAlpha = .24;
  c.drawImage(ink, 0, skyBottom - 122, width, 122, 0, 1018, 1170, 395);
  const bankEdge = layer(340, 166);
  bankEdge.drawImage(ink, width - 236, 248, 236, 125, 0, 0, 340, 166);
  bankEdge.globalCompositeOperation = 'destination-in';
  const soften = bankEdge.createRadialGradient(334, 135, 28, 334, 135, 295);
  soften.addColorStop(0, '#fff');
  soften.addColorStop(1, '#fff0');
  bankEdge.fillStyle = soften;
  bankEdge.fillRect(0, 0, 340, 166);
  const bankTop = bankEdge.createLinearGradient(0, 0, 0, 166);
  bankTop.addColorStop(0, '#fff0');
  bankTop.addColorStop(.63, '#fff');
  bankTop.addColorStop(.91, '#fff');
  bankTop.addColorStop(1, '#fff0');
  bankEdge.fillStyle = bankTop;
  bankEdge.fillRect(0, 0, 340, 166);
  return { scenery: c.canvas, bankEdge: bankEdge.canvas };
}

function riverbed() {
  const c = layer(1000, 320);
  c.translate(0, -1030);
  for (let i = 0; i < 67; i++) {
    const x = (i * 137) % 1013, y = 1189 + 26 * sin(i * 15.27);
    const r = 18 + 16 * cos(i * 17);
    c.fillStyle = i % 3 ? '#38847739' : '#ffeab752';
    c.beginPath();
    c.ellipse(x, y, r, r * (.29 + .14 * cos(i * 7)), .16 * sin(i * 3), 0, PI * 2);
    c.fill();
  }
  // 剑下方几块青石与岸上的苇草处于不同深度。青石固定在河床，不随水流滑动。
  for (const [x, y, r] of [[bedX - 90, 1198, 41], [bedX, 1198, 68], [bedX + 92, 1212, 54], [661, 1210, 47]]) {
    c.save();
    c.translate(x, y);
    c.scale(r, r * .7);
    const g = c.createLinearGradient(0, -1, .2, .35);
    g.addColorStop(0, '#b3cdc1');
    g.addColorStop(.31, '#6eaaa1');
    g.addColorStop(.75, '#418a85');
    g.addColorStop(1, '#69b7a480');
    c.fillStyle = g;
    c.fill(new Path2D('M-1 0 Q-.87-.67-.41-.93 Q.11-1.13.52-.83 Q.91-.62 1 0 Q.18.35-1 0Z'));
    c.fillStyle = '#e9edbe88';
    c.fill(new Path2D('M-.82-.48 Q-.64-1.09.16-.99 L-.29-.84Z'));
    c.restore();
  }
  return c.canvas;
}

/** 青铜剑的中心就是落剑点。剑柄上的穗子随水轻摆，剑身不漂。 */
function blade(c: Pen, x: number, y: number, a: number, scale: number, t: number) {
  c.save();
  c.translate(x, y);
  c.rotate(a);
  c.scale(scale, scale);
  c.lineJoin = 'round';
  c.lineWidth = 3;
  c.strokeStyle = '#285861';
  c.fillStyle = '#77a99e';
  const steel = new Path2D('M-51-11L56-8L90 0L56 8L-51 11Z');
  c.fill(steel);
  c.stroke(steel);
  c.fillStyle = '#e7f9df';
  c.fill(new Path2D('M-51-10L56-7L86 0H-51Z'));
  c.fillStyle = '#81452b';
  c.fillRect(-87, -6, 37, 12);
  c.fillStyle = '#fee7a6';
  for (let i = 0; i < 6; i++) c.fillRect(-86 + 6 * i, -6, 2, 12);
  c.strokeStyle = '#764725';
  const guard = new Path2D('M-59-7L-45-25L-39-23L-46 0L-39 23L-45 25L-59 7ZM-91-10H-85V10H-91Z');
  c.fill(guard);
  c.stroke(guard);
  c.strokeStyle = '#d44f36';
  c.lineWidth = 5;
  c.beginPath();
  c.moveTo(-91, 0);
  c.quadraticCurveTo(-101, -21, -118, -9 + 4 * sin(t * 2));
  c.stroke();
  c.fillStyle = '#bc4029';
  c.beginPath();
  c.ellipse(-124, -9 + 4 * sin(t * 2), 13, 5, -.26, 0, 2 * PI);
  c.fill();
  c.clip(steel);
  const glint = (t % 4) * 89 - 80;
  c.fillStyle = '#ffffec94';
  c.transform(1, 0, -.6, 1, 0, 0);
  c.fillRect(glint, -11, 9, 22);
  c.restore();
}

function reeds(c: Pen, x: number, y: number, t: number) {
  c.save();
  c.translate(x, y);
  for (let i = 0; i < 24; i++) {
    const root = 51 * cos(i * 46), tip = root + 86 * sin(i * 12) + 9 * sin(t + i * .12);
    const h = 45 + 114 * sin(i * .65) ** 2;
    const reed = c.createLinearGradient(0, -h, 0, 1);
    reed.addColorStop(0, '#bac97c92');
    reed.addColorStop(.65, ['#4f8547c9', '#81a048bf', '#c9cb7ca6', '#37775bbc'][i % 4]);
    reed.addColorStop(1, '#48867900');
    c.fillStyle = reed;
    c.beginPath();
    c.moveTo(root - 8, 0);
    c.quadraticCurveTo(.74 * root + .26 * tip - 12, -.68 * h, tip, -h);
    c.quadraticCurveTo(.81 * root + .19 * tip + 5, -.58 * h, root + 6, 0);
    c.fill();
  }
  c.restore();
}

export function createSwordPainter(canvas: HTMLCanvasElement, ink: HTMLImageElement, art: Art) {
  if (ink.naturalWidth !== art.width || ink.naturalHeight !== art.height) throw new Error('ink');
  const boat = figure(ink, 0, art.skyBottom, art.width);
  const { scenery, bankEdge } = river(ink, art), bed = riverbed();
  const w = 534, h = w * boat.height / boat.width;
  canvas.width = 1250;
  canvas.height = 1766;
  const c = canvas.getContext('2d')!;
  c.scale(canvas.width / 1000, canvas.height / 1413);
  const rays = c.createLinearGradient(0, surface, 0, 1215);
  rays.addColorStop(0, '#fffbd000');
  rays.addColorStop(.2, '#fffbd025');
  rays.addColorStop(1, '#fffbd000');
  return (time: number, t: number, z: number, manual = false) => {
    const x = bedX + 354 * z, y = surface + 2.8 * sin(t * 1.61);
    const fall = manual ? 1 : ease(...art.drop, time);
    const mark = manual ? 1 : ease(...art.mark, time);
    c.drawImage(scenery, -12 - z * 141, 0);
    c.drawImage(bankEdge, 1090 - z * 302, 843);
    c.fillStyle = '#47727a9c';
    for (let i = 0; i < 3; i++) {
      const bird = 1060 - (t * 19 + 250) % 1260 - z * 80 - 38 * i;
      const wing = 11 * sin(t * 3.6 + i * 5);
      c.save();
      c.translate(bird, 123 + 16 * i + 4 * sin(t * 1.7 + i));
      c.scale(1 - .17 * i, 1 - .17 * i);
      c.beginPath();
      c.moveTo(-23, wing);
      c.quadraticCurveTo(-6, -5, 0, 0);
      c.quadraticCurveTo(7, -5, 23, wing);
      c.quadraticCurveTo(4, -4, 0, 5);
      c.quadraticCurveTo(-4, -4, -23, wing);
      c.fill();
      c.restore();
    }
    // 水面下的斜光和细小浮游物。照在石头上，穿过船底时自然变暗。
    for (let i = 0; i < 11; i++) {
      const u = 119 * i + 32 * sin(.68 * t + i * 5);
      c.fillStyle = rays;
      c.beginPath();
      c.moveTo(u, surface);
      c.lineTo(u + 36 + 15 * cos(i * 7), surface);
      c.lineTo(u - 17 - 45 * sin(i * 9), 1214);
      c.lineTo(u - 127, 1214);
      c.fill();
    }
    c.drawImage(bed, 0, 1030);
    // 船底压进水里。倒影按波纹逐条错开，不把人物镜像铺到水底。
    c.save();
    c.translate(x, y);
    c.rotate(.009 * sin(t * 1.29));
    c.globalAlpha = .17;
    for (let i = 0; i < 19; i++) {
      c.drawImage(boat, 0, boat.height * (1 - (i + 1) / 19), boat.width, boat.height / 19,
        -.535 * w + 10 * sin(i * 2.37 + t * 2), 4 * i, w, 4);
    }
    c.globalAlpha = 1;
    c.drawImage(boat, -.535 * w, -h + 3, w, h);
    if (mark > 0) {
      c.lineJoin = 'round';
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(-12, -42);
      c.lineTo(-12 + 12 * Math.min(1, mark * 2), -42 + 28 * Math.min(1, mark * 2));
      if (mark > .5) c.lineTo(12 * (2 * mark - 1), -14 - 28 * (2 * mark - 1));
      c.lineWidth = 10;
      c.strokeStyle = '#713619';
      c.stroke();
      c.lineWidth = 5;
      c.strokeStyle = '#fff6b0';
      c.stroke();
    }
    c.restore();
    blade(c, bedX, y - 63 + (bedY - y + 63) * fall, .58 + .81 * sin(fall * PI) - fall * .36, .48 + .48 * fall, t);
    c.fillStyle = '#feffdc';
    for (let i = 0; i < 118; i++) {
      const v = (i * 37 % 117) / 117;
      c.globalAlpha = .69 * sin(t * (1 + v) + i * 27) ** 4;
      c.fillRect((i * 431 + 22 * sin(t + i) + 1100 - z * 94) % 1060, 895 + v * 116, 5 + 37 * v, .9 + 1.4 * v);
    }
    c.globalAlpha = 1;
    c.strokeStyle = '#e9ffff9e';
    c.lineWidth = 1.6;
    for (let i = 0; i < 15; i++) {
      const phase = (t * .21 + i * .313) % 1;
      c.beginPath();
      c.arc(bedX + 44 * sin(i * 3.73) + 6 * cos(t + i), bedY - 23 - 109 * phase,
        (i % 4 + 1) * sin(PI * phase) * ease(.31, .8, fall), 0, 2 * PI);
      c.stroke();
    }
    reeds(c, 0 - z * 218, 1222, t);
    reeds(c, 1197 - z * 248, 1229, t + 3);
  };
}
