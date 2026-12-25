/**
 * 分类、计数和装盒的实物盘画法。原图每件保留一个位置，例题动画和审稿页按每步的摆法画出一张示范图。
 */
import type { SortTool } from '../../schema/book-sort.ts';
import { sortView } from '../../schema/book-sort-moves.ts';

type Rect = { x: number; y: number; w: number; h: number };
type Ctx = CanvasRenderingContext2D;
const colors = ['#06766d', '#4258a2', '#ac5d16', '#8b458a', '#326d98', '#7b5c40', '#626699', '#12647c', '#975122', '#62588c'];
const W = 1100, H = 700;

function geometry(t: SortTool, values: number[]) {
  const view = sortView(t, values), n = t.tokens.length, count = view.bins.length;
  const chart = t.style === 'chart', circle = t.style === 'circle', direct = circle || chart;
  const columns = chart ? count : circle ? 4 : Math.ceil(n / (n <= 16 ? 2 : n <= 21 ? 3 : 4));
  const binsTop = direct ? H - 94 : Math.round(H * 39 / 70);
  const cells = (length: number, cols: number, top: number, height: number): Rect[] => {
    const w = W / cols, h = height / Math.ceil(length / cols);
    return Array.from({ length }, (_, i) => ({ x: i % cols * w, y: top + Math.floor(i / cols) * h, w, h }));
  };
  const cards = t.lineSizes ? t.lineSizes.flatMap((size, row, lines) => {
    const h = (binsTop - 12) / lines.length;
    return cells(size, size, row * h, h);
  }) : cells(n, columns, 0, binsTop - 12);
  const binCols = direct || count <= 5 ? count : Math.ceil(count / 2);
  const targets = cells(count, binCols, binsTop, H - binsTop);
  return { ...view, chart, direct, cards, targets };
}

function tile(ctx: Ctx, { x, y, w, h }: Rect, fill: string, line = fill) {
  ctx.beginPath();
  ctx.roundRect(x + 4, y + 4, w - 8, h - 8, Math.min(18, h / 5));
  ctx.lineWidth = 3;
  ctx.strokeStyle = line;
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.stroke();
}

function text(ctx: Ctx, label: string, x: number, y: number, size: number, color: string, width: number) {
  ctx.font = '600 ' + size + 'px -apple-system, sans-serif';
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x, y, width);
}

function token(ctx: Ctx, t: SortTool, i: number, b: Rect, turn: number, paper?: HTMLCanvasElement, pageRatio?: number) {
  const { box, name } = t.tokens[i];
  ctx.save();
  ctx.translate(b.x + b.w / 2, b.y + b.h / 2);
  ctx.rotate(turn * Math.PI / 4);
  const w = Math.max(1, b.w - 14), h = Math.max(1, b.h - 14);
  if (box && paper?.width) {
    const [l, top, r, bottom] = box, dx = paper.width / 1000, dy = dx * (pageRatio ?? paper.height / paper.width);
    const sw = (r - l) * dx, sh = (bottom - top) * dy;
    const a = Math.abs(Math.cos(turn * Math.PI / 4)), c = Math.abs(Math.sin(turn * Math.PI / 4));
    const scale = Math.min(w / (a * sw + c * sh), h / (c * sw + a * sh));
    ctx.drawImage(paper, l * dx, top * dy, sw, sh, -sw * scale / 2, -sh * scale / 2, sw * scale, sh * scale);
  } else {
    text(ctx, name, 0, 0, Math.min(35, h * .66), '#20453f', w);
  }
  ctx.restore();
}

function paint(ctx: Ctx, tool: SortTool, values: number[], paper?: HTMLCanvasElement, pageRatio?: number) {
  const g = geometry(tool, values);
  ctx.save();
  ctx.setLineDash([]);
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, W, H);
  for (const [i, b] of g.cards.entries()) {
    const bin = g.positions[i], ink = bin < 0 ? '#49635e' : colors[bin];
    ctx.save();
    if (!g.visible[i]) ctx.globalAlpha = .16;
    tile(ctx, b, '#fff', g.chart ? '#fff' : '#dce8e6');
    token(ctx, tool, i, b, g.angles[i] ?? 0, paper, pageRatio);
    if (bin >= 0) {
      if (g.direct) {
        ctx.beginPath();
        const radius = Math.min(b.w, b.h) * .47;
        ctx.ellipse(b.x + b.w / 2, b.y + b.h / 2, g.chart ? radius : b.w / 2 - 12,
          g.chart ? radius : b.h / 2 - 4, 0, 0, 2 * Math.PI);
        ctx.strokeStyle = '#245dba';
        ctx.lineWidth = 6;
        ctx.stroke();
      } else {
        ctx.fillStyle = ink;
        ctx.beginPath();
        ctx.arc(b.x + b.w - 22, b.y + 23, 19, 0, 2 * Math.PI);
        ctx.fill();
        text(ctx, String(bin + 1), b.x + b.w - 22, b.y + 24, 29, 'white', 30);
      }
    }
    ctx.restore();
  }
  for (const [i, b] of g.targets.entries()) {
    const { x, y, w, h } = b, ink = colors[i], list = g.groups[i];
    tile(ctx, b, ink + '0d', ink);
    const label = g.direct ? g.bins[i] : (i + 1) + ' ' + g.bins[i];
    if (g.direct) {
      text(ctx, label + '  ' + list.length, x + w / 2, y + h / 2, 42, ink, w - 24);
    } else {
      text(ctx, label, x + w / 2, y + 34, 35, ink, w - 24);
      text(ctx, String(list.length), x + w / 2, y + h - 34, 46, ink, w - 22);
      if (tool.style === 'dots') {
        // 底线对齐，列高至少留六个圈，超过后一起缩小。
        const rows = Math.max(6, ...g.groups.map(a => a.length)), pitch = (h - 116) / rows;
        for (let j = 0; j < list.length; j++) {
          ctx.beginPath();
          ctx.arc(x + w / 2, y + h - 58 - (j + .5) * pitch, pitch * .41, 0, 2 * Math.PI);
          ctx.fillStyle = ink;
          ctx.fill();
        }
      } else if (list.length) {
        const high = h - 112, cols = Math.min(list.length, Math.max(1, Math.ceil(Math.sqrt(list.length * w / high))));
        const cw = (w - 20) / cols, ch = high / Math.ceil(list.length / cols);
        list.forEach((j, k) => token(ctx, tool, j, {
          x: x + 10 + (k % cols) * cw, y: y + 56 + Math.floor(k / cols) * ch, w: cw, h: ch,
        }, g.angles[j] ?? 0, paper, pageRatio));
      }
    }
  }
  ctx.restore();
}

/** 抬头指明切换过的标准和保留下来的那一类。 */
export function drawSort(ctx: Ctx, tool: SortTool, values: number[], x: number, y: number, width: number,
  paper?: HTMLCanvasElement, pageRatio?: number) {
  const scope = tool.rules.flatMap((r, i) => values[2 + i] < 0 ? [] : [r.bins[values[2 + i]]]);
  const title = (scope.length ? scope.join('、') + '里面 · ' : '') + tool.rules[values[0]].name;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(width / W, width / W);
  ctx.fillStyle = 'white';
  ctx.fillRect(0, 0, W, H);
  text(ctx, title, W / 2, 25, 38, '#24524b', W - 12);
  ctx.translate(0, 50);
  ctx.scale(1, (H - 50) / H);
  paint(ctx, tool, values, paper, pageRatio);
  ctx.restore();
}
