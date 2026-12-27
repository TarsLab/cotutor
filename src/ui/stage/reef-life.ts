/**
 * 西沙水下近景。珊瑚和鳞片只在建景时着色，游动时尾柄、胸鳍和背鳍分开摆。
 * 鱼的形态跟随第 71 页描写。虾、海参贴着礁面活动，留出鱼群能穿过的空隙。
 */
import { layer } from './garden-art.ts';
import { dot, seed, shape, stroke, wash, type Pen } from './scene-watercolor.ts';

const { sin, cos, PI } = Math;

export function coral(type: number) {
  const p = layer(336, 276);
  p.translate(168, 268); p.lineCap = 'round'; p.lineJoin = 'round';
  const [shadow, skin, tip] = [
    ['#923542', '#f57046', '#ffd6a0'], ['#824175', '#dd79b5', '#ffdfc2'],
    ['#ab5827', '#ffb946', '#fff4bf'], ['#484c98', '#9583dc', '#dbbbff'],
  ][type];
  function twig(x: number, y: number, k: number, len: number, width: number, order: number, n: number) {
    const bent = k + .45 * (seed(n) - .5);
    const endX = x + len * sin(bent), endY = y - len * cos(bent);
    const midX = x + len * .61 * sin(k), midY = y - len * .56 * cos(k);
    const path = new Path2D();
    path.moveTo(x, y); path.quadraticCurveTo(midX, midY, endX, endY);
    stroke(p, path, shadow, width + 1.5);
    stroke(p, path, skin, width);
    p.save(); p.translate(-width * .17, -1.4); stroke(p, path, tip + '94', width * .31); p.restore();
    for (let j = 0; j < 5; j++) {
      const f = seed(n * 44 + j), v = (seed(n + j) - .5) * width;
      dot(p, x + f * (endX - x) + v, y + f * (endY - y), 1.15, 1.45, j % 2 ? shadow + '75' : tip + 'ce', k);
    }
    if (order === 0) { dot(p, endX, endY, width * .68, width * .87, tip, k); return }
    const spread = type % 2 ? .65 : .45;
    for (let j = -1; j <= 1; j++) {
      const q = 3 * n + j + 13;
      if (j === 0 && seed(q) < .5) continue;
      const next = .76 * bent + spread * j + (seed(q) * .37 - .175);
      twig(endX, endY, next, len * (.55 + .29 * seed(17 + q)), width * .71, order - 1, q);
    }
  }
  if (type % 2 === 0) {
    for (let j = 0; j < 5; j++) {
      const a = (j - 2) * .541;
      twig((j - 2) * 12, 0, a, 59 + seed(j + 23) * 20, 17, 4, 20 + j + 19 * type);
    }
  } else {
    for (let j = 0; j < 8; j++) {
      const x = 201 * seed(j + 41) - 100, y = -40 - seed(j) * 135;
      stroke(p, 'M0 6Q' + x + ' -40 ' + x + ' ' + y, shadow, 13);
      for (let h = 0; h < 26; h++) {
        const phase = h * 2.396, k = 62 * (1 - h / 45);
        p.save(); p.translate(x, y); p.rotate(phase);
        p.scale(.45 + seed(j + h) * .27, k / 54);
        shape(p, 'M0 3Q-28 -26 -17 -32Q-24 -49 -8 -49Q-9 -65 2 -57Q12 -60 16 -45Q31 -38 17 -24L0 2Z',
          wash(p, -53, 1, tip, skin, shadow), skin, 1.3);
        stroke(p, 'M0 -3L-5 -41M1 -12L11 -31', tip + '83', 1.3);
        p.restore();
      }
      dot(p, x, y, 9, 8, tip);
    }
  }
  return p.canvas;
}

export function fish(kind: number) {
  const round = kind === 3, fan = kind === 2;
  const c = layer(146, 145); c.translate(67, 74); c.lineCap = c.lineJoin = 'round';
  const [light, side, dark] = [
    ['#fff8cc', '#ffaf37', '#ad461d'], ['#f9e0ce', '#eb6b4f', '#9a3344'],
    ['#fcebd5', '#cc714c', '#813235'], ['#fff3ac', '#a9a950', '#406245'],
    ['#f5fbff', '#72d0ed', '#1a5b9a'], ['#fdffcc', '#ffdb47', '#d08814'],
  ][kind];
  const contour = new Path2D(round ? 'M-52 0Q-44 -43 -3 -47Q33 -52 48 -23L62 0Q54 40 12 47Q-44 50 -52 0Z' :
    'M-53 -4Q-29 -36 7 -34C27 -35 44 -20 55 -6L64 -1L55 3Q42 24 16 29C-18 36 -34 11 -53 6Z');
  if (round) {
    for (let j = 0; j < 23; j++) {
      const a = j * 2 * PI / 23;
      if (cos(a) > .74) continue;
      c.save(); c.rotate(a);
      shape(c, 'M42 -6L57 0L42 6', light, dark, 1.05); c.restore();
    }
  } else {
    const spines = kind === 1;
    const h = spines ? 61 : fan ? 67 : 46;
    for (let j = 0; j < 10; j++) {
      const x = j * 5 - 31;
      shape(c, 'M' + x + ' -21L' + (x - 14) + ' ' + (-h + 7 * sin(j * .46)) + 'L' + (x + 13) + ' -24Z',
        spines ? '#ef3736' : side, spines ? '#aa2433' : dark, 1.1);
    }
    shape(c, 'M-32 12Q-29 31 -46 42Q-12 40 4 22Z', side, dark);
  }
  shape(c, contour, wash(c, -42, 43, dark, side, light, '#fff4c1'), dark, 1.7);
  c.save(); c.clip(contour);
  for (let j = 0; j < 162; j++) {
    const x = seed(j + 23) * 98 - 50, y = seed(241 + j) * 86 - 42;
    dot(c, x, y, 1.9, 2.9, j % 2 ? '#fff9ca60' : '#553b3d35');
  }
  if (kind === 0 || fan || kind === 4) {
    const count = fan ? 9 : 3;
    for (let j = 0; j < count; j++) {
      const x = -38 + (fan ? 10 : 29) * j;
      c.save(); c.translate(x, 0);
      stroke(c, 'M-4 -43Q13 -12 0 38', fan ? '#793127' : '#174164', fan ? 6 : 18);
      stroke(c, 'M-3 -43Q15 -12 1 38', '#fffbdf', fan ? 2 : 10); c.restore();
    }
  }
  if (round) for (let j = 0; j < 23; j++)dot(c, seed(j) * 67 - 33, seed(j + 50) * 47 - 31, 2, 3, dark);
  c.restore();
  stroke(c, 'M26 -17Q18 -3 27 15', dark + 'a6', 1.35);
  stroke(c, 'M47 5L57 3', dark, 1.4);
  const eye = round ? 12 : 6.3;
  dot(c, 37, -9, eye + 2, eye + 2, '#fff9d4'); dot(c, 37, -9, eye, eye, '#183540');
  dot(c, 38, -12, eye * .36, eye * .31, '#fff');
  return (p: Pen, phase: number) => {
    const flick = sin(phase), lift = cos(phase);
    p.save(); p.translate(-48, 1); p.rotate(.12 * lift);
    p.scale(.76 + .26 * flick, 1);
    shape(p, 'M6 -2Q-18 -14 -36 -29L-32 -6L-37 24Q-28 25 6 2Z', side, dark, 1.4);
    for (let j = -2; j < 3; j++)stroke(p, 'M0 0L-32 ' + (11 * j), light + '8c', 1);
    p.restore();
    p.drawImage(c.canvas, -67, -74);
    p.save(); p.translate(19, 5); p.rotate(-.35 + .21 * lift);
    if (fan) {
      for (let j = 0; j < 8; j++) {
        p.save(); p.rotate(j * .126);
        shape(p, 'M0 0Q-21 -12 -68 25L-63 32Q-19 27 0 0Z', j % 2 ? side + 'dc' : '#f3ddbaec', dark, 1.24); p.restore();
      }
    } else shape(p, 'M0 0Q-8 -18 -38 6Q-10 18 0 0Z', side + 'ad', dark + '97');
    p.restore();
  };
}

export function crawl(c: Pen, t: number) {
  c.save(); c.translate(21 * sin(t * .26), 0); c.scale(.95 + .06 * sin(t), 1);
  dot(c, 0, 4, 64, 9, '#143e4c7d');
  for (let k = 0; k < 17; k++) {
    const x = k * 6 - 56, y = -7 - 5 * sin(PI * k / 17) + 1.2 * cos(k * .7 + t);
    dot(c, x, y, 14, 10, '#4b3e43');
    shape(c, 'M' + (x - 4) + ' ' + (y - 7) + 'l3 -10l4 9Z', '#564b45');
    dot(c, x - 1, y - 7, 2, 2, '#a8997e');
  }
  c.restore();
}

export function lobster(c: Pen, t: number) {
  for (let k = 0; k < 2; k++) {
    const y = k ? 1 : -1;
    c.save(); c.scale(1, y);
    for (let j = 0; j < 5; j++) {
      const x = j * 8 - 12;
      c.save(); c.translate(x, 6); c.rotate(.14 * sin(t * 3 + j));
      stroke(c, 'M0 0L22 9L15 31L26 36', '#a53221', 4);
      stroke(c, 'M0 -1L22 8L15 30L26 35', '#ffbe79', 1.6);
      c.restore();
    }
    const antenna = 'M22 5Q77 9 132 ' + (77 + 14 * sin(t * 1.78));
    stroke(c, antenna, '#873426', 3); stroke(c, antenna, '#ffb487', 1.45);
    dot(c, -65, 11, 23, 9, '#bd4527', -.45);
    dot(c, 25, 13, 4.4, 4.4, '#14323f');
    c.restore();
  }
  for (let j = 0; j < 7; j++) {
    const x = -49 + j * 8;
    dot(c, x, 0, 9, 9 + j, wash(c, -18, 14, '#ffce79', '#db5530', '#872725'), .02);
  }
  shape(c, 'M-6 -17L17 -14L37 -1L16 14L-6 17Z', wash(c, -17, 16, '#f99c59', '#d74624', '#a43421'), '#6c392b', 1.8);
  for (let j = 0; j < 17; j++)dot(c, seed(j + 80) * 26, 21 * seed(j + 32) - 11, 1.47, 1.47, '#ffe29c');
}
