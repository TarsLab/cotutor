/**
 * 《海底世界》的动物。背上的光点和鳍随鱼身走，海参贴地，乌贼的喷水方向与后退方向相反。
 * 轮船、快鱼和乌贼的位置用句内进度，鳍、触腕和余波用环境时钟。
 */
import { ease, layer } from './garden-art.ts';
import { dot, ring, seed, shape, stroke, wash, type Pen } from './scene-watercolor.ts';
import { crawl } from './reef-life.ts';

const { sin, cos } = Math;

export function lantern() {
  const p = layer(84, 84);
  const glow = p.createRadialGradient(42, 42, 0, 42, 42, 41);
  glow.addColorStop(0, '#faffde');
  glow.addColorStop(.085, '#a9fafe');
  glow.addColorStop(.35, '#3ce9fb55');
  glow.addColorStop(1, '#41e5fe00');
  p.fillStyle = glow; p.fillRect(0, 0, 84, 84);
  return p.canvas;
}

// 深水鱼有一排发光点。滑入暗处才看得到，背部轮廓还可追踪。
export function swimmer(c: Pen, t: number, lamp?: HTMLCanvasElement) {
  const edge = lamp ? '#75cadd' : '#267c94', belly = lamp ? '#176484' : '#e3fcf3';
  const beat = sin(t * 4.6);
  c.save();
  c.translate(-35, 0); c.rotate(.24 * beat); c.scale(.91 + .12 * cos(t * 4.6), 1);
  shape(c, 'M3 3Q-7 3 -21 15Q-15 0 -23 -14Q-6 -3 3 -3Z', lamp ? '#155776' : '#51a5af', edge, .8);
  c.restore();
  shape(c, 'M-26 -8Q-15 -13 -14 -21Q1 -22 17 -9L-14 -4Z', lamp ? '#215478' : '#368fa5', edge, .7);
  shape(c, 'M-39 -2C-19 -7 -13 -19 21 -12Q34 -9 42 0Q24 19 -9 10Q-27 4 -39 2Z',
    wash(c, -14, 15, lamp ? '#0f557d' : '#19688c', lamp ? '#042946' : '#7bc6cf', belly), edge, .9);
  stroke(c, 'M21 -10Q14 -3 21 9M41 0L34 1', edge, .8);
  dot(c, 29, -3, 3, 3, lamp ? '#85ecf5' : '#ffd077'); dot(c, 30, -3, 1.83, 1.83, '#0b2b38');
  c.save(); c.rotate(.23 * beat);
  shape(c, 'M10 1Q-2 -2 -12 14Q8 13 10 1Z', lamp ? '#408fb4' : '#498590', edge, .61); c.restore();
  if (!lamp) return;
  for (let j = 0; j < 8; j++) {
    const x = -29 + j * 7, y = 2 + 8 * sin(j * .36);
    const light = 6 + 3 * sin(t * 1.82 + j * .48);
    c.drawImage(lamp, x - light, y - light, 2 * light, 2 * light);
    dot(c, x, y, 1.26, 1.45, '#eeffce');
  }
}

function squid(c: Pen, t: number, phase: number) {
  const push = ease(.28, .49, phase) * (1 - ease(.63, .89, phase));
  const back = ease(.46, .83, phase);
  c.translate(730 - 391 * back, 1293 + 14 * back);
  c.scale(.88, .88);
  c.rotate(.048);
  if (push) {
    c.save();
    c.globalAlpha *= push;
    const reach = 203 + 167 * back;
    c.scale(reach / 245, 1);
    shape(c, 'M30 15Q116 10 247 2Q174 27 239 52Q131 28 30 19Z', '#c9f7f6a1');
    for (let j = 0; j < 54; j++) {
      const q = (seed(j) + t * .86) % 1;
      dot(c, 36 + 228 * q, 17 + q * (42 * seed(j+52) - 15), 1 + 9 * seed(j+35), .8 + 1.1 * seed(j), '#f9fff8cc');
    }
    c.restore();
  }
  c.save(); c.scale(1 + .05 * push, 1 - .16 * push);
  shape(c, 'M-30 5Q-51 -46 -89 -31L-101 -1L-84 33Q-37 36 -30 5Z', '#ac688d', '#7c5880');
  shape(c, 'M-102 -2Q-50 -31 6 -21L11 19Q-55 29 -102 -2Z',
    wash(c, -21, 23, '#bf7896', '#f8c0ae', '#fff5d9'), '#814968');
  for (let j = 0; j < 45; j++) dot(c, -73 + seed(j) * 72, -10 + 20 * seed(j + 96), 1.32, .92, '#bb688c8c');
  c.restore();
  shape(c, 'M-3 8L43 14L41 21L-2 18Z', '#eca887', '#984e63');
  for (let i = 0; i < 7; i++) {
    const y = -8 + i * 3, tip = (i - 3) * 8 + sin(t * 3.6 + i) * (11 - push * 7);
    c.beginPath(); c.moveTo(22, y);
    c.bezierCurveTo(59, y * 2, 68, tip + 12 * cos(i + t * 3), 96 + i % 2 * 23, tip - 3);
    c.strokeStyle = i % 2 ? '#b86076' : '#eeac96'; c.lineWidth = 4.3; c.stroke();
  }
  dot(c, 17, -2, 19, 15, '#de9097'); dot(c, 22, -5, 8, 8, '#fff4cc');
  dot(c, 25, -5, 5, 6, '#18293e'); dot(c, 26, -7, 2, 2, '#fff');
}

export function travel(c: Pen, action: number, phase: number, t: number, bottom: number) {
  c.save();
  // 左下方注脚到 1277。海参和船在右侧活动，乌贼退到注脚下面。
  c.translate(0, bottom - 1342);
  if (action === 0) {
    c.translate(585 + phase * 21, 1316);
    dot(c, 0, 8, 218, 16, '#82624857');
    c.scale(1.56 + .12 * sin(t * 2.8), 1.61 - .14 * sin(t * 2.8));
    crawl(c, t);
  } else if (action === 1) {
    const rush = ease(.51, .871, phase);
    c.translate(152 + 205 * phase + 582 * rush, 1307 - 9 * sin(phase * 4));
    c.scale(2.28, 1.25);
    for (let j = 0; j < 7; j++) {
      const y = j * 6 - 16;
      const x = -54 - seed(j) * 48;
      stroke(c, 'M' + x + ' ' + y + 'h-' + (12 + 74 * rush), '#cff9f4ad', .88);
    }
    swimmer(c, t * 3.84);
  } else if (action === 2) {
    squid(c, t, phase);
  } else {
    c.translate(596 + phase * 286, 1274 + 3 * sin(2 * t));
    shape(c, 'M-159 -31H177Q143 25 66 30H-112Z', wash(c, -31, 33, '#44617b', '#a2483d', '#5f3636'));
    stroke(c, 'M-155 -20H168', '#f9c471', 4);
    for (let i = 0; i < 11; i++) {
      c.save(); c.translate(-88 + 15 * i, 31 + i % 2 * 4);
      c.rotate(.4 * sin(i)); c.scale(.81 + seed(i) * .49, .91);
      shape(c, 'M0 -4Q-26 14 -2 23Q23 19 0 -4Z', '#dbac68', '#7e5737');
      stroke(c, 'M0 2V22M-1 3L-7 17M1 2L6 18', '#fff8ae', 1.55);
      c.restore();
    }
    ring(c, -126, 42, 82, 15, t * .72, '#fdffed');
  }
  c.restore();
}
