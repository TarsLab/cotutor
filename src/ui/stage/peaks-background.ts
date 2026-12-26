/**
 * 《黄山奇石》的原页动景。第一张照片里云、猴石和右坡连在一起，先分层，再让镜头穿过云海。
 * 下一页读到日出时，阳光从远峰背后移到近处的石柱。页码、脚注和拼音都由原字层固定在纸上。
 */
import type { PeaksArt } from '../../schema/peaks-art.ts';

type Pen = CanvasRenderingContext2D;
const { sin } = Math;
const clamp = (x: number) => Math.max(0, Math.min(1, x));
function ease(a: number, b: number, x: number) {
  const u = clamp((x - a) / (b - a));
  return u * u * (3 - 2 * u);
}

function sheet(width: number, height: number) {
  const layer = document.createElement('canvas');
  layer.width = width;
  layer.height = height;
  return layer.getContext('2d')!;
}

function project(c: Pen, { origin: [x, y], zoom }: PeaksArt['monkey'], distance: number) {
  const k = zoom * distance;
  c.save();
  c.transform(1 + k, 0, 0, 1 + k, -x * k, -y * k);
}

// 云层上半幅没有树梢，首尾交叠后可随风一直前行。取原云的亮部单作一层，在山腰翻涌。
function cloudSea(ink: HTMLImageElement, { speed, swell }: PeaksArt['clouds']) {
  const bank = sheet(1358, 210), mist = sheet(1358, 210);
  bank.drawImage(ink, 0, 2050, 743, 210, 0, 0, 743, 210);
  const pixels = bank.getImageData(0, 0, 743, 210), p = pixels.data;
  for (let y = 0; y < 210; y++) {
    for (let x = 0; x < 64; x++) {
      const start = 4 * (743 * y + x), a = ease(0, 63, x);
      for (let i = start; i < start + 3; i++) p[i] = a * p[i] + (1 - a) * p[i + 4 * 679];
    }
  }
  bank.putImageData(pixels, 0, 0);
  bank.putImageData(pixels, 679, 0);
  bank.globalCompositeOperation = 'destination-in';
  const fade = bank.createLinearGradient(0, 0, 0, 121);
  fade.addColorStop(0, '#fff0');
  fade.addColorStop(1, '#fff');
  bank.fillStyle = fade;
  bank.fillRect(0, 0, 1358, 210);
  for (let y = 0; y < 210; y++) {
    const edge = ease(0, 60, y) * ease(210, 137, y);
    for (let i = 4 * 743 * y; i < 4 * 743 * (y + 1); i += 4) {
      p[i + 3] = 255 * edge * ease(157, 225, p[i]);
      p[i] = p[i + 1] = p[i + 2] = 255;
    }
  }
  mist.putImageData(pixels, 0, 0);
  mist.putImageData(pixels, 679, 0);
  return (c: Pen, t: number, z: number, y: number, opacity?: number) => {
    const cloud = opacity === undefined ? bank : mist;
    const width = opacity === undefined ? 972 : 758, height = opacity === undefined ? 396 : 188;
    const x = (speed * t + z * 73) % width;
    c.save();
    c.globalAlpha = opacity ?? 1;
    c.drawImage(cloud.canvas, x * 679 / width, 0, 744 * 679 / width, 210, 0, y + swell * sin(.34 * t), 744, height);
    c.restore();
  };
}

function monkeyRocks(ink: HTMLImageElement) {
  const monkey = sheet(470, 464), ridge = sheet(743, 464);
  ridge.drawImage(ink, 0, 2050, 743, 464, 0, 0, 743, 464);
  // 晴空偏蓝，石壁偏暖。保留交界处的半透明像素，松针和猴石轮廓放大后仍贴着云。
  const rock = ridge.getImageData(0, 0, 743, 464), p = rock.data;
  for (let y = 0; y < 464; y++) {
    for (let i = 4 * 743 * y; i < 4 * 743 * (y + 1); i += 4) {
      const a = y < 213 ? 0 : clamp((184 - p[i + 1] + .58 * (p[i] - p[i + 2])) / 72);
      p[i + 3] = 255 * a;
      if (a > 0 && a < 1) {
        p[i] -= (1 - a) * 75;
        p[i + 1] -= (1 - a) * 92;
        p[i + 2] -= (1 - a) * 112;
      }
    }
  }
  ridge.putImageData(rock, 0, 0);
  const seam = new Path2D('M0 0H446V346L450 350L448 384L456 423L455 430L465 443L467 464H0Z');
  monkey.clip(seam);
  monkey.drawImage(ridge.canvas, 0, 0);
  ridge.globalCompositeOperation = 'destination-out';
  ridge.translate(-1, 0);
  ridge.fill(seam);
  return { monkey: monkey.canvas, ridge: ridge.canvas };
}

function monkeyView(c: Pen, ink: HTMLImageElement, art: PeaksArt) {
  const { monkey, ridge } = monkeyRocks(ink);
  const clouds = cloudSea(ink, art.clouds);
  // 中峰向两旁展开，背后的远山只轻微退开。山脚在雾里融入原画。
  const island = sheet(466, 544);
  island.clip(new Path2D('M98 470L132 369L162 281L212 271L241 223L256 202L300 210L346 270L418 407L466 461V544H98Z'));
  island.drawImage(ink, 0, 0);
  const rock = island.getImageData(0, 0, 466, 544), p = rock.data;
  for (let y = 200; y < 544; y++) {
    const foot = ease(535, 398, y);
    for (let x = 98; x < 466; x++) {
      const i = 4 * (466 * y + x);
      p[i + 3] *= foot * ease(98, 166, x) * ease(465, 392, x) * ease(235, 205, p[i]);
    }
  }
  island.putImageData(rock, 0, 0);
  return (_time: number, t: number, z: number) => {
    c.save();
    c.translate(-13.82, -13.38);
    project(c, art.ridge, z * .53);
    c.drawImage(ink, 0, 0, 746, 1025, 0, 0, 746, 1025);
    c.restore();
    project(c, art.island, z);
    c.drawImage(island.canvas, 0, 0);
    c.restore();
    clouds(c, .55 * t, z, 345 + 22 * z, .54);
    c.globalAlpha = .795 - z * .18;
    c.fillStyle = '#fff';
    c.fillRect(0, 0, 746, 1048);
    c.restore();

    c.save();
    c.translate(-11.92, 581.7);
    clouds(c, .54 * t, z, -5);
    clouds(c, 1.15 * t, z, 14, .33);
    clouds(c, 1.69 * t, z, 111, .27);
    project(c, art.ridge, z);
    c.drawImage(ridge, 0, 0);
    c.restore();
    clouds(c, 2.2 * t, z, 265, .07 + z * .19);
    project(c, art.monkey, z);
    c.drawImage(monkey, 0, 0);
    c.restore();
    c.restore();
  };
}

// 连着天际线的亮色是天空，远处山体比近景偏蓝。金色只落在原画受光的岩面上。
function sunriseLayers(ink: HTMLImageElement) {
  const front = sheet(744, 780), gold = sheet(744, 780);
  front.drawImage(ink, 0, -1025);
  const raw = front.getImageData(0, 0, 744, 780), p = raw.data;
  const sky = new Path2D();
  sky.moveTo(0, 0);
  for (let x = 0; x < 428; x++) {
    let y = 0;
    while (y < 224 && p[4 * (744 * y + x)] >= 213) y++;
    sky.lineTo(x, y);
  }
  sky.lineTo(428, 0);
  sky.closePath();
  const light = gold.createImageData(744, 780), g = light.data;
  for (let y = 0; y < 780; y++) {
    for (let x = 0; x < 744; x++) {
      const i = 4 * (744 * y + x), blue = p[i + 2], red = p[i];
      const a = ease(22, 4, blue - p[i + 1]) + .8 * ease(142, 105, blue);
      p[i + 3] = 255 * ease(355, 373, y) * ease(575, 625, x + .68 * y) * clamp(a);
      g[i] = 255; g[i + 1] = 174; g[i + 2] = 27;
      g[i + 3] = p[i + 3] * ease(104, 176, red) * ease(-14, 7, red - blue);
    }
  }
  front.putImageData(raw, 0, 0);
  gold.putImageData(light, 0, 0);
  return { sky, front: front.canvas, gold: gold.canvas };
}

function goldenView(c: Pen, ink: HTMLImageElement, art: PeaksArt) {
  const clouds = cloudSea(ink, art.clouds);
  const { sun } = art;
  const { sky, front, gold } = sunriseLayers(ink);
  const wash = c.createLinearGradient(0, 0, 0, 574);
  for (const [f, a] of [[0, .19], [.27, .49], [.5, .72], [.77, .92], [1, 1]]) {
    wash.addColorStop(f, 'rgba(255,255,255,' + a + ')');
  }

  return (time: number, t: number, z: number) => {
    const morning = ease(...sun.rise, time), light = morning * (1 - ease(...sun.fade, time));
    const y = sun.y + (1 - morning) * (227 - sun.y);
    c.save();
    c.translate(-1.79, -13.37);
    project(c, art.ridge, .48 * z);
    c.drawImage(ink, 0, 1025, 744, 1025, 0, 0, 744, 1025);
    if (light > 0) {
      c.save();
      c.clip(sky);
      const halo = c.createRadialGradient(sun.x, y, 0, sun.x, y, 238);
      halo.addColorStop(0, '#fff6b8');
      halo.addColorStop(.42, '#ffbc69b0');
      halo.addColorStop(1, '#ffb96a00');
      c.globalAlpha = Math.min(1, light * 2);
      c.fillStyle = halo;
      c.fillRect(0, 0, 428, 224);
      c.fillStyle = '#ffffdf';
      c.beginPath();
      c.arc(sun.x, y, sun.radius, 0, 2 * Math.PI);
      c.fill();
      c.restore();
    }
    c.restore();
    clouds(c, 1.03 * t, z, 109, .33);
    clouds(c, .94 * t, z, 271, .39);
    project(c, art.wall, z);
    c.drawImage(front, 0, 0);
    if (light > 0) {
      c.globalAlpha = light * (.66 + .16 * sin(2.15 * t));
      c.drawImage(gold, 0, 0);
    }
    c.restore();
    clouds(c, 1.4 * t, z, 405, .33);
    if (light > 0) {
      c.globalAlpha = light;
      c.globalCompositeOperation = 'soft-light';
      const glow = c.createRadialGradient(248, 120, 30, 248, 120, 590);
      glow.addColorStop(0, '#ffb251d0');
      glow.addColorStop(.75, '#ffb25188');
      glow.addColorStop(1, '#ffb25100');
      c.fillStyle = glow;
      c.fillRect(0, 0, 744, 740);
    }
    c.restore();
    c.save();
    c.scale(1, 1 + .3 * z);
    c.fillStyle = wash;
    c.fillRect(0, 0, 731, 1033);
    c.restore();
  };
}

export function createPeaksPainter(canvas: HTMLCanvasElement, ink: HTMLImageElement, art: PeaksArt, offset: number) {
  if (ink.naturalWidth !== 746 || ink.naturalHeight !== 2514 || (offset !== 0 && offset !== 1)) throw new Error('ink');
  canvas.width = 814;
  canvas.height = 1150;
  const c = canvas.getContext('2d')!;
  c.scale(canvas.width / 731, canvas.height / 1033);
  const paint = offset === 0 ? monkeyView(c, ink, art) : goldenView(c, ink, art);
  return (time: number, elapsed: number, z: number) => {
    c.fillStyle = '#fff';
    c.fillRect(0, 0, 731, 1033);
    paint(time, elapsed, z);
  };
}
