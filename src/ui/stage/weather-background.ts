/**
 * 《我是什么》两张原页共用一次天气变化。书中的雨线和字后衬色留在图集里，
 * 单取上边的云、远岸和近叶，水面与雨雪分开画，重播和倒拖都能在原处比较落法。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, layer } from './garden-art.ts';

type Art = Extract<LandscapeDesign, { renderer: 'weather' }>['art'];
const { sin, cos, PI } = Math;
const tau = PI * 2;

// 黑云和红霞都用同一幅笑脸云。保留纸纹和原有的蓝色轮廓。
function cloud(ink: HTMLImageElement, tint: string) {
  const c = layer(744, 240);
  c.drawImage(ink, 0, 0);
  c.globalCompositeOperation = 'multiply';
  const shade = c.createLinearGradient(0, 0, 0, 198);
  shade.addColorStop(0, tint);
  shade.addColorStop(.65, tint);
  shade.addColorStop(1, '#fff');
  c.fillStyle = shade;
  c.fillRect(0, 0, 744, 240);
  c.globalCompositeOperation = 'destination-in';
  const mask = c.createLinearGradient(0, 159, 0, 239);
  mask.addColorStop(0, '#fff');
  mask.addColorStop(1, '#fff0');
  c.fillStyle = mask;
  c.fillRect(0, 0, 744, 240);
  return c.canvas;
}

// 远处的树和近处的花各取一层。枝叶外灰白的地方是印在书上的雨幕，横滑到晴天要让它退干净。
function bank(ink: HTMLImageElement, leaves: boolean) {
  const c = layer(leaves ? 460 : 287, leaves ? 362 : 113);
  c.drawImage(ink, leaves ? -284 : 0, leaves ? -698 : -876);
  const pixels = c.getImageData(0, 0, c.canvas.width, c.canvas.height), data = pixels.data;
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i], g = data[i + 1], b = data[i + 2];
    const x = i / 4 % c.canvas.width, y = Math.floor(i / 4 / c.canvas.width);
    if (!leaves && y >= 48 && x > 110 && x < 210 && y < 80) continue;
    if (leaves) {
      // 左下角紧贴叶片的蓝色是原页的水花，沿叶缘裁去。
      if (x < 150 && y < 196 || b > g + 3 && b > r + 8 || x < 74 && y > 232 + x * .59 ||
          x < 197 && y > 310 + .14 * x) data[i + 3] = 0;
    } else data[i + 3] *= ease(282, 224, x) * ease(112, 100, y);
    if (Math.min(r, g, b) > 127) data[i + 3] *= ease(12, 30, Math.max(r, g, b) - Math.min(r, g, b));
  }
  c.putImageData(pixels, 0, 0);
  if (leaves) {
    c.globalCompositeOperation = 'destination-in';
    const edge = c.createLinearGradient(0, 0, 37, 0);
    edge.addColorStop(0, '#fff0');
    edge.addColorStop(1, '#fff');
    c.fillStyle = edge;
    c.fillRect(0, 0, 460, 362);
  }
  return c.canvas;
}

function flake() {
  const c = layer(60, 60);
  c.translate(30, 30);
  const glow = c.createRadialGradient(0, 0, 5, 0, 0, 29);
  glow.addColorStop(0, '#efffff');
  glow.addColorStop(1, '#51b6e500');
  c.fillStyle = glow;
  c.fillRect(-30, -30, 60, 60);
  c.strokeStyle = '#fff';
  c.lineWidth = 3;
  c.lineCap = 'round';
  const arm = new Path2D('M0 0V-25M-7 -18L0 -12L7 -18');
  for (let j = 0; j < 6; j++) {
    c.stroke(arm);
    c.rotate(PI / 3);
  }
  return c.canvas;
}

function hailstone() {
  const c = layer(36, 36);
  const g = c.createRadialGradient(12, 11, 2, 18, 18, 16);
  g.addColorStop(0, '#fff');
  g.addColorStop(.44, '#dcf8ff');
  g.addColorStop(.8, '#82b9db');
  g.addColorStop(1, '#5785b2');
  c.fillStyle = g;
  c.beginPath();
  c.arc(18, 18, 16, 0, tau);
  c.fill();
  return c.canvas;
}

export function createWeatherPainter(canvas: HTMLCanvasElement, ink: HTMLImageElement, art: Art, offset: number) {
  canvas.width = 1250;
  canvas.height = 1766;
  const c = canvas.getContext('2d')!;
  c.scale(1.25, 1.25);
  const white = cloud(ink, '#fff'), gray = cloud(ink, '#9db7cb'), red = cloud(ink, '#ffaf93');
  const village = bank(ink, false), flowers = bank(ink, true), frost = flake(), ice = hailstone();
  const horizon = offset ? 1028 : 1190;
  const cold = c.createLinearGradient(0, horizon - 380, 0, horizon - 130);
  cold.addColorStop(0, '#edf6ff00');
  cold.addColorStop(1, '#dbeaf7');
  const drift = new Path2D('M0 1161Q150 1103 304 1158C475 1220 550 1090 704 1119L930 1256V1414H0Z');
  const sky = c.createLinearGradient(0, 0, 0, 1190);
  for (const [stop, color] of [[0, '#c1e7fb'], [.3, '#f3fbff'], [.63, '#fffdfa'], [1, '#fff1d7']] as const) sky.addColorStop(stop, color);
  const river = c.createLinearGradient(0, horizon, 0, 1414);
  river.addColorStop(0, '#c2eddc');
  river.addColorStop(.35, '#d3efef');
  river.addColorStop(1, '#79b8dc');
  const sun = c.createRadialGradient(0, 0, 12, 0, 0, 191);
  for (const [stop, color] of [[0, '#fffcd8'], [.28, '#ffe070'], [.30, '#fff3ae'], [.62, '#fff4be99'], [1, '#ffc15300']] as const) sun.addColorStop(stop, color);
  let seed = 365;
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const drops = Array.from({ length: 198 }, () => ({
    x: rand() * 1120 - 40, depth: rand(), phase: rand(), speed: .6 + rand() * .53,
  }));
  // 第二张的画里保留原来的雪人和房子。第一张只借右侧的远景，让出左边两行正文和两条注释。
  const winter = layer(art.width, art.height - 1060);
  winter.drawImage(ink, 0, -1060);
  winter.globalCompositeOperation = 'destination-in';
  const edge = winter.createLinearGradient(0, 205, 0, 438);
  edge.addColorStop(0, '#fff0');
  edge.addColorStop(1, '#fff');
  winter.fillStyle = edge;
  winter.fillRect(0, 0, 746, 788);
  if (!offset) {
    const crop = winter.createLinearGradient(382, 0, 517, 0);
    crop.addColorStop(0, '#fff0');
    crop.addColorStop(1, '#fff');
    winter.fillStyle = crop;
    winter.fillRect(0, 0, 746, 788);
  }
  function weatherSky(t: number, d: number) {
    c.fillStyle = sky;
    c.fillRect(0, 0, 1000, 1414);
    const grayness = ease(.275, .34, d) - ease(.35, .404, d) + ease(.418, .5, d) - .57 * ease(.78, 1, d);
    const sunset = ease(.35, .403, d) - ease(.42, .48, d);
    c.fillStyle = 'rgba(254,156,91,' + .29 * sunset + ')';
    c.fillRect(0, 0, 1000, 1414);
    c.fillStyle = 'rgba(79,123,161,' + (.169 * grayness + .06 * ease(.8, 1, d)) + ')';
    c.fillRect(0, 0, 1000, 1414);
    c.save();
    c.globalAlpha = (offset ? .6 : 1) * (1 - ease(.13, .28, d));
    c.translate(offset ? 61 : 134, (offset ? 49 : 145) - d * 230);
    c.fillStyle = sun;
    c.fillRect(-192, -192, 384, 384);
    c.rotate(.067 * t);
    c.lineWidth = 5;
    c.lineCap = 'round';
    c.strokeStyle = '#ffec9c';
    for (let j = 0; j < 14; j++) {
      c.rotate(tau / 14);
      c.beginPath();
      c.moveTo(0, -70);
      c.lineTo(0, -96 + 6 * sin(t + j));
      c.stroke();
    }
    c.restore();
    const growing = ease(.07, .26, d);
    const left = -158 + 105 * growing + 32 * sin(t * .14);
    const top = (offset ? -101 : -27) - 157 * (1 - growing) + 8 * cos(t * .17);
    for (const [sheet, amount] of [[white, 1], [gray, grayness], [red, sunset]] as const) {
      if (amount <= 0) continue;
      c.globalAlpha = amount * (offset ? .32 : 1);
      c.drawImage(sheet, left, top, 1240, 361);
    }
    // 云里的小点先聚成水珠，珠子变大后从云底落下。
    const forming = ease(.455, .50, d) - ease(.53, .59, d);
    if (forming) {
      for (let i = 0; i < 59; i++) {
        const { x, depth, phase } = drops[i];
        const u = (phase + t * .53) % 1;
        const y = 61 + depth * 86 + u ** 4 * 118;
        c.globalAlpha = forming * clarity(x, y, offset) * sin(PI * u);
        c.fillStyle = '#f9ffff';
        c.strokeStyle = '#64b5da';
        c.lineWidth = 1.7;
        c.beginPath();
        c.ellipse(x, y, 1 + 5 * u, 1 + 9 * u, 0, 0, tau);
        c.fill();
        c.stroke();
      }
    }
    c.globalAlpha = 1;
  }
  let flow = 0, then = 0;
  function water(t: number, d: number, reading: number) {
    // 池子、小溪、江河、大海共用一条水线。流速累积在水纹的位置上，调滑杆时水面不会突然跳开。
    const swell = offset ? reading * ease(.01, .13, d) * (1 - ease(.13, .26, d)) : 0;
    const wind = ease(.52, .66, d);
    const force = Math.max(wind, swell);
    flow += Math.min(Math.max(0, t - then), .1) * (12 + 123 * force);
    then = t;
    const hills = offset ? .9 : .49;
    for (let i = 0; i < 3; i++) {
      c.fillStyle = ['#aac7da61', '#85b8bf70', '#63a28999'][i];
      c.beginPath();
      c.moveTo(-4, horizon + 2);
      for (let x = -4; x <= 1004; x += 6) {
        const z = x * .006 + d * .41 - i * 2;
        c.lineTo(x, horizon - hills * (139 - i * 46 + 38 * sin(z) - 13 * cos(z * 4.1) - 3 * sin(z * 19)));
      }
      c.lineTo(1004, horizon + 2);
      c.fill();
    }
    c.fillStyle = river;
    c.fillRect(0, horizon, 1000, 423);
    c.fillStyle = 'rgba(43,123,185,' + .43 * force + ')';
    c.fillRect(0, horizon, 1000, 423);
    const size = offset ? 144 : 85;
    c.drawImage(village, -18 - 14 * d, horizon - size + 2, size * 2.54, size);
    if (offset) {
      for (let i = 0; i < 12; i++) {
        c.beginPath();
        const y = horizon + 14 + 32 * i;
        for (let x = -4; x <= 1004; x += 6) {
          const a = (x - flow) * .024 - .6 * i;
          c.lineTo(x, y + (1 + force * 17) * (.6 * sin(a) - .3 * cos(2 * a) + .37 * sin(.27 * a + i)));
        }
        c.strokeStyle = '#fff9';
        c.lineWidth = 1 + force * 3;
        c.stroke();
        c.lineTo(1004, 1414);
        c.lineTo(-4, 1414);
        c.fillStyle = 'rgba(41,136,196,' + force * .14 + ')';
        c.fill();
      }
    }
    for (const { x, depth, phase } of drops) {
      const y = horizon + 9 + depth ** 2 * (1414 - horizon);
      const xx = (x + 1040 + flow * (1 + depth)) % 1080 - 40;
      c.globalAlpha = .23 + .2 * cos(t * 2 + x);
      c.strokeStyle = phase < .37 ? '#5d9fbc' : '#fff';
      c.lineWidth = 1 + depth * 2;
      c.beginPath();
      c.moveTo(xx, y);
      c.quadraticCurveTo(xx + 14, y - depth * 4, xx + 73 * depth, y - 1);
      c.stroke();
    }
    c.globalAlpha = 1;
    const x = (offset ? 431 : 546) - 45 * d + (1 + 4 * wind) * sin(t * 1.37);
    c.drawImage(flowers, x + 87 * swell, offset ? 852 : 995, offset ? 760 : 582, offset ? 598 : 458);
  }
  return (time: number, t: number, d: number, manual: boolean) => {
    weatherSky(t, d);
    const snow = ease(.81, .95, d);
    // 续页的第一段从第 22 截开始，手动观察仍按天气变化。
    if (snow < 1) water(t, d, manual ? 0 : ease(21.5, 22, time) - ease(27.6, 28.6, time));
    if (snow) {
      c.globalAlpha = snow;
      c.fillStyle = cold;
      c.fillRect(0, 650, 1000, 767);
      if (offset) c.drawImage(winter.canvas, -25 - 22 * snow, 324, 1065, 1125);
      else {
        c.fillStyle = '#f6fcff';
        c.fill(drift);
        c.drawImage(winter.canvas, 236 - 30 * snow, 501, 808, 853);
      }
      c.globalAlpha = 1;
    }
    const steam = offset && !manual ? 0 : ease(0, .085, d) - ease(.18, .28, d);
    const rain = ease(.49, .568, d) - ease(.686, .748, d);
    const hail = ease(.68, .75, d) - ease(.80, .89, d);
    if (!steam && !rain && !hail && !snow) return;
    for (let i = 0; i < drops.length; i++) {
      const { x, depth, phase, speed } = drops[i];
      const hit = horizon + depth * (1338 - horizon);
      if (steam && i < 24) {
        const u = (phase + t * speed * .16) % 1;
        const xx = (1 - u) ** 4 * x * .44 + 44 + 32 * sin(u * 13 + i);
        const yy = hit - (hit - 90) * u;
        c.globalAlpha = steam * sin(u * PI) * .52;
        c.strokeStyle = '#5cb6d8';
        c.lineWidth = 1 + depth * 4;
        c.beginPath();
        c.moveTo(xx, yy);
        c.bezierCurveTo(xx + 27, yy - 45, xx - 35, yy - 45, xx - 6, yy - 87);
        c.stroke();
      }
      if (rain) {
        const u = (phase + t * speed * 1.21) % 1;
        const y = 105 + (hit - 105) * u;
        const xx = x + .14 * (hit - y) - 90;
        c.globalAlpha = rain * clarity(xx, y, offset) * (.44 + depth * .55);
        c.strokeStyle = '#3388bc';
        c.lineWidth = 1.3 + depth * 3.2;
        c.beginPath();
        c.moveTo(xx, y);
        c.lineTo(xx - 7 * depth, y + 46 * depth);
        c.stroke();
        if (u < .29 && x - 90 < 420) {
          c.strokeStyle = '#fff';
          c.beginPath();
          c.ellipse(x - 90, hit, 74 * u, 17 * u, 0, 0, tau);
          c.stroke();
        }
      }
      if (hail && i < 74) {
        const u = (phase + t * speed * .81) % 1;
        const v = (u - .61) / .39;
        // 落在岸上弹起来，落进水里就消失。
        const shore = x < 175 || x > 680;
        if (!shore && v >= 0) continue;
        const ground = shore ? horizon - depth * 58 : hit;
        const y = v < 0 ? 102 + (ground - 102) * (u / .61) ** 2 : ground - 360 * v * (1 - v);
        const xx = x + (1 - u) * 82;
        const w = 10 + depth * 19;
        c.globalAlpha = hail * clarity(xx, y, offset) * (1 - ease(.9, 1, u));
        c.drawImage(ice, xx - w / 2, y - w / 2, w, w);
      }
      if (snow) {
        const y = (phase + t * speed * (.074 + depth * .07)) % 1 * 1414;
        const xx = x + 51 * cos(t * speed + phase * tau);
        c.globalAlpha = snow * clarity(xx, y, offset) * (.56 + .44 * depth);
        if (i % 6 === 0) {
          const r = 9 + depth * 18;
          c.save();
          c.translate(xx, y);
          c.rotate(t * speed);
          c.drawImage(frost, -r, -r, 2 * r, 2 * r);
          c.restore();
        } else {
          c.fillStyle = '#fff';
          c.beginPath();
          c.arc(xx, y, 1.8 + 4 * depth ** 3, 0, tau);
          c.fill();
        }
      }
    }
    c.globalAlpha = 1;
  };
}

// 近处的雨雪以两侧和河面为主，正文上方只留远处的一层。
function clarity(x: number, y: number, page: number) {
  const side = ease(372, 464, Math.abs(x - 500));
  const top = page ? ease(100, 18, y) : ease(254, 128, y);
  const shore = page ? ease(855, 934, y) : ease(1075, 1137, y) * (1 - ease(1186, 1215, y));
  return .195 + .805 * Math.max(side, top, shore, ease(1280, 1310, y));
}
