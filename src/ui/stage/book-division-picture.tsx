/**
 * 乘除法跟做教具，与课堂提问和配音用同一份分步稿。方格和圆片留在原位，只改成组的方向。
 * 划一组时逐个点亮，接着划过其他组时显示组数。右侧保留已得到的关系，便于和下一步对照。
 */
import type { DivisionPicture } from '../../schema/book-lesson-steps.ts';
import { arrayLayout, arraySlot, gateX, triangle } from '../../schema/book-lesson-geometry.ts';

const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const ink = '#143f4e', green = '#137d72', blue = '#2769a4', gold = '#ad511c';
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
type View<K extends DivisionPicture['kind']> = Extract<DivisionPicture, { kind: K }> & { step: number; fraction: number };

function Line({ y, text, color, selected, slot }: { y: number; text: string; color: string; selected: boolean; slot?: number }) {
  const [expression, result] = text.split(' = ');
  return <g transform={'translate(600 ' + y + ')'}>
    <rect x="-146" y="-33" width="292" height="66" rx="16"
      fill={selected ? (color === green ? '#def5ea' : color === blue ? '#e4f1fd' : '#fff0d7') : '#f5f7f7'}/>
    <text y="13" fill={selected ? color : ink} fontSize="37">{slot === undefined ? text : <>
      <tspan x="-24">{expression} =</tspan><tspan x={slot - 600}>{result}</tspan>
    </>}</text>
  </g>;
}

function Groups({ rows, cols, item, vertical, step: stage, fraction }: View<'array'>) {
  const { x, y, pitch } = arrayLayout(rows, cols);
  const each = vertical ? rows : cols, groups = vertical ? cols : rows;
  const lit = stage >= 2 ? groups : stage === 1 ? 1 + Math.round(fraction * (groups - 1)) : 0;
  const color = vertical ? green : blue, pale = vertical ? '#c6f0dd' : '#cae6fd';
  const square = item === 'square', disc = item === 'disc';
  return <>
    {range(groups).map(i => {
      const left = x(vertical ? i : 0) - pitch / 2, top = y(vertical ? 0 : i) - pitch / 2;
      const w = vertical ? pitch : pitch * cols, h = vertical ? pitch * rows : pitch;
      return <g key={i}>
        {!square && i < lit && <rect x={left} y={top} width={w} height={h} rx={pitch / 2} fill={pale}/>}
        {range(each).map(j => {
          const cx = x(vertical ? i : j), cy = y(vertical ? j : i);
          const on = i < lit || (stage === 0 && i === 0 && j < Math.ceil(fraction * each));
          return square ? <rect key={j} x={cx - pitch / 2} y={cy - pitch / 2} width={pitch} height={pitch}
            fill={on ? pale : '#fff6e9'} stroke={on ? color : '#e78d78'} strokeWidth="1.2"/>
            : <circle key={j} cx={cx} cy={cy} r={pitch * .328}
              fill={on ? color : disc ? '#a5dfe8' : '#b3c9d6'} stroke={disc ? '#426c78' : 'none'} strokeWidth="1.5"/>;
        })}
        {i < lit && <>
          <rect x={left + 1.6} y={top + 1.6} width={w - 3.2} height={h - 3.2}
            rx={square ? 8 : pitch / 2} stroke={color} strokeWidth="2.8" fill="none"/>
          <text x={vertical ? x(i) : left + w + 21} y={vertical ? top + h + 32 : y(i) + 9}
            fontSize="27" fill={color}>{i + 1}</text>
        </>}
      </g>;
    })}
  </>;
}

function ArrayModel(props: View<'array'> & { demo: boolean }) {
  const { rows, cols, vertical: first, turn, item, lines, step, fraction } = props;
  // 上一圈划完后先留一帧读完算式，再换方向。最后把两种分法并列，各对准下方的一条除法。
  const turned = turn && step >= 3;
  const stage = turned ? step - 3 : step, vertical = turned ? !first : first;
  const square = item === 'square';
  if (square && props.demo) return <>
    {[rows > cols, rows < cols].map((byColumn, i) => <g key={i} transform={'translate(' + (i * 400 - (byColumn ? 11 : 25)) + ' 0)'}>
      <Groups {...props} vertical={byColumn}/>
    </g>)}
  </>;
  const color = vertical ? green : blue;
  const target = lines.findIndex(line => line.pick && line.reveal === step + 1);
  const current = target >= 0 ? target : square ? (turned || !turn ? 2 : step ? 1 : 0) : Math.min(stage, lines.length - 1);
  const lit = stage >= 2 ? cols : stage === 1 ? 1 + Math.round(fraction * (cols - 1)) : 0;
  return <>
    <Groups {...props} vertical={vertical} step={stage}/>
    {lines.length === 1 && <text x="600" y="120" fill={color} fontSize="35">{lit || '□'} 个 {rows}</text>}
    {lines.map(({ prompt, answer, reveal, pick }, i) => <Line key={i} slot={pick ? arraySlot(i)[0] : undefined}
      y={arraySlot(i, lines.length)[1]}
      text={step >= reveal ? answer : prompt} selected={current === i}
      color={square ? (i === 0 ? gold : i === 1 ? (rows > cols ? green : blue) : (rows > cols ? blue : green)) : color}/>)}
  </>;
}

function Machine({ total, each, first, step, fraction }: View<'machine'>) {
  const groups = total / each, lit = step >= 2 ? groups : step === 1 ? Math.ceil(groups * fraction) : 0;
  const color = first ? green : blue;
  return <>
    <path d="M147 165H655m-15 -12 15 12-15 12" stroke={color} strokeWidth="5" fill="none" strokeLinecap="round"/>
    <rect x="190" y="34" width="420" height="293" rx="36" fill="#f3f8f8" stroke={color} strokeWidth="3"/>
    <rect x="336" y="5" width="128" height="53" rx="24" fill={color}/>
    <text x="400" y="44" fill="white" fontSize="36">÷ {each}</text>
    <circle cx="105" cy="165" r="47" fill="#fff2d4" stroke="#d69d56" strokeWidth="2"/>
    <text x="105" y="180" fontSize="43" fill={gold}>{total}</text>
    <rect x="654" y="120" width="90" height="90" rx="12" fill="#fff" stroke={color} strokeWidth="3"/>
    {step > 0 ? range(groups).map(i => <g key={i} transform={'translate(' + gateX(i, groups) + ' 165)'}>
      {i < lit && <rect x={groups > 7 ? -19 : -25} y={-each * 11.5} width={groups > 7 ? 38 : 50} height={each * 23} rx="21"
        fill="#fff" stroke={color} strokeWidth="2.5"/>}
      {range(each).map(j => <circle key={j} cy={(j - (each - 1) / 2) * 22.5} r="8.3" fill={i < lit ? color : '#97b9c6'}/>)}
      {i < lit && <text y="144" fontSize="28" fill={color}>{i + 1}</text>}
    </g>) : <>
      <circle cx="400" cy="165" r="50" fill="white" stroke={color} strokeWidth="2.5" strokeDasharray="6 7"/>
      {fraction > 0 && <g transform={'translate(' + mix(105, 400, fraction) + ' 165)'}>
        <circle r="45" fill="#fff2d4" stroke="#d69d56" strokeWidth="2"/>
        <text y="15" fontSize="43" fill={gold}>{total}</text>
      </g>}
    </>}
    {step >= 2 && <text x="699" y="181" fontSize="46" fill={color}>{groups}</text>}
  </>;
}

function Card({ a, b, equations, step, fraction, demo }: View<'formula'> & { demo: boolean }) {
  const [top, left, right] = triangle;
  const change = step > 1 ? 1 : fraction;
  const spot = (value: number, x: number, y: number, color: string) => <g transform={'translate(' + x + ' ' + y + ')'}>
    <circle r="48" fill="#fff" stroke={color} strokeWidth="4"/>
    <text y="16" fill={color} fontSize="48">{value}</text>
  </g>;
  return <>
    {step === 0 ? <g transform="translate(221 165)">
      <rect x="-148" y="-85" width="296" height="170" rx="24" fill="#ccdfe9" transform="rotate(-8)"/>
      <rect x="-148" y="-85" width="296" height="170" rx="24" fill={blue}/>
      <rect x="-136" y="-73" width="272" height="146" rx="17" stroke="white" strokeWidth="2" fill="none"/>
      <path d="M0 -50L50 0L0 50L-50 0Z" fill="#bfdcef"/>
    </g> : <g transform={demo ? 'translate(179 0)' : undefined}>
      <path d="M95 249L221 72L347 249Z" fill="#f4f8f7" stroke="#bccdd5" strokeWidth="5" strokeLinejoin="round"/>
      {step >= 3 && <line x1={top[0]} y1={top[1]} x2={right[0]} y2={right[1]} stroke={green} strokeWidth="7"/>}
      {step >= 4 && <line x1={top[0]} y1={top[1]} x2={left[0]} y2={left[1]} stroke={blue} strokeWidth="7"/>}
      {spot(a * b, ...top, gold)}
      {spot(a, mix(left[0], right[0], change), left[1] - 68 * Math.sin(change * Math.PI), green)}
      {spot(b, mix(right[0], left[0], change), right[1] + 40 * Math.sin(change * Math.PI), blue)}
      {demo && <g fontSize="31">
        <text x="306" y="84" fill={gold}>积</text>
        <text x="2" y="260" fill={blue}>乘数</text>
        <text x="442" y="260" fill={green}>乘数</text>
      </g>}
    </g>}
    {!demo && equations.map((s, i) => <Line key={s} y={50 + i * 79} selected={i === step - 1}
      text={i < step ? s : i < 2 ? '□ × □ = □' : '□ ÷ □ = □'} color={i < 2 ? gold : i === 2 ? green : blue}/>)}
  </>;
}

export function DivisionIllustration({ picture, step, fraction, demo }: {
  picture: DivisionPicture; step: number; fraction: number; demo: boolean;
}) {
  switch (picture.kind) {
    case 'array': return <ArrayModel {...picture} step={step} fraction={fraction} demo={demo}/>;
    case 'machine': return <Machine {...picture} step={step} fraction={fraction}/>;
    case 'formula': return <Card {...picture} step={step} fraction={fraction} demo={demo}/>;
  }
}
