/** 逐问跟学的算式、卡片、线段图。题目决定数据与进度，随书模板决定各图元的画法。 */
import type { MathPanel } from './book-math-pen.ts';
import type { MathPicture } from '../../schema/book-math-lesson.ts';
import { barY, calcPitch, calcX, calcY, tileX } from '../../schema/book-math-geometry.ts';
import { reduceExpression } from '../../schema/book-math-order.ts';

const ink = '#193f50', blue = '#116e95', green = '#09796b', amber = '#af5725';
const colors = [green, blue, amber];
const paper = ['#dcf4eb', '#deeff7', '#fff0db'];

type Props<K extends MathPicture['tool']['kind']> = MathPanel<Extract<MathPicture['tool'], { kind: K }>>;

export function OrderPicture({ pen, tool: { expression }, step }: Props<'order'>) {
  const { rows, result } = reduceExpression(expression)!;
  const n = rows.length;
  return pen(0, {
    content: [...rows.map(r => r.line), String(result)].map((line, i) => {
        const row = rows[i];
        if (i > step) return null;
        const y = calcY(i, n), pitch = calcPitch(line.length), last = !row;
        const first = calcX(0, line.length), size = Math.min(53, pitch * 1.13, 244 / n);
        const left = row && calcX(row.left, line.length) - pitch * .5;
        const width = row && (row.right - row.left) * pitch;
        return pen(1, {
          i, size, fill: last ? blue : ink,
          content: row && pen(2, { left, y: y - size * .68, width, height: size * 1.36, active: i < step }),
          content2: i > 0 && pen(3, { x: first - pitch, y: y + size * .35 }),
          content3: [...line].map((symbol, j) =>
              pen(4, {
                j, x: calcX(j, line.length), y: y + size * .34, fill: j === row?.op ? i === step ? amber : green : undefined,
                symbol,
              })),
          content4: row && pen(5, { d: `M${left + 9} ${y + size * .68} h${width - 18}`, stroke: i === step ? amber : green }),
        });
      }),
  });
}

export function TilesPicture({ pen, tool, step, fraction: t }: Props<'tiles'>) {
  const n = tool.items.length, w = 740 / n - 22;
  return pen(0, {
    content: tool.items.map((label, i) => {
      const x = tileX(i, n), c = i % colors.length;
      const done = i < step || i === step && t >= 1, active = i === step;
      const perLine = Math.ceil(label.length / (label.length <= (n > 2 ? 5 : 8) ? 1 : 2));
      const lines = [label.slice(0, perLine), label.slice(perLine)].filter(Boolean);
      return pen(1, {
        i, x, active, x2: -w / 2, w, fill: done ? paper[c] : '#f5f6f3', stroke: active || done ? colors[c] : '#cedddc',
        fill2: active || done ? colors[c] : '#68818a', content: i + 1,
        content2: lines.map((line, j) => pen(2, {
            j, y: 14 + (j - (lines.length - 1) / 2) * 40, fontSize: Math.min(38, (w - 14) / perLine),
            fill: done ? colors[c] : ink, line,
          })),
      });
    }),
  });
}

export function BarsPicture({ pen, tool, step, fraction: t }: Props<'bars'>) {
  return pen(0, {
    content: tool.rows.map(({ name, blocks }, i) => {
      let start = 160;
      const y = barY(i, tool.rows.length);
      return pen(1, {
        i, y, ink, fontSize: Math.min(29, 126 / name.length), name,
        content: blocks.map(({ label, width, dashed }, j) => {
            const x = start, w = width * .6;
            start += w;
            const f = i < step ? 1 : i === step ? Math.min(1, Math.max(0, ((start - w - 160) * -1 +
              blocks.reduce((sum, b) => sum + b.width, 0) * .6 * t) / w)) : 0;
            return pen(2, {
              j, x, y, w, dashed, width: w * f, fill: paper[j % 3], stroke: dashed ? amber : colors[j % 3],
              strokeDasharray: dashed ? '8 5' : undefined, x2: x + w / 2, ink,
              fontSize: Math.min(32, (w - 7) / label.length), label,
            });
          }),
      });
    }),
  });
}
