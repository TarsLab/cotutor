/**
 * 《我要的是葫芦》两页共用一架藤。拉远时带虫的叶子从左侧进入视野，
 * 再看清它和果实连在同一株上。手势只改变观察位置，变黄和落果由原文推进。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease } from './garden-art.ts';

type Art = Extract<LandscapeDesign, { renderer: 'vine' }>['art'];
type Pen = CanvasRenderingContext2D;
const { sin, cos, PI } = Math;

function oval(c: Pen, x: number, y: number, w: number, h: number, color: string) {
  c.beginPath();
  c.ellipse(x, y, w, h, 0, 0, PI * 2);
  c.fillStyle = color;
  c.fill();
}

function flower(c: Pen, x: number, y: number, scale: number) {
  c.save();
  c.translate(x, y); c.scale(scale, scale);
  for (let i = 0; i < 5; i++) {
    c.rotate(PI * .4);
    oval(c, 0, -15, 12, 18, '#fffef3');
    c.strokeStyle = '#b8bf80';
    c.lineWidth = 1.2;
    c.stroke();
  }
  oval(c, 0, 0, 7, 7, '#efc153');
  oval(c, -2, -2, 3, 3, '#fff28a');
  c.restore();
}

// 以叶脉为坐标。六足交替，腹部朝后，触角随头部动。
function aphid(c: Pen, x: number, y: number, a: number, size: number, t: number) {
  c.save();
  c.translate(x + 11 * sin(t * .4) * cos(a), y + 11 * sin(t * .4) * sin(a));
  c.rotate(a + .08 * cos(t));
  c.scale(size, size);
  oval(c, 2, 5, 22, 12, '#24491342');
  c.strokeStyle = '#38441f';
  c.lineWidth = 2.3;
  c.beginPath();
  for (const side of [-1, 1]) {
    for (let i = -1; i <= 1; i++) {
      const k = side * cos(8 * t + i * PI);
      c.moveTo(i * 4, side * 5);
      c.lineTo(2 + i * 11 + k, side * 14);
      c.lineTo(-1 + i * 16 + 1.9 * k, side * (17 + k));
    }
    c.moveTo(12, 0);
    c.quadraticCurveTo(17, side * 11, 29 + sin(t), side * (13 + 3 * cos(t * 2)));
    c.moveTo(-14, side * 6);
    c.lineTo(-23, side * 11);
  }
  c.stroke();
  oval(c, 11, 0, 6, 7, '#27351d');
  oval(c, 4, 0, 8, 8.5, '#4a551b');
  oval(c, -7, 0, 14, 11, '#40541e');
  oval(c, -8, -1, 11, 9, '#6b8028');
  oval(c, -11, -5, 5, 2.7, '#fff9b576');
  c.restore();
}

export function createVinePainter(canvas: HTMLCanvasElement, ink: HTMLImageElement, art: Art, page: number) {
  canvas.width = 1250;
  canvas.height = 1766;
  const c = canvas.getContext('2d')!;
  c.scale(1.25, 1.25);
  // 第一页的画在题名和正文之间，第二页在末句和页码之间。
  c.translate(500, page ? 867 : 236);
  const scale = page ? .83 : 1;
  c.scale(scale, scale);
  c.translate(-500, 0);
  const wash = c.createRadialGradient(514, 272, 24, 514, 272, 530);
  wash.addColorStop(0, '#fff9da');
  wash.addColorStop(.62, '#f0f7db');
  wash.addColorStop(1, '#fff');
  const soil = c.createLinearGradient(0, 165, 0, 530);
  soil.addColorStop(0, '#dcc38a00');
  soil.addColorStop(.54, '#f2e8cbd9');
  soil.addColorStop(1, '#fffef1');
  const edge = c.createLinearGradient(0, 0, 0, 550);
  edge.addColorStop(0, 'white');
  edge.addColorStop(.075, '#ffffff00');
  edge.addColorStop(.938, '#ffffff00');
  edge.addColorStop(1, 'white');

  // 图集左边为去果后的藤架和人物，右边是补绘的近观葫芦与叶片。
  function leaf(x: number, y: number, k: number, angle: number, dry: number, bugs: number, t: number) {
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    c.scale(k, k);
    c.translate(-173, -92);
    c.drawImage(ink, 1110, 370, 420, 380, 0, 0, 420, 380);
    if (dry > 0) {
      c.globalAlpha = dry;
      c.drawImage(ink, 1110, 766, 420, 380, 0, 0, 420, 380);
    }
    if (bugs > 0) {
      for (const [i, [u, v, a]] of [
        [180, 146, .57], [248, 217, -1.31], [139, 213, -1.92],
        [277, 135, -.34], [301, 242, .83], [215, 276, 2.5],
        [117, 161, 2.7], [332, 182, -2.1], [224, 100, .93],
      ].entries()) {
        c.globalAlpha = ease(i, i + 1, bugs);
        if (c.globalAlpha > 0) aphid(c, u, v, a, i % 2 ? .86 : 1.12, t + i * 8.6);
      }
    }
    c.restore();
  }

  // 藤上的位置、大小、角度和落在地上的位置。错开先后和落点，保留五个果实。
  const fruits = [
    [210, 112, .81, -.16, 369, 433, .97],
    [451, 70, .76, .04, 749, 487, 1.19],
    [270, 89, .75, .15, 422, 489, -1.68],
    [494, 65, .68, -.12, 851, 457, -.91],
    [314, 94, 1, -.08, 561, 478, 1.22],
  ];
  return (time: number, t: number, z: number, manual: boolean) => {
    // 只在结局所在的第二页落果，回翻第一幅画仍能看到当初的叶与果。
    const progress = page ? time : Math.min(time, art.aphids - 1);
    const preview = manual ? 1 : 1 - ease(.67, 1.68, time);
    const growth = Math.max(preview, ease(art.fruit - .24, art.fruit + .95, progress));
    const first = Math.max(preview, ease(art.aphids, art.aphids + .72, progress));
    const spread = ease(art.spread, art.spread + .85, progress);
    const yellow = ease(art.yellow, art.fall, progress);
    const dry = ease(art.spread + .52, art.fall, progress);
    const near = 1 - z, sway = sin(t * 1.3);
    const lower = near * ease(art.fall + .62, art.fall + .995, progress);
    const x = 548 + 74 * sin(z * PI), y = 82 + z * 58 - 542 * lower;
    const zoom = 1.43 + near * 1.79;
    const left = x - 314 * zoom, top = y - 94 * zoom;
    c.fillStyle = 'white';
    c.fillRect(-120, -1100, 1240, 2700);
    c.save();
    c.beginPath(); c.rect(-112, 0, 1224, 550); c.clip();
    c.fillStyle = wash;
    c.fillRect(-112, 0, 1224, 550);
    for (let i = 0; i < 27; i++) {
      const px = i * 177 % 1153 - 105 * near + 20 * sin(i + t * .41);
      const py = i * 89 % 563 + 22 * sin(t * .67 + i);
      oval(c, px, py, 4 + i % 9, 4 + i % 9, '#ffffffa6');
    }
    if (lower) {
      c.globalAlpha = lower;
      c.fillStyle = soil;
      c.fillRect(-112, 0, 1224, 550);
    }
    // 远处的衣袖、草丛和石头慢于近处果实。落果时换成原书俯身的姿态。
    const bend = ease(art.fall - .05, art.fall + .54, progress);
    const far = 1.43 + near * .77;
    const personX = left + 295 * (zoom - far) + 758 * near ** 4;
    c.globalAlpha = 1 - bend;
    c.drawImage(ink, 560, 0, 557, 381, personX, top + 220 * (zoom - far), 557 * far, 381 * far);
    c.globalAlpha = bend;
    c.drawImage(ink, 560, 390, 528, 341, personX + 68, top + 210 * (zoom - far) + 39, 528 * far, 341 * far);
    c.globalAlpha = 1 - near * near * .46;
    c.drawImage(ink, 0, 0, 557, 381, left, top, 557 * zoom, 381 * zoom);
    c.globalAlpha *= dry;
    if (dry) c.drawImage(ink, 0, 390, 557, 381, left, top, 557 * zoom, 381 * zoom);
    c.globalAlpha = 1;

    for (const [i, [u, v, size, tilt, groundX, groundY, roll]] of fruits.entries()) {
      const k = (.239 + near * .59 + near * near * .26) * size;
      const dx = (u - 314) * (zoom + near * near * (u > 314 ? .85 : 4.1));
      const ax = x + dx, ay = y + (v - 94) * zoom;
      c.strokeStyle = dry > .63 ? '#ae883a' : '#789b45';
      c.lineWidth = zoom * 1.8;
      c.beginPath();
      c.moveTo(ax, ay);
      c.quadraticCurveTo(ax - 5, ay - 7 * zoom, ax - 9 * zoom, ay - 12 * zoom);
      c.stroke();
      const bud = (1 - growth) * ease(art.fruit - 2.32, art.fruit - 1.5, progress);
      if (bud > 0) flower(c, ax, ay + 28 * k, bud * k * 3.6);
      if (growth <= 0) continue;
      const phase = Math.max(0, Math.min(1, (progress - art.fall - i * .155) / .37));
      const flight = Math.min(1, phase / .78);
      const land = flight * flight;
      const bounce = 13 * sin(PI * (phase - .78) / .22);
      // 已经落下的葫芦仍能拉近观察，地面随前景放大。
      const ground = 1 + 2.6 * near;
      const gx = groundX + (groundX - 536) * (ground - 1);
      const gy = groundY - near * 167;
      const fx = ax + (gx - ax) * phase;
      const fy = ay + (gy - ay) * land - (phase > .78 ? bounce : 0);
      const a = tilt + .046 * sin(t * 1.61 + i * 2.4);
      const f = growth * (k + (.213 * size * ground - k) * phase);
      if (land > 0) oval(c, gx - 214 * f * sin(roll), gy + (214 * cos(roll) + 90) * f,
        153 * f, 20 * f, 'rgba(118,94,30,' + land * .13 + ')');
      c.save();
      c.translate(fx, fy);
      c.rotate(a * (1 - phase) + roll * phase);
      c.scale(f, f);
      c.drawImage(ink, 1110, 0, 210, 360, -94, -9, 210, 360);
      if (yellow > 0) {
        c.globalAlpha = yellow;
        c.drawImage(ink, 1325, 0, 210, 360, -94, -9, 210, 360);
      }
      c.restore();
    }
    leaf(x + 8, y - 23 * zoom, .16 + near * .53, -1.08 + sway * .03, dry, spread * 4, t);
    leaf(x - 10, y - 21 * zoom, .13 + near * .47, 1.51 + sway * .09, dry, 0, t);
    // 靠近时前叶移出视野。退一步刚好看见叶脉，再退回藤架全景。
    const anchor = left + zoom * 136, stem = top + zoom * 115;
    const lx = anchor - 238 * near ** 4, ly = stem + 32 * near;
    c.lineWidth = 3 * zoom;
    c.strokeStyle = dry > .63 ? '#b89947' : '#75994d';
    c.beginPath();
    c.moveTo(anchor + 15, stem - 23);
    c.quadraticCurveTo(anchor - near * 65, stem - 96 * near, lx, ly);
    c.stroke();
    leaf(lx, ly, .31 + near * .98, -.14 + sway * .066, dry, 3 * first + 6 * spread, t);
    c.fillStyle = edge;
    c.fillRect(-112, 0, 1224, 550);
    c.restore();
  };
}
