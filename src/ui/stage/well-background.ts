/**
 * 《坐井观天》原页画笔。保留插图中的井沿、鸟和蛙，左下角换成从井底向上看的视野。
 * 各圈石缝按井深投影，越过井口才看见远山。补画只作远景，不在原字层画遮罩。
 */
import type { LandscapeDesign } from '../../schema/index.ts';

type Art = Extract<LandscapeDesign, { renderer: 'well' }>['art'];
type Pen = CanvasRenderingContext2D;
const { sin, cos, PI } = Math;
const turn = 2 * PI;
function ease(a: number, b: number, t: number) {
  const x = Math.max(0, Math.min(1, (t - a) / (b - a)));
  return x * x * (3 - 2 * x);
}

function masonry(c: Pen, art: Art, z: number, time: number) {
  const { rows, bricks, radius } = art;
  // 以井深为一，井口在 1，井底在 0。近层依次从视野外退出，井口经过眼前后不再画井壁。
  const depth = 1 - z * 1.04;
  const limit = 510;
  if (depth < radius / limit) return;
  const mouth = radius / depth;
  const colors = ['#87b5b4','#8ab2aa','#a2bdad','#9dc0be','#9fbec9','#80a5b5','#a7c3b0'];
  const theta = turn / bricks;
  c.fillStyle = '#8eaaa1';
  c.beginPath();
  c.arc(0, 0, limit, 0, turn);
  c.arc(0, 0, mouth - .35, 0, turn, true);
  c.fill();
  c.lineJoin = 'round';
  for (let row = 0; row < rows; row++) {
    const d = depth - row / rows;
    if (d <= radius / limit) break;
    const r = radius / d, outer = Math.min(limit, radius / Math.max(.001, d - 1 / rows));
    for (let j = 0; j < bricks; j++) {
      const a = (j + .5 * (row % 2)) * theta + .021 * sin(j * 7 + row);
      const b = (j + 1 + .5 * (row % 2)) * theta + .021 * sin(((j + 1) % bricks) * 7 + row);
      const lip = r * (1 + .008 * cos(j + row)), mid = (a + b) / 2;
      c.fillStyle = colors[(j * 23 + row * 5 + j * row) % colors.length];
      c.beginPath();
      c.arc(0, 0, lip, a, b);
      c.arc(0, 0, outer + .2, b, a, true);
      c.closePath();
      c.fill();
      c.strokeStyle = '#4c79743d';
      c.lineWidth = r * .013;
      c.stroke();
      c.beginPath();
      c.arc(0, 0, lip + r * .018, a + .02, b - .016);
      c.strokeStyle = '#faffdb80';
      c.lineWidth = r * .018;
      c.stroke();
      // 石上深浅不一的苔痕附在同一块石上，手动倒退时回到原处。
      for (let n = 0; n < 4; n++) {
        const t = sin(mid * 14 + row * 17 + n * 3.7), angle = mid + .10 * t;
        const h = lip + (outer - lip) * (.35 + .25 * sin(mid * 8 + n));
        c.fillStyle = n % 2 ? '#f3ffceb0' : '#60946665';
        c.beginPath();
        c.ellipse(h * cos(angle), h * sin(angle), h * (.015 + .01 * t), h * .012, angle, 0, turn);
        c.fill();
      }
    }
  }
  c.save();
  c.beginPath();
  c.arc(0, 0, limit, 0, turn);
  c.arc(0, 0, mouth, 0, turn, true);
  c.clip();
  const shade = c.createRadialGradient(0, 0, mouth, 0, 0, mouth + 153);
  shade.addColorStop(0, '#fff9c7');
  shade.addColorStop(.075, '#e7eead66');
  shade.addColorStop(.29, '#25758333');
  shade.addColorStop(1, '#174865c2');
  c.fillStyle = shade;
  c.fillRect(-limit, -limit, 2 * limit, 2 * limit);
  c.restore();

  c.scale(mouth / radius, mouth / radius);
  // 井沿垂下的枝叶在近处先掠过画面，井外的云仍在远处。
  c.lineWidth = .9;
  for (let i = 0; i < 3; i++) {
    c.save();
    c.rotate([.7, 1.04, 5.18][i]);
    c.translate(0, -radius - 2);
    c.rotate(.09 * sin(1.65 * time + i) - .31);
    c.strokeStyle = '#618648';
    c.beginPath();
    c.moveTo(0, 0);
    c.quadraticCurveTo(-2, 5, .8, 11 + i);
    c.stroke();
    for (let n = 0; n < 5; n++) {
      const side = n % 2 ? -1 : 1;
      c.fillStyle = ['#85ae45','#c1d660','#73ae65','#a7c458','#9abb54'][n];
      c.beginPath();
      c.ellipse(side * 1.83 - .55, n * 2.4 + 2 + i, 3.3, 1.4, side * .73, 0, turn);
      c.fill();
    }
    c.restore();
  }
}

export function createWellPainter(canvas: HTMLCanvasElement, ink: HTMLImageElement, art: Art) {
  if (ink.naturalWidth !== 1507 || ink.naturalHeight !== 956 ||
    !Number.isInteger(art.rows) || art.rows > 16 || !Number.isInteger(art.bricks) || art.bricks > 26) throw new Error('ink');
  const [cx, cy] = art.center, bird = new Path2D(art.bird), frog = new Path2D(art.frog);
  canvas.width = 1100;
  canvas.height = 1554;
  const c = canvas.getContext('2d')!;
  const patch = document.createElement('canvas');
  patch.width = 960;
  patch.height = 840;
  const p = patch.getContext('2d')!;
  return (time: number, elapsed: number, z: number) => {
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = '#fff';
    c.fillRect(0, 0, canvas.width, canvas.height);
    // 第一幅印刷图的 PDF 矩阵与页框，原点转到左上。
    c.scale(canvas.width / 521.57506, canvas.height / 737.00806);
    c.translate(-1.177485, -18.220247);
    c.scale(393.36218 / 551, 681.91697 / 956);
    c.drawImage(ink, 0, 0, 551, 956, 0, 0, 551, 956);
    const speak = ease(art.look[0], art.look[0] + .4, time) * (1 - ease(art.look[1] - .35, art.look[1], time));
    // 原画上鸟的脚留在井沿，头朝井里轻点。
    c.save();
    c.translate(80, 141);
    c.rotate(.016 * sin(elapsed * 1.7) + speak * .045 * sin(time * 6));
    c.translate(-80, -141);
    c.clip(bird);
    c.drawImage(ink, 30, 70, 90, 80, 30, 70, 90, 80);
    c.restore();

    const tilt = ease(...art.tilt, z);
    p.setTransform(2, 0, 0, 2, 0, -1030);
    p.clearRect(0, 515, 480, 420);
    p.save();
    p.translate(cx, cy);
    // 仰视时井口只框住一朵云。向外探头时下转视线，天际线才进入画面。
    const span = 492 - 7 * tilt;
    p.fillStyle = '#c6edff';
    p.fillRect(-cx, -250, 480, 450);
    p.drawImage(ink, 551, 0, 956, 956, -cx - 14 + 9 * sin(elapsed * .16), -93 - 204 * tilt, span, span);
    p.save();
    masonry(p, art, z, elapsed);
    p.restore();
    const light = p.createRadialGradient(-42, -40, 2, -42, -40, 135);
    light.addColorStop(0, '#fff8bd96');
    light.addColorStop(1, '#fffee400');
    p.fillStyle = light;
    p.fillRect(-cx, -220, 330, 420);
    p.restore();

    // 让新增插画在原本的水彩画幅内收笔。向井外看时画幅向上方和右侧铺开。
    p.globalCompositeOperation = 'destination-in';
    const border = p.createLinearGradient(0, 612 - 92 * tilt, 0, 928);
    border.addColorStop(0, '#fff0');
    border.addColorStop(.26, '#fff');
    border.addColorStop(.79, '#fff');
    border.addColorStop(1, '#fff0');
    p.fillStyle = border;
    p.fillRect(0, 515, 480, 420);
    const edge = p.createLinearGradient(229, 0, 328 + tilt * 128, 0);
    edge.addColorStop(0, '#fff');
    edge.addColorStop(1, '#fff0');
    p.fillStyle = edge;
    p.fillRect(0, 515, 480, 420);
    p.globalCompositeOperation = 'source-over';
    c.drawImage(patch, 0, 515, 480, 420);
    c.save();
    c.clip(frog);
    c.drawImage(ink, 153, 789, 117, 123, 153, 789, 117, 123);
    c.restore();
    for (let i = 0; i < 24; i++) {
      const t = elapsed * .086 + i * .413, fade = sin(PI * (t % 1));
      c.fillStyle = 'rgba(255,255,227,' + .67 * fade + ')';
      c.beginPath();
      c.arc(128 + 107 * sin(4 * i + .2 * t), 897 - 203 * (t % 1), 1 + 1.9 * (i % 3) / 3, 0, turn);
      c.fill();
    }
  };
}
