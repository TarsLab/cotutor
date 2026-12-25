/**
 * 单元练习的应用题图示。把需要换算的量按实物分组，拖动中显示变化，
 * 已讲完的小问和当前帧共用图示，避免回看时丢掉连接头、数位或价钱的对应关系。
 */
import type { Material } from '../../schema/book-exercise-material.ts';
import { reversedDividend } from '../../schema/book-review.ts';
import { ballX, bookX, corner, type ReviewPicture } from '../../schema/book-review-steps.ts';

const ink = '#173e4b', green = '#08766d', mint = '#d7f2e8', warm = '#b14d0d', honey = '#ffedc9';
const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const at = (x: number, y: number) => 'translate(' + x + ' ' + y + ')';
type Progress = { index: number; step: number; fraction: number };
// 未按下时不亮起第一件。松手后本次完整，下一句还没开始。
const lit = (n: number, fraction: number) => fraction < 0 ? 0 : 1 + Math.round(fraction * (n - 1));

function Books({ index, step, fraction, material }: Progress & { material: Material['books'] }) {
  const { total, teams, people, words: w } = material;
  const groups = index ? people : teams, per = index ? total / teams / people : total / teams;
  const width = Math.min(208, 640 / groups - 6), cols = Math.min(4, per), rows = Math.ceil(per / cols);
  const scale = Math.min(1, width / (cols * 48), 152 / (rows * 65));
  const n = step ? groups : lit(groups, fraction);
  return <>
    <text x="400" y="43" fill={ink} fontSize="36">{index ? '这一' + w.group + '的 ' + total / teams : '一共 ' + total} {w.units[0]}{w.item}</text>
    {range(groups).map(i => <g key={i} transform={at(bookX(groups, i), 157)}>
      <rect x={-width / 2} y="-81" width={width} height="162" rx="18" strokeWidth="3"
        stroke={i < n ? green : '#c4d4d3'} fill={i < n ? i === 0 && step > 0 ? honey : mint : 'transparent'}/>
      {range(per).map(j => <g key={j} transform={at((j % cols - (cols - 1) / 2) * 46 * scale,
        (Math.floor(j / cols) - (rows - 1) / 2) * 65 * scale) + ' scale(' + scale + ')'}>
        {w.icon === 'dots' ? <circle r="18" fill={green}/> : <>
          <rect x="-18" y="-26" width="36" height="54" rx="5" fill="white" stroke={green} strokeWidth="2"/>
          <rect x="-18" y="-27" width="36" height="49" rx="4" fill="#37979e"/>
          <path d="M-11 -25V21" stroke="#196975" strokeWidth="2"/>
          <path d="M-6 -15H12" stroke="white" strokeWidth="4"/>
        </>}
      </g>)}
      <text y="126" fontSize={Math.min(30, width / 3)} fill={ink}>第 {i + 1} {index ? w.member : w.group}</text>
    </g>)}
  </>;
}

function Frame({ index, step, fraction, material }: Progress & { material: Material['frame'] }) {
  const n = step > 1 ? 2 : lit(2, fraction);
  const count = material.connectors / 8, pitch = 244 / (count - 1);
  const groups = step > 1 ? count : step === 1 ? lit(count, fraction) : 0;
  const sides = [0, 1];
  return <>
    {sides.flatMap(r => sides.flatMap(b => sides.map(c => {
      const [x, y] = corner(r, b, c);
      const [u, v] = corner(r, b, 1 - c);
      return <g key={4 * r + 2 * b + c} strokeWidth="7" stroke="#93ae51">
        {!c && <line x1={x} y1={y} x2={u} y2={v}/>}
        {!r && <path d={'M' + x + ' ' + y + 'v166'}/>}
        {!b && <path d={'M' + x + ' ' + y + 'l96 -78'}/>}
      </g>;
    })))}
    {sides.flatMap(r => sides.flatMap(b => sides.map(c => {
      const [x, y] = corner(r, b, c);
      const active = r < index || r === index && (b < step || b === step && c < n);
      return <g key={4 * r + 2 * b + c} transform={at(x, y)}>
        <circle r="23" fill={active ? honey : 'white'} stroke={active ? warm : '#758975'} strokeWidth="3"/>
        {active && <text y="9" fontSize="25" fill={warm}>{2 * b + c + 1}</text>}
      </g>;
    })))}
    {index < 2 ? <g fill={ink} fontSize="35">
      <text x="594" y="145">上面　{index || step > 1 ? '4' : '□'} {material.words.jointUnit}</text>
      {index === 1 && <text x="594" y="217">下面　{step > 1 ? '4' : '□'} {material.words.jointUnit}</text>}
    </g> : range(count).map(i => <g key={i} transform={at(496, 45 + i * pitch) + ' scale(1 ' + Math.min(1, pitch / 54) + ')'}>
      {i < groups && <rect x="-22" y="-25" width="275" height="50" rx="20" fill={mint}/>}
      {range(8).map(j => {
        const active = i < groups || !i && (step || j < lit(8, fraction));
        return <circle key={j} cx={j * 33} r="12" stroke={active ? warm : '#8a9789'} fill={active ? honey : 'white'} strokeWidth="2"/>;
      })}
    </g>)}
  </>;
}

const colors = ['#add447', '#dd4c49', '#4376c8', '#ffaf39', '#37b7ad', '#ac83cd'];
function Face({ color, side }: { color: string; side: number }) {
  const pitch = 96 / side;
  return <>{range(side * side).map(i => <rect key={i} x={i % side * pitch - 47} y={Math.floor(i / side) * pitch - 47}
    width={pitch - 2} height={pitch - 2} fill={color} rx="4"/>)}</>;
}
function CubeModel({ side }: { side: number }) {
  return <>
    <g transform="matrix(1.4 .6 0 1.5 -67 29)"><Face side={side} color={colors[0]}/></g>
    <g transform="matrix(1.4 -.6 0 1.5 67 29)"><Face side={side} color={colors[2]}/></g>
    <g transform="matrix(1.4 .6 -1.4 .6 0 -72)"><Face side={side} color={colors[1]}/></g>
  </>;
}
function Cube({ index, step, fraction, material }: Progress & { material: Material['cube'] }) {
  const t = step ? 1 : Math.max(0, fraction);
  const { side, price, faces, buy, words: w } = material;
  const second = step > 1 ? 1 : step === 1 ? Math.max(0, fraction) : 0;
  return <>
    <g transform={at(209, 170)}><CubeModel side={side}/></g>
    {index === 0 && [faces + ' 个面', '每面 ' + side ** 2 + ' ' + w.tileUnit + w.tile, '一' + w.itemUnit + w.item + ' ' + price + ' ' + w.money[0]].map((label, i) => <g key={i} transform={at(452, 68 + i * 100)}>
      <rect x="-32" y="-37" width="357" height="74" rx="18" fill={i < 2 && (step || t > 0) ? mint : '#f1f3f4'}/>
      <text y="11" fill={ink} textAnchor="start" fontSize={Math.min(33, 333 / label.length)}>{label}</text>
    </g>)}
    {index === 1 && colors.map((color, i) => {
      const x = 452 + i % 3 * 126, y = i < 3 ? 89 : 248;
      return <g key={i} transform={at(209 + (x - 209) * t, 170 + (y - 170) * t)}>
        <rect x="-54" y="-54" width="108" height="108" rx="12" stroke={step && i % 3 < Math.round(3 * second) ? green : 'transparent'}
          strokeWidth="4" fill={t ? 'white' : 'transparent'}/>
        <g opacity={t}><Face side={side} color={color}/></g>
      </g>;
    })}
    {index === 2 && <>
      <text x="209" y="330" fill={green} fontSize="31">{price} {w.money[0]}</text>
      {step === 0 ? <g transform={at(583, 170)}>
        <rect x="-122" y="-45" width="244" height="90" rx="21" fill={honey}/>
        <text y="12" fontSize="38" fill={warm}>每{w.itemUnit} {price} {w.money[0]}</text>
      </g> : <>
        {range(buy - 1).map(i => <g key={i} transform={at(209 + 374 * second, 170 + (i - (buy - 2) / 2) * 285 / (buy - 1)) +
          ' scale(' + 1 / (buy - 1) + ')'}><CubeModel side={side}/></g>)}
        {second === 1 && <text x="583" y="330" fill={green} fontSize="31">{price * (buy - 1)} {w.money[0]}</text>}
      </>}
    </>}
  </>;
}

function Reverse({ index, step, fraction, material }: Progress & { material: Material['reverse'] }) {
  const t = step ? 1 : Math.max(0, fraction);
  const { seen, quotient } = reversedDividend(material);
  return <g textAnchor="middle" fill={ink}>
    <text x="165" y="55" fontSize="35">十位</text>
    <text x="274" y="55" fontSize="35">个位</text>
    {[165, 274].map(x => <rect key={x} x={x - 48} y="96" width="96" height="138" rx="18" fill={mint}/>)}
    <g fontSize="76">
      {index || t === 1 ? String(seen).split('').map((d, j) => {
        const swap = index === 2 ? 1 : index === 1 ? t : 0;
        return <text key={j} x={165 + (j ? 1 - swap : swap) * 109} y={189 + (j ? 50 : -50) * Math.sin(Math.PI * swap)}
          fill={j ? green : warm}>{d}</text>;
      }) : <text x="220" y="190">？</text>}
      <text x="373" y="190">÷</text>
      <text x="460" y="190">{material.divisor}</text>
      <text x="543" y="190">=</text>
      <text x="625" y="190">{index === 0 || index === 1 && !t ? material.misread : index === 2 && t === 1 ? quotient : '□'}</text>
    </g>
    <text x="400" y="306" fontSize="33" fill={green}>
      {index === 0 ? material.student + '看到的算式' : index === 1 ? material.student + '看成了 ' + seen : '原来的算式'}
    </text>
  </g>;
}

type ExchangeWords = Material['balls']['words'];
type Goods = 'source' | 'common' | 'target';
function GoodsIcon({ kind, words }: { kind: Goods; words: ExchangeWords }) {
  if (words.icon === 'labels') {
    const { item } = words[kind];
    return <g>
      <rect x="-24" y="-21" width="48" height="42" rx="9" fill={kind === 'source' ? honey : kind === 'common' ? mint : '#e4ebfa'}/>
      <text y="6" fill={ink} fontSize={item.length > 2 ? 15 : 21}>{item}</text>
    </g>;
  }
  const football = kind === 'source', beach = kind === 'common';
  return <g stroke={ink} strokeWidth="1.6" strokeLinejoin="round">
    <circle r="24" fill={football ? 'white' : beach ? '#fff8d9' : '#ff9e49'}/>
    {football ? <g fill={ink}>
      <path d="M0 -10L10 -3 6 9H-6L-10 -3Z"/>
      {range(5).map(i => <path key={i} transform={'rotate(' + i * 72 + ')'} d="M-8 -22L0 -15L8 -22Q0 -25 -8 -22M0 -15V-9"/>)}
    </g> : beach ? <>
      <path d="M-20 -13Q-1 -13 19 15Q23 9 24 0Q2 -17 -20 -13" fill="#ff8464"/>
      <path d="M-18 16Q-13 -5 -1 -5Q11 4 16 18Q-1 31 -18 16" fill="#5278b6"/>
    </> : <path d="M-24 -1H24M0 -24V24M-18 -16Q-1 0 -18 16M18 -16Q1 0 18 16" fill="none"/>}
  </g>;
}

function Balls({ index, step, fraction, material }: Progress & { material: Material['balls'] }) {
  const { football, footballs, basket } = material;
  const n = index ? basket : football, total = footballs * football / basket;
  const scale = Math.min(1, 5 / n);
  if (index === 0 || index === 2) return <>
    <text x="400" y="54" fill={ink} fontSize="33">价钱相同</text>
    <g transform="translate(128 169) scale(2.4)"><GoodsIcon words={material.words} kind={index ? 'target' : 'source'}/></g>
    <text x="252" y="193" fill={ink} fontSize="72">=</text>
    {range(n).map(i => <g key={i} transform={at(ballX(n, i), 169)}>
      <g transform={'scale(' + 1.7 * scale + ')'}><GoodsIcon words={material.words} kind="common"/></g>
      {(step > 0 || i < lit(n, fraction)) && <text y="93" fill={green} fontSize="37">{i + 1}</text>}
    </g>)}
  </>;
  if (index === 1) return <>{range(footballs).map(i => {
    const active = step === 2 || i === 0 || step === 1 && i < lit(footballs, fraction);
    return <g key={i} transform={at(92 + i * 616 / (footballs - 1), 64)}>
      <g transform="scale(1.25)"><GoodsIcon words={material.words} kind="source"/></g>
      <rect x="-36" y="39" width="72" height="192" rx="20" fill={active ? mint : '#f0f2f1'}/>
      {range(football).map(j => <g key={j} transform={at(0, 72 + 126 * j / (football - 1)) + ' scale(' + Math.min(1, 2.5 / (football - 1)) + ')'} opacity={active && (step || j < lit(football, fraction)) ? 1 : .17}>
        <GoodsIcon words={material.words} kind="common"/>
      </g>)}
    </g>;
  })}</>;
  const groups = step > 1 ? total : step === 1 ? lit(total, fraction) : 0;
  return <>{range(total).map(i => <g key={i} transform={at(0, 40 + 260 * i / (total - 1)) + ' scale(1 ' + Math.min(1, 5 / (total - 1)) + ')'}>
    {(i < groups || !i && (step > 0 || fraction >= 0)) &&
      <rect x="18" y="-24" width="336" height="48" rx="21" fill={mint}/>}
    {range(basket).map(j => <g key={j} transform={at(52 + j * 264 / (basket - 1), 0) + ' scale(.84)'}><GoodsIcon words={material.words} kind="common"/></g>)}
    {i < groups && <>
      <text x="444" y="12" fill={ink} fontSize="36">=</text>
      <g transform={at(566, 0)}><GoodsIcon words={material.words} kind="target"/></g>
      <text x="656" y="11" fill={green} fontSize="31">{i + 1}</text>
    </>}
  </g>)}</>;
}

function Reflection({ index, step, fraction, material }: Progress & { material: Material['reflection'] }) {
  const t = step ? 1 : Math.max(0, fraction);
  const { football, footballs, basket, prompts } = material, total = footballs * football;
  if (index === 0) return <g fill={ink} fontSize="38">
    <path d="M140 50H660Q691 50 691 81V225Q691 256 660 256H230L155 304L173 256H140Q109 256 109 225V81Q109 50 140 50" fill={mint}/>
    <text x="400" y="131">{prompts[0]}</text><text x="400" y="213">{prompts[1]}</text>
  </g>;
  if (index === 1) return <g fill={ink} fontSize="52">
    <rect x="185" y="33" width="430" height="114" rx="21" fill={honey}/>
    <rect x="185" y="189" width="430" height="114" rx="21" fill={mint}/>
    <text x="400" y="108">{football} × {footballs} = {total}</text>
    <text x="400" y="264">{step ? total + ' ÷ ' + football + ' = ' + footballs : '□ ÷ ' + football + ' = □'}</text>
    {t > 0 && t < 1 && <text x={487 - 174 * t} y={108 + 156 * t} fill={warm}>{total}</text>}
  </g>;
  const kinds: Goods[] = ['source', 'common', 'target'];
  return <>{kinds.map((kind, i) => <g key={i} transform={at(145 + i * 255, 168)}>
    <g transform="scale(2.5)"><GoodsIcon words={material.words} kind={kind}/></g>
    <text y="128" fontSize="36" fill={green}>{i <= step ? [footballs, total, total / basket][i] : '□'} {material.words[kind].units[0]}</text>
  </g>)}</>;
}

export function ReviewStory({ picture, ...p }: Progress & { picture: ReviewPicture }) {
  switch (picture.task) {
    case 'books': return <Books {...p} material={picture.material}/>;
    case 'frame': return <Frame {...p} material={picture.material}/>;
    case 'cube': return <Cube {...p} material={picture.material}/>;
    case 'reverse': return <Reverse {...p} material={picture.material}/>;
    case 'balls': return <Balls {...p} material={picture.material}/>;
    case 'reflection': return <Reflection {...p} material={picture.material}/>;
  }
}
