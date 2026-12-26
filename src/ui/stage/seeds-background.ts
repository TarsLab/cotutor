/**
 * 《植物妈妈有办法》的原页画笔。图集上排左右两半是两张插图，空白处分放可动的种子、
 * 兔和鸟，下沿补画石榴。随读时四小节各走一次，手动观察时把同页两种旅行放在一起比。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease } from './garden-art.ts';

type Art = Extract<LandscapeDesign, { renderer: 'seeds' }>['art'];
type Pen = CanvasRenderingContext2D;
const { sin, cos, PI } = Math;

function oval(c: Pen, color: string, x: number, y: number, rx: number, ry: number, angle = 0) {
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(x, y, rx, ry, angle, 0, 2 * PI);
  c.fill();
}

// 只用两片刚张开的叶子表示落地后的变化，拖回去能再看种子是从哪儿来的。
function sprout(c: Pen, x: number, y: number, growth: number) {
  if (!growth) return;
  c.save();
  c.translate(x, y);
  c.scale(growth, growth);
  oval(c, '#65823b3d', -2, 1, 14, 3);
  c.lineWidth = 2;
  c.strokeStyle = '#7a933f';
  c.beginPath();
  c.moveTo(0, 0);
  c.quadraticCurveTo(-5, -13, 0, -23);
  c.stroke();
  oval(c, '#789739', -10, -20, 12, 4.4, .5);
  oval(c, '#98b739', 7, -26, 11, 4.2, -.78);
  oval(c, '#b7c651', 9, -30, 8, 1.5, -.72);
  c.restore();
}

export function createSeedsPainter(canvas: HTMLCanvasElement, ink: HTMLImageElement, art: Art, offset: number) {
  canvas.width = 1250;
  canvas.height = 1766;
  const c = canvas.getContext('2d')!;
  // 直接用原画坐标。最下面约 52 像素在课本的裁底区，落地和蹦跳均在裁线以上。
  c.scale(1250 / 745, 1250 / 745);
  const paper = c.createLinearGradient(0, 0, 0, 1053);
  paper.addColorStop(0, '#f1fafb');
  paper.addColorStop(.4, '#fffef7');
  paper.addColorStop(.8, '#fffcf2');
  paper.addColorStop(1, '#e5f2ca');
  const sunshine = c.createRadialGradient(650, 126, 0, 650, 126, 410);
  sunshine.addColorStop(0, '#ffdc79b5');
  sunshine.addColorStop(1, '#ffeb9600');
  const ground = c.createLinearGradient(0, 878, 0, 1048);
  ground.addColorStop(0, '#ebedb4');
  ground.addColorStop(1, '#acd689');

  // 每片只定义一次取样框，支点放在翅根、豆柄、冠毛末端等连接处。
  function piece(sx: number, sy: number, w: number, h: number, ox: number, oy: number) {
    return (x: number, y: number, scale = 1, angle = 0, syScale = scale) => {
      c.save();
      c.translate(x, y);
      c.rotate(angle);
      c.scale(scale, syScale);
      c.drawImage(ink, sx, sy, w, h, -ox, -oy, w, h);
      c.restore();
    };
  }
  const breeze = piece(0, 0, 202, 385, 0, 332);
  const flower = piece(0, 386, 249, 372, 0, 364);
  const fluff = piece(328, 11, 94, 64, 4, 28);
  const burr = piece(299, 442, 46, 41, 23, 21);
  const rabbit = piece(296, 516, 238, 151, 122, 143);
  const bush = piece(0, 704, 265, 312, 0, 300);
  const sun = piece(1245, 2, 245, 257, 145, 130);
  const fruit = piece(760, 1054, 268, 225, 110, 154);
  const bird = piece(1165, 286, 90, 99, 72, 18);
  const wing = piece(760, 291, 61, 57, 54, 48);
  const companion = piece(1291, 414, 108, 86, 48, 44);
  const pod = piece(745, 540, 103, 73, 99, 8);
  const leaves = piece(944, 500, 546, 544, 546, 544);
  const curl = piece(1403, 487, 80, 13, 87, 557);

  function hill(d: number, t: number) {
    c.fillStyle = ground;
    c.beginPath();
    c.moveTo(0, 894);
    c.bezierCurveTo(240, 873 + d * 18, 428, 1009, 745, 901 - d * 24);
    c.lineTo(745, 1054);
    c.lineTo(0, 1054);
    c.fill();
    for (let j = 0; j < 100; j++) {
      const x = (j * 57 + 745 - d * 26) % 745, y = 966 + 25 * sin(j * 19);
      const sway = .2 * sin(t * 2.1 - x * .02);
      oval(c, '#7390393c', x, y, .95, 2 + 3 * (j % 3), .5 + sway);
      oval(c, '#9da63149', x - 4, y, .85, 2 + 2 * (j % 4), -.6 + sway);
    }
  }

  function windAndFur(flight: number, walk: number, t: number) {
    hill(walk, t);
    breeze(-6 + 2 * sin(t * 1.5), 336 + sin(t) * 5, 1, .015 * sin(t));
    const sway = .022 * sin(1.6 * t) + .044 * sin(PI * flight);
    flower(0, 749, 1, sway);
    // 簇生在花托上的伞从外缘依次脱离。近的掠过题名下方，远的从字后飘过。
    for (let i = 0; i < 8; i++) {
      const a = -1.78 + .276 * i;
      const q = ease(i * .028, .74 + i * .033, flight);
      const arc = sin(PI * q);
      const x = 122 + 262 * sway + cos(a) * 35;
      const y = 489 + 116 * sway + sin(a) * 35;
      const drift = ease(.17, .77, q);
      const u = x + (679 - x + 27 * sin(i * 2.2)) * drift + 35 * arc * cos(t + i);
      const v = y + (177 - y) * ease(0, .26, q) + (732 - 80 * i) * ease(.65, 1, q)
        + arc * (i < 3 ? 5 : 22 * i) * sin(t * .74 + 1.42 * i + 3 * q) + 7 * q * sin(i + t);
      const behind = ease(158, 248, u) * (1 - ease(607, 677, u));
      const gap = i < 3 ? behind * ease(154, 172, v) * (1 - ease(184, 202, v)) : 0;
      const angle = a + (-1.59 + .48 * sin(t + 1.54 * i) - a) * ease(0, .5, q);
      const scale = .83 + arc * (.36 - i * .075) - (.24 + .21 * cos(2.4 * i)) * q;
      c.globalAlpha = 1 - .86 * behind + .67 * gap;
      fluff(u, v, scale * (1 - gap * .31), angle + (-.57 - angle) * gap);
    }
    c.globalAlpha = 1;
    sprout(c, 679, 916, ease(.92, 1, flight));
    // 兔背同一处接住刺果，再随兔起落。靠近右边时兔子从草丛后跃到前景。
    const q = ease(.03, .99, walk), hop = Math.abs(sin(4 * PI * q));
    const x = 390 + 252 * q, y = 995 - 10 * hop - 5 * q;
    const k = .55 + .15 * ease(.66, 1, q);
    oval(c, '#51603232', x, y + hop * 13 - 4, 86 * k, 7 * k);
    // 旁枝伸到兔尾的高度，避开左下方印着的作者小注。
    const spring = 3 * sin(t * 1.3) + 7 * sin(PI * ease(.09, .21, walk));
    c.strokeStyle = '#947136';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(181, 964);
    c.bezierCurveTo(212, 877, 292, 945, 350, 936 + spring);
    c.stroke();
    oval(c, '#94a03c', 247, 912, 20, 8, .43);
    oval(c, '#b5ba58', 277, 933, 17, 5, -.43);
    burr(312, 933 + spring, .48, .67);
    const attach = ease(.07, .19, walk);
    bush(-7 * walk, 1005, 1.01, .016 * sin(t * 1.2) - .04 * walk);
    rabbit(x, y, k, -.067 * sin(8 * PI * q));
    const release = ease(.82, .98, walk);
    burr(352 + (x - 374) * attach - 47 * release, 937 + spring + (y - 84 * k - 937 - spring) * attach + 46 * release,
      .65 - .07 * attach, -.4 - q + release * 3.4);
    sprout(c, 572, 974, ease(.91, 1, walk));
  }

  function sunAndBirds(carry: number, jump: number, t: number) {
    hill(jump, t);
    c.fillStyle = sunshine;
    c.globalAlpha = .64 + .23 * cos(t * 1.2);
    c.fillRect(0, 0, 745, 580);
    c.globalAlpha = 1;
    c.globalCompositeOperation = 'multiply';
    sun(648, 126, .99, .062 * sin(t));
    c.globalCompositeOperation = 'source-over';
    fruit(634, 355 + sin(t) * 2, .85, .037 * cos(t * 1.3));
    companion(491 + 14 * sin(2.6 * carry), 511 - 46 * carry + 9 * sin(t * 2.2), .77, .12 * sin(t * 2));
    const feed = ease(0, .2, carry), fly = ease(.24, .85, carry);
    const x = 515 + 75 * feed + 90 * fly;
    const y = 334 + 21 * feed + 138 * fly + 27 * sin(PI * fly) + 5 * sin(t * 2) * (1 - feed + fly);
    const flap = .48 * sin(t * 10);
    bird(x, y, 1.04 + fly * .17, .1 * sin(t * 2));
    wing(x - 28, y + 29, 1.07 + fly * .17, flap, 1.22 + flap);
    if (carry < .34) {
      const eat = ease(.2, .34, carry);
      oval(c, '#be291b', 590 - 19 * eat, 355 + 31 * eat, 7 * (1 - eat), 8 * (1 - eat));
    }
    // 豆柄留在藤上，两瓣向不同方向卷起；三粒豌豆各自作抛物运动，再弹跳一次。
    const split = ease(.01, .29, jump);
    const sway = .012 * sin(t * 2);
    const y0 = 737 - 174 * sway, x0 = 584 + 270 * sway;
    leaves(762, 1007, 1, sway);
    curl(762, 1007, 1, sway);
    c.strokeStyle = '#93944a';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(480 + 150 * sway, 855 - 282 * sway);
    c.quadraticCurveTo(507, 857, 534 + 135 * sway, 874 - 228 * sway);
    c.stroke();
    pod(x0, y0, 1, .68 * split);
    pod(x0, y0, 1, -.48 * split);
    if (carry > .7) {
      const f = ease(.7, .96, carry);
      const sx = 625 - 198 * f, sy = 515 + 411 * f * f;
      oval(c, '#f9edbe', sx, sy, 7, 9, 6 * f);
      oval(c, '#9b5937', sx, sy, 5, 7, 6 * f);
      sprout(c, 427, 930, ease(.92, 1, carry));
    }
    for (let i = 0; i < 3; i++) {
      const p = Math.max(0, (jump - .12 - .038 * i) / (.88 - .038 * i));
      const f = Math.min(1, p / .73), b = Math.max(0, (p - .73) / .27);
      const px = x0 - 84 + i * 26 - (310 - 68 * i + 270 * sway) * f - (45 - i * 4) * b;
      const py = y0 + 47 - i * 15 + (133 + i * 21 + 174 * sway) * f - (114 + i * 31) * 4 * f * (1 - f) - 120 * b * (1 - b);
      c.globalAlpha = split * (1 - .74 * (1 - ease(412, 467, px)) * (1 - ease(848, 888, py)));
      oval(c, '#a9782e', px, py, 13, 12);
      oval(c, '#f1cc66', px - 1, py - 1, 11.8, 11);
      oval(c, '#fff9d6', px - 5, py - 5, 4, 2, -.58);
      c.globalAlpha = 1;
    }
    sprout(c, 144, 918, ease(.92, 1, jump));
  }

  return (time: number, elapsed: number, distance: number, manual: boolean) => {
    c.fillStyle = paper;
    c.fillRect(0, 0, 745, 1054);
    const phase = (start: number, end: number) =>
      manual ? distance : time < start ? 0 : time >= end - .2 ? 1 : distance;
    if (offset === 0) windAndFur(phase(0, art.bur), phase(art.bur, art.fruit), elapsed);
    else sunAndBirds(phase(art.fruit, art.pod), phase(art.pod, Infinity), elapsed);
  };
}
