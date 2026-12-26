/**
 * 《数星星的孩子》两张原页共用一片北天。院墙和北极星不动，七颗星与周围星点共用旋转，
 * 只有亮度各自起伏。勺形照着书上的连线取相对位置，作观察示意，不作实测星历。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, layer } from './garden-art.ts';

type Art = Extract<LandscapeDesign, { renderer: 'stars' }>['art'];
type Pen = CanvasRenderingContext2D;
const { sin, cos, PI } = Math;
// 末两颗是勺口，延长线经过原点。把原图转到勺口朝下的方向。
const dipper = [[-168,-183], [-127,-191], [-99,-179], [-62,-169], [-55,-200], [0,-207], [0,-172]];

function starlight() {
  const c = layer(80, 80);
  const glow = c.createRadialGradient(40, 40, 0, 40, 40, 40);
  glow.addColorStop(0, '#ffffe3');
  glow.addColorStop(.14, '#fffcd6');
  glow.addColorStop(.36, '#fff1a566');
  glow.addColorStop(1, '#fffbe000');
  c.fillStyle = glow;
  c.fillRect(0, 0, 80, 80);
  c.fillStyle = '#fffde5da';
  c.fill(new Path2D('M40 12Q41 39 64 40Q41 41 40 68Q39 41 16 40Q39 39 40 12Z'));
  return c.canvas;
}

function trace(c: Pen, from: number[], to: number[], progress: number) {
  if (!progress) return;
  const [x, y] = from;
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(x + (to[0] - x) * progress, y + (to[1] - y) * progress);
  c.stroke();
}

export function createStarsPainter(canvas: HTMLCanvasElement, ink: HTMLImageElement, art: Art, offset: number) {
  canvas.width = 1250;
  canvas.height = 1766;
  const c = canvas.getContext('2d')!;
  c.scale(1.25, 1.25);
  const glow = starlight(), [px, py] = art.pole;
  let seed = 327;
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const dust = Array.from({ length: 1350 }, () => ({
    x: rand() * 1700 - 850, y: rand() * 1700 - 850, frequency: .7 + rand() * 2, r: .5 + 1.9 * rand() ** 4,
  }));
  const flies = Array.from({ length: 13 }, () => ({ x: 80 + rand() * 870, y: 1020 + rand() * 290, p: rand() * PI * 2 }));
  const lamp = c.createRadialGradient(130, 1255, 1, 130, 1255, 169);
  lamp.addColorStop(0, '#ffcf71bc');
  lamp.addColorStop(1, '#ffcf7100');
  // 左上角沿用书中勺子的位置。院里透上来的天光避开这一角，题名和拼音保持清楚。
  const blue = c.createRadialGradient(90, 48, 80, 90, 48, 295);
  blue.addColorStop(0, '#a3d0fd00');
  blue.addColorStop(1, '#bcdcfb8a');
  return (time: number, elapsed: number, later: number, manual: boolean) => {
    // 第一张和续页的上沿都有留白。星群和指向线始终留在第一段正文上方。
    c.drawImage(ink, 0, 0, 1000, 1414);
    c.fillStyle = 'rgba(24,38,110,' + (.125 * later) + ')';
    c.fillRect(0, 0, 1000, 1414);
    c.fillStyle = blue;
    c.fillRect(0, 0, 1000, 1414);
    const angle = (.16 - later) * art.turn * PI / 180;
    const dx = cos(angle), dy = sin(angle);
    c.fillStyle = '#fffce9';
    for (const star of dust) {
      const x = px + star.x * dx - star.y * dy, y = py + star.y * dx + star.x * dy;
      if (x < 0 || x > 1000 || y < 0 || y > 800) continue;
      c.globalAlpha = (.57 + .34 * sin(elapsed * star.frequency + star.x)) * (1 - .92 * ease(165, 560, y));
      c.beginPath();
      c.arc(x, y, star.r, 0, PI * 2);
      c.fill();
    }
    c.save();
    c.translate(px, py);
    c.scale(.68, .68);
    c.rotate(angle);
    const link = manual ? 1 : ease(...art.connect, time);
    const point = manual ? 1 : ease(...art.point, time);
    c.globalAlpha = .88;
    c.lineWidth = 1.8;
    c.strokeStyle = '#fff6cf';
    for (let i = 0; i < 6; i++) trace(c, dipper[i], dipper[i + 1], Math.min(1, Math.max(0, link * 6 - i)));
    c.setLineDash([5, 7]);
    c.strokeStyle = '#ffeb9b';
    trace(c, dipper[6], [0, 0], point);
    for (const [i, [x, y]] of [...dipper, [0, 0]].entries()) {
      const r = (i === 7 ? 16 + 16 * point : 17 + link * 4) + 3 * sin(elapsed * 1.7 + i * 2.5);
      c.globalAlpha = .97;
      c.drawImage(glow, x - r, y - r, r * 2, r * 2);
    }
    c.restore();
    c.globalAlpha = .9 - .74 * later + .035 * sin(elapsed * 2);
    c.fillStyle = lamp;
    c.fillRect(0, 1020, 330, 394);
    for (const { x, y, p } of flies) {
      const t = elapsed * .47 + p + offset;
      c.globalAlpha = (.48 + .46 * sin(t * 4)) * (1 - .65 * later);
      c.drawImage(glow, x + 37 * cos(t) - 14, y - 31 * sin(2 * t) - 14, 28, 28);
    }
    c.globalAlpha = 1;
  };
}
