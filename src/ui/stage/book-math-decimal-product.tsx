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

export function DecimalProductPicture({ tool: t, step, fraction }: { tool: DecimalProduct; step: number; fraction: number }) {
  const w = decimalWork(t);
  const partials = t.mode !== '点位' && w.partials.length > 1 ? w.partials : [];
  const at = step + fraction, after = 2 + partials.length + Number(t.mode !== '点位');
  const check = at >= after + 2 && t.mode === '验算', round = at >= after + 2 && w.rounded !== undefined;
  const pitch = Math.min(35, 265 / Math.max(w.fixed.length - Number(!!w.places), t.a.length, t.b.length));
  const moves = Math.min(1, Math.max(0, at - 1)), slide = Math.min(1, Math.max(0, at - after));
  const x = 323, right = 747, count = Math.floor(w.places * slide);
  const message = check ? '交换乘数，两次的积相同' : round ? w.demo[1] :
    slide === 1 && w.places ? (w.fixed === w.result || t.mode === '点位' ? '从右往左数 ' + w.places + ' 位' : '化简后是 ' + w.result) :
    at >= after ? w.places ? '从右边数，位数不够先补零' : '整数的积' :
    at < 1 ? '看看两个乘数' : at < 2 ? '先按整数算' :
    at < 2 + partials.length ? w.x.n + ' × ' + partials[Math.floor(at) - 2].digit : '算出整数积';
  return <g textAnchor="middle">
    <Problem a={t.a} b={t.b} pitch={pitch} right={x}/>
    {check ? <>
      <Problem a={t.b} b={t.a} pitch={pitch} right={right}/>
      <Digits x={right} y={244} pitch={pitch} s={w.result} color={teal}/>
    </> : <>
      {moves > 0 && <g opacity={moves}>
        <Problem a={String(w.x.n)} b={String(w.y.n)} right={right} pitch={pitch}/>
        {w.factors.slice(0, 2).map((v, i) => v !== '1' &&
          <g key={i} transform={'translate(404 ' + (27 + i * 55) + ')'} fill={rust}>
            <text fontSize={v.length > 3 ? 21 : 25} y={0}>×{v}</text>
            <path d="M-48 14h96l-13 -7m13 7l-13 7" stroke={rust} strokeWidth={3} fill="none"/>
          </g>)}
      </g>}
      {partials.map((p, i) => at >= 3 + i &&
        <Digits key={i} x={right - p.shift * pitch} y={161 + i * 126 / partials.length}
          pitch={pitch} s={p.value.slice(0, p.value.length - p.shift)} size={Math.min(36, 118 / partials.length)}
          color={i + 3 === Math.floor(at) ? rust : navy}/>)}
      {at >= after && <>
        {!!partials.length && <path d="M467 267h309" stroke={navy} strokeWidth="3"/>}
        <Digits x={right} y={partials.length ? 304 : 230} pitch={pitch} s={w.integer} color={teal}/>
      </>}
      {slide > 0 && w.places > 0 && <g transform="translate(405 216)" fill={rust}>
        <text fontSize={Math.min(26, 123 / w.factors[2].length)}>÷{w.factors[2]}</text>
        <path d="M48 15h-96l13 -7m-13 7l13 7" stroke={rust} strokeWidth={3} fill="none"/>
      </g>}
    </>}
    {at >= after && <g opacity={Math.min(1, slide * 4)}>
      {count > 0 && <rect x={x - pitch * (count - .45)} y="176" width={pitch * count} height="69" rx="8" fill="#ffedbb"/>}
      <Digits x={x} y={226} pitch={pitch} s={slide === 1 ? w.fixed : w.fixed.replace('.', '')} color={teal}/>
      {slide < 1 && <path d={'M' + (x + pitch * (.5 - w.places * slide)) + ' 186v55'} stroke={rust} strokeWidth={4}/>}
    </g>}
    <text x="190" y="301" fontSize={Math.min(31, 344 / message.length)} fill={navy}>{message}</text>
  </g>;
}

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
