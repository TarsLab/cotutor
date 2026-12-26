/**
 * 《雾在哪里》原页动景。两张画共用一条「藏起来」的顺序，手动倒拖也能一层层找回相同的物件。
 * 雾的边缘和纸纹只生成一次。朗读控制藏到哪一层，船、波光、猫尾与雾带按自然时间行进。
 */
import type { HazeArt } from '../../schema/haze-art.ts';

type Pen = CanvasRenderingContext2D;
const { sin, floor } = Math;
function ease(a: number, b: number, x: number) {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

function layer(w: number, h: number) {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  return cv.getContext('2d')!;
}

/** 起伏的雾头从左向右涌来，身后逐渐变得不透光。各层用同一块低分辨率纹理错开铺。 */
function cloud() {
  const w = 480, h = 216, c = layer(w, h), pixels = c.createImageData(w, h);
  let seed = 84;
  const noise = Array.from({ length: 256 * 256 }, () => (seed = seed * 16807 % 2147483647) / 2147483647 - .5);
  function value(x: number, y: number) {
    const a = floor(x), b = floor(y);
    const u = ease(0, 1, x - a), v = ease(0, 1, y - b);
    const row = (j: number) => noise[(a + j * 256) & 65535] * (1 - u) + noise[(a + 1 + j * 256) & 65535] * u;
    return row(b) * (1 - v) + row(b + 1) * v;
  }
  for (let j = 0, i = 0; j < h; j++) {
    for (let k = 0; k < w; k++, i += 4) {
      const x = k / w, y = j / h;
      const a = value(x * 9, y * 7), b = value(x * 20, y * 16 + a), d = value(x * 44, y * 35 + b);
      const wave = a + .46 * b + .23 * d + .1 * value(x * 92, y * 70);
      const ink = 39 * wave + 10 * value(x * 7, y * 44 + 2 * wave) + 4 * noise[i & 65535];
      pixels.data[i] = 215 + ink;
      pixels.data[i + 1] = 230 + ink * .76;
      pixels.data[i + 2] = 239 + ink * .53;
      pixels.data[i + 3] = 255 * ease(0, .21, y) * (1 - ease(.74, 1, y)) *
        (1 - ease(.67, .96, x + wave * .155 + value(94, y * 7) * .07));
    }
  }
  c.putImageData(pixels, 0, 0);
  return c.canvas;
}

function halo(c: Pen, x: number, y: number, radius: number, color: string, core = 0) {
  const g = c.createRadialGradient(x, y, core, x, y, radius);
  g.addColorStop(0, color);
  g.addColorStop(1, color.slice(0, 7) + '00');
  c.fillStyle = g;
  c.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

/** 从页上晕开一个椭圆，保留中间的笔迹，在边缘慢慢过渡到纸色。 */
function vignette(c: Pen, x: number, y: number, rx: number, ry: number, core: number) {
  c.save();
  c.translate(x, y);
  c.scale(rx, ry);
  c.globalCompositeOperation = 'destination-in';
  halo(c, 0, 0, 1, '#ffffff', core);
  c.restore();
}

/** 从两页的原画取出前景。补足小船和尾巴移开后的一小块水面、石路。 */
function cutouts(ink: HTMLImageElement, art: HazeArt, city: boolean) {
  const { width: w, height: h } = art;
  const paper = layer(w, h);
  paper.drawImage(ink, 0, city ? h : 0, w, h, 0, 0, w, h);
  // 轮廓仍用书页坐标，离屏画布只缓存物件附近，避免每帧平移或旋转整页。
  function crop(edge: string, x: number, y: number, width: number, height: number, source: CanvasImageSource) {
    const c = layer(width, height);
    c.translate(-x, -y);
    c.clip(new Path2D(edge));
    c.drawImage(source, 0, 0);
    return c.canvas;
  }
  const boat = crop(art.boat.edge, 238, 200, 128, 48, ink);
  if (city) {
    const cat = crop(art.cat.edge, 535, 881, 136, 170, paper.canvas);
    const tail = crop(art.cat.tail, 640, 960, 56, 91, paper.canvas);
    paper.save();
    paper.clip(new Path2D('M640 955H689V1051H660Q665 1041 653 1021Q638 1001 640 990Z'));
    paper.drawImage(ink, 690, h + 955, 25, 96, 640, 955, 49, 96);
    paper.restore();
    return { paper, boat, cat, tail };
  }
  // 把海船的倒影也收掉，随船身在水里重画。
  const patch = layer(180, 86);
  patch.drawImage(ink, 182, 184, 62, 86, 0, 0, 180, 86);
  vignette(patch, 90, 43, 90, 43, .78);
  paper.drawImage(patch.canvas, 213, 184);
  return { paper, boat };
}

export function createHazePainter(canvas: HTMLCanvasElement, ink: HTMLImageElement, art: HazeArt, offset: number) {
  const { width: w, height: h, hide: [sea, sky, shore] } = art;
  if (w !== 744 || h !== 1051 || ink.naturalWidth !== w || ink.naturalHeight !== h * 2 ||
      (offset !== 0 && offset !== 1)) throw new Error('ink');
  canvas.width = w;
  canvas.height = h;
  const c = canvas.getContext('2d')!;
  const city = offset === 1;
  const { paper, boat, cat, tail } = cutouts(ink, art, city);
  // 水岸轮廓到第二页仍在，不能刚翻页就看见上一页已经藏好的海。
  const bay = new Path2D('M0 986Q123 979 236 980Q430 975 536 980L716 977V984L602 995L568 1017Q386 1014 238 1051H0Z');
  const horizon = c.createLinearGradient(0, 975, 0, 1010);
  horizon.addColorStop(0, '#d6e7ef');
  horizon.addColorStop(1, '#d6e7ef00');
  // 雾孩子不和景物一起淡去。第二页脸上的水墨很浅，叠一次墨色，免得看不清。
  const child = city ? layer(290, 208) : layer(291, 216);
  if (city) child.translate(-82, -595);
  child.drawImage(paper.canvas, 0, 0);
  if (city) {
    child.globalCompositeOperation = 'multiply';
    child.drawImage(paper.canvas, 0, 0);
    vignette(child, 227, 699, 145, 104, .6);
    halo(paper, 224, 706, 131, '#ffffff', 79);
  } else {
    vignette(child, 74, 48, 217, 168, .56);
    // 散雾后回翻，第一页也该是晴天。用右上角的天空补上原来雾孩子的位置。
    const skyPatch = layer(242, 230);
    skyPatch.drawImage(ink, 366, 0, 242, 225, 0, 0, 242, 230);
    vignette(skyPatch, 56, 50, 186, 180, .85);
    paper.drawImage(skyPatch.canvas, 0, 0);
  }
  const cloudBank = cloud();
  // 海和楼都露出来时，只有岸边小黑猫身前这一团雾还没有散。
  const close = layer(364, 298);
  close.drawImage(cloudBank, -125, -38, 1680, 484);
  vignette(close, 220, 230, 220, 226, .58);
  const [sunX, sunY] = city ? [638, 10] : art.sun;
  const beam = layer(414, 350);
  beam.translate(-330, 0);
  halo(beam, sunX, sunY, 196, '#ffc46473');
  if (!city) {
    // 第一页念到太阳时第二页往往还在窗外，借用次页露在云后的同一张脸。
    beam.save();
    beam.translate(sunX, sunY);
    beam.scale(.72, .72);
    const sun = layer(144, 144);
    sun.drawImage(ink, 567, h, 144, 5, 0, 0, 144, 63);
    sun.drawImage(ink, 567, h, 144, 81, 0, 63, 144, 81);
    // 上半轮在原画的裁切区外，用同一笔底色延伸，柔化日轮的边缘。
    halo(sun, 71, 20, 76, '#ffd0a5c0');
    vignette(sun, 72, 72, 72, 72, .87);
    beam.drawImage(sun.canvas, -72, -72);
    beam.restore();
  }

  /** 沿海风方向错开远、中、近处的雾。只改不透明度会把整页一起抹白，看不出先后。 */
  function veil(amount: number, t: number, y: number, height: number, speed: number) {
    if (amount <= 0) return;
    const drift = sin(t * .19 * speed) * art.drift * speed;
    c.drawImage(cloudBank, -1910 + 1780 * amount + drift * 2, y + drift * .32, 1840, height);
  }

  function waves(t: number, y: number, depth: number, width: number, strength: number) {
    c.fillStyle = '#fffcee';
    for (let i = 0; i < 91; i++) {
      const u = (i * 61 % 91) / 91, v = (i * 13 % 89) / 89;
      const x = u * width + 6 * sin(t * .68 + v * 34);
      c.globalAlpha = strength * (.5 + .5 * sin(t * (1.2 + u) + i * 41)) ** 3;
      c.fillRect(x, y + v * depth + sin(t + i * 8), 1 + 12 * v, .55 + u * .5);
    }
    c.globalAlpha = 1;
  }

  // 转到海岸，远处露出第一页的那条船。
  function sail(t: number, x: number, y: number, scale: number) {
    c.save();
    c.translate(x - art.boat.travel * sin(.19 * t), y + art.boat.pitch * sin(1.62 * t));
    c.scale(scale, scale);
    c.rotate(.014 * sin(t * 1.5));
    c.drawImage(boat, -66, -34);
    c.scale(1, -.35);
    c.globalAlpha = .23;
    c.drawImage(boat, -66, -42);
    c.restore();
  }

  return (time: number, t: number, z: number, manual = false) => {
    // 课文按藏起的原顺序露出景物。手动拖回则应原路倒放，不受朗读时间限制。
    const [seaAt, skyAt, shoreAt, catStart, catEnd] = art.reveal;
    const clearing = !manual && time >= art.leave[1];
    const water = clearing ? 1 - ease(art.leave[1], seaAt, time) : ease(0, sea, z);
    const air = clearing ? 1 - ease(seaAt, skyAt, time) : ease(sea, sky, z);
    const coast = clearing ? 1 - ease(skyAt, shoreAt, time) : ease(sky, shore, z);
    const near = clearing ? 1 - ease(catStart, catEnd, time) : ease(shore, 1, z);
    c.drawImage(paper.canvas, 0, 0);
    c.globalAlpha = (city ? .47 : .94) * (1 - air);
    if (air < 1) c.drawImage(beam.canvas, 330, 0);
    c.globalAlpha = 1;
    if (cat && tail) {
      veil(air, t, -146, 676, 1.1);
      veil(coast, t + 7, 591, 661, .76);
      veil(coast, t + 19, 232, 648, 1.45);
      c.save();
      c.clip(bay);
      if (water < 1) {
        if (coast > 0) {
          // 海先露出，远岸尚在雾里，留一点水汽让海天交界的地方自然过渡。
          c.drawImage(paper.canvas, 0, 970, w, 81, 0, 970, w, 81);
          c.globalAlpha = coast;
          c.fillStyle = horizon;
          c.fillRect(0, 975, w, 35);
          c.globalAlpha = 1;
        }
        sail(t, 149, 1006, .57);
        waves(t, 982, 42, 535, .63);
      }
      if (water < 1 || coast < 1) veil(water, t + 4, 903, 223, 1.2);
      c.restore();
      c.drawImage(cat, 535, 881);
      c.save();
      c.translate(675, 1047);
      const wag = clearing || manual ? 1 : .36;
      c.rotate(art.cat.wag * wag * (.71 * sin(.98 * t) + .29 * sin(1.93 * t)) + .06);
      c.translate(-675, -1047);
      c.drawImage(tail, 640, 960);
      c.restore();
      c.globalAlpha = near;
      c.drawImage(close.canvas, 400 + 6 * sin(.57 * t), 760 + 3 * sin(.83 * t));
      c.globalAlpha = 1;
    } else {
      sail(t, 304, 234, 1);
      waves(t, 232, 54, w, .64);
      waves(t, 981, 39, w, .42);
      veil(water, t, 141, 222, 1.36);
      veil(air, t + 9, -91, 312, .73);
      veil(coast, t + 13, 660, 545, 1.54);
    }
    // 孩子说「我要把自己藏起来」时，在散去的雾中消失。
    const leave = manual ? 0 : ease(...art.leave, time);
    c.globalAlpha = 1 - leave;
    // 遮完城里的楼房，他从字后探出头来，飞到城的上空，停在末行下面。
    if (city) {
      const dx = coast * (98 + 12 * sin(.56 * t)), dy = coast * (143 + 7 * sin(.88 * t));
      c.drawImage(child.canvas, 82 + dx, 595 + dy);
    } else c.drawImage(child.canvas, 0, 0);
    // 天被藏住时纸面随之暗下来。正文和拼音由上层 PDF 绘制，不参与调色。
    c.globalAlpha = .16 * air;
    c.fillStyle = '#739ab8';
    c.fillRect(0, 0, w, h);
    c.globalAlpha = 1;
  };
}
