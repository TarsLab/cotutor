/** 跟学用的点阵、乘法竖式和整十简写。手指移动那一刻才把进位和十位上的部分积移到目标列。 */
import { arrayMetrics, longProductWork, partialX as x, partialY, type LongProduct } from '../../schema/book-math-long-product.ts';
import { byPlace, places, trailing } from '../../schema/book-math-product.ts';

// 进位落在下一列左缘，下一步仍留在原处，不压住第二个乘数。
const carryX = (col: number) => x(col) - 24;
const ink = '#193f50', blue = '#12668c', rust = '#a44c1a', teal = '#067560';
type Props = { tool: LongProduct; step: number; fraction: number };
function ArrayView({ tool: { a, b }, step, fraction }: Props) {
  const { dx, dy, first: from } = arrayMetrics(a, b);
  const reached = step + Number(fraction >= 1);
  return <g>
    {Array.from({ length: b }, (_, i) => <g key={i}>
      {Array.from({ length: a }, (_, j) => <circle key={j} cx={from + j * dx}
        cy={i < 10 ? 230 - dy * (9.5 - i) : 243 + dy * (i - 9.5)}
        r={Math.min(dx, dy) * .36} fill={reached ? i < 10 ? teal : blue : '#6597ae'}/>)}
    </g>)}
    <path stroke={rust} strokeDasharray="7 6" strokeWidth="4" d={'M42 231h' + 343 * (step ? 1 : fraction)}/>
    <text x="585" y="79">{a} × {b}</text>
    {reached > 0 && <text x="585" y="142" fill={teal}>{a} × 10 = {reached > 1 ? a * 10 : '？'}</text>}
    {reached > 1 && <text x="585" y="205" fill={blue}>{a} × {b - 10} = {reached > 2 ? a * (b - 10) : '？'}</text>}
    {reached > 2 && <path d="M451 235H715" stroke={ink} strokeWidth="3"/>}
    {reached > 3 && <text x="585" y="298" fill={rust}>{a * 10} + {a * (b - 10)} = {a * b}</text>}
  </g>;
}
function ShortView({ tool: { a, b }, step, fraction }: Props) {
  const m = trailing(a), n = trailing(b), left = a / 10 ** m, right = b / 10 ** n;
  const done = step + Number(fraction >= 1);
  const zeros = '0'.repeat(m + n);
  return <g>
    <rect x="140" y="24" width="520" height="106" rx="20" fill="#e6f5f1"/>
    <text x="400" y="98" fontSize="59">{left}<tspan fill={rust}>{'0'.repeat(m)}</tspan> × {right}<tspan fill={rust}>{'0'.repeat(n)}</tspan></text>
    <text x="400" y="197" fill={blue}>{left} × {right} = {done ? left * right : '？'}</text>
    {done > 0 && <>
      <path d="M590 125v98l-9 -10m9 10 9 -10" stroke={rust} strokeWidth="4" fill="none"/>
      <text x="400" y="289" fontSize="51">{a} × {b} = {left * right}<tspan fill={rust}>{done > 1 ? zeros : '□'.repeat(m + n)}</tspan></text>
    </>}
  </g>;
}

function ColumnView({ tool, step, fraction }: Props) {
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
  return <g>
    {Array.from({ length: a >= 1000 ? 6 : 5 }, (_, i) => <g key={i}>
      <rect x={x(i)-26} y="8" width="52" height="318" rx="10" fill={i === active?.pos ? '#fff0d6' : '#f0f6f6'}/>
      {i < String(a).length && <text x={x(i)} y="53">{byPlace(a,i)}</text>}
      {i < 2 && <text x={x(i)} y="111" fill={i === row && (shift || active) ? rust : ink}>{byPlace(b,i)}</text>}
    </g>)}
    <text x={x(String(a).length)} y="111">×</text>
    <path d={a>=1000?"M14 125H365M14 253H365":"M51 125H365M51 253H365"} stroke={ink} strokeWidth="3"/>
    {entries.map(({ row:r,pos,after,digit }, i) => after <= n &&
      <text key={i} x={x(pos + Number(r === 1))} y={partialY[r] + 15} fill={[blue,teal,ink][r]}>{digit}</text>)}
    {shift && <g>
      <rect x={x(1)-25} y="193" width="50" height="48" rx="7" stroke={teal} fill="none" strokeWidth="3" strokeDasharray="6 4"/>
      <rect x={x(fraction)-18} y="198" width="36" height="38" rx="6" fill="#f6d691"/>
    </g>}
    {moved && <text x={x(0)} y="231" fontSize="36" stroke={rust} strokeWidth="1.5" strokeDasharray="3 3" fill="none">0</text>}
    <rect x="393" y="29" width="390" height="275" rx="26" fill="#eaf5f1"/>
    <text x="586" y="87" fill={teal} fontSize="33">{header}</text>
    <text x="586" y="172" fill={blue} fontSize={Math.min(44, 585 / line.length)}>{line}</text>
    {sum && <path d={'M451 235h' + 264 * fraction} stroke={rust} strokeWidth="5" strokeLinecap="round"/>}
    <text x="586" y={sum ? 278 : col?.kind === 'carry' ? 215 : 248} fontSize="31" fill={rust}>{note}</text>
    {col?.kind === 'multiply' && !!active?.carry &&
      <text x={carryX(active.pos)} y="78" fontSize="23" fill={rust}>{active.carry}</text>}
    {col?.kind === 'carry' && active && <g transform={'translate(' + (589 + (carryX(active.pos + 1)-589)*fraction) + ' ' + (260-190*fraction) + ')'}>
      <circle r="16" fill="#ffe0a9"/><text y="8" fill={rust} fontSize="24">{active.out}</text>
    </g>}
  </g>;
}

export function LongProductPicture(props: Props) {
  return <g className={props.tool.mode === 'column' ? 'bk-column-product' : undefined}
    fontSize="40" fill={ink} fontFamily="ui-rounded, system-ui, sans-serif" textAnchor="middle">
    {props.tool.mode === 'array' ? <ArrayView {...props}/> : props.tool.mode === 'short' ? <ShortView {...props}/> : <ColumnView {...props}/>}
  </g>;
}
