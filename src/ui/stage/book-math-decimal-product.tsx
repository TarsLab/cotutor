/**
 * 左边保留原式，右边算整数积。跟学时沿着列数小数位，独立作答只显示题中原有的数
 * 和孩子自己的输入。点位题每个按钮只管相邻两个数字之间的空隙。
 */
import type { Point } from '../../schema/book-lesson-story.ts';
import { decimalKeysMark } from '../../schema/book-math-decimal-keys.ts';
import { decimalWork, type DecimalProduct } from '../../schema/book-math-decimal-product.ts';

const navy = '#184661', teal = '#087463', rust = '#a44817';
type Row = { s: string; y: number; x: number; pitch: number; color?: string; size?: number };
function Digits({ s, y, x, pitch, color = navy, size = 40 }: Row) {
  const digits = s.replace('.', ''), p = s.indexOf('.');
  return <g fill={color} fontSize={Math.min(size, pitch * 1.23)}>
    {[...digits].map((v, i) => <text key={i} x={x - (digits.length - 1 - i) * pitch} y={y}>{v}</text>)}
    {p >= 0 && <circle cx={x - (digits.length - p - .5) * pitch} cy={y - 3} r={Math.min(5, pitch * .16)} fill={rust}/>}
  </g>;
}

function Problem({ a, b, right, pitch }: { a: string; b: string; right: number; pitch: number }) {
  return <>
    <Digits s={a} y={54} x={right} pitch={pitch}/>
    <Digits s={b} y={111} x={right} pitch={pitch}/>
    <text x={right - 258} y={111} fill={navy} fontSize="39">×</text>
    <path d={'M' + (right - 280) + ' 129 h309'} stroke={navy} strokeWidth={3}/>
  </>;
}

export const DecimalProductPicture = { decimalWork, Problem, Digits };

export function DotPaper({ choices, selected, id, disabled, choose }: {
  choices: string[]; selected: string[]; id: string; disabled: boolean; choose(i: number): void;
}) {
  const digits = choices[0].replace('.', ''), n = digits.length;
  return <div style={{ width:'100%', maxWidth: 365 }}>
    <svg viewBox={'0 0 ' + n * 60 + ' 61'} style={{ width:'100%', display:'block' }} role="img" aria-label={selected[0] ?? digits}>
      <g textAnchor="middle"><Digits s={selected[0] ?? digits} x={60 * n - 30} y={47} pitch={60} size={46}/></g>
    </svg>
    <div className="bk-math-options" data-paper-cell={id} role="group" aria-label="在数字之间点小数点" style={{ gap:0, flexWrap:'nowrap', paddingInline:(50 / n) + '%' }}>
      {choices.map((v, i) => <button key={v} type="button" aria-pressed={selected.includes(v)} aria-label={v} disabled={disabled}
        style={{ padding:0, minWidth:0, width:(100 / (n - 1)) + '%', flexShrink:0, borderRadius:12 }}
        onClick={() => choose(i)}>•</button>)}
    </div>
  </div>;
}

// 只以输入的位数决定列宽，不根据标准结果的位数留空。
export function DecimalProductLab({ tool, input }: { tool: DecimalProduct; input: Point[][][] }) {
  const w = decimalWork(tool), offset = w.fields.findIndex(f => f.type === '数');
  const read = (i: number) => (decimalKeysMark('等值', input[i] ?? []) ?? '').slice(-12);
  const raw = tool.work ? w.partials.map((_, i) => read(i)) : [];
  const line = raw.length ? 150 + raw.length * 50 : 132;
  const product = read(offset), width = Math.max(7, tool.a.length, tool.b.length, product.length, ...raw.map(v => v.length));
  const pitch = Math.min(37, 244 / width);
  return <svg style={{display:'block', width:'100%', maxWidth:302, margin:'auto'}} viewBox={'0 0 340 ' + (line + 73)}
    role="img" aria-label="按末位排竖式，显示自己写的数">
    <g textAnchor="middle">
      <Problem a={tool.a} b={tool.b} right={301} pitch={pitch}/>
      {raw.map((value, i) => <Digits key={i} x={301} pitch={pitch} y={175 + i * 50} s={value} color={teal}/>)}
      {raw.length > 0 && <path d={'M21 ' + line + 'H330'} stroke={navy} strokeWidth={3}/>}
      <Digits x={301} pitch={pitch} y={line + 50} s={product} color={teal}/>
    </g>
  </svg>;
}
