/**
 * 《小蝌蚪找妈妈》三张正文的池塘。鲤鱼、乌龟、荷叶和青蛙妈妈来自原页分层图集。
 * 三处都用同一套身体关节。滑杆只管生长，游动相位独立，停读后也能比较前后腿和尾巴。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease } from './garden-art.ts';

type Art = Extract<LandscapeDesign, { renderer: 'pond' }>['art'];
type Pen = CanvasRenderingContext2D;
const { sin, cos, PI } = Math;

function ellipse(c: Pen, x: number, y: number, rx: number, ry: number, color: string, angle = 0) {
  c.beginPath();
  c.ellipse(x, y, rx, ry, angle, 0, 2 * PI);
  c.fillStyle = color;
  c.fill();
}

// 背侧视角。后肢从尾根两侧长出，前肢从头后伸出。尾尖的摆动比尾根慢半拍。
function swimmer(c: Pen, x: number, y: number, size: number, angle: number, t: number, d: number, jump: number) {
  const back = ease(.13, .31, d), front = ease(.39, .54, d);
  const green = ease(.43, .83, d), tail = 1 - .57 * ease(.59, .76, d) - .43 * ease(.89, .99, d);
  const resting = ease(.72, 1, jump);
  const kick = (.46 + .33 * sin(t * 4)) * (1 - green * .57) * (1 - resting) + 2.5 * jump * (1 - jump);
  const outline = '#364635';
  const shade = (r: number, g: number, b: number) =>
    'rgb(' + (r + 18 * green) + ',' + (g + 75 * green) + ',' + (b - 8 * green) + ')';
  c.save();
  c.translate(x, y);
  c.scale(size, size);
  c.rotate(angle + .07 * sin(t * 3.6));
  c.lineCap = c.lineJoin = 'round';
  if (tail > .005) {
    c.save();
    c.translate(-20 - green * 8, 0);
    c.scale(tail, Math.sqrt(tail));
    const flick = 23 * sin(5 * t - 1), bend = 11 * sin(5 * t + .7);
    const wash = c.createLinearGradient(-76, 0, 0, 0);
    wash.addColorStop(0, '#68767072');
    wash.addColorStop(1, shade(45, 51, 53));
    c.fillStyle = wash;
    c.strokeStyle = '#31464188';
    c.lineWidth = 1.3;
    c.beginPath();
    c.moveTo(8, -11);
    c.bezierCurveTo(-29, bend - 7, -35, flick - 18, -77, flick);
    c.bezierCurveTo(-39, flick - 4, -28, bend + 18, 8, 10);
    c.fill();
    c.stroke();
    c.restore();
  }
  const limb = (side: number, ahead: boolean) => {
    const length = ahead ? front : back;
    if (!length) return;
    c.save();
    c.translate(ahead ? 11 : -19 - green * 5, 0);
    c.scale(length, length * side);
    const knee = ahead ? -8 : 12 - kick * 22 + 7 * resting;
    const toe = ahead ? 13 - kick * 7 : -16 - kick * 25 + 10 * resting;
    const h = ahead ? 29 + 4 * kick - 5 * resting : 34 - kick * 8 - 8 * resting;
    c.beginPath();
    c.moveTo(0, 8);
    c.quadraticCurveTo(knee * .75, 14, knee, 23);
    c.quadraticCurveTo(knee - 3, h + 1, toe, h);
    for (const [width, color] of [[ahead ? 8 : 11, outline], [ahead ? 6 : 9, shade(74, 81, 78)]] as const) {
      c.lineWidth = width;
      c.strokeStyle = color;
      c.stroke();
    }
    c.strokeStyle = shade(51, 64, 55);
    c.lineWidth = 2.1;
    for (let i = -1; i <= 1; i++) {
      const tx = toe + (ahead ? 8 : -11) + i * 3, ty = h + 4 - i * 5;
      c.beginPath();
      c.moveTo(toe, h);
      c.lineTo(tx, ty);
      c.stroke();
      ellipse(c, tx, ty, 1.6, 1.6, c.strokeStyle);
    }
    c.restore();
  };
  limb(-1, false);
  limb(-1, true);
  limb(1, false);
  limb(1, true);
  const water = c.createLinearGradient(0, -21, 5, 22);
  water.addColorStop(0, shade(30, 40, 43));
  water.addColorStop(.34, shade(53, 63, 66));
  water.addColorStop(.58, shade(91, 104, 95));
  water.addColorStop(.84, '#e8efd4');
  water.addColorStop(1, '#f8fcdf');
  c.fillStyle = water;
  c.strokeStyle = outline;
  c.lineWidth = 1.1;
  c.beginPath();
  c.moveTo(30, 5);
  c.bezierCurveTo(34, -27, -16, -28, -25 - 9 * green, -4);
  c.bezierCurveTo(-33 - 9 * green, 20, 24, 32, 30, 5);
  c.fill();
  c.stroke();
  for (let i = 0; i < 4; i++) ellipse(c, -18 + 5 * i, -3 - 5 * sin(i), 3.8, 2, '#19332242', -.5);
  const blink = 1 - .85 * ease(.975, 1, cos(t * 1.24));
  for (const side of [-1, 1]) {
    const ey = side * (7 + 2 * green) - 8, r = 5 + green * 2.3;
    if (side < 0 && !green) continue;
    c.save();
    c.translate(side < 0 ? 15 : 20, ey);
    if (side < 0) c.scale(green, green);
    ellipse(c, 0, 0, r + 1.4, r * blink + 1.4, outline);
    ellipse(c, 0, 0, r, r * blink, '#fbf4cc');
    ellipse(c, 1, 0, .72 * r, r * blink * .84, '#231f21');
    ellipse(c, 3, -blink, .32 * r, .32 * r * blink, '#fff');
    c.restore();
  }
  c.beginPath();
  c.moveTo(18, 10);
  c.quadraticCurveTo(27, 16 + green, 30, 5);
  c.strokeStyle = '#573e32';
  c.stroke();
  c.restore();
}

export function createPondPainter(canvas: HTMLCanvasElement, ink: HTMLImageElement, _art: Art, offset: number) {
  canvas.width = 1250;
  canvas.height = 1766;
  const c = canvas.getContext('2d')!;
  c.scale(1.25, 1.25);
  const paper = c.createLinearGradient(0, 0, 0, 1414);
  paper.addColorStop(0, offset ? '#ddf6ec' : '#fffef8');
  paper.addColorStop(.36, offset === 2 ? '#fff' : '#fffef9');
  paper.addColorStop(.67, offset === 2 ? '#fff' : '#fffef9');
  paper.addColorStop(1, offset ? '#eaf8ec' : '#bfeade');
  // 每张都为正文和第一张的注脚留出空位，前两张沿用游向鲤鱼和乌龟的队形。
  const school = [
    [[178, 1136, .81, .25], [263, 1045, .93, .2], [405, 1141, 1.22, -.08]],
    [[519, 175, .65, .63], [544, 249, .78, .36], [573, 336, .96, -.03]],
    [[575, 529, .88, -1], [572, 380, .91, -.9], [595, 245, 1, -.59]],
  ][offset];
  const sprite = (u: number, v: number, w: number, h: number, x: number, y: number, scale: number, angle = 0) => {
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    c.drawImage(ink, u, v, w, h, -w * scale / 2, -h * scale / 2, w * scale, h * scale);
    c.restore();
  };
  return (_time: number, t: number, d: number, _manual: boolean) => {
    c.fillStyle = paper;
    c.fillRect(0, 0, 1000, 1414);
    const sway = sin(t * .73), bob = cos(t * 1.2);
    if (!offset) {
      sprite(0, 0, 743, 424, 483 - 43 * d + sway * 3, 1164, 1.51, sway * .005);
      sprite(0, 625, 188, 208, 721 - d * 59 + sway * 14, 1157 + 8 * bob, 1.23, -.12 + .07 * sway);
      sprite(200, 625, 115, 112, 906 - 47 * d + 11 * bob, 1065 + 7 * sway, 1.19, .11 * bob);
      sprite(336, 625, 123, 104, 889 - 53 * d - 8 * sway, 1253 + 7 * bob, 1.32, .09 * sway);
    } else if (offset === 1) {
      sprite(467, 625, 220, 200, 806 + 18 * d + 9 * sway, 200 + 5 * bob, 1.44, .045 * sway);
      sprite(0, 440, 747, 168, 515 - 24 * d + 4 * sway, 55, 1.49, .041 + .008 * sway);
    } else {
      // 让原图的荷梗止于生字表上方。页宽不动，横向漂移时左右始终接到纸边。
      c.save();
      c.scale(1, .95);
      sprite(760, 0, 747, 606, 513 - 19 * d + sway * 4, 400 + 5 * bob, 1.40, -.027 + .005 * sway);
      c.restore();
    }
    for (const [i, [x, y, size, tilt]] of school.entries()) {
      const jump = offset === 2 ? ease(.78 - i * .009, .893 - i * .009, d) : 0;
      const p = t + i * 2.4, leap = 4 * jump * (1 - jump);
      const dx = offset === 0 ? 77 * d : offset === 1 ? 54 * d : jump * (48 - i * 19);
      const px = x + dx + (11 - 8 * jump) * cos(p * 1.42);
      const py = y + (9 - 6 * jump) * sin(p * 1.8) - 54 * leap - jump * (60 - i * 8);
      if (offset === 2) {
        // 离水时涟漪向外扩，落在叶面时叶片略微下沉，脚收回身边。
        const leafX = x + 48 - i * 19 + 3 * sin(p * .7);
        const leafY = y - 42 + i * 8 + 3 * cos(p) + 7 * ease(.85, 1, jump);
        if (jump > 0 && jump < 1) {
          c.strokeStyle = '#51978e';
          c.globalAlpha = .5 * sin(PI * jump);
          c.lineWidth = 1.6;
          c.beginPath();
          c.ellipse(x, y + 15, 12 + jump * 80, 6 + jump * 19, 0, 0, 2 * PI);
          c.stroke();
          c.globalAlpha = 1;
        }
        sprite(0, 875, 230, 132, leafX, leafY, .93 - i * .07, -.36 + .24 * i + .025 * sin(p));
      }
      ellipse(c, px - 8, py + 24 + leap * 45, size * 35, 10, '#32754a1f', tilt * .42);
      swimmer(c, px, py, size, tilt + .27 * jump, p, d, jump);
    }
    if (!offset) sprite(703, 625, 447, 189, 273 - 65 * d + 8 * sway, 1395 + 6 * bob, 1.54, .016 * sway);
    for (let i = 0; i < 13; i++) {
      const rise = (t * .18 + i * .618) % 1;
      const x = (offset ? 490 + i % 3 * 195 : 195 + i % 4 * 199) + 29 * cos(i) + sin(rise * 9 + i) * 13;
      const y = (offset ? 428 : 1328) - rise * 342, r = 2 + (i * 5 % 7);
      c.globalAlpha = .68 * sin(PI * rise);
      ellipse(c, x, y, r, r, '#bceee860');
      c.lineWidth = 1.15;
      c.strokeStyle = '#4f9c9dbd';
      c.stroke();
      ellipse(c, x + r * .32, y - r * .35, r * .36, r * .24, '#fff', .41);
    }
    c.globalAlpha = 1;
  };
}
