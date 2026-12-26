/**
 * 《敕勒歌》原页画笔。天空、山和牛羊都来自纸上的水彩，风只压低近处草叶。
 * 每株的根和穗固定，按风到达的先后弯曲，倒拖时仍能在同一个位置找到牛羊。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease, layer } from './garden-art.ts';

type Art = Extract<LandscapeDesign, { renderer: 'grass' }>['art'];
const { sin, cos } = Math;

function meadow(art: Art) {
  let seed = 82;
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const palette = ['#497e51', '#689e54', '#8ebc60', '#699c57', '#aaca6c', '#acc966', '#dacb73', '#97b96c'];
  return Array.from({ length: art.rows }, (_, row) => {
    const near = row / (art.rows - 1);
    return Array.from({ length: art.blades }, (_, i) => {
      const x = -240 + 1330 * (i + rand()) / art.blades;
      const root = 1270 + near * 149 + rand() * 35;
      // 左边露出溪弯，右边起伏的草坡遮住羊群和牛群。
      const top = 808 + 88 * sin(x * .005 + .6) + 18 * sin(x * .021) + 111 * (1 - ease(100, 400, x));
      return {
        x, root, near, length: root - top - 143 * near - rand() * 103, phase: rand() * 6,
        lean: rand() * .4 - .19, w: (5 + rand() * 8) * (.75 + near * .59),
        color: palette[Math.floor(rand() * palette.length)], ear: rand() < .12,
      };
    });
  });
}

export function createGrassPainter(canvas: HTMLCanvasElement, ink: HTMLImageElement, art: Art) {
  canvas.width = 1250;
  canvas.height = 1766;
  const c = canvas.getContext('2d')!;
  c.scale(1.25, 1.25);
  const rows = meadow(art);
  // 远山所在的第二幅图有一段实白的纸边，用云中间的蓝色水彩接回第一幅。
  const land = layer(746, 887);
  land.drawImage(ink, 0, 690, 746, 887, 0, 0, 746, 887);
  land.globalCompositeOperation = 'destination-in';
  const fade = land.createLinearGradient(0, 295, 0, 463);
  fade.addColorStop(0, '#fff0');
  fade.addColorStop(1, '#fff');
  land.fillStyle = fade;
  land.fillRect(0, 0, 746, 887);
  const shade = c.createLinearGradient(0, 940, 0, 1390);
  shade.addColorStop(0, '#396d4400');
  shade.addColorStop(1, '#22583990');
  return (time: number, elapsed: number, wind: number, manual: boolean) => {
    const settle = manual ? 1 : ease(...art.intro, time);
    const breeze = elapsed * art.gust;
    c.drawImage(ink, 0, 0, 747, 683, -88 - 65 * sin(elapsed * .038), -16, 1180, 1078);
    c.drawImage(land.canvas, -45 + 8 * settle, 75 - 28 * settle, 1070, 1390);
    c.fillStyle = shade;
    c.fillRect(0, 950, 1000, 476);
    for (const row of rows) {
      for (const blade of row) {
        const { x, root, near, length, phase, lean, color, w, ear } = blade;
        const wave = sin(2.1 * breeze - x * .014 - near * 2.3);
        const ahead = .18 * (1 - near) + .12 * x / 1000;
        const gust = ease(ahead, .91 + ahead * .27, wind);
        const sway = (.026 + .064 * wind) * (wave + .36 * sin(3.6 * breeze + phase));
        const angle = lean * (1 - gust * .8) + sway + 1.44 * gust;
        const h = length * (.82 + .18 * settle);
        const bx = x + sin(angle * .8) * h * .68;
        const by = root - cos(angle * .92) * h * .67;
        const tx = x + h * sin(angle) * .97 + 14 * sin(phase);
        const ty = root - h * cos(angle) + 14 * sin(phase * 3);
        c.globalAlpha = .82;
        c.fillStyle = color;
        c.beginPath();
        c.moveTo(x - w, root);
        c.quadraticCurveTo(bx - w, by - w * gust, tx, ty);
        c.quadraticCurveTo(bx + w * .4, by + w * gust, x + w, root);
        c.fill();
        if (!ear) continue;
        c.strokeStyle = '#f0df98';
        c.lineWidth = 1.35;
        c.beginPath();
        c.moveTo(x, root);
        c.quadraticCurveTo(bx, by, tx, ty);
        c.stroke();
        c.save();
        c.translate(tx, ty);
        c.rotate(angle * 1.15);
        for (let j = 0; j < 9; j++) {
          const sign = j % 2 ? 1 : -1;
          c.fillStyle = j % 2 ? '#d6bd63' : '#fae9aa';
          c.beginPath();
          c.ellipse(sign * 2, -j * 3, 1.9, 7 - j * .3, sign * .49, 0, Math.PI * 2);
          c.fill();
        }
        c.restore();
      }
    }
    c.globalAlpha = 1;
  };
}
