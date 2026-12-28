/** 口算、成捆计数和笔算共用同一组乘数。竖式读当前列的进位，手指移完后下一列才接手。 */
import type { MathPanel } from './book-math-pen.ts';
import {
  byPlace, chunkX, mentalParts, places, placeX, productActions, productColumns, productExpr,
  trailing, type ProductTool,
} from '../../schema/book-math-product.ts';

const ink = '#213f54', green = '#00766e', amber = '#af5419', muted = '#627e8e';
const span = (n: number) => Array.from({ length: n }, (_, i) => i);
type Props = MathPanel<ProductTool>;
const unit = (i: number) => i ? places[i] : '一';

function Vertical({ pen, tool, step, fraction }: Props) {
  const { a, b, mode, prefill = 0 } = tool;
  const shift = mode === 'shift' ? trailing(a) : 0;
  const actions = productActions(tool), action = actions[step];
  const active = action?.pos, carry = action?.kind === 'carry', append = action?.kind === 'append';
  const columns = productColumns(a, b, shift), size = String(a).length;
  const col = columns.find(c => c.pos === active);
  const done = (pos: number) => pos < prefill || actions.some((s, i) =>
    s.kind === 'multiply' && s.pos === pos && (i < step || i === step && fraction === 1));
  const arrived = (pos: number) => pos <= prefill || actions.some((s, i) =>
    s.kind === 'carry' && s.pos + 1 === pos && (i < step || i === step && fraction === 1));
  const product = a * b;
  const x = placeX(active ?? 0);
  const title = !action ? '读出积' : append ? '补齐末尾' : carry ? '向前一位进位' : '算' + places[active!] + '位';
  const shown = !!col && done(col.pos);
  const calc = col && col.digit + ' × ' + b + (col.carry ? ' + ' + col.carry : '');
  const sub = !action ? productExpr(tool) + ' = ' + product : append ? '积的末尾补 ' + shift + ' 个 0'
    : col && carry ? col.value + ' 个' + unit(col.pos) : col && calc + ' = ' + (shown ? col.value : '？');
  const note = !action ? '再核对一遍数位' : append ? '零也要占一位'
    : col && carry ? '留下 ' + col.written + '，进 ' + col.out
    : col?.carry ? '别忘了加上进来的 ' + col.carry : col?.digit === 0 ? '这一位也要乘' : '用 ' + b + ' 乘这一位';
  return pen(0, {
    ink,
    content: span(size + 1).map(i => {
        const cx = placeX(i), highlight = active === i && !append;
        const piece = columns.find(c => c.pos === i);
        const show = i < shift ? !action || append && fraction >= 1
          : i < size ? done(i) : done(size - 1) && product >= 10 ** size;
        return pen(1, {
          i, cx, fill: highlight ? '#e5f3ec' : i % 2 ? '#f5f7f7' : '#fbfcfa', fill2: highlight ? green : muted,
          content: places[i],
          content2: i < size && pen(2, { cx, fill: i < shift ? amber : highlight ? green : ink, content: byPlace(a, i) }),
          content3: i === shift && pen(3, { cx, green, b }), content4: i === size && pen(4, { cx }),
          content5: !!piece?.carry && arrived(i) && pen(5, { active: done(i) && i !== prefill, cx, cx2: cx, amber, carry: piece.carry }),
          content6: show && pen(6, { cx, fill: i < shift ? amber : green, content: byPlace(product, i) }),
        });
      }),
    d: 'M' + (placeX(size) - 26) + ' 199 H380', ink2: ink,
    content2: col && carry && fraction < 1 && pen(7, {
        transform: 'translate(' + (x - 65 * fraction) + ',' + (289 - 135 * fraction) + ')', amber, amber2: amber,
        out: col.out,
      }),
    content3: append && fraction > 0 && fraction < 1 && span(shift).map(i =>
        pen(8, { i, x: placeX(i), y: 102 + fraction * 162, amber })),
    green, title, fontSize: Math.min(43, 562 / (sub?.length ?? 1)), sub, amber, note,
  });
}

function Mental({ pen, tool, step, fraction }: Props) {
  const parts = mentalParts(tool), n = parts.length, w = 700 / n - 18;
  return pen(9, {
    ink, content: productExpr(tool),
    content2: parts.map(({ digit, pos, subtotal }, i) => {
        const ready = i < step || i === step && fraction === 1;
        const cx = chunkX(i, n);
        return pen(10, {
          pos, x: cx - w / 2, w, ready, stroke: i === step ? green : 'none', cx, fontSize: Math.min(w / 5, 32), digit,
          content: unit(pos), fontSize2: Math.min(w / 5, 31), green, digit2: digit, b: tool.b,
          fontSize3: Math.min(w / 6, 32), amber, content2: ready ? subtotal / 10 ** pos : '？', content3: unit(pos),
        });
      }),
    content3: step >= n && <>
        {pen(11)}
        {pen(12, { width: 636 * (step > n ? 1 : fraction) })}
        {pen(13, {
          green, content: parts.map(p => p.subtotal).join(' + '),
          content2: n === 1 ? ' ＝ ' + parts[0].digit * tool.b + '个' + unit(parts[0].pos) : '',
        })}
      </>,
  });
}

function Blocks({ pen, tool, step, fraction }: Props) {
  const { a, b } = tool, rods = Math.floor(a / 10), ones = a % 10;
  const loose = b * ones, tens = rods * b;
  const t = step < 2 ? 0 : step === 2 ? Math.max(0, fraction) : 1;
  // 十连块和散块用同样大小的单位，换捆时只搬动位置。
  const bundles = Math.floor(loose / 10);
  const side = Math.min(24, 352 / (11 * Math.max(rods, bundles) - 1));
  const center = (i: number, n: number) => 210 + (i - (n - 1) / 2) * side * 11;
  const y = (i: number) => 130 + (i - (b - 1) / 2) * 34;
  return pen(14, {
    ink, rods, b, ones, b2: b,
    content: span(b).map(row => pen(15, {
        row,
        content: span(rods).map(i => pen(16, {
            i, transform: 'translate(' + (center(i, rods) - side * 5) + ',' + (y(row) - side / 2) + ')',
            content: span(10).map(j => pen(17, { j, x: j * side, side, side2: side, active: step || (i + 1) / rods <= fraction, green })),
          })),
        content2: span(ones).map(i => {
            const k = row * ones + i, group = Math.floor(k / 10), into = group < bundles;
            const x0 = 592 + (i - (ones - 1) / 2) * 31;
            const x1 = center(group, bundles) + (k % 10 - 4.5) * side;
            const tx = into ? t : 0;
            return pen(18, {
              i, x: x0 + (x1 - x0) * tx - side / 2, y: y(row) - side / 2 + (244 - y(row)) * tx, side, side2: side, amber,
              active: step > 1 || step === 1 && (i + 1) / ones <= fraction,
            });
          }),
      })),
    content2: step >= 1 && pen(19, { green, content: tens + (t === 1 ? bundles : 0) }),
    content3: step >= 2 && pen(20, { amber, content: t === 1 ? loose % 10 : loose }),
  });
}

export function ProductPicture(props: Props) {
  return props.tool.mode === 'mental' ? <Mental {...props}/> : props.tool.mode === 'blocks' ? <Blocks {...props}/> : <Vertical {...props}/>;
}
