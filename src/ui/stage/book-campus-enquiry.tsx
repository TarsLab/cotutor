/**
 * 校园小讲堂的观察图。雪山只给一个时刻，问号提醒还缺一次观察。路线图照原书
 * 的房间顺序和标记排布，只放大当前提到的部位，不添加出口或改变箭头。
 */
import { directions } from '../../schema/book-campus-material.ts';
import { crossAt } from '../../schema/book-campus-points.ts';
import type { CampusMaterial } from '../../schema/book-campus-source.ts';
import { floorLayout, researchPoints, type Enquiry } from '../../schema/book-campus-enquiry.ts';

const ink = '#22405b', teal = '#107968', red = '#d63b42', gold = '#fee8ae', blue = '#276caa';
const at = (x: number, y: number, scale = 1) => 'translate(' + x + ' ' + y + ') scale(' + scale + ')';
const sequence = (n: number) => Array.from({ length: n }, (_, i) => i);

export function Compass({ label, needle = 0 }: { label: boolean; needle?: number }) {
  return <>
    <circle r="146" fill="#c2d2df" stroke={ink} strokeWidth="3"/>
    <circle r="135" fill="#edf8ff" stroke={ink} strokeWidth="2"/>
    {sequence(32).map(i => <path key={i} d="M0-131V-122" transform={'rotate(' + i * 11.25 + ')'} stroke="#7d93aa" strokeWidth="3"/>)}
    <path d="M0-99L16 0H-16Z" fill={red}/><path d="M0 99L16 0H-16Z" fill={blue}/>
    <path d="M-92 0L0-9L92 0L0 9Z" fill="#acbaca"/>
    <circle r="12" fill="white" stroke={ink} strokeWidth="5"/>
    {directions.map((name, i) => {
      const [x, y] = crossAt(i, 111, [0, 0]);
      return <text key={name} x={x} y={y + 10} fontSize="29" fill={i === 0 ? red : i === 2 ? blue : ink}>{i !== needle || label ? name : '？'}</text>;
    })}
  </>;
}

export function Sun() {
  return <>
    {sequence(12).map(i => <path key={i} d="M0-58V-77" transform={'rotate(' + i * 30 + ')'} stroke="#ffa13a" strokeWidth="8" strokeLinecap="round"/>)}
    <circle r="48" fill="#ffcf4d" stroke="#e59031" strokeWidth="3"/>
  </>;
}

function SmallMap({ turn = 0, landmarks }: { turn?: number; landmarks?: string[] }) {
  return <g transform={'rotate(' + turn * 90 + ')'}>
    <rect x="-110" y="-110" width="220" height="220" rx="19" fill="#def2dc" stroke="#6e9888" strokeWidth="3"/>
    <path d="M-110 0H110M0-110V110" stroke="white" strokeWidth="22"/>
    <path d="M-97-45V-67H-47M30 60H72V27" stroke="#b4d7b3" strokeWidth="16" fill="none"/>
    <g transform="translate(0 -85)">
      <path d="M0-16L-12 11L0 5L12 11Z" fill={red}/>
      <text x="30" y="8" transform={'rotate(' + -turn * 90 + ' 30 8)'} fontSize="25" fill={red}>北</text>
    </g>
    {!landmarks ? <path d="M-90 0H90L67-15M90 0L67 15" stroke={teal} strokeWidth="7" fill="none"/>
      : <>{[-41, 64].map((y, i) => <g key={y} transform={'translate(0 ' + y + ') rotate(' + -turn * 90 + ')'}>
        <rect x="-43" y="-21" width="86" height="42" rx="8" fill={i ? gold : '#9edaaf'}/>
        <text y="9" fontSize="28" fill={ink}>{landmarks[i]}</text>
      </g>)}</>}
  </g>;
}

function Research({ m, i, f, step }: { m: CampusMaterial['research']; i: number; f: number; step: number }) {
  const turn = m.turn * (step > 1 ? 1 : step ? f : 0);
  if (i === 1) return <>
    <g transform="translate(175 170)"><SmallMap landmarks={m.landmarks}/></g>
    <g transform="translate(590 170)"><SmallMap landmarks={m.landmarks} turn={m.turn - turn}/></g>
    <text x="175" y="328" fontSize="30" fill={ink}>{m.mapLabels[0]}</text><text x="590" y="328" fontSize="30" fill={ink}>{m.mapLabels[1]}</text>
  </>;
  if (i === 2) return <>
    <path d="M196 156V305" stroke="#64788b" strokeWidth="23"/>
    <path d="M50 85H293L370 130L293 175H50Z" fill={blue}/>
    <text x="184" y="144" fill="white" fontSize="44">{m.sign}</text>
    <g transform="translate(577 170)"><SmallMap/></g>
  </>;
  if (i === 4) return <g transform="translate(400 170)">
    <rect x="-168" y="-167" width="336" height="334" rx="35" fill="#25435a"/>
    <rect x="-156" y="-155" width="312" height="310" rx="29" fill="#faf8ee"/>
    <SmallMap landmarks={m.landmarks} turn={turn}/>
  </g>;
  const names = i === 3 ? m.sources : i === 5 ? m.review : m.topics;
  return <>{researchPoints.map(([x, y], n) => <g key={x} transform={at(x, y)}>
    <rect x="-119" y="-137" width="238" height="285" rx="21" fill={n <= step + 2 * f ? '#d9f2e9' : '#e4eff6'}/>
    <g transform="translate(0 -29)">
      {i === 5 && n === 0 ? <text fill={blue} y="48" fontSize="134">？</text>
        : i === 3 && n === 0 || i === 5 && n === 1 ? <g fill="#fff9e4" stroke="#9c7839" strokeWidth="4">
          <path d="M0-46Q-46-74-96-50V65Q-42 38 0 65Q46 38 96 65V-50Q45-74 0-46V65Z"/>
          {[-25, 0, 25].map(v => <path key={v} d={'M-78 ' + v + 'h55m46 0h55'} strokeWidth="6"/>)}
        </g> : i === 3 && n === 1 ? <g transform="rotate(-22)">
          <rect x="-76" y="-76" width="152" height="152" fill="#ffefc9" stroke="#8e6f47" strokeWidth="4"/>
          <text fontSize="70" y="23" fill="#946734">？</text>
        </g> : n === 2 && i !== 5 ? <g transform="scale(.64)"><Compass label/></g>
        : n === 1 ? <path d="M-84-44H20V-77L97-7L20 62V30H-84Z" fill={blue}/>
        : <g transform="scale(.78)"><SmallMap landmarks={m.landmarks}/></g>}
    </g>
    <text y="119" fontSize="32" fill={ink}>{names[n]}</text>
  </g>)}</>;
}

type NatureItem = CampusMaterial['clues']['items'][number];
function NatureIcon({ kind, name }: { kind: NatureItem['kind']; name?: string }) {
  if (kind === 'star') return <>
    <rect x="-100" y="-85" width="200" height="170" rx="14" fill="#183454"/>
    {[[36, -16], [-31, 11], [-57, -54], [66, 55], [81, -47], [-66, 39], [-39, 65], [19, 34]].map(([x, y]) =>
      <circle key={x} cx={x} cy={y} r="2.8" fill="white"/>)}
    <path d="M0-38L5-13L23-7L5-3L0 17L-5-3L-23-7L-5-13Z" fill="#ffed9c"/>
    <text y="64" fontSize="25" fill="white">{name}</text>
  </>;
  if (kind === 'tree') return <>
    <path d="M0 78V-21M0 44L-48-9M0 24L36-27" stroke="#855337" strokeWidth="11" fill="none"/>
    {[[-56, 1, 38], [-38, -40, 37], [-3, -48, 35], [-5, -6, 32], [33, -32, 24], [52, 0, 17]].map(([x, y, r], j) =>
      <circle key={j} cx={x} cy={y} r={r} fill={['#618c46', '#7ab657', '#539659'][j % 3]}/>)}
  </>;
  if (kind === 'snow') return <>
    <rect x="-99" y="-84" width="198" height="168" rx="16" fill="#ccebf9"/>
    <path d="M-98 58L-20-56L34-9L61-29L98 45V78H-98Z" fill="#987757"/>
    <path d="M-64 9L-20-56L34-9L61-29L98 45Q38 61 14 16L-2 1L-10 22L-29-7Z" fill="white"/>
  </>;
  return <>
    <path d="M-96 47L-73-31L-21-70L60-54L97 31L42 74L-57 65Z" fill="#929596" stroke="#656b75" strokeWidth="3"/>
    <path d="M-73-31L-21-70L60-54L26-19L-4 16L-38 18L-57 65L-96 47Z" fill="#7baf42"/>
    {[-61, -29, 1].map(x => <circle key={x} cx={x} cy={-18} r="14" fill="#54903e"/>)}
  </>;
}

function Nature({ m, i, seen, step }: { m: CampusMaterial['clues']; i: number; seen: boolean; step: number }) {
  if (i === 0) return <>{m.items.map(({ name, kind }, j) => <g key={kind} transform={at(100 + j * 200, 142)}>
    <g transform="scale(.91)"><NatureIcon kind={kind} name={name}/></g><text y="144" fill={ink} fontSize="33">{name}</text>
  </g>)}</>;
  const item = m.items[i - 1];
  if (item?.kind === 'star') return <g transform={at(415, 155, 1.7)}><NatureIcon kind={item.kind} name={item.name}/></g>;
  if (item?.kind === 'tree') return <>
    <g transform={at(342, 166, 1.73)}><NatureIcon kind="tree"/></g>
    <rect x="551" y="56" width="173" height="249" fill="#c69279" stroke="#8e624f" strokeWidth="3"/>
    {sequence(6).map(n => <path key={n} d={'M552 ' + (92 + n * 36) + 'h172'} stroke="#ffdbc2" strokeWidth="4"/>)}
    {step > 0 && seen && <text x="638" y="195" fill="white" stroke="#9d6551" strokeWidth="4" paintOrder="stroke" fontSize="41">{item.notes[0]}</text>}
  </>;
  if (item?.kind === 'snow') return <>
    <g transform={at(199, 140, 1.47)}><NatureIcon kind="snow"/></g>
    <rect x="455" y="16" width="292" height="248" rx="21" fill="#e4f2fa" stroke={blue} strokeWidth="3" strokeDasharray="10 6"/>
    <text x="601" y="178" fill={blue} fontSize="110">？</text>
    <text x="199" y="316" fill={ink} fontSize="32">{item.notes[0]}</text>
    {step > 0 && <text x="601" y="316" fill={ink} fontSize="32">{item.notes[1]}</text>}
  </>;
  if (item?.kind === 'moss') return <>
    <path d="M35 266Q180 215 454 262T764 254V313H35Z" fill="#90ceed"/>
    <g transform={at(618, 145, 1.53)}><NatureIcon kind="tree"/></g>
    <g transform={at(287, 150, 1.76)}><NatureIcon kind="moss"/></g>
    {step > 0 && <text x="618" y="306" fill={ink} fontSize="32">{item.notes[0]}</text>}
  </>;
  return <>
    <g transform={at(198, 165, 1.43)}><NatureIcon kind="tree"/></g>
    <g transform={at(597, 165, .92)}><Compass label/></g>
  </>;
}

function Diagram({ m, i, done, seen, step }: { m: CampusMaterial['floor']; i: number; done: boolean; seen: boolean; step: number }) {
  const { rooms, target, arrows, point: p } = floorLayout(m);
  const marked = done || seen || step > 0;
  const room = (label: string, x: number, y: number, w: number, lit: boolean) => {
    const lines = label.length > 3 ? [label.slice(0, 2), label.slice(2)] : [label];
    return <g key={x + ':' + y}>
      <rect x={x} y={y} width={w} height="86" fill={lit ? gold : '#e0f1f9'} stroke="#4b7086" strokeWidth="2"/>
      {lines.map((s, j) => <text key={j} x={x + w / 2} y={y + (lines.length > 1 ? 35 + 30 * j : 52)}
        fontSize={Math.min(25, w / s.length - 1)} fill={ink}>{s}</text>)}
    </g>;
  };
  return <>
    <rect x="18" y="41" width="758" height="274" rx="6" fill="#edf7fb"/>
    {rooms.map(r => room(r.name, r.left, r.y, r.w, marked && (
      (i === 0 || i === 2) && r === target || i === 5 && (r.center === p.before[0] || r.center === p.after[0]))))}
    {Array.from(m.outside).map((s, n) => <text key={n} x={p.top[0]} y={94 + n * 31} fill={i === 4 && marked ? teal : ink} fontSize="23">{s}</text>)}
    {Array.from(m.sideExit).map((s, n) => <text key={n} x={p.exit[0]} y={162 + n * 32} fill={i === 3 && marked ? teal : ink} fontSize="24">{s}</text>)}
    {[160, 195].map(y => arrows.map(x => <path key={x} transform={at(x, y) + (m.arrow === '右' ? ' scale(-1 1)' : '')}
      d="M25 0H-18M-6-7L-18 0L-6 7" stroke={red} fill="none"
      strokeWidth={marked && (i === 3 || i === 2 && x === p.corridor[0]) && y === p.corridor[1] ? 6 : 3.2}/>))}
    <path transform={at(p.lower[0], 0)} d="M0 215V260L-8 246M0 260L8 246" fill="none" stroke={red} strokeWidth={i === 5 && step ? 6 : 3.5}/>
    <text x={p.lower[0]} y="297" fill={ink} fontSize={Math.min(24, 72 / m.lowerExit.length)}>{m.lowerExit}</text>
    <path transform={at(...p.north)} d="M0-17L-12 7H12Z" fill={m.marker === '红' ? red : blue}/>
    <text x="698" y="33" fontSize="26" fill={ink}>北</text>
    {i === 1 && marked && <rect x="675" y="5" width="83" height="36" rx="10" fill="none" stroke={teal} strokeWidth="3"/>}
  </>;
}

export function EnquiryPicture({ picture: p, step, fraction, demo }: {
  picture: Enquiry; step: number; fraction: number; demo: boolean;
}) {
  if (p.view === 'floor') return <Diagram m={p.material} i={p.index} step={step} done={demo} seen={fraction >= 0}/>;
  if (p.view === 'clues') return <Nature m={p.material} i={p.index} step={step} seen={fraction >= 0 || demo}/>;
  return <Research m={p.material} i={p.index} f={demo ? 1 : Math.max(0, fraction)} step={step}/>;
}
