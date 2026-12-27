/**
 * 《望洞庭》的上半页。原画里的月、君山和眺望的人分别在天际、湖心与近岸。
 * 视点抬高后岸线才合起来。水纹只折射倒影，不让无风的湖面出现一圈圈雨点。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease } from './garden-art.ts';
import { brush, cut, dot, grain, liftPaper, mix, seed, shape, stroke, wash } from './scene-watercolor.ts';

type Art = Extract<LandscapeDesign, { renderer: 'dongting' }>['art'];

export function createDongtingPainter(canvas: HTMLCanvasElement, ink: HTMLImageElement, a: Art) {
  const c = brush(canvas), paper = grain(c);
  const sky = liftPaper(cut(ink, 0, 0, 744, 154), 177, 250);
  const banks = liftPaper(cut(ink, 0, 93, 744, 155, 'M0 5H744V155H419L392 78L278 68L218 63L136 91L105 138H0Z'), 170, 247);
  const hill = liftPaper(cut(ink, 146, 147, 211, 49,
    'M11 41L31 36L48 30L69 26L95 15L112 18L129 19L158 28L169 35L210 40L170 43L67 46L37 43Z'), 170, 240);
  const overlook = liftPaper(cut(ink, 0, 386, 375, 159), 172, 245);
  // 天上的月和水中的虚像共用一条轴。用两层不规则的石岸收出湖的形状。
  const bank = new Path2D('M-231 14Q-249 -12 -187 -44L-135 -59Q-121 -72 -56 -70L-6 -86L72 -82Q132 -60 175 -58Q246 -24 232 -3Q242 25 211 33Q171 65 93 73Q39 89 -16 86Q-97 89 -185 58Q-229 32 -231 14Z');
  const inlet = new Path2D('M-215 3Q-199 -34 -148 -39Q-139 -53 -61 -58Q5 -76 80 -64Q184 -48 179 -32Q241 -12 203 21Q174 53 106 59Q52 78 -35 68Q-189 59 -186 34Q-219 17 -215 3Z');
  const light = wash(c, 0, 640, '#eef5f5', '#cce0e5', '#e7eeed', '#daeae9', '#fffffb');
  const water = wash(c, 125, 695, '#d3e5e500', '#d9e9eacf', '#deeaeaff', '#c9dfe0', '#aacad0', '#d9e8e3');
  return (_time: number, t: number, d: number) => {
    const high = ease(a.reflection, 1, d), far = ease(.04, a.island + .2, d);
    const scale = 1 / (1 + 2.96 * high), cx = 632 - 102 * high, cy = 258 - 42 * high;
    c.fillStyle = light; c.fillRect(0, 0, 1000, 694);
    c.save(); c.globalAlpha = .95;
    // 原图的月在左侧，翻转到题名外。山脚与水中月避免相交。
    c.translate(1060 - 19 * far, 0); c.scale(-1, 1);
    c.drawImage(sky, 0, -14 - 18 * high, 1098, 272); c.restore();
    const mx = 829 - 19 * far, my = 82 - 18 * high;
    const halo = c.createRadialGradient(mx, my, 12, mx, my, 77);
    halo.addColorStop(0, '#fffccb93'); halo.addColorStop(1, '#ffec9200');
    dot(c, mx, my, 78, 78, halo);
    c.save(); c.globalAlpha = .28 + .24 * high;
    c.drawImage(banks, -217 + 141 * far, 133 - 43 * high, 1307 - 185 * far, 187);
    c.restore();
    c.save(); c.globalAlpha = 1 - .57 * high;
    c.fillStyle = water; c.fillRect(0, 125, 1000, 568); c.restore();
    c.save(); c.translate(cx, cy);
    c.scale(mix(6.9, 1.93, high), mix(3.96, .902, high));
    c.globalAlpha = ease(.38, .955, high);
    if (c.globalAlpha > 0) {
      shape(c, bank, wash(c, -80, 88, '#82a7a2bb', '#51858671', '#8eb0a87c', '#77aca548'));
      for (let j = 0; j < 620; j++) {
        const angle = j * .213, x = (220 + 15 * seed(j)) * Math.cos(angle), y = (74 + 16 * seed(j + 3)) * Math.sin(angle);
        dot(c, x, y, 1 + seed(j + 4) * 9, .3 + seed(j + 8) * 3.6, j % 3 ? '#35687424' : '#cedeae4b', .08 * Math.cos(j));
      }
      c.save(); c.clip(bank); c.globalAlpha *= .61;
      c.drawImage(banks, -241, -137, 485, 101);
      c.drawImage(banks, -241, 30, 485, 86);
      c.restore();
      shape(c, inlet, wash(c, -70, 71, '#d1e2e5', '#fffffa', '#eaf3f3', '#f6fced'), '#e4f2e7', 2);
      stroke(c, 'M-168 -31Q-125 -49 -44 -50M26 61Q149 52 176 30', '#77999a44', 1.5);
    }
    c.restore();
    const moonY = mix(519, 229, high), lit = .44 + .56 * ease(0, a.reflection + .09, d);
    c.save(); c.globalAlpha = lit;
    for (let i = 0; i < 60; i++) {
      const x = (i - 30) / 30, shine = Math.sqrt(1 - x * x);
      dot(c, mx + 1.7 * Math.sin(2.7 * i + t), moonY + x * (31 - 19 * high), shine * (27 - 11 * high) + .01, .91, '#fffbc8c5');
    }
    for (let i = 0; i < 120; i++) {
      const f = seed(i * 7 + 51), r = seed(i * 3 + 13) - .5;
      const y = moonY + (f - .31) * (318 - 261 * high), x = mx + 125 * r * (.35 + f);
      const glint = .5 + .5 * Math.sin(i + t * .87);
      dot(c, x, y, 2 + glint * (3 + 16 * f), .45 + .65 * glint, i % 3 ? '#fffdebcb' : '#fff5c9a8');
    }
    c.restore();
    // 岛的倒影由同一片青山自行翻下。远望时倒影和山体一同缩小。
    c.save(); c.translate(cx - 25 - 5 * far, cy + 13); c.scale(scale, scale);
    c.save(); c.scale(1, -.67);
    c.globalAlpha = .28; c.drawImage(hill, -246, -132, 526, 143); c.restore();
    c.drawImage(hill, -246, -135, 526, 143);
    c.globalAlpha = .22; c.drawImage(hill, -246, -133, 526, 143);
    c.restore();
    for (let i = 0; i < 95; i++) {
      const f = seed(i * 9 + 27), w = 4 + seed(i) * 59;
      const y = 239 - 60 * high + f * (399 - 276 * high), x = seed(i * 7 + 5) * 1100 - 45 + 3 * Math.sin(.4 * t + i);
      dot(c, x, y, w * (1 - .54 * high), .55 + f * .77, i % 3 ? '#ffffff81' : '#45869827');
    }
    c.save();
    c.translate(1017, 681); c.scale(1 - .42 * far, 1 - .42 * far);
    c.drawImage(overlook, -411, -156, 428, 181);
    c.restore();
    c.fillStyle = wash(c, 610, 693, '#ffffff00', '#ffffffbb', '#fff');
    c.fillRect(0, 610, 1000, 84);
    // 阅读栏的底纹在 PDF 正文之前，单独衬回两字后面。
    c.fillStyle = wash(c, 53, 129, '#f6ac53', '#ffe7c9', '#f9c087');
    c.fillRect(80, 53, 167, 76);
    stroke(c, 'M80 54H247M80 128H247', '#dd8836', 2);
    for (let i = 0; i < 96; i++)dot(c, 80 + seed(i + 12) * 167, 58 + seed(i) * 65, 2 + seed(i) * 2, .87, '#ba76242c', i);
    c.fillStyle = paper; c.fillRect(0, 0, 1000, 693);
  };
}
