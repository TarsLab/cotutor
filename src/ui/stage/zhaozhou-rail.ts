/**
 * 《赵州桥》续页的三块浅浮雕。按正文补绘缠龙、回首和戏珠，光在石面上经过，龙留在栏板上。
 * 上面两块避开原书页眉和“栏”的注音。戏珠留在末行右侧，水纹落在生字格上方。
 */
import { ease, layer } from './garden-art.ts';
import { dot, seed, stroke, wash, type Pen } from './scene-watercolor.ts';

function carving(panel: number) {
  const p = layer(600, 156);
  p.scale(2, 2);
  p.lineCap = p.lineJoin = 'round';
  p.fillStyle = wash(p, 0, 78, '#ddd5c3', '#e9e5d6', '#c7c2ae');
  p.fillRect(0, 0, 300, 78);
  for (let i = 0; i < 760; i++) {
    dot(p, seed(i) * 300, seed(i + 164) * 78, .6 + seed(i + 22) * 2, .6,
      i % 2 ? '#7968481c' : '#fff9e740');
  }
  const chisel = (d: string, w = 1.4) => {
    p.save();
    p.translate(0, 1.8);
    stroke(p, d, '#7e796c', w + 1);
    p.translate(0, -2.3);
    stroke(p, d, '#fffce9', w);
    p.translate(0, .63);
    stroke(p, d, '#c8c3b3', w * .53);
    p.restore();
  };
  chisel('M5 5H295V72H5ZM8 8H292V69H8Z', 2);
  p.translate(150, 39);
  if (panel === 2) {
    dot(p, 0, 2, 11, 11, '#898372'); dot(p, -1, 0, 10, 10, '#eee8d7');
    chisel('M-6 1Q-4 -7 3 -4Q7 0 1 3M-4 -12Q3 -20 -3 -26Q11 -19 8 -12');
  }
  for (const side of [1,-1]) {
    p.save(); p.scale(side, 1);
    const body = panel === 0 ? 'M-132 -14C-107 36 -90 23 -78 -2S-45 -24 -8 8Q27 32 42 9Q59 -14 29 -16' :
      'M-131 -16C-119 22 -93 26 -76 -2S-36 -23 -45 2Q-56 29 -23 5Q-10 -5 -33 -13';
    chisel(body, 9); chisel(body, 2.4);
    chisel('M-115 2Q-123 1 -133 11Q-118 8 -111 17M-68 0Q-78 12 -66 23L-72 24M-65 22L-61 26M-64 21L-57 22');
    if (panel === 1) chisel('M-26 5L-17 12L0 2M-8 7L-2 -1M-8 7L-2 9', 3);
    if (panel === 0) p.translate(26, -14);
    else p.translate(-30, -12);
    if (panel !== 2) p.scale(-1, 1);
    chisel('M-16 1Q-8 -13 1 -5L5 0L12 -1L14 4L4 6L9 10Q-2 13 -8 5Q-12 10 -18 7', 4);
    chisel('M-6 -3Q-16 -12 -24 -10L-20 -14M-12 -5L-23 -3M4 6Q22 4 15 18M-9 4L-19 16', 2);
    dot(p, 1, -2, 1.8, 1.6, '#5b584f');
    if (panel === 0) chisel('M12 5Q23 -5 26 4M15 9Q27 5 23 13M19 1L23 -4');
    p.restore();
  }
  return p.canvas;
}

export function bridgeRail(c: Pen, marks: [number, number, number]) {
  const panels = marks.map((_, i) => carving(i));
  const slots = [[34, 1, 300, 72], [666, 1, 300, 72], [350, 433, 300, 78]] as const;
  return (time: number, t: number, d: number, manual: boolean) => {
    c.fillStyle = '#fff';
    c.fillRect(0, 0, 1000, 1414);
    c.fillStyle = wash(c, 0, 88, '#f2f0e8', '#faf8f2', '#fff');
    c.fillRect(0, 0, 1000, 90);
    const line = 533 - d * 33;
    c.fillStyle = wash(c, line - 15, 547, '#c4e5de00', '#bbdad4', '#fcffff');
    c.fillRect(0, line - 15, 1000, 562 - line);
    for (const [i, plaque] of panels.entries()) {
      const end = marks[i+1] ?? marks[2] + 2;
      const light = manual ? .38 : ease(marks[i] - .54, marks[i], time) * (1 - ease(end - .16, end + .43, time));
      c.globalAlpha = .46 + .54 * light;
      const [x, y, w, h] = slots[i];
      c.drawImage(plaque, x, y, w, h);
    }
    c.globalAlpha = 1;
    for (let i = 0; i < 65; i++) {
      const x = (1060 * seed(i) + 17 * t) % 1060 - 30;
      dot(c, x, line + (541 - line) * seed(i + 270) + 2 * Math.sin(i + t), 5 + 16 * seed(i + 74), .7, '#f8fff4cc');
    }
  };
}
