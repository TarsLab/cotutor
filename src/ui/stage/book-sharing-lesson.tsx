/**
 * 表内除法的跟学图。成组的物品沿着手势依次圈起，轮流发放时逐轮从原处移走。
 * 只在读到对应数时点亮名字。所有标记都从当前动作和手势进度还原，回看不再播放。
 */
import { dealLayout } from '../../schema/book-sharing-steps.ts';
import type { SharingMaterial } from '../../schema/book-sharing-source.ts';
import { sharingBoard } from '../../schema/book-sharing-material.ts';
import { endpoints, marks, markAt, termAt } from '../../schema/book-sharing-cards.ts';
import { SharingFruit, SharingPiece } from './book-sharing-piece.tsx';
import { setCenter, sugarAt, sugarTarget, type SharingLessonPicture } from '../../schema/book-sharing-lesson.ts';

const teal = '#087970', pale = '#d7f5ec', amber = '#b45d14', gold = '#ffebba', ink = '#143f50';
const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const at = (x: number, y: number, scale = 1) => 'translate(' + x + ' ' + y + ') scale(' + scale + ')';
const mix = (a: number, b: number, f: number) => a + (b - a) * Math.max(0, f);
const lit = (f: number, n: number) => f < 0 ? 0 : 1 + Math.round(f * (n - 1));
type Scene<T extends SharingLessonPicture['display']> = Extract<SharingLessonPicture, { display: T }>;
type Props<T extends SharingLessonPicture['display']> = { picture: Scene<T>; step: number; fraction: number; demo: boolean };

function Sets({ picture, step, fraction, demo }: Props<'sets'>) {
  const { sizes, item, columns, vertical, labels, first, end } = picture;
  const rows = sizes.length / columns;
  const width = columns === 1 ? 730 : Math.min(292, 748 / columns);
  const height = rows === 1 ? 270 : 304 / rows;
  const labelHeight = rows === 1 ? 50 : 36;
  const box = height - labelHeight - 6;
  // 同一题的物品保持等大。逐排比较多少时，各排从同一个位置开始放。
  const largest = Math.max(...sizes);
  const h = vertical ? largest : largest > 3 && box > width * .57 ? 2 : 1;
  const widest = Math.ceil(largest / h);
  const spacing = Math.min(96, (width - 16) / widest, (box - 12) / h);
  const start = step ? (Math.floor(first / columns) + step) * columns : first;
  const count = demo ? end : start + lit(fraction, Math.min(end - start, columns - start % columns));
  return <>{sizes.map((size, i) => {
    const active = i < count;
    const dark = i < first ? amber : teal;
    const fill = i < first ? gold : pale;
    const w = columns === 1 ? widest : Math.ceil(size / h);
    const lines = Math.ceil(size / w);
    return <g key={i} transform={at(...setCenter(picture, i))}>
      <rect x={5 - width / 2} width={width - 10} y={-box / 2} height={box} rx="24"
        fill={active ? fill : '#f6f8f8'} stroke={active ? dark : '#d6e0e4'} strokeWidth={active ? 3.5 : 1.5}
        strokeDasharray={active ? undefined : '7 6'}/>
      {range(size).map(j => <g key={j} transform={at((j % w - (w - 1) / 2) * spacing,
        (Math.floor(j / w) - (lines - 1) / 2) * spacing, spacing / 53)}>
        <SharingPiece item={item} index={j}/>
      </g>)}
      {active && <text y={box / 2 + labelHeight * .76} fontSize={Math.min(labelHeight * .73, (width - 10) / labels[i].length)}
        fill={dark}>{labels[i]}</text>}
    </g>;
  })}</>;
}

function Deal({ picture, step, fraction, demo }: Props<'deal'>) {
  const { item, parts, total, begin, end } = picture;
  const { each, pitch, tray, source, slot, spacing } = dealLayout(total, parts);
  const round = demo ? end : begin + step;
  const scale = Math.min(1, (pitch - 30) / each / 52, spacing / 52);
  return <>
    {range(each).map(j => j >= round && <rect key={j} x={source(j * parts)[0] - spacing / 2 + 3} y="30"
      width={parts * spacing - 6} height="76" rx="19" fill={j === round && !demo ? gold : '#f1f4f6'}/>)}
    {range(parts).map(g => <g key={g} transform={at(tray(g), 228)}>
      <rect x={6 - pitch / 2} y="-45" width={pitch - 12} height="90" rx="33"
        fill={item === '小鱼' ? '#ccedf7' : round === each ? pale : '#fff4df'}
        stroke={round === each ? teal : amber} strokeWidth="3"/>
      {!demo && <circle cx={slot(round * parts + g)[0] - tray(g)} r="7" fill="#d7bc89"/>}
      {round > 0 && <text y="85" fontSize="32" fill={teal}>{round}</text>}
    </g>)}
    {range(total).map(i => {
      const batch = Math.floor(i / parts);
      const f = batch < round ? 1 : !demo && batch === round ? fraction : 0;
      const [x, y] = source(i), [u, v] = slot(i);
      return <g key={i} transform={at(mix(x, u, f), mix(y, v, f), scale)}>
        <SharingPiece item={item} index={i}/>
      </g>;
    })}
  </>;
}

function Move({ picture, step, fraction, demo }: Props<'move'>) {
  const { sizes, targets } = picture;
  const taken = demo ? targets.length : step;
  const scale = Math.max(...sizes) > 4 ? 1.1 : 1.3;
  return <>{sizes.map((n, g) => <g key={g}>
    <rect x={80 + 220 * g} y="46" width="200" height="201" rx="36" fill={demo ? pale : '#fff7e6'} stroke={demo ? teal : amber} strokeWidth="3"/>
    <text x={180 + 220 * g} y="308" fill={ink}>{g === 2 ? n - taken : n + targets.slice(0, taken).filter(t => t === g).length} 块</text>
  </g>)}
  {sizes.map((n, g) => range(n).map(i => {
    const j = g === 2 ? n - 1 - i : -1;
    const from = sugarAt(g, i, n);
    const to = targets[j] !== undefined ? sugarTarget(picture, j) : from;
    const f = j < taken ? 1 : j === step ? fraction : 0;
    return <g key={g * 6 + i} transform={at(mix(from[0], to[0], f), mix(from[1], to[1], f), scale)}><SharingPiece item="糖" index={i}/></g>;
  }))}</>;
}

function Formula({ picture, step, fraction, demo }: Props<'formula'>) {
  const { order, labels, line, read } = picture;
  const n = demo ? order.length : read ? lit(fraction, order.length) : step + Number(fraction >= 0);
  return <>{line.map((text, i) => {
    const selected = order.slice(0, n).includes(i);
    return <g key={i} transform={at(...termAt(i))}>
      <rect x="-56" y="-55" width="112" height="110" rx="18" fill={selected ? pale : '#f1f5f7'}/>
      <text fontSize="58" y="19" fill={selected ? teal : ink}>{text}</text>
      {selected && <>
        <path d="M0 63V100" stroke={teal} strokeWidth="4" strokeDasharray="4 6"/>
        <text fontSize="36" y="147" fill={teal}>{labels[i]}</text>
      </>}
    </g>;
  })}</>;
}

function Blank({ picture, step, fraction, demo }: Props<'blank'>) {
  const { line, answer, clue, at: k, operator, flower } = picture;
  const f = demo ? 1 : step ? fraction : -1;
  const [x, y] = termAt(k);
  return <>
    {line.map((value, i) => <g key={i} transform={at(...termAt(i))}>
      {operator && i === 4 && (step > 0 || fraction >= 0) && <rect x="-54" y="-54" width="108" height="108" rx="18" fill={gold}/>}
      {i === k && (flower && f < 1 ? <g transform="translate(0 12) scale(2.35)">
        <SharingPiece item="花" index={0}/>
      </g> : <rect x="-55" y="-54" width="110" height="108" rx={operator ? 54 : 14}
        fill={f === 1 ? pale : '#fff'} stroke={teal} strokeWidth="3" strokeDasharray={f === 1 ? undefined : '8 5'}/>)}
      {(i !== k || f === 1) && <text y="21" fontSize="62" fill={i === k ? teal : ink}>{value}</text>}
    </g>)}
    {operator ? marks.map((symbol, i) => {
      const [u, v] = markAt(i);
      return <g key={symbol}>
        <rect x={u - 54} y={v - 54} width="108" height="108" rx="18" fill={step && symbol === answer ? gold : '#e8f2f6'}/>
        {symbol === answer && f >= 0 ? f < 1 && <text x={mix(u, x, f)} y={mix(v, y, f) + 22} fontSize="64" fill={teal}>{symbol}</text>
          : <text x={u} y={v + 22} fontSize="64" fill={ink}>{symbol}</text>}
      </g>;
    }) : step > 0 && <g>
      <rect x="164" y="204" width="472" height="114" rx="24" fill={gold}/>
      <text x="400" y="279" fontSize="53" fill={amber}>{f === 1 ? clue.replace('□', answer) : clue}</text>
      {f > 0 && <path d={'M230 295h' + 340 * f} stroke={amber} strokeWidth="5" strokeLinecap="round"/>}
    </g>}
  </>;
}

function Fruit({ material }: { material: SharingMaterial['fruit'] }) {
  return <>
    {[0, 1].map(row => <g key={row} transform={at(28 + row * 400, 18)}><SharingFruit row={row} material={material}/></g>)}
    {material.expressions.map((expr, i) => <g key={expr} transform={at(118 + i * 188, 285)}>
      <rect x="-74" y="-36" width="148" height="72" rx="21" fill="white" stroke={teal} strokeWidth="2"/>
      <text y="13" fill={ink} fontSize="41">{expr}</text>
    </g>)}
  </>;
}

function Match({ picture, fraction, demo }: Props<'match'>) {
  const route = endpoints(picture);
  const [x, y] = route.from, [u, v] = route.to;
  const { skip, material } = picture;
  const { sources, targets } = sharingBoard(material);
  const f = demo ? 1 : fraction;
  return <>
    {'pineapples' in material ? <Fruit material={material}/> : <>{sources.map((expr, i) => <g key={i} transform={at(0, 62 + i * 107)}>
      <rect x="8" y="-42" width="296" height="84" rx="24" fill={pale}/>
      <text x="162" y="12" fill={ink} fontSize="35">{expr}</text>
      <rect x="446" y="-42" width="346" height="84" rx="24" fill={gold}/>
      <text x="619" y="11" fill={ink} fontSize="32">{targets[i]}</text>
    </g>)}</>}
    {f >= 0 && <>
      <circle cx={x} cy={y} r="9" fill={teal}/>
      {!skip && <path d={'M' + x + ' ' + y + 'L' + mix(x, u, f) + ' ' + mix(y, v, f)} stroke={teal} strokeWidth="7" strokeLinecap="round"/>}
    </>}
  </>;
}

export function SharingLessonIllustration({ picture, ...progress }: Props<SharingLessonPicture['display']>) {
  const { fraction, demo, step } = progress;
  const f = demo ? 1 : Math.max(0, fraction);
  switch (picture.display) {
    case 'sets': return <Sets picture={picture} {...progress}/>;
    case 'deal': return <Deal picture={picture} {...progress}/>;
    case 'move': return <Move picture={picture} {...progress}/>;
    case 'formula': return <Formula picture={picture} {...progress}/>;
    case 'blank': return <Blank picture={picture} {...progress}/>;
    case 'match': return <Match picture={picture} {...progress}/>;
    case 'sign': return <g stroke={teal} strokeWidth="26" strokeLinecap="round">
      <path d="M275 170H525" stroke="#d4e2e5"/>
      <path d={'M275 170h' + 250 * (step ? 1 : f)}/>
      {[69, 271].map((y, i) => <circle key={y} cx="400" cy={y} r="25" stroke="none"
        fill={step > i + 1 || step === i + 1 && fraction >= 0 ? teal : '#d4e2e5'}/>)}
    </g>;
    case 'join': return <g>
      <path d={'M236 125l' + 328 * f + ' ' + 98 * f} stroke={teal} strokeWidth="8"/>
      <rect x="29" y="38" width="368" height="112" rx="26" fill={gold}/>
      <text x="213" y="107" fontSize="42" fill={ink}>{picture.left}</text>
      <rect x="402" y="196" width="368" height="112" rx="26" fill={f === 1 ? pale : '#ecf1f3'}/>
      <text x="586" y="267" fontSize="46" fill={ink}>{picture.right}</text>
    </g>;
  }
}
