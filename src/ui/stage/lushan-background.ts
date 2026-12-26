/**
 * 统编二上《望庐山瀑布》的原页插画。整幅画盖住静态原页，文字由上层的 PDF 原字画布负责。
 * 这一版画心与印刷页有出血差，山壁和村落共用动景稿里的原图裁框，远看时恰好拼回原图。
 * 诗句时间决定日光和星河，流水与云气沿自然时间走，停读和跳读都不倒流。
 */
import type { LandscapeDesign } from '../../schema/index.ts';

type Art = Extract<LandscapeDesign, { renderer: 'waterfall' }>['art'];
const WIDTH = 814, HEIGHT = 1150;
const { sin, cos, PI } = Math;
const ease = (l: number, h: number, x: number) => {
  const f = Math.min(1, Math.max(0, (x - l) / (h - l)));
  return f * f * (3 - 2 * f);
};
const fade = ([a, b, c, d]: Art['sun'], t: number) => ease(a, b, t) * (1 - ease(c, d, t));

function layer(w: number, h: number) {
  const surface = document.createElement('canvas');
  surface.width = w;
  surface.height = h;
  return surface;
}

/** 沿树梢上方的云海分开近景。重叠带在屋顶之上，推近后不会漏出第二排原地不动的屋子。 */
function villageLayer(ink: HTMLImageElement, { top, feather }: Art['village']) {
  const canvas = layer(ink.naturalWidth, ink.naturalHeight - top);
  const c = canvas.getContext('2d')!;
  c.drawImage(ink, 0, -top);
  const edge = c.createLinearGradient(0, 0, 0, feather);
  edge.addColorStop(0, '#fff0');
  edge.addColorStop(1, '#fff');
  c.globalCompositeOperation = 'destination-in';
  c.fillStyle = edge;
  c.fillRect(0, 0, canvas.width, canvas.height);
  return { canvas, top };
}

export function createLandscapePainter(canvas: HTMLCanvasElement, ink: HTMLImageElement, art: Art) {
  const { width, height, crop, mountain, village, mistRise } = art;
  if (ink.naturalWidth !== width || ink.naturalHeight !== height || width > 4096 || height > 4096) throw new Error('ink');
  // 只在首帧分配离屏画布、路径和粒子，拒绝异常消息带来的大分配。
  if (!Number.isInteger(village.top) || village.top < 1 || village.top >= height ||
    !Number.isInteger(art.drops) || art.drops < 1 || art.drops > 600 ||
    typeof art.water !== 'string' || art.water.length > 1024) throw new Error('art');
  canvas.width = WIDTH; canvas.height = HEIGHT;
  const c = canvas.getContext('2d')!;
  const foreground = villageLayer(ink, village);
  const project = ({ origin: [x, y], zoom, power }: Art['mountain'], distance: number) => {
    const z = 1 + zoom * distance ** power;
    c.save();
    c.scale(WIDTH / crop.w, HEIGHT / crop.h);
    c.translate(x - crop.x, y - crop.y);
    c.scale(z, z);
    c.translate(-x, -y);
  };
  let seed = 719;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const drops = Array.from({ length: art.drops }, () => ({ a: random(), b: random(), d: random(), e: random() }));
  const fog = layer(260, 260);
  const p = fog.getContext('2d')!;
  const gradient = p.createRadialGradient(130, 130, 0, 130, 130, 130);
  gradient.addColorStop(0, '#fffef7');
  gradient.addColorStop(1, '#fffef700');
  p.fillStyle = gradient;
  p.fillRect(0, 0, 260, 260);
  function mist(x: number, y: number, w: number, h: number, alpha: number) {
    c.globalAlpha = alpha;
    c.drawImage(fog, x - w, y - h, 2 * w, 2 * h);
  }
  const water = new Path2D(art.water);
  const shade = c.createLinearGradient(0, 334, 0, 761);
  shade.addColorStop(0, '#adb8b500'); shade.addColorStop(0.14, '#aab6b590');
  shade.addColorStop(0.6, '#b6c0be'); shade.addColorStop(1, '#b6c0be00');
  return (time: number, elapsed: number, distance: number) => {
    const t = elapsed;
    // 山壁绕水柱放大，村落离孩子更近，先向左下方移出视野。
    project(mountain, distance);
    c.drawImage(ink, 0, 0);
    c.save();
    c.clip(water);
    c.fillStyle = shade;
    c.globalAlpha = 0.31 + 0.23 * distance;
    c.fillRect(585, 334, 86, 435);
    c.lineCap = 'round';
    for (const { a, b, d, e } of drops) {
      const u = (a + t * (0.34 + e * 0.15)) % 1;
      const y = 341 + 450 * u * u;
      const x = 625 + (b - 0.5) * (34 + 38 * u) + 2 * sin(19 * u + e * 12);
      const len = (8 + 71 * d) * (0.15 + 1.23 * u);
      c.strokeStyle = e < 0.22 ? '#809695' : '#ffffff';
      c.globalAlpha = ease(341, 370, y) * (1 - ease(684, 741, y)) * (e < 0.22 ? 0.23 : 0.76);
      c.lineWidth = 0.35 + 1.6 * d * d;
      c.beginPath();
      c.moveTo(x, y);
      c.quadraticCurveTo(x + 3 * cos(a * 14), y + len * 0.45, x + e * 3, y + len);
      c.stroke();
    }
    c.restore();
    c.fillStyle = '#fffefa';
    for (const { a, b, d, e } of drops) {
      const u = (b + t * (0.61 + a * 0.54)) % 1;
      const x = 625 + (a < 0.5 ? -1 : 1) * (24 + 17 * d + 38 * d * u);
      const y = 365 + e * 298 + 97 * u * u;
      c.globalAlpha = sin(PI * u) * (0.54 + 0.25 * distance);
      c.beginPath();
      c.ellipse(x, y, 0.33 + d * 0.68, 0.42 + u * 1.32, 0, 0, PI * 2);
      c.fill();
    }
    for (let j = 0; j < 9; j++) mist(625 + 37 * sin(j * 6.7 + t), 750 + 16 * sin(j + t * 1.6), 88 + 7 * j, 40 + 6 * j, 0.48);
    c.restore();
    project(village, distance);
    c.drawImage(foreground.canvas, 0, foreground.top);
    c.restore();
    c.save();
    for (let j = 0; j < 9; j++) {
      mist(j * 122 - 72 + 45 * sin(t * 0.48 + j), 800 + 18 * sin(j + t * 0.65), 205, 84 + j * 6, 0.35 + 0.12 * distance);
    }
    const sun = fade(art.sun, time);
    if (sun > 0) {
      const light = c.createRadialGradient(154, 140, 0, 154, 140, 332);
      light.addColorStop(0, '#fff7cc'); light.addColorStop(0.33, '#ffd276aa'); light.addColorStop(1, '#ffd27600');
      c.globalAlpha = sun * 0.78; c.fillStyle = light; c.fillRect(0, 0, 490, 480);
      const rise = ease(mistRise[0], mistRise[1], time);
      const plumeAlpha = sun * 0.14 * ease(0, 1.08, time - art.sun[1]);
      c.save();
      c.scale(1, 0.45);
      for (let j = 0; j < 10; j++) {
        const x = 24 + j * 21 + 18 * sin(j + t * 0.6);
        const y = (352 - 111 * rise + 39 * sin(t * 0.86 + j * 6.7)) / 0.45;
        const plume = c.createRadialGradient(x, y, 0, x, y, 97);
        plume.addColorStop(0, '#9463ad'); plume.addColorStop(1, '#ae82b500');
        c.fillStyle = plume; c.globalAlpha = plumeAlpha;
        c.fillRect(x - 97, y - 97, 194, 194);
      }
      c.restore();
    }
    const stars = fade(art.stars, time);
    if (stars > 0) {
      // 横屏时末句读到窗中央，山顶已经在窗外。星光要能沿着瀑布一路落下来。
      const sinceStars = time - art.stars[0];
      const trailAlpha = stars * ease(0.35, 1.08, sinceStars);
      c.globalAlpha = stars * 0.64;
      const sky = c.createRadialGradient(780, 320, 0, 780, 320, 561);
      sky.addColorStop(0, '#364773'); sky.addColorStop(1, '#75669c00');
      c.fillStyle = sky; c.fillRect(0, 0, WIDTH, 892);
      for (const { a, b, d, e } of drops) {
        const x = 458 + a * 225, y = 107 + 207 * a ** 3 + (b + d - 1) * (95 - 81 * a) + 6 * sin(t + a * 7);
        c.globalAlpha = stars * ease(a - 0.2, a + 0.04, sinceStars + 0.02) * (0.69 + 0.3 * sin(t * 3 + d * 35));
        c.fillStyle = e < 0.8 ? '#fffdf5' : '#ffdf97';
        c.fillRect(x, y, 0.58 + 1.8 * e, 0.58 + 1.8 * e);
        if (e > 0.968) {
          c.fillRect(x - 3, y + 0.6, 8, 0.82);
          c.fillRect(x + 0.6, y - 4, 0.82, 10);
        }
        const fall = (d + t * (0.11 + e * 0.065)) % 1;
        const px = 680 + (b - 0.5) * (53 + 73 * fall) + 13 * sin(10 * fall + a);
        const py = 281 + 473 * fall;
        c.globalAlpha = trailAlpha * sin(PI * fall) * (0.7 + 0.3 * sin(t * 4 + a * 18));
        c.fillStyle = e < 0.58 ? '#fffefa' : '#ffde93';
        if (b < 0.075) {
          c.fillRect(px - 4, py, 8, 1);
          c.fillRect(px, py - 5, 1, 10);
        } else c.fillRect(px, py, 1.3 + d, 1.4 + e * 2.1);
      }
    }
    c.restore();
  };
}
