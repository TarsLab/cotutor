/** 口算、成捆计数和笔算共用同一组乘数。竖式读当前列的进位，手指移完后下一列才接手。 */
import {
  byPlace, chunkX, mentalParts, places, placeX, productActions, productColumns, productExpr,
  trailing, type ProductTool,
} from '../../schema/book-math-product.ts';

const ink = '#213f54', green = '#00766e', amber = '#af5419', muted = '#627e8e';
const span = (n: number) => Array.from({ length: n }, (_, i) => i);
type Props = { tool: ProductTool; step: number; fraction: number };
const unit = (i: number) => i ? places[i] : '一';

function Vertical({ tool, step, fraction }: Props) {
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
  return <g fontFamily="ui-rounded,system-ui,sans-serif" fill={ink}>
    {span(size + 1).map(i => {
      const cx = placeX(i), highlight = active === i && !append;
      const piece = columns.find(c => c.pos === i);
      const show = i < shift ? !action || append && fraction >= 1
        : i < size ? done(i) : done(size - 1) && product >= 10 ** size;
      return <g key={i}>
        <rect x={cx - 31} y="8" width="62" height="286" rx="12" fill={highlight ? '#e5f3ec' : i % 2 ? '#f5f7f7' : '#fbfcfa'}/>
        <text x={cx} y="38" fontSize="23" fill={highlight ? green : muted}>{places[i]}位</text>
        {i < size && <text x={cx} y="102" fontSize="51" fill={i < shift ? amber : highlight ? green : ink}>{byPlace(a, i)}</text>}
        {i === shift && <text x={cx} y="177" fontSize="51" fill={green}>{b}</text>}
        {i === size && <text x={cx} y="174" fontSize="46">×</text>}
        {!!piece?.carry && arrived(i) && <g opacity={done(i) && i !== prefill ? .57 : 1}>
          <circle cx={cx} cy="154" r="20" fill="#ffe8c5"/>
          <text x={cx} y="166" fontSize="33" fill={amber}>{piece.carry}</text>
        </g>}
        {show && <text x={cx} y="264" fontSize="54" fill={i < shift ? amber : green}>{byPlace(product, i)}</text>}
      </g>;
    })}
    <path d={'M' + (placeX(size) - 26) + ' 199 H380'} stroke={ink} strokeWidth="3"/>
    {col && carry && fraction < 1 && <g transform={'translate(' + (x - 65 * fraction) + ',' + (289 - 135 * fraction) + ')'}>
      <circle r="19" fill="#ffdcaa" stroke={amber} strokeWidth="2"/>
      <text y="11" fontSize="30" fill={amber}>{col.out}</text></g>}
    {append && fraction > 0 && fraction < 1 && span(shift).map(i =>
      <text key={i} x={placeX(i)} y={102 + fraction * 162} fontSize="51" fill={amber}>0</text>)}
    <rect x="414" y="53" rx="22" width="375" height="223" fill="#f2f6f4"/>
    <text x="602" y="103" fontSize="29" fill={green}>{title}</text>
    <text x="602" y="175" fontWeight="600" fontSize={Math.min(43, 562 / (sub?.length ?? 1))}>{sub}</text>
    <text x="602" y="235" fontSize="27" fill={amber}>{note}</text>
  </g>;
}

function Mental({ tool, step, fraction }: Props) {
  const parts = mentalParts(tool), n = parts.length, w = 700 / n - 18;
  return <g fill={ink} fontFamily="ui-rounded,system-ui,sans-serif">
    <text x="400" y="46" fontSize="39">{productExpr(tool)}</text>
    {parts.map(({ digit, pos, subtotal }, i) => {
      const ready = i < step || i === step && fraction === 1;
      const cx = chunkX(i, n);
      return <g key={pos}>
        <rect x={cx - w / 2} y="70" width={w} height="138" rx="16"
          fill={ready ? '#e2f3eb' : '#f4f7f6'} stroke={i === step ? green : 'none'} strokeWidth="3"/>
        <text x={cx} y="109" fontSize={Math.min(w / 5, 32)}>{digit}个{unit(pos)}</text>
        <text x={cx} y="150" fontSize={Math.min(w / 5, 31)} fill={green}>{digit} × {tool.b}</text>
        <text x={cx} y="190" fontSize={Math.min(w / 6, 32)} fill={amber}>{ready ? subtotal / 10 ** pos : '？'}个{unit(pos)}</text>
      </g>;
    })}
    {step >= n && <>
      <rect x="82" y="236" rx="15" width="636" height="65" fill="#f1f5f4"/>
      <rect x="82" y="236" rx="15" width={636 * (step > n ? 1 : fraction)} height="65" fill="#d8efe9"/>
      <text x="400" y="283" fill={green} fontSize="37">{parts.map(p => p.subtotal).join(' + ')}
        {n === 1 ? ' ＝ ' + parts[0].digit * tool.b + '个' + unit(parts[0].pos) : ''}</text>
    </>}
  </g>;
}

function Blocks({ tool, step, fraction }: Props) {
  const { a, b } = tool, rods = Math.floor(a / 10), ones = a % 10;
  const loose = b * ones, tens = rods * b;
  const t = step < 2 ? 0 : step === 2 ? Math.max(0, fraction) : 1;
  // 十连块和散块用同样大小的单位，换捆时只搬动位置。
  const bundles = Math.floor(loose / 10);
  const side = Math.min(24, 352 / (11 * Math.max(rods, bundles) - 1));
  const center = (i: number, n: number) => 210 + (i - (n - 1) / 2) * side * 11;
  const y = (i: number) => 130 + (i - (b - 1) / 2) * 34;
  return <g fill={ink}>
    <text x="210" y="34" fontSize="27">{rods} 个十 × {b}</text>
    <text x="592" y="34" fontSize="27">{ones} 个一 × {b}</text>
    {span(b).map(row => <g key={row}>
      {span(rods).map(i => <g key={i} transform={'translate(' + (center(i, rods) - side * 5) + ',' + (y(row) - side / 2) + ')'}>
        {span(10).map(j => <rect key={j} x={j * side} width={side} height={side} rx="1"
          fill={step || (i + 1) / rods <= fraction ? '#9bd7c5' : '#eff6f2'} stroke={green} strokeWidth="1"/>)}
      </g>)}
      {span(ones).map(i => {
        const k = row * ones + i, group = Math.floor(k / 10), into = group < bundles;
        const x0 = 592 + (i - (ones - 1) / 2) * 31;
        const x1 = center(group, bundles) + (k % 10 - 4.5) * side;
        const tx = into ? t : 0;
        return <rect key={i} x={x0 + (x1 - x0) * tx - side / 2} y={y(row) - side / 2 + (244 - y(row)) * tx}
          rx="2" width={side} height={side} stroke={amber} strokeWidth="1.5"
          fill={step > 1 || step === 1 && (i + 1) / ones <= fraction ? '#ffcc8e' : '#fff7ea'}/>;
      })}
    </g>)}
    <path d="M400 50V308" stroke="#cadfda" strokeWidth="2" strokeDasharray="6 5"/>
    {step >= 1 && <text x="210" y="316" fill={green} fontSize="30">{tens + (t === 1 ? bundles : 0)} 个十</text>}
    {step >= 2 && <text x="592" y="316" fill={amber} fontSize="30">{t === 1 ? loose % 10 : loose} 个一</text>}
  </g>;
}

export function ProductPicture(props: Props) {
  return props.tool.mode === 'mental' ? <Mental {...props}/> : props.tool.mode === 'blocks' ? <Blocks {...props}/> : <Vertical {...props}/>;
}
