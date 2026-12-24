/**
 * 九的口诀、方阵和两步应用题的教具。已经做过的动作一直留在画面中，手指只改变当前一层。
 * 双手还要进入独立答卷和交卷图，轮廓只用卷面能重画的路径，数位标记只在跟学中出现。
 */
import {
  cabinX, chess, cupX, extraTreesX, fingerTip, pairFactor, pairSlot, passengerX, posterLayout, relayLayout, rodX, treeX, type ReasoningPicture,
} from '../../schema/book-reasoning-steps.ts';

import { factStart, type Fingers as FingerTask, type Poster, type Relay as RelayTask } from '../../schema/book-reasoning.ts';
import { multiplicationFact } from '../../schema/book-lesson-story.ts';

const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const ink = '#164655', jade = '#087c72', mint = '#d9f4eb', muted = '#708b99', pale = '#eaf1f6';
const rust = '#b44a14', peach = '#ffe9ce', gold = '#f6b451';
const shift = (x: number, y: number) => 'translate(' + x + ' ' + y + ')';
const slide = (x: number, end: number, t: number) => x + t * (end - x);
const lit = (t: number, n: number) => t < 0 ? 0 : 1 + Math.round(t * (n - 1));

interface Scene { index: number; step: number; fraction: number }

function Relay({ index, step, fraction, relay }: Scene & { relay: RelayTask }) {
  const { factor, rows } = relay, before = rows - 1;
  const { x, y, pitch } = relayLayout(relay);
  const height = Math.min(60, pitch - 4);
  const shown = index || step > 1 ? before : step ? lit(Math.max(0, fraction), before) : 0;
  const fact = (n: number, reveal: boolean) => reveal ? multiplicationFact(n, factor) : factStart(n, factor) + '……';
  return <>
    {range(rows).map(i => {
      const last = i === before, moved = !last || !index || step ? 1 : Math.max(0, fraction);
      return <g key={i} transform={shift(0, y(i))}>
        <rect x="45" y={-height / 2} width="398" height={height} rx={Math.min(22, height / 2)} fill={last ? '#fff7ec' : shown > i ? mint : pale}
          stroke={last ? gold : 'none'} strokeDasharray="7 5" strokeWidth="2.5"/>
        {(!last || index > 0) && <g transform={shift(360 * (1 - moved), 0)}>
          {range(factor).map(j => <circle key={j} cx={x(j, slide(32, 42, moved))} r={Math.min(14, height * .4)} fill={last ? '#eb8c3b'
            : i < shown || (!i && j < lit(fraction, factor)) ? jade : '#91adbe'}/>)}
        </g>}
      </g>;
    })}
    <g fill={ink} fontSize="33">
      <text x="611" y="88">{fact(before, !!index || step > 1)}</text>
      <rect x="466" y="135" width="290" height="78" rx="22" fill={peach}/>
      <text x="611" y="185" fill={rust}>{fact(rows, !!index && step > 1)}</text>
    </g>
  </>;
}

function Pairs({ index, step, fraction }: Scene) {
  const n = pairFactor(index);
  const done = step > 1 ? n : step ? Math.max(1, lit(fraction, n)) : 0;
  return <>
    {range(8).map(i => {
      const [x, y] = pairSlot(i), k = pairFactor(i), active = i === index;
      const revealed = i < index || (active && step > 1);
      const pair = Math.floor(index / 2) === Math.floor(i / 2);
      const color = pair ? ink : muted;
      return <g key={i} transform={shift(x, y)}>
        <rect x="-90" y="-30" width="180" height="60" rx="16" fill={active ? mint : pair ? '#f0f8f6' : pale}/>
        <text x="-25" y="11" fill={color} fontSize="31">{k} × 9 =</text>
        {revealed ? [Math.floor(k * 9 / 10), k * 9 % 10].map((d, j) =>
          <text key={j} x={43 + j * 22} y="11" fill={pair ? (i + j) % 2 ? rust : jade : muted} fontSize="34">{d}</text>)
          : <path d="M31 17H78" stroke={active ? jade : muted} strokeWidth="2.5"/>}
      </g>;
    })}
    {range(n).map(i => <g key={i} transform={shift(rodX(n, i), 184)}>
      <rect x="-26" y="-18" width="52" height="164" rx="18" fill={i < done ? mint : pale}/>
      {range(9).map(j => <circle key={j} cy={j * 16} r="6.5" fill={i < done || (!i && j < lit(fraction, 9)) ? jade : '#a1baca'}/>)}
    </g>)}
  </>;
}

const skin = '#ffdeb8', outline = '#a56140';
export function FingerHands({ folded, marked = false }: { folded: number; marked?: boolean }) {
  return <>{[false, true].map(right => {
    const thumb = right ? 10 : 1;
    const bent = folded === thumb;
    const color = (n: number) => !marked || !folded || folded === n ? outline : n < folded ? rust : jade;
    return <g key={thumb} transform={right ? 'translate(800 0) scale(-1 1)' : undefined}>
      <path d="M119 155H348V192Q348 238 317 255L314 275H177L170 250Q119 230 119 185Z"
        fill={skin} stroke={outline} strokeWidth="3"/>
      {range(4).map(i => {
        const n = right ? 9 - i : i + 2, [x, y] = fingerTip(i + 2), down = n === folded;
        return <g key={i} transform={shift(x, 0)}>
          <path d={'M-26 164V' + y + 'a26 26 0 0 1 52 0V164'} stroke={down ? 'none' : color(n)}
            fill={down ? 'none' : skin} strokeWidth="3"/>
          {down ? <>
            <rect x="-26" y="134" width="52" height="78" rx="24" fill="#efbc90" stroke={outline} strokeWidth="3"/>
            <rect x="-14" y="180" width="28" height="22" rx="8" fill="#ffdcc5" stroke="#b9825d" strokeWidth="2"/>
          </> : <path d={'M-10 ' + (y + 38) + 'q10 4 20 0'} stroke="#cc936c" strokeWidth="2" fill="none"/>}
        </g>;
      })}
      <path d={bent ? 'M137 204Q106 161 149 150L205 137C244 128 250 171 224 182L180 205'
        : 'M165 244Q128 234 109 207L51 158C24 131 57 99 85 121L126 157'}
        stroke={color(thumb)} strokeWidth="3" fill={bent ? '#efbc90' : skin}/>
      <path d="M132 170Q179 184 183 223M223 242q39 -18 77 -18" stroke="#d69c76" fill="none" strokeWidth="3"/>
    </g>;
  })}</>;
}

function Fingers({ index, step, fraction, fingers }: Scene & { fingers: FingerTask }) {
  const n = fingers.examples[index];
  const fourth = step > 2 || (step === 2 && index === 2 && fraction === 1);
  const folded = fourth ? fingers.examples[3] : step || fraction === 1 ? n : 0;
  return <>
    <FingerHands folded={folded} marked/>
    {step > 0 && <>
      <text x="236" y="322" fill={rust}>{folded - 1} 个十</text>
      <text x="564" y="322" fill={jade}>{step === 1 ? '几个一' : (10 - folded) + ' 个一'}</text>
      {range(10).map(i => {
        const [x, y] = fingerTip(i + 1);
        const left = i < folded - 1, shown = left || step > 1 || i < folded + lit(fraction, 10 - folded);
        return i + 1 !== folded && shown && <circle key={i} cx={x} cy={y} r="11" fill={left ? rust : jade}/>;
      })}
    </>}
  </>;
}

function Tree() {
  return <g>
    <path d="M0 0V-58M0 -27L-17 -44M0 -39L18 -58" stroke="#976039" strokeWidth="7" strokeLinecap="round"/>
    <path d="M0 -128Q-20 -128 -25 -87C-42 -53 -12 -41 8 -45C34 -45 37 -66 24 -92Q19 -128 0 -128Z" fill="#62aa61"/>
    <path d="M-2 -127Q-20 -123 -24 -87Q-37 -54 -8 -47Q-15 -84 -2 -127" fill="#9bc963"/>
    <path d="M-1 -42V-94M-1 -68L-14 -82M-1 -58L15 -77" stroke="#366d4c" fill="none" strokeWidth="3.5" strokeLinecap="round"/>
  </g>;
}

function Intervals({ step, fraction }: Scene) {
  const segments = step > 1 ? 9 : step ? 1 + lit(fraction, 8) : fraction === 1 ? 1 : 0;
  return <>
    <path d="M42 169H758" stroke="#b8d4ac" strokeWidth="5"/>
    <path d="M58 41V33H134V41" stroke={ink} strokeWidth="2" fill="none"/>
    {range(10).map(i => <g key={i} transform={shift(treeX(i), 169)}><Tree/></g>)}
    <text x="96" y="27" fontSize="26" fill={ink}>5 米</text>
    {range(9).map(i => <g key={i} transform={shift(treeX(i), 169)}>
      <path d="M0 0V14H76V0" stroke={i < segments ? jade : '#b2c3cc'} strokeWidth="3.5" fill="none"/>
      {i < segments && <text x="38" y="50" fontSize="28" fill={jade}>{i + 1}</text>}
    </g>)}
    <path d="M58 235V251H742V235" stroke={ink} strokeWidth="3" fill="none"/>
    <text x="400" y="297" fill={ink}>{step > 2 ? '45 米' : '？米'}</text>
  </>;
}

function Pose({ index, step, fraction, poster }: Scene & { poster: Poster }) {
  const { rows, cols, total: amount, x, y, dy } = posterLayout(poster, index);
  const height = Math.min(46, dy - 3);
  const next = amount + ' 张，贴 ' + poster.newRows + ' 行';
  const groups = (index ? step >= 1 : step >= 2) ? rows : step === 1 - index ? lit(fraction, rows) : 0;
  const total = index ? step >= 2 : step >= 3;
  return <>
    {range(rows).map(i => <g key={i} transform={shift(x(0), y(i))}>
      <rect x="-23" y={-height / 2} width={x(cols - 1) - x(0) + 46} height={height} rx="10" fill={groups > i ? mint : pale}/>
      {range(cols).map(j => <g key={j} transform={shift(x(j) - x(0), 0) + ' scale(' + height / 46 + ')'}>
        <rect x="-15" y="-17" width="30" height="34" rx="3" fill={i === 0 && (total || step === index && j < lit(fraction, cols)) ? gold : '#ffe1c0'}/>
        <text y="8" fontSize="23" fill={rust} fontFamily="Kaiti SC,STKaiti,serif">书</text>
      </g>)}
    </g>)}
    <text x="626" y="91" fill={ink}>{index ? next : cols + ' 张一行，贴 ' + rows + ' 行'}</text>
    <rect x="470" y="142" width="312" height="74" rx="22" fill={mint}/>
    <text x="626" y="191" fill={jade}>{step < 2 - index ? '？'
      : index ? total ? '每行 ' + cols + ' 张' : '平均每行几张？' : total ? '共 ' + amount + ' 张' : '共几张？'}</text>
    {total && !index && <text x="626" y="287" fontSize="28" fill={ink}>{next}</text>}
  </>;
}

function Child({ color }: { color: string }) {
  return <g>
    <rect x="-18" y="7" width="36" height="17" rx="8" fill={color}/>
    <circle cy="-3" r="18" fill="#734531"/>
    <ellipse cy="0" rx="16.5" ry="14" fill={skin}/>
    <path d="M-18 -5Q-7 -3 0 -10Q5 -5 18 -5Q12 -22 0 -22Q-14 -22 -18 -5" fill="#734531"/>
    <path d="M-17 -9Q-16 -26 0 -26T17 -9Z" fill={color}/>
    <rect x="-21" y="-12" width="40" height="6" rx="3" fill={color}/>
    <path d="M-6 0v1M6 0v1M-4 7q4 3 8 0" stroke="#633929" strokeWidth="2.6" strokeLinecap="round" fill="none"/>
  </g>;
}

function Compare({ index, step, fraction }: Scene) {
  if (!index) {
    const done = step > 1 ? 7 : step ? Math.max(1, lit(fraction, 7)) : 0;
    return <>{range(7).map(i => <g key={i} transform={shift(94 + 102 * i, 0)}>
      <rect x="-40" y="6" width="80" height="323" rx="21" fill={i < done ? mint : pale}/>
      <g transform="translate(0 40) scale(1.1)"><Child color={i % 2 ? '#497fac' : jade}/></g>
      {range(9).map(j => <g key={j} transform={shift(0, 95 + j * 27)} opacity={i < done || !i && j < lit(fraction, 9) ? 1 : .38}>
        <rect x="-2" y="0" width="4" height="12" rx="2" fill="#915633"/>
        <circle cy="-3" r="10.5" fill="#56a465"/><circle cx="-3" cy="-6" r="5" fill="#9ac85b"/>
      </g>)}
    </g>)}</>;
  }
  const t = step ? 1 : Math.max(0, fraction);
  return <>
    <text x="103" y="102" fill={ink}>第一组</text>
    <text x="103" y="232" fill={ink}>第二组</text>
    <rect x="182" y="62" width="450" height="60" rx="8" fill={mint} stroke={jade} strokeWidth="3"/>
    <text x="407" y="103" fill={jade}>63 棵</text>
    <rect x="182" y="192" width="450" height="60" rx="8" fill={pale} stroke={muted} strokeDasharray="6 6" strokeWidth="2"/>
    {t > 0 && <g transform={shift(0, 130 * t)}>
      <rect x="182" y="62" width="450" height="60" rx="8" fill={mint} stroke={jade} strokeWidth="3"/>
      <text x="407" y="103" fill={jade}>63 棵</text>
    </g>}
    <rect x={extraTreesX - 25} y="192" width="50" height="60" rx="6" fill={peach} stroke={rust} strokeWidth="3"/>
    <text x={extraTreesX} y="167" fill={rust} fontSize="29">多 7 棵</text>
    <path d="M182 266V280H682V266" stroke={ink} fill="none" strokeWidth="3"/>
    <text x="432" y="321" fill={ink}>{step > 1 ? '70 棵' : '？棵'}</text>
  </>;
}

function Price({ step, fraction }: Scene) {
  const done = step === 2 ? 10 : step ? 9 : lit(fraction, 9);
  return <>
    {range(10).map(i => <g key={i} transform={shift(cupX(i), 129)}>
      <rect x="-36" y="-86" width="72" height="170" rx="18" fill={i < done ? i === 9 ? peach : mint : pale}/>
      <path d="M-28 -56L-21 36Q0 44 21 36L28 -56Z" fill="#c2eafa" stroke="#569db5" strokeWidth="2.5"/>
      <ellipse cy="-56" rx="28" ry="5" fill="#fdfefe" stroke="#569db5" strokeWidth="2.5"/>
      <path d="M-15 -42L-10 23" stroke="white" strokeLinecap="round" strokeWidth="6"/>
      <text y="70" fill={ink} fontSize="24">9 元</text>
    </g>)}
    {step > 0 && <>
      <path d="M24 226V247H701V226" fill="none" stroke={jade} strokeWidth="3"/>
      <text x="360" y="296" fill={jade}>9 × 9 = 81（元）</text>
      <text x="735" y="296" fill={rust}>+ 9</text>
    </>}
  </>;
}

function Patterns({ index, step, fraction }: Scene) {
  const n = index + 2, pitch = Math.min(86, 280 / n), radius = .39 * pitch;
  const right = step ? n : lit(fraction, n);
  const bottom = step > 1 ? n - 1 : step ? lit(fraction, n - 1) : 0;
  return <>
    <rect x="54" y="12" width="316" height="316" rx="18" fill="#f7d99d"/>
    {range(n).map(j => <g key={j}>
      {range(n).map(i => {
        const [x, y] = chess(n, i, j);
        const edge = i === n - 1 || j === n - 1;
        const active = i === n - 1 ? j < right : j === n - 1 && i >= n - 1 - bottom;
        const white = Math.max(i, j) % 2 === 0;
        const row = step > 1 && j === 0 && (step > 2 || i < lit(fraction, n));
        return <g key={i} transform={shift(x, y)}>
          <path d={'M0 ' + -pitch / 2 + 'v' + pitch + 'M' + -pitch / 2 + ' 0h' + pitch} stroke="#c39752" strokeWidth="1.5"/>
          {active && <rect x={-.5 * pitch} y={-.5 * pitch} width={pitch} height={pitch} rx="5" fill={i === n - 1 ? gold : '#89c9bc'}/>}
          <circle r={radius} fill={edge && !active ? '#fff0cd' : white ? '#fff' : '#293c47'}
            stroke={row ? jade : '#82633d'} strokeDasharray={edge && !active ? '5 4' : undefined} strokeWidth={row ? 4 : 1.4}/>
        </g>;
      })}
    </g>)}
  </>;
}

const colors = ['#ce6351', '#367ebc', '#109679'];
function Line({ y, cars, done }: { y: number; cars?: boolean; done: number }) {
  const span = cars ? 112 : 224;
  return <g transform={shift(64, y)}>
    {range(cars ? 6 : 3).map(i => <g key={i} transform={shift(i * span, 0)}>
      <rect x="0" y="-27" width={span} height="54" fill={i < done ? cars ? peach : mint : pale} stroke={ink} strokeWidth="2"/>
      {i < done && <text x={span / 2} y="11" fill={cars ? rust : jade}>{cars ? '2 人' : '4 人'}</text>}
    </g>)}
  </g>;
}

function Transfer({ index, step, fraction }: Scene) {
  const groups = step > 1 ? 3 : step ? Math.max(1, lit(fraction, 3)) : 0;
  if (index === 3) return <>
    <text x="400" y="45" fill={ink}>摩天轮　12 人</text>
    <Line y={96} done={3}/>
    <path d="M64 127V182M736 127V182" fill="none" stroke={muted} strokeWidth="2" strokeDasharray="5 5"/>
    <Line y={214} cars done={step > 1 ? 6 : step ? 1 + lit(fraction, 5) : fraction === 1 ? 1 : 0}/>
    <text x="400" y="300" fill={rust}>碰碰车　{step > 1 ? '6' : '？'} 辆</text>
  </>;
  if (index === 2) {
    const full = step > 1 ? 6 : step ? 1 + lit(fraction, 5) : 0;
    return <>
      <text x="400" y="35" fill={ink}>一共 12 人</text>
      {step === 2 && <Line y={96} done={3}/>}
      {range(6).map(i => {
        const t = i < full ? 1 : !step && !i ? Math.max(0, fraction) : 0;
        return <g key={i} transform={shift(120 + 112 * i, 0)}>
          <rect x="-47" y="189" width="94" height="77" rx="22" fill={pale} stroke={ink} strokeWidth="3"/>
          {[-1, 1].map(j => <g key={j} transform={shift(j * slide(28, 22, t), slide(92, 219, t))}>
            <Child color={colors[Math.floor(i / 2)]}/>
          </g>)}
          <rect x="-49" y="224" width="98" height="43" rx="18" fill={gold} stroke="#b17924" strokeWidth="2"/>
          <rect x="-53" y="255" width="106" height="14" rx="6" fill={ink}/>
          {[-1, 1].map(j => <circle key={j} cx={j * 31} cy="241" r="7" fill="#fff"/>)}
          {i < full && <text y="311" fill={jade}>{i + 1}</text>}
        </g>;
      })}
    </>;
  }
  return <>
    <path d="M36 22H764" fill="none" stroke={muted} strokeWidth="7" strokeLinecap="round"/>
    {range(3).map(i => <g key={i} transform={shift(cabinX(i), 0)}>
      <path d="M0 22V61" stroke={ink} strokeWidth="9"/>
      <circle cy="22" r="12" fill={ink}/>
      <rect x="-108" y="50" width="216" height="125" rx="27" fill={colors[i]}/>
      <rect x="-102" y="74" width="204" height="79" rx="18" fill={i < groups ? mint : '#fff'}/>
      {range(4).map(j => <g key={j} transform={shift(passengerX(j), 119)}>
        {!index && !i && !step && j < lit(fraction, 4) && <circle r="25" fill={mint}/>}
        <Child color={colors[i]}/>
      </g>)}
      {!index && i < groups && <text y="243" fill={jade}>4 人</text>}
    </g>)}
    {index === 1 && <Line y={232} done={groups}/>}
    {index === 1 && !step && fraction > 0 && <g transform={shift(cabinX(0), slide(119, 232, fraction))}>
      <rect x="-112" y="-27" width="224" height="54" fill={mint} stroke={jade} strokeWidth="2"/>
      <text y="11" fill={jade}>4 人</text>
    </g>}
  </>;
}

export function ReasoningIllustration({ picture, step, fraction }: {
  picture: ReasoningPicture; step: number; fraction: number;
}) {
  const { task, index } = picture;
  const scene = { index, step, fraction };
  if (task === 'relay') return <Relay {...scene} relay={picture.relay}/>;
  if (task === 'pose') return <Pose {...scene} poster={picture.poster}/>;
  if (task === 'fingers') return <Fingers {...scene} fingers={picture.fingers}/>;
  const Art = { pairs: Pairs, intervals: Intervals,
    compare: Compare, price: Price, patterns: Patterns, transfer: Transfer }[task];
  return <Art index={index} step={step} fraction={fraction}/>;
}
