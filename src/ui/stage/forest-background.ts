/**
 * 《狐假虎威》的原页画笔。孩子从老虎看前方的位置绕到百兽一侧，树后才露出跟着狐狸的老虎。
 * 这一页从上到下都在印字。把林间空地放在篇题两旁，树影和落叶沿着页边延伸到林下。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, figure, layer } from './garden-art.ts';

type Art = Extract<LandscapeDesign, { renderer: 'forest' }>['art'];
type Pen = CanvasRenderingContext2D;
const { sin, PI } = Math;

// 近树的枝叶向外掠过，远处林窗在相反方向移动。树干和枝叶在同一张水彩图里。
function grove(ink: HTMLImageElement, art: Art) {
  const clearing = layer(art.width, art.skyBottom), tree = layer(art.width, art.skyBottom);
  clearing.drawImage(ink, 0, 0);
  const ground = clearing.createLinearGradient(0, 359, 0, art.skyBottom);
  ground.addColorStop(0, '#fff');
  ground.addColorStop(.5, '#fff7');
  ground.addColorStop(1, '#fff0');
  clearing.globalCompositeOperation = 'destination-in';
  clearing.fillStyle = ground;
  clearing.fillRect(0, 0, art.width, art.skyBottom);
  // 上角伸出的近枝、树干和下方的草窠在动物前面。原图按 1536 宽印制。
  tree.clip(new Path2D('M1148 0Q1172 59 1241 52L1279 63L1296 90L1315 96L1339 125L1372 139L1390 173L1394 225L1409 312L1381 304L1363 329L1334 328L1305 359L1288 366L1255 366L1196 408L1225 432L1536 451V0Z'));
  tree.drawImage(clearing.canvas, 0, 0);
  tree.globalCompositeOperation = 'destination-in';
  const root = tree.createLinearGradient(1200, 0, 1346, 0);
  root.addColorStop(0, '#fff0');
  root.addColorStop(1, '#fff');
  tree.fillStyle = root;
  tree.fillRect(0, 0, art.width, art.skyBottom);
  const light = clearing.createRadialGradient(780, 256, 89, 780, 256, 330);
  light.addColorStop(0, '#fff9');
  light.addColorStop(1, '#fff');
  clearing.fillStyle = light;
  clearing.fillRect(0, 0, art.width, art.skyBottom);
  // 两边用原画的草木和前景石。页心的林间小路在近处逐渐展开。
  const shade = layer(1200, 1040);
  shade.globalAlpha = .13;
  shade.drawImage(ink, 589, 310, 212, 153, 0, 0, 1200, 1040);
  const edge = layer(440, 477);
  edge.drawImage(ink, 0, 0);
  edge.globalCompositeOperation = 'destination-in';
  const feather = edge.createRadialGradient(0, 419, 96, 0, 419, 409);
  feather.addColorStop(0, '#fff');
  feather.addColorStop(1, '#fff0');
  edge.fillStyle = feather;
  edge.fillRect(0, 0, 440, 477);
  shade.globalAlpha = .54;
  shade.drawImage(edge.canvas, -74, 441, 555, 606);
  shade.scale(-1, 1);
  shade.globalAlpha = .42;
  shade.drawImage(edge.canvas, -1356, 153, 791, 903);
  shade.globalCompositeOperation = 'destination-in';
  const upper = shade.createLinearGradient(0, 0, 0, 189);
  upper.addColorStop(0, '#fff0');
  upper.addColorStop(1, '#fff');
  shade.fillStyle = upper;
  shade.fillRect(-1200, 0, 1200, 1040);
  return { clearing: clearing.canvas, tree: tree.canvas, shade: shade.canvas };
}

// 大尾巴从尾根摆动，四只脚始终留在地上。尾根多留一小块毛，转到两端也不会露缝。
function foxTail(fox: HTMLCanvasElement) {
  const tail = layer(fox.width, fox.height);
  const edge = new Path2D('M0 0H265V186L224 213Q204 228 184 265L138 289H0Z');
  tail.clip(edge);
  tail.drawImage(fox, 0, 0);
  const body = fox.getContext('2d')!;
  body.globalCompositeOperation = 'destination-out';
  body.translate(-11, -3);
  body.fill(edge);
  return tail.canvas;
}

function animal(c: Pen, image: HTMLCanvasElement, x: number, y: number, w: number, t: number, tail?: HTMLCanvasElement) {
  const scale = w / image.width;
  c.save();
  c.translate(x, y);
  c.save();
  c.scale(w, .085 * w);
  const shadow = c.createRadialGradient(-.09, 0, 0, -.09, 0, .53);
  shadow.addColorStop(0, '#7f471764');
  shadow.addColorStop(1, '#7f471700');
  c.fillStyle = shadow;
  c.fillRect(-.65, -.55, 1.2, 1.15);
  c.restore();
  c.scale(-scale, scale * (1 + .007 * sin(t * (tail ? 2.5 : 1.55))));
  c.translate(-image.width / 2, -image.height);
  if (tail) {
    c.save();
    c.translate(184, 246);
    c.rotate(.12 * sin(t * 1.68) + .021 * sin(t * 4.1));
    c.drawImage(tail, -184, -246);
    c.restore();
  }
  c.drawImage(image, 0, 0);
  c.restore();
}

function leaves(c: Pen, maple: Path2D, t: number, z: number) {
  for (let i = 0; i < 32; i++) {
    const depth = .52 + .48 * sin(1.27 * i) ** 2;
    const phase = (i * .371 + .043 * depth * t) % 1;
    const x = (i * 523 + z * 191 * depth + 50 * sin(12 * phase + i)) % 1130 - 65;
    const y = phase * 1470 - 27;
    const edge = ease(312, 465, Math.abs(x - 500));
    c.save();
    c.translate(x, y);
    c.rotate(.82 * sin(t * depth + i) + 2 * phase);
    c.scale(depth * (.51 + .71 * sin(i * 5 + phase * 11)), depth);
    c.fillStyle = ['#b6a737', '#df6e28', '#dfaa34', '#84a24d'][i % 4];
    c.globalAlpha = .15 + .59 * Math.max(edge, 1 - ease(199, 306, y));
    c.fill(maple);
    c.restore();
  }
}

export function createForestPainter(canvas: HTMLCanvasElement, ink: HTMLImageElement, art: Art) {
  if (ink.naturalWidth !== art.width || ink.naturalHeight !== art.height) throw new Error('ink');
  const fox = figure(ink, 0, art.skyBottom, art.splitX);
  const tiger = figure(ink, art.splitX, art.skyBottom, art.width);
  const tail = foxTail(fox), { clearing, tree, shade } = grove(ink, art);
  const maple = new Path2D('M-1 12L-2 6L-11 6L-8 2L-14-4L-6-3L-7-10L-3-7L1-16L4-7L9-10L7-2L15-4L10 2L13 5L1 6L0 12Z');
  canvas.width = 1250;
  canvas.height = 1766;
  const c = canvas.getContext('2d')!;
  c.scale(canvas.width / 1000, canvas.height / 1413);
  return (_time: number, t: number, z: number) => {
    c.fillStyle = '#fff9e8';
    c.fillRect(0, 0, 1000, 1413);
    c.drawImage(shade, -187 + z * 169, 374);
    c.drawImage(clearing, -28 - z * 108, 0, 1192, 368);
    // 望向前方时近树挡住老虎。再往旁边挪，老虎从树干后露出来，狐狸仍走在前面。
    animal(c, tiger, 1160 - z * 368, 288, 441 - z * 86, t);
    animal(c, fox, 261 - z * 89, 280 + z * 9, 185 - z * 22, t, tail);
    c.drawImage(tree, -738 + 411 * z, -173, 1759, 539);
    leaves(c, maple, t, z);
    c.fillStyle = '#fff7b1';
    for (let i = 0; i < 42; i++) {
      const x = (i * 317 + z * 30) % 1000;
      const y = (i * 117 + 15 * sin(t * .36 + i)) % 290;
      c.globalAlpha = .6 * sin(t + i) ** 2;
      c.beginPath();
      c.arc(x, y, 1 + (i % 4) * .55, 0, 2 * PI);
      c.fill();
    }
    c.globalAlpha = 1;
  };
}
