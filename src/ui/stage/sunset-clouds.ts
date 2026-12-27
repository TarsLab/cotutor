/**
 * 《火烧云》两张纸共用的云。先画各团云的厚度，再用不同尺度的风场打散边沿并沿斜光着色。
 * 只有姿态换档才重算密度，平常漂动、卷边和消散都在画布上完成，不逐帧回读整页。
 */
import { ease, layer } from './garden-art.ts';
import { dot, mix, seed, type Pen } from './scene-watercolor.ts';

const { sin, cos, PI, round } = Math;
const width = 396, height = 224;
type Form = 'horse' | 'dog' | 'lion' | 'wisp';
type Point = [number, number];

function wind() {
  const dx = new Float32Array(width * height), dy = new Float32Array(dx.length);
  function add(field: Float32Array, step: number, amp: number, key: number) {
    const cols = Math.ceil(width / step) + 1;
    const samples = Float32Array.from({ length:cols * (Math.ceil(height / step) + 1) }, (_, i) => seed(i + key) * 2 - 1);
    for (let y = 0; y < height; y++) {
      const row = Math.floor(y / step), v = ease(0, 1, y / step - row);
      for (let x = 0; x < width; x++) {
        const col = Math.floor(x / step), u = ease(0, 1, x / step - col), i = row * cols + col;
        field[y * width + x] += amp * mix(mix(samples[i], samples[i+1], u), mix(samples[i+cols], samples[i+cols+1], u), v);
      }
    }
  }
  for (let i = 0; i < 5; i++) {
    add(dx, 32 / 2 ** i, 10 * .6 ** i, 4353 * i + 97);
    add(dy, 32 / 2 ** i, 7.8 * .6 ** i, 6577 * i + 201);
  }
  return { dx, dy };
}

// 两张纸看到同一片天空。风场不随页码、像素密度和播放速度改变。
let field: ReturnType<typeof wind> | undefined;
function cloud(form: Form, pose: number) {
  const p = layer(width, height);
  p.translate(width / 2, height / 2);
  const puff = (x: number, y: number, w: number, h: number, key: number) => {
    const alpha = p.globalAlpha;
    for (let j = 0; j < 18; j++) {
      const v = PI * j / 9;
      p.globalAlpha = alpha * (.17 + seed(j + key) * .42);
      dot(p, x + w * .79 * cos(v), y + h * .68 * sin(v), w * (.22 + .28 * seed(key + j + 1)),
        h * (.28 + .22 * seed(j * 9 + key)), '#fff');
    }
    p.globalAlpha = alpha;
    dot(p, x, y, w * .91, h * .86, '#fff');
  };
  const plume = (points: Point[], r: number, key: number) => {
    for (let i = 1; i < points.length; i++) {
      const [a,b] = points[i-1], [x,y] = points[i];
      const n = Math.max(2, Math.ceil(Math.hypot(x-a,y-b) * 1.35 / r));
      for (let j = 0; j <= n; j++) dot(p, mix(a,x,j/n), mix(b,y,j/n), r * (1 + seed(j+key) * .32), r * (1+.25*cos(i+j)), '#fff');
    }
  };
  if (form === 'horse') {
    const legs = ease(0, .77, pose), neck = ease(.48, .99, pose);
    p.globalAlpha = 1 - ease(.9, 1.25, pose);
    plume([[-58,-10],[-88,-20],[-118,7],[-149,2]],10,14);
    p.globalAlpha = 1;
    for (const i of [-1,1]) {
      const s = i * 13;
      plume([[-44+s,10],[-46+s,29],[-52+s-18*legs,44],[-19+s-59*legs,50+21*legs]],7.2,i);
      plume([[44+s,8],[55+s,29],[72+s-30*legs,38],[47+s+18*legs,43+29*legs]],7.5,i+2);
    }
    const up = 17 * neck;
    plume([[51,-6],[66,-37-up],[82,-50-up],[106,-33-up]],11,4);
    puff(0,-3,72,29,12); puff(-50,-5,34,32,17);
    puff(42,-6,31,34,38); puff(58,-28-up*.59,19,24+up*.5,41);
    puff(74,-48-up,21,13,31); puff(97,-36-up,19,10,34);
    dot(p,77,-61-up,6,12,'#fff',.26);
  } else if (form === 'dog') {
    const leap = sin(pose * PI * 2);
    plume([[-43,-6],[-67,-21],[-70,-41]],7,48);
    for (const i of [-1,1]) {
      plume([[-32,7],[-27+i*14,25],[-55+i*28+10*leap,39+i*5*leap]],6.5,43+i);
      plume([[30,8],[45+i*9,29],[47+24*i-10*leap,35+8*i]],6.5,63+i);
    }
    puff(-1,-2,53,24,43); puff(43,-21,21,27,12); puff(60,-19,21,10,41);
    puff(29,-37,12,8,21);
  } else if (form === 'lion') {
    plume([[-47,37],[-76,52],[-88,24],[-76,12]],6,34);
    puff(-35,19,41,32,81); puff(-5,-2,42,45,66);
    for (let i = 0; i < 2; i++) {
      puff(8+29*i,28,13,29,29+i); puff(17+27*i,53,22,7,39+i);
    }
    puff(16,-35,43,42,79); puff(44,-33,25,18,74);
    puff(59,-24,15,10,87); puff(36,-68,11,10,34);
  } else {
    for (let i = 0; i < 12; i++) puff(i * 23 - 132, 12 * sin(i), 35 + 6 * sin(i), 9 + seed(i) * 27, i * 17);
  }
  const {dx,dy} = field ??= wind();
  const source = p.getImageData(0, 0, width, height).data;
  const image = p.createImageData(width, height), data = image.data;
  for (let y = 2; y < height - 2; y++) {
    for (let x = 2; x < width - 2; x++) {
      const n = y * width + x;
      const u = round(x + dx[n] * .81), v = round(y + dy[n] * .84);
      if (u < 2 || u >= width - 2 || v < 2 || v >= height - 2) continue;
      const i = 4 * (v * width + u) + 3;
      const density = (4 * source[i] + source[i-4] + source[i+4] + source[i-4*width] + source[i+4*width]) / 8;
      if (density < 1) continue;
      const light = ease(-.17, 1.23, y / height + dy[n] * .047 + dx[n] * .027 + (density - source[i+4*width]) * .002);
      data[4*n]   = 151 + 119 * light;
      data[4*n+1] = 81 + 137 * light;
      data[4*n+2] = 138 + 38 * light;
      data[4*n+3] = density * (.91 + .021 * dx[n] + .022 * dy[n]);
    }
  }
  p.putImageData(image, 0, 0);
  return p.canvas;
}

// 马从跪着到站起、尾巴隐去；狗在向前跑。只缓存相邻姿势，回滑时可以从任一处接着看。
export function clouds() {
  const cache = new Map<string, HTMLCanvasElement>();
  function stamp(form: Form, key: number) {
    const tag = form + key;
    let image = cache.get(tag);
    if (!image) {
      image = cloud(form, key / 12);
      if (cache.size >= 6) cache.delete(cache.keys().next().value!);
    }
    cache.delete(tag);
    cache.set(tag, image);
    return image;
  }
  return (c: Pen, form: Form, x: number, y: number, size: number, pose: number, strength: number, angle = 0, spread = 1) => {
    if (strength <= .001) return;
    const k = pose * 12, index = Math.floor(k), f = k - index;
    c.save(); c.translate(x, y); c.rotate(angle); c.scale(size * spread, size / spread);
    const alpha = c.globalAlpha * strength;
    for (let j = 0; j < 2; j++) {
      const factor = j ? f : 1-f;
      if (factor < .001) continue;
      const image = stamp(form, index + j);
      c.globalAlpha = alpha * factor * .24;
      c.drawImage(image, -width * .532, -height * .53, width * 1.06, height * 1.07);
      c.globalAlpha = alpha * factor;
      c.drawImage(image, -width / 2, -height / 2);
    }
    c.restore();
  };
}
