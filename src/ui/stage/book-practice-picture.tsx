/**
 * 复习练习的跟学板书。手指扫过的盘、行、绳子和卡片就地变色。
 * 每幅定格只取当前小问和已演示的步骤，卷面上孩子自己的答案不参加绘制。
 */
import type { PracticeMaterial } from '../../schema/book-practice-source.ts';
import { factModel } from '../../schema/book-practice-lines.ts';
import { cardNumber } from '../../schema/book-practice-tables.ts';
import { cardAt, cardBoard, dishX, dotX, factAt, matchLane, matchRoute, mixedAt, rowY, sachetLayout, symbolAt, type PracticePicture } from '../../schema/book-practice-steps.ts';
import { LengthIllustration } from './book-length-picture.tsx';
import { SituationIllustration } from './book-situation-picture.tsx';

const ink = '#163e4b', green = '#08766d', mint = '#d5f3eb', warm = '#ae4c0e', honey = '#ffedc9';
type Progress = { index: number; step: number; fraction: number };
const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const at = (x: number, y: number) => 'translate(' + x + ' ' + y + ')';
const lit = (t: number, n: number) => t < 0 ? 0 : 1 + Math.round(t * (n - 1));
const mix = (a: number, b: number, t: number) => a + (b - a) * Math.max(t, 0);
const progress = (step: number, fraction: number, i: number) => step > i ? 1 : step === i ? fraction : -1;

function Dishes({ index, step, fraction, material }: Progress & { material: PracticeMaterial['factsLife'] }) {
  const apples = index === material.expressions.length, share = !apples && factModel(material, index) === 'parts';
  const { first, b } = apples ? { first: material.example[1], b: material.example[0] } : factAt(material.expressions[index]);
  const n = share ? b : first, size = share ? first : b;
  const done = lit(progress(step, fraction, apples ? 1 : 0), n);
  const rounds = lit(progress(step, fraction, 1), size);
  return <>{range(n).map(i => {
    const active = i < done || apples && !i;
    const width = Math.min(apples ? 72 : 109, 690 / n), dy = Math.min(apples ? 62 : 48, 206 / size);
    return <g key={i} transform={at(dishX(i, n), 160)}>
      <rect x={-width / 2} y="-108" width={width} height="216" rx="37" stroke={active ? green : '#a3b9bc'}
        strokeWidth="3" fill={active ? mint : '#f4f9fb'}/>
      {range(size).map(j => <g key={j} transform={at(0, (j - (size - 1) / 2) * dy) + ' scale(' + Math.min(1, dy / (apples ? 46 : 38)) + ')'}>
        {apples && material.words.icon === 'apples' ? <>
          <path d="M0 -11C-22 -26 -30 -3 -15 14Q-11 19 0 16Q14 20 18 9C28 -10 15 -23 0 -11" fill="#e65547"/>
          <path d="M0 -11Q-4 -29 15 -26Q13 -13 0 -11" fill="#36834d"/>
        </> : <circle r="17" fill={active && (!share || !j || j < rounds) ? green : '#afc4ca'}/>}
      </g>)}
      {active && (!share || rounds > 0) && <text y="148" fill={green}>{share ? rounds + ' 个' : i + 1}</text>}
    </g>;
  })}</>;
}

function Calculation({ index, step, fraction, material }: Progress & { material: PracticeMaterial['factsLife'] }) {
  if (index === material.expressions.length) return <Dishes material={material} index={index} step={step} fraction={fraction}/>;
  const { a, b, extra, first, sign, division, value } = factAt(material.expressions[index]);
  if (division) return <Dishes material={material} index={index} step={step} fraction={fraction}/>;
  if (extra) return <g fontSize="58" fill={ink}>
    <rect x="146" y="40" width="266" height="98" rx="22" fill={mint}/>
    <text x="279" y="110" fill={green}>{a} × {b}</text>
    <text x="498" y="110">{sign} {extra}</text>
    <path d="M166 132H392" stroke={green} strokeWidth="6" strokeLinecap="round"
      pathLength="1" strokeDasharray={step ? '1 0' : Math.max(fraction, 0) + ' 1'}/>
    {step > 0 && <>
      <rect x="201" y="194" width="156" height="94" rx="22" fill={mint}/>
      <text x="498" y="261">{sign} {extra}</text>
      {(step > 1 || fraction >= 0) && <text x="279" y={mix(188, 261, progress(step, fraction, 1))} fill={green}>{first}</text>}
      <text x="688" y="261" fill={warm}>= {step > 1 ? value : '□'}</text>
    </>}
  </g>;
  const example = factModel(material, index) === 'countRows';
  const rows = lit(progress(step, fraction, example ? 1 : 0), b);
  const dots = example ? lit(progress(step, fraction, 0), a) : 0;
  return <>{range(b).map(r => <g key={r} transform={at(0, rowY(r, b))}>
    {r < rows && <>
      <rect x={dotX(0, a) - 29} y="-19" width={a * 55 + 3} height="38" rx="16" fill={r % 2 ? honey : mint}/>
      <text x={dotX(a - 1, a) + 85} y="10" fill={r % 2 ? warm : green} fontSize="29">{r + 1} 行</text>
    </>}
    {range(a).map(c => <circle key={c} cx={dotX(c, a)} r="14"
      fill={r < rows || !r && c < dots ? r % 2 ? warm : green : '#bbd1d5'}/>)}
  </g>)}</>;
}

const colors: Record<string, string> = { 红: '#ff8e81', 蓝: '#76d4f9', 绿: '#a8d962', 黄: '#ffcc58', 粉: '#ffa7c8' };
function Card({ cards, i, x, y, scale = 1 }: { cards: PracticeMaterial['classify']['cards']; i: number; x: number; y: number; scale?: number }) {
  const { color, angle, shape } = cards[i];
  const triangle = shape === '三角形', square = shape === '正方形';
  return <g transform={at(x, y) + ' rotate(' + angle + ') scale(' + scale + ')'} fill={cards[i].fill ?? colors[color]}>
    {triangle ? <path d="M0 -31L34 20H-34Z"/> : shape === '圆形' ? <circle r="25"/>
      : <rect x={square ? -22 : -30} y="-22" width={square ? 44 : 60} height="44"/>}
    <text fill={ink} y={triangle ? 12 : 8} fontSize="23">{cardNumber(cards[i], i)}</text>
  </g>;
}

function Classification({ index, step, fraction, material }: Progress & { material: PracticeMaterial['classify'] }) {
  const { cards, words } = material, again = index === 3;
  const { groups, width, point, sweep } = cardBoard(material, again);
  const t = (k: number) => progress(step, fraction, k);
  if (index === 0 || again) {
    return <>
      {groups.map(({ label }, k) => <g key={k} transform={at(400 + width * (k - (groups.length - 1) / 2), 273)}>
        <rect x={6 - width / 2} y="-53" width={width - 12} height="106" rx="24" fill={k % 2 ? honey : mint}/>
        <text y="-61" fill={ink} fontSize="29">{label}</text>
      </g>)}
      {cards.map((_, i) => {
        const k = groups.findIndex(g => g.ids.includes(i)), [x, y] = cardAt(i);
        if (k < 0) return null;
        const j = groups[k].ids.indexOf(i);
        if (!again && j) return <Card cards={cards} key={i} i={i} x={x} y={y}/>;
        const f = Math.max(0, t(again ? Math.min(k, Math.max(1, groups.length - 2)) : k));
        const { at: [u, v], scale } = point(k, j);
        return <Card cards={cards} key={i} i={i} x={mix(x, u, f)} y={mix(y, v, f)} scale={mix(1, scale, f)}/>;
      })}
    </>;
  }
  const cell = 600 / groups.length;
  const counts = groups.map(({ ids }, k) => {
    if (index === 1) return 0;
    if (!k) return sweep ? lit(t(0), ids.length) : ids.filter((_, j) => t(j) === 1).length;
    return t(k - 1 + (sweep ? 1 : groups[0].ids.length)) === 1 ? ids.length : 0;
  });
  return <>
    {cards.map((_, i) => {
      const k = groups.findIndex(g => g.ids.includes(i)), [x, y] = cardAt(i);
      return <g key={i}>
        {groups[k].ids.indexOf(i) < counts[k] &&
          <rect x={x - 36} y={y - 39} rx="14" width="72" height="78" fill={[mint, honey, '#e1e3fc'][k]}/>}
        <Card cards={cards} i={i} x={x} y={y}/>
      </g>;
    })}
    <g fill={ink} fontSize="30">
      <path d="M30 199H770V329H30ZM30 264H770" fill="none" stroke="#91afb0" strokeWidth="2"/>
      <text x="100" y="243">{words.category}</text><text x="100" y="307">{words.quantity}</text>
      {groups.map(({ label }, k) => <g key={k} transform={at(170 + cell * (k + .5), 0)}>
        <path d={'M' + (-cell / 2) + ' 199V329'} stroke="#91afb0" strokeWidth="2"/>
        {(index === 2 || t(0) === 1) && <text y="243">{label}</text>}
        {counts[k] > 0 && <text y="307" fill={k % 2 ? warm : green}>{counts[k]}</text>}
      </g>)}
    </g>
  </>;
}

function Sachets({ index, step, fraction, material }: Progress & { material: PracticeMaterial['sachets'] }) {
  const across = index !== 2;
  const { cols, rows: n, point, scale } = sachetLayout(material, index);
  const a = lit(progress(step, fraction, 0), across ? cols : n);
  const b = lit(progress(step, fraction, 1), across ? n : cols);
  return <>
    {material.words.icon === 'sachets' && index > 0 && range(cols).map(c => <g key={c} transform={at(point(0, c)[0], 0)}>
      <path d="M0 319V38C-24 -1 24 -1 0 38" stroke="#8d633d" fill="none" strokeWidth="4"/>
      <path d="M0 290L-8 327H8Z" fill="#cd4556"/>
    </g>)}
    {range(cols * n).map(i => {
      const r = Math.floor(i / cols), c = i % cols, [x, y] = point(r, c);
      const active = across ? (!r && c < a || r < b) : (!c && r < a || c < b);
      return <g key={i} transform={at(x, y) + ' scale(' + scale + ')'} opacity={active ? 1 : .29}>
        {material.words.icon === 'sachets' ? <>
          <path d="M-29 18L-5 -23Q0 -31 5 -23L29 18Q32 25 23 25H-23Q-32 25 -29 18Z"
            fill="#ffda55" stroke="#8d6437" strokeWidth="2"/>
          <path d="M0 -21L21 4L0 24L-21 4Z" fill="#72b855" stroke="#236450" strokeWidth="2"/>
          <circle cy="5" r="13" fill="#ef5864"/><path d="M0 -4L9 5L0 14L-9 5Z" fill="#ffe68d"/>
        </> : <circle r="24" fill={c % 2 ? warm : green}/>}
      </g>;
    })}
    {range(b).map(i => <text key={i} x={across ? 765 : point(0, i)[0] + 41}
      y={across ? point(i, 0)[1] + 10 : 170} fill={green}>{i + 1}</text>)}
  </>;
}

function Matching({ index, step, fraction, material }: Progress & { material: PracticeMaterial['matchFacts'] }) {
  const current = matchRoute(index, material), t = step ? 1 : Math.max(0, fraction);
  return <>
    {material.rhymes.map((name, i) => {
      const { y, scale } = matchLane(i, material.rhymes.length);
      return <g key={name} transform={at(current.middle, y)}>
        <rect x="-86" y={-27 * scale} width="172" height={54 * scale} rx={27 * scale}
          fill={i === current.row && t === 1 ? honey : '#e7f4f3'}/>
        <text fill={i === current.row && t === 1 ? warm : ink} y={Math.min(10, 15 * scale)}
          fontSize={Math.min(29, 43 * scale)}>{name}</text>
      </g>;
    })}
    {material.expressions.map((expr, i) => {
      const { from: [x, y], to: [tx, ty], value, left, scale } = matchRoute(i, material);
      const active = i === index, done = i < index || active && step > 0, p = active ? t : 1;
      const center = x + (left ? -98 : 98);
      return <g key={i}>
        {(done || active) && <line x1={x} y1={y} x2={mix(x, tx, p)} y2={mix(y, ty, p)}
          stroke={active ? warm : green} opacity={active ? 1 : .46} strokeWidth={active ? 6 : 3} strokeLinecap="round"/>}
        <circle cx={x} cy={y} r="6" fill={active ? warm : '#92b4b5'}/>
        {active && <rect x={center - 89} y={y - 27 * scale} width="178" height={54 * scale} rx="18" fill={honey}/>}
        <text x={center} y={y + Math.min(11, 16 * scale)} fontSize={Math.min(33, 44 * scale)} fill={active ? warm : ink}>{expr}={done ? value : '□'}</text>
      </g>;
    })}
  </>;
}

function Symbols({ index, step, fraction, material }: Progress & { material: PracticeMaterial['symbols'] }) {
  const { left, right, value, operation, mark, source, choices } = symbolAt(index, material);
  const t = progress(step, fraction, 1);
  return <g fontSize="60" fill={ink}>
    <circle cx="400" cy="84" r="55" fill={t === 1 ? mint : 'white'} stroke={green} strokeWidth="3"/>
    {operation ? <>
      <text x="248" y="105">{left}</text>
      <text x="514" y="105">{right.split('=')[0]}</text>
      <rect x="547" y="42" width="84" height="84" fill={honey} rx="16"/>
      <text x="589" y="105" fill={warm}>=</text>
      <text x="693" y="105">{right.split('=')[1]}</text>
    </> : <>
      <rect x="110" y="38" width="208" height="92" fill={mint} rx="18"/>
      <text x="214" y="105" fill={green}>{left}</text>
      <path d="M130 128H298" fill="none" stroke={green} strokeWidth="6" strokeLinecap="round"
        pathLength="1" strokeDasharray={step ? '1 0' : Math.max(fraction, 0) + ' 1'}/>
      <text x="586" y="105">{right}</text>
      {step > 0 && <text x="214" y="189" fontSize="49" fill={green}>{value}</text>}
    </>}
    {step === 1 && choices.map(({ symbol, x }) => <g key={symbol} transform={at(x, 264)}>
      <rect x="-59" y="-51" width="118" height="102" rx="22" fill={symbol === mark ? honey : '#e8f0f2'}/>
      {(symbol !== mark || t < 0) && <text y="2" fill={symbol === mark ? warm : ink}>{symbol}</text>}
    </g>)}
    {t >= 0 && <text x={mix(source, 400, t)} y={mix(266, 105, t)} fill={warm}>{mark}</text>}
    {step > 1 && <text x="400" y="277" fontSize="52" fill={green}>
      {operation ? left + ' ' + mark + ' ' + right : value + ' ' + mark + ' ' + right}
    </text>}
  </g>;
}

function Mixed({ index, step, fraction, material }: Progress & { material: PracticeMaterial['mixed'] }) {
  const { a, b, first, sign, extra, jumps } = mixedAt(index, material);
  const direction = sign === '-' ? -1 : 1;
  const point = (x: number, value: number) => <g transform={at(x, 244)}>
    <circle r="45" fill={mint}/><text y="17" fill={green} fontSize="48">{value}</text>
  </g>;
  return <g fontSize="56" fill={ink}>
    <rect x="126" y="23" width="248" height="94" fill={mint} rx="22"/>
    <text x="250" y="90" fill={green}>{a} × {b}</text>
    <path d="M145 115H355" fill="none" stroke={green} strokeWidth="6" strokeLinecap="round"
      pathLength="1" strokeDasharray={step ? '1 0' : Math.max(fraction, 0) + ' 1'}/>
    <text x="491" y="90">{sign} {extra}</text>
    {step > 0 && <>
      {point(jumps[0].from, first)}
      {jumps.map(({ from, to, d, n }, j) => {
        const t = progress(step, fraction, j + 1);
        const current = step === j + 1;
        if (step <= j) return null;
        return <g key={j}>
          <text x={(from + to) / 2} y="189" fontSize="42" fill={current ? warm : green}>{sign} {d}</text>
          <path d={'M' + (from + direction * 48) + ' 244H' + (to - direction * 48)}
            fill="none" stroke={current ? '#a7c2c4' : green} strokeWidth="5" strokeLinecap="round"/>
          {t >= 0 && <path d={'M' + (from + direction * 48) + ' 244H' + mix(from + direction * 48, to - direction * 48, t)}
            fill="none" stroke={green} strokeWidth="6" strokeLinecap="round"/>}
          {t === 1 && <path transform={at(to - direction * 48, 244)} d={'M' + (-14 * direction) + ' -12L0 0L' + (-14 * direction) + ' 12'}
            stroke={green} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" fill="none"/>}
          {t === 1 ? point(to, n) : <circle cx={to} cy="244" r="44" fill={honey}/>}
        </g>;
      })}
    </>}
  </g>;
}

export function PracticeIllustration({ picture, step, fraction, demo }: {
  picture: PracticePicture; demo?: string[]; step: number; fraction: number }) {
  const props = { step, fraction };
  switch (picture.task) {
    case 'factsLife': return <Calculation {...props} index={picture.index} material={picture.material}/>;
    case 'classify': return <Classification {...props} index={picture.index} material={picture.material}/>;
    case 'sachets': return <Sachets {...props} index={picture.index} material={picture.material}/>;
    case 'matchFacts': return <Matching {...props} index={picture.index} material={picture.material}/>;
    case 'symbols': return <Symbols {...props} index={picture.index} material={picture.material}/>;
    case 'mixed': return <Mixed {...props} index={picture.index} material={picture.material}/>;
    case 'measure': case 'compareLengths': case 'lengthUnits': return <LengthIllustration {...props} {...picture} demo={demo}/>;
    case 'homes': case 'cars': case 'poultry': return <SituationIllustration {...props} {...picture}/>;
  }
}
