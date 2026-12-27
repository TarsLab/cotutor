/**
 * 三上秋景用的近叶。把梧桐的宽掌、枫叶的尖裂和银杏的扇面分开画。
 * 叶脉和叶面在同一块小画布上，落地时整片叶子按地面透视压低。
 */
import { layer } from './garden-art.ts';
import { dot, seed, shape, stroke, wash, type Pen } from './scene-watercolor.ts';

export function autumnLeaf(kind: 'plane' | 'maple' | 'fan', variant = 0) {
  const p = layer(244, 264);
  p.translate(121, 157); p.lineCap = p.lineJoin = 'round';
  const red = kind === 'maple', fan = kind === 'fan';
  const edge = red ? '#a43e299e' : '#98622485';
  const colors = red ? ['#c53a25', '#ef6640', '#f98530', '#cf4924'] :
    variant === 1 ? ['#d88925', '#ffad32', '#ef9c18', '#da660d'] :
      variant === 2 ? ['#bdd141', '#efd535', '#f7bf37', '#b68714'] : ['#ffce32', '#ffe16c', '#ffbf1c', '#eda52a'];
  const path = new Path2D(fan ?
    'M-1 1Q-63 -38 -107 -44C-93 -63 -99 -77 -78 -76Q-84 -99 -60 -95Q-57 -108 -36 -104L-20 -116L-12 -104L-2 -118Q3 -111 -1 -83L7 -116Q29 -116 36 -105Q48 -109 57 -99Q82 -101 79 -80Q99 -83 103 -55Q42 -42 -1 1Z' :
    red ? 'M0 0L-41 9L-38 3L-87 1L-50 -23L-60 -28L-28 -39L-58 -42L-57 -52L-108 -77L-80 -78L-83 -93L-48 -82L-40 -94L-20 -54L-22 -87L-15 -83L1 -147L9 -115L18 -119L18 -84L25 -91L19 -45L45 -98L48 -81L87 -106L83 -88L110 -91L82 -70L89 -64L58 -51L67 -45L31 -39L81 -39L75 -31L107 -16L72 -15L78 -6L35 -14L59 15L24 3L20 15Z' :
      'M0 0Q-16 6 -43 -1L-45 6L-78 -2L-64 -15L-98 -36L-76 -42L-89 -62Q-70 -52 -56 -59L-88 -79L-77 -87L-98 -110L-62 -96L-61 -105L-31 -79L-27 -87L-21 -73L-9 -104L-18 -111L5 -145Q7 -126 27 -110L19 -96L25 -72L35 -81L35 -70Q45 -89 68 -91L65 -83L100 -101L87 -77L97 -70L66 -58L82 -47L54 -39L90 -52L84 -39L109 -38L82 -19L92 -10Q72 -13 58 -2Q53 -9 36 -6L31 6Z');
  shape(p, path, wash(p, -142, 6, ...colors), edge, 1.6);
  p.save(); p.clip(path);
  for (let i = 0; i < 110; i++) {
    dot(p, 205 * seed(i) - 103, 142 * seed(i + 57) - 141, 2 + 10 * seed(i + 154), 1 + 6 * seed(i), i % 2 ? '#fffcc839' : '#9b410914', i);
  }
  const ends = fan ? Array.from({ length: 22 }, (_, i) => [10 * i - 105, -122 + 63 * Math.pow((10 * i - 105) / 106, 2)]) :
    [[-92, -12], [-95, -40], [-98, -97], [2, -146], [97, -97], [99, -33], [90, -9]];
  for (const [x, y] of ends) {
    p.beginPath(); p.moveTo(0, 1); p.quadraticCurveTo(.42 * x, .55 * y, x, y);
    p.strokeStyle = fan ? '#bb6e2e66' : '#a456248c'; p.lineWidth = fan ? 1.1 : 2.1; p.stroke();
    if (!fan) {
      p.beginPath(); p.moveTo(1, 0); p.lineTo(x + 2, y); p.strokeStyle = '#fff3a585'; p.lineWidth = 1.5; p.stroke();
      for (let i = 0; i < 4; i++) {
        const u = .32 + .12 * i;
        p.beginPath(); p.moveTo(u * x, u * y);
        p.lineTo(u * x + .14 * x + 17 * (i % 2 ? 1 : -1), u * y + .14 * y - 4);
        p.strokeStyle = '#9f4f2863'; p.lineWidth = 1.03; p.stroke();
      }
    }
  }
  p.restore();
  stroke(p, 'M0 -2Q-3 32 23 72', red ? '#a43523' : '#a7642a', 4);
  stroke(p, 'M-1 -2Q-4 32 22 72', '#ffd96e', 1.6);
  return p.canvas;
}

export function bead(c: Pen, x: number, y: number, r: number) {
  dot(c, x + .15 * r, y + .28 * r, 1.04 * r, .84 * r, '#87561462');
  const g = c.createRadialGradient(x - r * .37, y - r * .41, .1 * r, x, y, r);
  g.addColorStop(0, '#ffffffc9'); g.addColorStop(.46, '#fffcf764'); g.addColorStop(.81, '#74683863'); g.addColorStop(1, '#ffffdaaa');
  dot(c, x, y, r, r * .93, g); dot(c, x - .31 * r, y - .43 * r, .33 * r, .23 * r, '#fff');
}
