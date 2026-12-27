/**
 * 《饮湖上初晴后雨》原页。始终站在柳岸，晴雨两端共用相同的山脊、柳梢和水线。
 * 先收掉水面闪光，再让雨丝穿过远山。近处柳梢在雨里仍然清楚。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease } from './garden-art.ts';
import { brush, cut, dot, grain, liftPaper, ring, seed, stroke, wash, willow } from './scene-watercolor.ts';

type Art = Extract<LandscapeDesign, { renderer: 'westlake' }>['art'];

export function createWestlakePainter(canvas: HTMLCanvasElement, ink: HTMLImageElement, a: Art) {
  const c = brush(canvas), paper = grain(c);
  const mountains = liftPaper(cut(ink, 0, 6, 746, 235), 210, 254);
  const island = liftPaper(cut(ink, 368, 719, 378, 319), 178, 250);
  const water = liftPaper(cut(ink, 0, 248, 746, 388), 189, 250);
  const sunshine = wash(c, 0, 530, '#fff8de', '#fbfbf3', '#d7e8df', '#aed8d5', '#c2e0d7');
  const cloud = wash(c, 0, 530, '#b9cfdd', '#cfdee2', '#d8e3e0', '#c1d9d8', '#9cbac1');
  const glow = c.createRadialGradient(169, 95, 7, 169, 95, 126);
  glow.addColorStop(0, '#ffda8190'); glow.addColorStop(1, '#ffdf8900');
  return (_time: number, t: number, d: number) => {
    const wet = ease(a.shower - .09, a.veil, d), mist = ease(.175, 1, d);
    c.fillStyle = sunshine; c.fillRect(0, 0, 1000, 533);
    c.save(); c.globalAlpha = mist;
    c.fillStyle = cloud; c.fillRect(0, 0, 1000, 533);
    c.globalAlpha = 1 - wet; dot(c, 169, 95, 126, 126, glow); dot(c, 169, 95, 25, 25, '#fffcef');
    c.globalAlpha = 1 - .78 * mist;
    c.drawImage(mountains, 0, -7, 1000, 285);
    c.drawImage(mountains, 0, -7, 1000, 285);
    c.save(); c.translate(0, 467); c.scale(1, -.72); c.globalAlpha *= .32;
    c.drawImage(mountains, 0, 26, 1000, 285); c.restore();
    c.globalAlpha = .66;
    c.drawImage(water, 0, 197, 1000, 352);
    c.restore();
    // 水面细小的斜光按深度收短，不带着远山和柳岸一起晃动。
    for (let i = 0; i < 145; i++) {
      const f = seed(i * 11 + 3), y = 235 + f * 288, x = seed(307 + i) * 1055 - 24;
      const z = .4 + f * .7;
      dot(c, x + 6 * z * Math.sin(.45 * t + i), y, z * (8 + seed(61 + i) * 46), .45 + z * .97,
        i % 4 ? '#fafff981' : '#53929933', .013 * Math.sin(i));
    }
    c.save(); c.globalAlpha = 1 - ease(.14, a.shower + .32, d);
    for (let i = 0; i < 183; i++) {
      const f = seed(177 + i), y = 245 + 249 * f, x = 162 + (seed(239 + i) - .5) * (112 + 285 * f) + 12 * Math.sin(t * .48 + i);
      const bright = Math.pow(.5 + .5 * Math.sin(i + 3.5 * t), 2);
      dot(c, x, y, (.3 + f) * (1 + 14 * bright), .47 + 1.24 * bright, i % 4 ? '#ffffef' : '#ffe88f');
      if (i % 11 === 0) dot(c, x, y, .75, 7 * bright, '#ffffee');
    }
    c.restore();
    c.save(); c.globalAlpha = .92;
    c.drawImage(island, 667, 260, 357, 257); c.restore();
    // 画框外的枝干是风的支点，雨越密，柳叶摆幅越小。
    stroke(c, 'M-8 62Q57 67 89 27T171 -15', '#596350', 6.2);
    stroke(c, 'M-12 66Q29 72 63 56L105 60', '#747d55', 2.6);
    for (let j = 0; j < 9; j++) {
      const x = 11 + j * 14, y = j < 7 ? 60 - j * 2 : 19 - 20 * (j - 7);
      willow(c, x, y, 82 + seed(j + 29) * 113, (-19 + 12 * Math.sin(.8 * t + j * .2)) * (1 - .35 * wet), .76, 1.27 * t + j);
    }
    if (wet > 0) {
      c.save(); c.globalAlpha = wet;
      for (let j = 0; j < 83; j++) {
        const x = 28 + 946 * seed(j + 200), y = 257 + 237 * seed(j + 139);
        if (x > 810 && y > 357) continue;
        const phase = t * (.63 + .37 * seed(j + 20)) + seed(j + 40);
        ring(c, x, y, 10 + seed(j) * 23, 2 + seed(j) * 6, phase, '#fbffff');
        if (j % 3 === 0) ring(c, x, y, 22, 5, phase - .23, '#4a8c9f');
      }
      for (let j = 0; j < 168; j++) {
        const f = seed(j + 150), v = (seed(227 + j) + t * (.62 + f * .93)) % 1;
        const y = v * 575 - 32, x = 1130 * seed(j + 78) - .13 * y;
        const dy = 6 + 19 * f;
        c.beginPath(); c.moveTo(x, y); c.lineTo(x - .13 * dy, y + dy);
        c.strokeStyle = j % 4 ? '#faffff99' : '#7195ac51'; c.lineWidth = .7 + f; c.stroke();
      }
      c.restore();
    }
    c.fillStyle = wash(c, 462, 533, '#ffffff00', '#f9fcfbbb', '#fbfcfc');
    c.fillRect(0, 462, 1000, 71);
    c.fillStyle = paper; c.fillRect(0, 0, 1000, 533);
  };
}
