/** 跟学用的点阵、乘法竖式和整十简写。手指移动那一刻才把进位和十位上的部分积移到目标列。 */
import type { MathPanel } from './book-math-pen.ts';
import { arrayMetrics, longProductWork, partialX as x, partialY, type LongProduct } from '../../schema/book-math-long-product.ts';
import { byPlace, places, trailing } from '../../schema/book-math-product.ts';

// 进位落在下一列左缘，下一步仍留在原处，不压住第二个乘数。
const carryX = (col: number) => x(col) - 24;
const ink = '#193f50', blue = '#12668c', rust = '#a44c1a', teal = '#067560';
type Props = MathPanel<LongProduct>;
function ArrayView({ pen, tool: { a, b }, step, fraction }: Props) {
  const { dx, dy, first: from } = arrayMetrics(a, b);
  const reached = step + Number(fraction >= 1);
  return pen(0, {
    content: Array.from({ length: b }, (_, i) => pen(1, {
        i,
        content: Array.from({ length: a }, (_, j) => pen(2, {
            j, cx: from + j * dx, cy: i < 10 ? 230 - dy * (9.5 - i) : 243 + dy * (i - 9.5), r: Math.min(dx, dy) * .36,
            fill: reached ? i < 10 ? teal : blue : '#6597ae',
          })),
      })),
    rust, d: 'M42 231h' + 343 * (step ? 1 : fraction), a, b,
    content2: reached > 0 && pen(3, { teal, a, content: reached > 1 ? a * 10 : '？' }),
    content3: reached > 1 && pen(4, { blue, a, content: b - 10, content2: reached > 2 ? a * (b - 10) : '？' }),
    content4: reached > 2 && pen(5, { ink }),
    content5: reached > 3 && pen(6, { rust, content: a * 10, content2: a * (b - 10), content3: a * b }),
  });
}
function ShortView({ pen, tool: { a, b }, step, fraction }: Props) {
  const m = trailing(a), n = trailing(b), left = a / 10 ** m, right = b / 10 ** n;
  const done = step + Number(fraction >= 1);
  const zeros = '0'.repeat(m + n);
  return pen(7, {
    left, rust, content: '0'.repeat(m), right, content2: '0'.repeat(n), blue, left2: left, right2: right,
    content3: done ? left * right : '？',
    content4: done > 0 && <>
        {pen(8, { rust })}
        {pen(9, { a, b, content: left * right, rust, content2: done > 1 ? zeros : '□'.repeat(m + n) })}
      </>,
  });
}

function ColumnView({ pen, tool, step, fraction }: Props) {
  const { a, b } = tool;
  const { turns, entries, partials, result } = longProductWork(tool);
  const action = turns[step], col = action && 'column' in action ? action : undefined;
  const done = !action || fraction >= 1, n = step + Number(done);
  const shift = action?.kind === 'shift', sum = action?.kind === 'total';
  const moved = turns.slice(0, n).some(t => t.kind === 'shift');
  const row = col?.row ?? Number(shift);
  const factor = byPlace(b, row);
  const active = col?.column;
  const header = !action ? '完整的积' : shift ? '第二行从哪一列起' : sum ? '两个积相加' :
    action.kind === 'check' ? '交换乘数验算' : active ? '用' + places[row] + '位上的 ' + factor + ' 乘' : '先拆第二个乘数';
  let line = b + ' = ' + (b - b % 10) + ' + ' + b % 10;
  let note = tool.given ? '第一行已经写好' : '先算几个一';
  if (!action || action.kind === 'check') {
    line = (action ? b + ' × ' + a : a + ' × ' + b) + ' = ' + (done ? result : '？');
    note = action ? '和原来的积比较' : '按数位读一遍';
  } else if (shift) {
    line = a + ' × ' + (b - b % 10);
    note = done ? '末位对齐十位' : '这一行数的是十';
  } else if (sum) {
    line = partials[0] + ' + ' + partials[1] * 10;
    note = done ? '合起来是 ' + result : '相同数位对齐';
  } else if (active) {
    const { digit, carry, value, out, written } = active;
    const seen = done || action.kind === 'carry';
    line = digit + ' × ' + factor + (carry ? ' + ' + carry : '') + ' = ' + (seen ? value : '？');
    note = seen ? out ? '写 ' + written + '，进 ' + out : '写 ' + value : carry ? '别忘了加进位' : '从这一列算起';
  }
  return pen(10, {
    content: Array.from({ length: a >= 1000 ? 6 : 5 }, (_, i) => pen(11, {
        i, x: x(i)-26, active: i === active?.pos,
        content: i < String(a).length && pen(12, { x: x(i), content: byPlace(a,i) }),
        content2: i < 2 && pen(13, { x: x(i), fill: i === row && (shift || active) ? rust : ink, content: byPlace(b,i) }),
      })),
    x: x(String(a).length), active: a>=1000, ink,
    content2: entries.map(({ row:r,pos,after,digit }, i) => after <= n &&
        pen(14, { i, x: x(pos + Number(r === 1)), y: partialY[r] + 15, fill: [blue,teal,ink][r], digit })),
    content3: shift && pen(15, { x: x(1)-25, teal, x2: x(fraction)-18 }),
    content4: moved && pen(16, { x: x(0), rust }), teal, header, blue, fontSize: Math.min(44, 585 / line.length),
    line, content5: sum && pen(17, { d: 'M451 235h' + 264 * fraction, rust }),
    y: sum ? 278 : col?.kind === 'carry' ? 215 : 248, rust, note,
    content6: col?.kind === 'multiply' && !!active?.carry &&
        pen(18, { x: carryX(active.pos), rust, carry: active.carry }),
    content7: col?.kind === 'carry' && active && pen(19, {
        transform: 'translate(' + (589 + (carryX(active.pos + 1)-589)*fraction) + ' ' + (260-190*fraction) + ')', rust,
        out: active.out,
      }),
  });
}

export function LongProductPicture(props: Props) {
  return <g className={props.tool.mode === 'column' ? 'bk-column-product' : undefined}
    fontSize="40" fill={ink} fontFamily="ui-rounded, system-ui, sans-serif" textAnchor="middle">
    {props.tool.mode === 'array' ? <ArrayView {...props}/> : props.tool.mode === 'short' ? <ShortView {...props}/> : <ColumnView {...props}/>}
  </g>;
}
