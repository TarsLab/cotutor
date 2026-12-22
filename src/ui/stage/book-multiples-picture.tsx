/**
 * 7、8、9 的口诀共用一排实物。每组、表格或落点共用横坐标；先把一组数清楚，
 * 再把整组移上去。拖动中只作预演，等到对应讲词开始才亮出总数。
 */
import {
  countY, jumpY, multipleSlot, multipleX, patternX, recallX, reverseSlot, squareSlot, unitX,
  type MultiplesPicture,
} from '../../schema/book-multiples-steps.ts';

const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const place = (x: number, y: number, size = 1) => 'translate(' + x + ' ' + y + ') scale(' + size + ')';
const ink = '#164454', sea = '#10847f', mint = '#dff6ed', orange = '#bf520e', paper = '#fff4d5', line = '#b7ccd0';
const paint = ['#40ac63', '#f58532', '#e4413e', '#5cc5eb', '#f36fa3', '#ffdb2e', '#89439e'];
// 每幅按同一种颜色顺序拆成两大、三角中片、两小、正方形、平行四边形。换摆法不换块数。
const puzzles: [number, number, number, string[]][] = [
  [156, 303, 1.32, [
    '131,303 156,278 156,303', '131,303 156,303 156,328', '168.5,297 181,284.5 181,309.5',
    '156,284.5 168.5,297 156,297', '156,309.5 168.5,309.5 156,322',
    '156,297 168.5,297 168.5,309.5 156,309.5', '168.5,297 181,309.5 181,322 168.5,309.5',
  ]],
  [241, 292, 1, [
    '233,274 251,292 233,310', '233,274 251,256 251,292', '233,310 251,292 251,310',
    '255,314 267.5,326.5 255,326.5', '233,318 242,309 242,327',
    '242,314 255,314 255,327 242,327', '215,318 233,318 242,327 224,327',
  ]],
  [327, 297, 1.12, [
    '296,310 314,292 314,328', '314,292 332,310 314,328', '314,328 332,310 332,328',
    '314,274 323,265 323,283', '305,265 314,274 305,283',
    '314,274 323,283 314,292 305,283', '332,328 341,319 359,319 350,328',
  ]],
  [415, 298, 1.2, [
    '400,288 425,288 400,313', '425,288 425,313 400,313', '425,288 443,306 425,306',
    '406,313 418.5,325.5 406,325.5', '406,313 418.5,313 418.5,325.5',
    '412.5,270 421.5,279 412.5,288 403.5,279', '387.5,275.5 400,288 400,300.5 387.5,288',
  ]],
  [191, 370, 1, [
    '198,353 223,353 198,378', '180,371 198,353 198,389', '190,380 208,398 190,398',
    '215,340.5 227.5,353 215,353', '211,365 220,356 220,374',
    '172,380 181,371 190,380 181,389', '154,380 172,380 181,389 163,389',
  ]],
  [283, 373, 1.2, [
    '266,397 284,379 302,397', '284,379 302,361 302,397', '276,370 293,370 276,387',
    '302,361 311,370 302,379', '254,388 272,388 263,397',
    '289,358 298,349 307,358 298,367', '302,379 311,370 311,388 302,397',
  ]],
  [371, 384, 1, [
    '336,398 354,380 372,398', '354,380 372,362 372,398', '372,380 390,398 372,398',
    '363,407 372,398 381,407', '390,362 408,362 399,371',
    '381,389 390,380 399,389 390,398', '390,362 399,371 399,389 390,380',
  ]],
];
const blooms = ['#f47db1', '#e74578', '#587bc7', '#fffaf2', '#b0c849', '#fa6348', '#996cc1', '#ff9345'];
type Motif = MultiplesPicture['motif'];

function Unit({ motif, n, lit }: { motif: Motif; n: number; lit: number }) {
  if (motif === 'tangram') {
    const [x, y, scale, pieces] = puzzles[n - 1];
    return <g transform={'scale(' + scale + ') translate(' + -x + ' ' + -y + ')'} strokeLinejoin="round">
      {pieces.map((points, i) => <polygon key={i} points={points} fill={i < lit ? paint[i] : '#fafcfc'}
        stroke={i < lit ? '#736447' : line} strokeWidth=".7"/>)}
    </g>;
  }
  const plum = motif === 'plum', k = plum ? 9 : 8;
  return <>
    {range(k).map(i => <g key={i} transform={'rotate(' + i * 360 / k + ')'}>
      <ellipse cy="-22" rx={plum ? 7.3 : 8.6} ry="12.6" fill={i < lit ? plum ? '#ed5365' : blooms[n - 1] : '#fff'}
        stroke={i >= lit ? line : plum ? '#ab3342' : '#555e76'} strokeWidth="1.15"/>
      {i < lit && (plum ? <path d="M0 -12v-9" stroke="#a72e47" strokeWidth="1.2"/> :
        <path d="M-2 -23l4 3 M-2 -20l4 -3" stroke="#6b3942" strokeWidth="1.3" strokeLinecap="round"/>)}
    </g>)}
    <circle r={plum ? 8 : 12} fill={lit ? '#ffce43' : '#fff7df'} stroke={lit ? '#c88014' : line} strokeWidth="1.3"/>
  </>;
}

type Scene = { picture: MultiplesPicture; step: number; fraction: number };

function Counting({ picture: { factor: k, motif, groups: n }, fraction }: Scene) {
  if (n > 1 && motif !== 'plum') {
    const [x, y] = multipleSlot(k, n), f = Math.max(0, fraction);
    return <g transform={place(400 + f * (x - 400), countY + f * (y - countY), 2.65 - 1.65 * f)}>
      <Unit motif={motif} n={n} lit={k}/>
    </g>;
  }
  const lit = fraction < 0 ? 0 : 1 + Math.round(fraction * (k - 1));
  return <>
    <g transform={place(122, countY, 2.7)}><Unit motif={motif} n={n} lit={lit}/></g>
    {range(k).map(i => <g key={i} transform={place(unitX(k, i), countY)}>
      <circle r="23" fill={i < lit ? motif === 'plum' ? '#ffe1e3' : mint : '#f9fbfc'} stroke={i < lit ? sea : line} strokeWidth="1.6"/>
      {i < lit && <text y="10" fill={sea} fontSize="29">{i + 1}</text>}
      {motif === 'tangram' ? <rect x="-10" y="-64" width="20" height="20" rx="3" fill={paint[i]}/>
        : <ellipse cy="-54" ry="17" rx="10" fill={motif === 'plum' ? i < lit ? '#ed5365' : '#fff' : blooms[0]} stroke={line}/>}
    </g>)}
  </>;
}

function PuzzleTable({ picture: { groups: n, factor: k }, step, fraction }: Scene) {
  const x = multipleX(k, n);
  return <g fontSize="31" fill={ink}>
    {['拼图', '拼板'].map((name, j) => <g key={name} transform={place(0, 131 + j * 76)}>
      <text x="53" y="10" fontSize="28">{name}</text>
      {range(k).map(i => <g key={i} transform={place(multipleX(k, i + 1), 0)}>
        <rect x="-45" y="-33" width="90" height="66" rx="12" fill={i + 1 === n ? j ? mint : paper : '#f1f7f8'}/>
        {(!j || i + 1 < n || (i + 1 === n && step >= 2)) &&
          <text y="11" fill={i + 1 === n ? j ? sea : orange : ink}>{(i + 1) * (j ? k : 1)}</text>}
      </g>)}
    </g>)}
    {step === 1 && fraction >= 0 && <g transform={place(x, 131 + 76 * fraction, .72)}>
      <Unit motif="tangram" n={n} lit={k}/>
    </g>}
  </g>;
}

function NumberLine({ picture: { groups: n, factor: k }, step, fraction }: Scene) {
  const pitch = 704 / k;
  return <g transform={place(0, jumpY)} fill={ink}>
    <path d="M15 0H782l-13 -8m13 8 -13 8" fill="none" stroke={ink} strokeWidth="2.4" strokeLinecap="round"/>
    {range(k + 1).map(i => <g key={i} transform={place(multipleX(k, i), 0)}>
      <path d="M0 -6V7" stroke={ink} strokeWidth="2.2"/>
      {i > 0 && i <= n && <path d={'M-' + pitch + ' 0q' + pitch / 2 + ' -68 ' + pitch + ' 0'}
        fill="none" stroke={i === n ? orange : sea} strokeWidth="3"/>}
      {i === n && <rect x="-33" y="17" width="66" height="50" rx="12" fill={mint}/>}
      {(i < n || (i === n && step >= 2)) &&
        <text y="54" fontSize="32" fill={i === n ? sea : ink}>{i * k}</text>}
    </g>)}
    {step === 1 && fraction >= 0 &&
      <circle r="10" cx={multipleX(k, n - 1) + fraction * pitch} cy={-136 * fraction * (1 - fraction)}
        fill={orange} stroke="white" strokeWidth="2"/>}
  </g>;
}

function Relationship({ picture: { groups: n, factor: k }, step }: Scene) {
  if (step === 1) return <text x="400" y="297" fill={ink} fontSize="36">{(n - 1) * k} + {k} = □</text>;
  if (step === 2) {
    const [x, y] = n === k ? squareSlot : reverseSlot;
    return <g fill={ink} fontSize="40">
      {n !== k && <>
        <text x="190" y={y + 14}>{k} × {n} = {k * n}</text>
        <path d="M356 278h88l-11 -9m11 23h-88l11 9" fill="none" stroke={sea} strokeWidth="3.5" strokeLinecap="round"/>
      </>}
      <text x={x - 122} y={y + 14}>{n} × {k} =</text>
      <rect x={x - 40} y={y - 28} width="80" height="56" rx="10" fill={mint} stroke={sea} strokeWidth="2.5"/>
    </g>;
  }
  return <g fontSize="38" fill={ink}>
    <text x="400" y="302">{(n - 1) * k} <tspan fill={orange}>+ {k}</tspan> = <tspan fill={sea}>{n * k}</tspan></text>
  </g>;
}

function Recall({ picture: { groups: n, factor: k, nextGap }, step, fraction }: Scene) {
  const done = step === 2;
  const rows = step ? k : fraction < 0 ? 0 : 1 + Math.round(fraction * (k - 1));
  const cols = done ? n : step === 0 || fraction < 0 ? 1 : 1 + Math.round(fraction * (n - 1));
  return <>
    {range(n).map(i => <g key={i} transform={place(recallX(n, i), done ? -35 : 0)}>
      {i < cols && <rect x="-27" y="36" width="54" height="258" rx="26" fill={i ? mint : paper}/>}
      {range(k).map(j => <circle key={j} cy={60 + 30 * j} r="11.5" fill={j < rows && i < cols ? i ? sea : orange : '#c0d5d8'}/>)}
      {step === 1 && i < cols && <text y="330" fill={ink} fontSize="29">{i + 1}</text>}
    </g>)}
    {done && nextGap && <g transform={place(644, 302)}>
      <rect x="-132" y="-30" width="264" height="60" rx="14" fill="#f2f8f9" stroke={line} strokeWidth="2"/>
      <text y="10" fill={sea} fontSize="30">{nextGap}</text>
    </g>}
  </>;
}

function Pattern({ step, fraction }: Scene) {
  const units = step ? 9 : fraction < 0 ? 0 : 1 + Math.round(8 * fraction);
  const tens = step > 1 ? 8 : !step || fraction < 0 ? 0 : 1 + Math.round(7 * fraction);
  return <>
    {range(9).map(i => <g key={i} transform={place(patternX(i), 0)}>
      <g transform="translate(0 55) scale(.88)"><Unit motif="plum" n={i + 1} lit={9}/></g>
      <g fontSize="44" fill={ink}>
        {i > 0 && <text x="-13" y="171" fill={i <= tens ? sea : ink}>{i}</text>}
        <text x="13" y="171" fill={i < units ? orange : ink}>{9 - i}</text>
      </g>
    </g>)}
    {step > 1 && <g fill={ink} fontSize="40">
      <text x="148" y="287">27</text>
      <text x="400" y="287">37</text>
      <text x="652" y="287">{step === 2 ? '□' : '36'}</text>
      {[sea, orange].map((color, i) => <g key={i} transform={place(274 + i * 252, 273)}>
        <text y="-13" fontSize="32" fill={color}>{i ? '− 1' : '+ 10'}</text>
        <path d="M-72 5H72l-12 -9m12 9 -12 9" fill="none" stroke={color} strokeWidth="3.5" strokeLinecap="round"/>
      </g>)}
    </g>}
  </>;
}

export function MultiplesIllustration(scene: Scene) {
  const { picture, step, fraction } = scene, { factor: k, groups: n, motif } = picture;
  if (motif === 'recall') return <Recall {...scene}/>;
  if (picture.pattern) return <Pattern {...scene}/>;
  return <>
    {range(k).map(i => <g key={i} transform={place(...multipleSlot(k, i + 1))}>
      {i + 1 === n && <circle r="38.5" fill={paper}/>}
      <Unit motif={motif} n={i + 1} lit={i + 1 < n || (i + 1 === n && (step || fraction === 1)) ? k : 0}/>
    </g>)}
    {!step ? <Counting {...scene}/> : <>
      {motif === 'tangram' ? <PuzzleTable {...scene}/> : <NumberLine {...scene}/>}
      <Relationship {...scene}/>
    </>}
  </>;
}
