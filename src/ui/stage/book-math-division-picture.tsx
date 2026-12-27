/** 跟学时让落下的数字沿原列移动。右侧只解释手头这一步，点完、划完才写出对应的商或积。 */
import { divisionWork, divisionGrid, type DivisionTool } from '../../schema/book-math-division.ts';

const ink = '#193f50', teal = '#087560', clay = '#a84a17', blue = '#17658b';
interface Props { tool: DivisionTool; step: number; fraction: number }

export function DivisionPicture({ tool, step, fraction }: Props) {
  const { b, a } = tool;
  const { turns, entries, digits, quotient, remainder } = divisionWork(tool);
  const { x, y, size } = divisionGrid(digits.length);
  const gap = Math.round(size / 2), dy = Math.round(size / 3);
  const turn = turns[step], done = !turn || fraction >= 1;
  const { col, row, prefix, times, quotient: q, remainder: left, digit, skipped, place } =
    (turn ?? turns.at(-1)!).column;
  const upper = y(1) - gap - 1, right = x(digits.length - 1) + 40;
  const first = turn?.kind === 'start', bring = turn?.kind === 'lower', divide = turn?.kind === 'divide';
  const sub = turn?.kind === 'subtract', check = turn?.kind === 'check';
  const has = (after: number) => after <= step + Number(done);
  const pos = col === 0 ? '首位够分' : '看前两位';
  const amount = prefix + ' 个' + (place === '个' ? '一' : place);
  const header = first ? '先试最高位' : bring ? '落下' + place + '位' : divide ? '商写在' + place + '位' :
    sub ? '乘回去，再相减' : check ? '验算' : '读出商和余数';
  const question = first ? digits[0] + ' 和 ' + b + ' 比一比' : bring ? done ? amount : '把 ' + digit + ' 拉到下面' :
    divide ? prefix + ' ÷ ' + b + ' 商 ' + (done ? q : '？') : sub ? q + ' × ' + b + ' = ' + (done ? times : '？') :
    check ? quotient + ' × ' + b + (remainder ? ' ＋ ' + remainder : '') : '商是 ' + quotient;
  const note = first ? done ? pos : '够每份分一个' + ['十','百','千'][digits.length - 2] + '吗' : bring ? done ? '接着往下分' : '同一列对齐' :
    divide ? done && skipped ? '商写 0，减 0 可省' : amount : sub ? done ? prefix + ' − ' + times + ' = ' + left : '减掉分走的，还剩多少' :
    check ? done ? '合起来是 ' + a : '与原来的数比一比' : remainder ? '还余 ' + remainder : '正好分完';
  return <g fontFamily="ui-rounded, system-ui, sans-serif" fontSize={size} fill={ink} textAnchor="middle">
    {digits.map((_, c) => <path key={c} d={'M' + (x(c) - 35) + ' 8V330'} stroke="#d3e2df" strokeDasharray="4 6" strokeWidth="2"/>)}
    <path d={'M' + right + ' ' + upper + 'H123Q123 79 106 91'} stroke={ink} strokeWidth="3" fill="none"/>
    <text x="77" y={y(1)+dy}>{b}</text>
    {first && <rect x={x(0)-27} y={y(1)-gap} width={54 + (done ? x(col)-x(0) : 0)} height={size} rx="11" fill="#ffebc8"/>}
    {divide && <rect x={x(col)-25} y={y(0)-gap} width="50" height={size} rx="9" fill="#d9f2e8" stroke={teal} strokeWidth="2"/>}
    {digits.map((n,i) => <text key={i} x={x(i)} y={y(1) + dy} fill={bring && i === col ? clay : ink}>{n}</text>)}
    {turns.map(({kind, column}, i) => kind === 'subtract' && has(i+1) &&
      <path key={i} d={'M120 ' + (y(column.row+1)+gap) + 'H' + right} stroke={ink} strokeWidth="2.5"/>)}
    {entries.map((e,i) => has(e.after) &&
      <text key={i} x={x(e.col)} y={y(e.row)+dy} fill={!e.row ? teal : e.row % 2 ? blue : ink}>{e.digit}</text>)}
    {bring && !done && <g>
      <path d={'M' + x(col) + ' ' + (y(1)+gap) + 'V' + (y(row)-gap)} stroke={clay} strokeWidth="3" strokeDasharray="7 6"/>
      <rect x={x(col)-22} y={y(row)-gap} width="44" height={size} rx="10" fill="#fff0d9" stroke={clay} strokeDasharray="4 4"/>
      {fraction > 0 && <text x={x(col)} y={y(1) + (y(row)-y(1)) * fraction + dy} fill={clay}>{digit}</text>}
    </g>}
    <rect x="391" y="39" width="389" height="263" rx="24" fill="#eef6f4"/>
    <text x="585" y="100" fontSize="32" fill={teal}>{header}</text>
    <text x="585" y="183" fontSize={question.length > 11 ? 37 : 42} fill={sub || check ? clay : ink}>{question}</text>
    {sub && <path d={'M460 201h' + 254 * fraction} stroke={clay} strokeWidth="5" strokeLinecap="round"/>}
    <text x="585" y="254" fontSize={note.length > 10 ? 29 : 32} fill={blue}>{note}</text>
  </g>;
}
