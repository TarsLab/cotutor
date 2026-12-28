/**
 * 数学课本共用的跟做教具。step 以前的动作保留在图上，fraction 只预演这次手势。
 * 图、落点、滑动路线都按同一画幅缩放。只画本次示范，不读写孩子的答案。
 */
import {
  berryX, columnX, columnY, lotusX, objectX, petalPoint, sourcePitch, sourceX, trayPitch, trayX, weekY,
} from '../../schema/book-lesson-geometry.ts';
import type { LessonFrame, LessonPicture } from '../../schema/book-lesson-steps.ts';
import { useMathPicture } from './book-math-modules.ts';
import { ExploreIllustration } from './book-explore-picture.tsx';
import { ArithmeticIllustration } from './book-arithmetic-picture.tsx';
import { TrackScene } from './book-track-picture.tsx';
import { WordIllustration } from './book-word-picture.tsx';
import { DivisionIllustration } from './book-division-picture.tsx';
import { Bear, SharingIllustration } from './book-sharing-picture.tsx';
import { MultiplesIllustration } from './book-multiples-picture.tsx';
import { ReasoningIllustration } from './book-reasoning-picture.tsx';
import { StudyIllustration } from './book-study-guide.tsx';
import { ReviewIllustration } from './book-review-picture.tsx';
import { DistanceIllustration } from './book-distance-lesson.tsx';
import { CampusIllustration } from './book-campus-lesson.tsx';
import { SortingIllustration } from './book-sorting-lesson.tsx';
import { TimesLessonIllustration } from './book-times-lesson.tsx';
import { SharingLessonIllustration } from './book-sharing-lesson.tsx';
import { RelationIllustration } from './book-relation-picture.tsx';
import { PracticeIllustration } from './book-practice-picture.tsx';
import { ConnectionIllustration } from './book-connections-picture.tsx';

const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const ink = '#144a58', green = '#10837c', mint = '#daf4ec', warm = '#ae4d12';
const at = (x: number, y: number) => 'translate(' + x + ' ' + y + ')';
const mix = (from: number, to: number, t: number) => from + (to - from) * t;
type Scene<K extends LessonPicture['kind']> = Extract<LessonPicture, { kind: K }> & { step: number; fraction: number };

function Piece({ item }: { item: 'apple' | 'brush' | 'dot' }) {
  if (item === 'dot') return <circle r="17" fill="#ffdbdf" stroke="#d25262" strokeWidth="2"/>;
  if (item === 'brush') return <g transform="rotate(19)">
    <path d="M-4 35V7Q-4 -2 0 -6V-33" stroke="#c83278" fill="none" strokeWidth="8" strokeLinecap="round"/>
    <path d="M-13 -33H-4M-13 -27H-4M-13 -21H-4" stroke="#3d93b8" strokeWidth="5" strokeLinecap="round"/>
    <path d="M-6 28V9" stroke="#ffb4d6" strokeWidth="2.5" strokeLinecap="round"/>
  </g>;
  return <g>
    <path d="M0 -12C-29 -26 -28 16 -9 20Q-4 21 0 18Q4 21 9 20C28 16 29 -26 0 -12" fill="#ed5b53" stroke="#b73f3c" strokeWidth="1.8"/>
    <path d="M0 -12Q1 -20 -4 -24" fill="none" stroke="#794c39" strokeWidth="3.5" strokeLinecap="round"/>
    <path d="M1 -17Q4 -30 17 -26Q14 -16 1 -17" fill="#4a9a53"/>
    <ellipse cx="-11" cy="-4" rx="4" ry="6" transform="rotate(30 -11 -4)" fill="#ffc7bd"/>
  </g>;
}

function Share({ item, each, groups, by, step, fraction }: Scene<'share'>) {
  const total = each * groups, pack = by === 'pack';
  const batch = pack ? each : groups, width = 720 / groups - 14, bear = item === 'apple' && !pack;
  const pitch = trayPitch(each, groups);
  return <>
    {range(groups).map(i => {
      const done = pack ? step > i : step >= each;
      const next = pack && step === i;
      if (pack && i > step) return null;
      return <g key={i} transform={at(trayX(i, groups), 228)}>
        {bear && <g transform="translate(0 -69)"><Bear/></g>}
        <rect x={-width / 2} y="-52" width={width} height="104" rx="24" fill={done ? mint : '#fffae9'}
          stroke={done ? green : '#dc914a'} strokeWidth="2.5" strokeDasharray={next ? '8 6' : undefined}/>
        {pack && done && <text y="88" fill={green} fontSize="30">{i + 1}</text>}
      </g>;
    })}
    {step * batch < total && <rect x={sourceX(step * batch, total) - 29} y="24" width={(batch - 1) * sourcePitch(total) + 58} height="96" rx="21" fill="#fff0d7"/>}
    {range(total).map(i => {
      const turn = Math.floor(i / batch), target = pack ? turn : i % groups;
      const slot = pack ? i % each : turn;
      const t = turn < step ? 1 : turn === step ? fraction : 0;
      const x = mix(sourceX(i, total), trayX(target, groups) + pitch * (slot - (each - 1) / 2), t);
      return <g key={i} transform={at(x, mix(72, 228, t))}><Piece item={item}/></g>;
    })}
  </>;
}

function Berry() {
  return <g>
    <path d="M0 21C-6 21 -25 -6 -13 -13Q0 -21 13 -13C25 -6 6 21 0 21" fill="#e75169" stroke="#c34255" strokeWidth="1.7"/>
    <path d="M-16 -13L-8 -17L-6 -25L1 -19L9 -23L11 -16L16 -11L6 -12L2 -6L-5 -12Z" fill="#4b9956"/>
    <path d="M-8 -4v2m13 -3v2M-1 6v2" stroke="#ffdeb2" strokeWidth="3" strokeLinecap="round"/>
  </g>;
}

function Berries({ groups, each, step, fraction }: Scene<'berries'>) {
  const cols = Math.ceil(each / 2), dx = Math.min(48, 94 / cols);
  const marked = step > 1 ? groups : step ? 1 + Math.ceil((groups - 1) * fraction) : 1;
  return <>{range(groups).map(i => <g key={i} transform={at(berryX(i, groups), 150)}>
    {i < marked && <rect x="-54" y="-65" width="108" height="130" rx="24" stroke={i === 0 ? '#dc5555' : green}
      strokeWidth="3" fill={i ? mint : '#fff6ef'}/>}
    {range(each).map(j => <g key={j} transform={at((j % cols - (cols - 1) / 2) * dx, j < cols ? -27 : 27) +
      ' scale(' + dx / 48 + ')'}><Berry/></g>)}
    {i < marked && <text y="108" fontSize="32" fill={green}>{i + 1}</text>}
  </g>)}</>;
}

function Columns({ each, groups, step, fraction }: Scene<'columns'>) {
  const full = step > 1, lit = full ? groups : step ? 1 + Math.round(fraction * (groups - 1)) : 0;
  return <>{range(groups).map(i => <g key={i} transform={at(columnX(i, groups), 0)}>
    <rect x="-25" width="50" y={columnY(0, each) - 18} height={each * 30 + 6} rx="21" fill={i < lit ? mint : '#f0f5f8'}/>
    {range(each).map(j => <circle key={j} cy={columnY(j, each)} r="11.4"
      fill={i < lit || (!i && !step && j < Math.ceil(fraction * each)) ? green : '#92b0c3'}/>)}
    {i < lit && <text y={columnY(each - 1, each) + 53} fontSize="29" fill={green}>{i + 1}</text>}
  </g>)}</>;
}

function Week({ weeks, columns, days, step, fraction }: Scene<'week'>) {
  const k = columns.length, x = (i: number) => 175 + 450 * i / (k - 1);
  return <>
    <rect x="133" y="8" width="534" height="313" rx="20" fill="#eef6fb"/>
    {columns.map((label, i) => <text key={i} x={x(i)} y="47" fill="#497891" fontSize="25">{label}</text>)}
    {range(Math.ceil(days / k)).map(i => <g key={i} transform={at(0, weekY(i))}>
      {i <= step && i < weeks && <rect x="143" y="-22" width={i < step ? 514 : 64 + 450 * fraction} height="44" rx="20" fill="#bee8dd"/>}
      {range(Math.min(k, days - k * i)).map(j => <text key={j} x={x(j)} y="10" fill={i <= step ? ink : '#65879b'} fontSize="28">{i * k + j + 1}</text>)}
    </g>)}
  </>;
}

function Lotus({ index, step, fraction, factor, leaves, flowers }: Scene<'lotus'>) {
  const flower = flowers.indexOf(leaves[index] * factor);
  const x = lotusX(index), t = step > 1 ? 1 : step === 1 ? fraction : 0;
  return <>
    <path d={'M' + x + ' 225L' + mix(x, lotusX(flower), t) + ' ' + mix(225, 102, t)} stroke={green} strokeWidth="6" strokeLinecap="round"/>
    {flowers.map((value, i) => <g key={i} transform={at(lotusX(i), 80)}>
      <path d="M0 25Q-46 33 -62 -18Q-34 -14 0 -2Q34 -14 62 -18Q46 33 0 25" fill="#ffd6d1"/>
      <path d="M0 32Q-51 24 0 -59Q51 24 0 32" fill={i === flower && step > 1 ? '#ff859b' : '#ffb8c5'}/>
      <text y="12" fill="#752544" fontSize="32">{value}</text>
      <g transform="translate(0 166)">
        <path d="M-70 1C-71 -37 69 -40 70 0Q70 26 10 31L-2 16L-5 31Q-66 30 -70 1" fill={index === i ? '#87dabc' : '#d6efda'}/>
        <text y="11" fill="#145744" fontSize="29">{factor} × {leaves[i]}</text>
      </g>
    </g>)}
  </>;
}

function Cards({ step, example }: Scene<'cards'>) {
  return <>{example.map((value, i) => <g key={i} transform={at(295 + 210 * i, 158)}>
    <rect x="-79" y="-102" width="158" height="212" rx="21" fill="#d1e0eb"/>
    <rect x="-79" y="-104" width="158" height="208" rx="21" fill={i < step ? '#fffdf5' : '#3875a5'} stroke="#357493" strokeWidth="3"/>
    {i < step ? <text y="33" fontSize="100" fill={ink}>{value}</text> : <>
      <rect x="-67" y="-92" width="134" height="184" rx="13" fill="none" stroke="#b6deed" strokeWidth="3"/>
      <path d="M0 -51L39 0L0 51L-39 0Z" fill="#9ccfe6"/>
    </>}
  </g>)}</>;
}

function Petals({ factor, factors, center, step }: Scene<'petals'>) {
  const count = factors.length, angle = 2 * Math.PI / count;
  const end = [400 + 107 * Math.sin(angle), 164 - 107 * Math.cos(angle)].join(' ');
  const [px, py] = petalPoint(factors.indexOf(factor) + 1, 135, count);
  return <>
    {factors.map((n, i) => {
      const [x, y] = petalPoint(i + 1, 122, count);
      return <circle key={i} cx={x} cy={y} r="43" fill={n === factor && step > 0 ? '#ffa18a' : '#f7afbb'} stroke="#c85e74" strokeWidth="2"/>;
    })}
    {factors.map((n, i) => {
      const [x, y] = petalPoint(i + 1, 70, count);
      return <g key={i}>
        <path d={'M400 164L400 57A107 107 0 0 1 ' + end + 'Z'} transform={'rotate(' + i * 360 / count + ' 400 164)'}
          fill={n === factor && step > 0 ? '#ffe4bd' : '#ffdde0'} stroke="#c85e74" strokeWidth="1.8"/>
        <text x={x} y={y + 10} fontSize="31" fill="#753145">{n}</text>
      </g>;
    })}
    <circle cx="400" cy="164" r="37" stroke="#c85e74" strokeWidth="2" fill="#fff"/>
    <text x="400" y="174" fontSize="28" fill="#b24138">{center}×</text>
    {step > 1 && <text x={px} y={py + 9} fontSize="28" fill="#632036">{center * factor}</text>}
  </>;
}

function Fish({ first }: { first: boolean }) {
  // 四片拼鱼身，两片做鱼鳍，一片做鱼尾。
  return <g stroke="white" strokeWidth={first ? 2.8 : 1}>
    <path d="M-49 0L-12 -37V0Z" fill="#43a86b"/><path d="M-49 0L-12 37V0Z" fill="#ea7b2f"/>
    <path d="M-12 0V-37L25 0Z" fill="#ea7b2f"/><path d="M-12 0V37L25 0Z" fill="#43a86b"/>
    <path d="M-12 -37L9 -58L4 -21Z" fill="#51bae5"/><path d="M-12 37L9 58L4 21Z" fill="#51bae5"/>
    <path d="M25 0L46 -21V21Z" fill="#e8729d"/>
  </g>;
}

function Wall() {
  return <g stroke="#467d99" strokeWidth="1.6" strokeLinejoin="round">
    {range(3).map(i => <g key={i} transform={at(-37 + i * 17, -18 - i * 14)}>
      <path d="M0 0L17 -14H42L25 0Z" fill="#d6ecf7"/>
      {range(3).map(j => <path key={j} transform={at(25, j * 25)} d="M0 0L17 -14V11L0 25Z" fill="#88c3e2"/>)}
    </g>)}
    {range(3).map(j => <rect key={j} x="-37" y={-18 + j * 25} width="25" height="25" fill="#b7dcec"/>)}
  </g>;
}

function Cake({ slices, berries, material }: Extract<Scene<'objects'>, { item: 'cake' }>) {
  // 按扇面中心摆放，草莓少于切块数时均匀隔开。所有盘的摆法保持一致。
  const angle = (i: number) => Math.PI / 2 + i * 2 * Math.PI / slices;
  return <g className="bk-cake">
    <ellipse cy="25" rx="49" ry="25" fill="#f8eae8" stroke="#cc9b95" strokeWidth="1.5"/>
    <path d="M-45 -9V16C-45 48 45 48 45 16V-9" stroke="#c89172" strokeWidth="2" fill="#ffdac3"/>
    <ellipse cy="-8" rx="45" ry="25" fill="#ffbfc8" stroke="#cd7b85" strokeWidth="2"/>
    {range(slices).map(i => <path className="bk-cake-cut" key={i} d={'M0 -8l' + 45 * Math.cos(angle(i - .5)) + ' ' + 25 * Math.sin(angle(i - .5))}
      stroke="#bf6674" strokeWidth="1.6"/>)}
    {range(berries).map(i => {
      const a = angle(Math.floor(i * slices / berries));
      return <g key={i} className="bk-cake-berry" transform={at(31 * Math.cos(a), -11 + 17 * Math.sin(a)) + ' scale(' + (berries <= 3 ? .52 : .37) + ')'}>
        {material.icon === 'berry' ? <Berry/> : <circle r="17" fill={warm}/>}
      </g>;
    })}
  </g>;
}

function Objects(picture: Scene<'objects'>) {
  const { item, groups, step, fraction } = picture;
  const n = step > 1 ? groups : step ? 1 + Math.round(fraction * (groups - 1)) : 0;
  return <>{range(groups).map(i => <g key={i} transform={at(objectX(i, groups), 156)}>
    {i < n && <rect x="-54" y="-81" width="108" height="162" rx="21" fill={mint}/>}
    {item === 'cake' ? <Cake {...picture}/> : item === 'wall' ? <Wall/> : item === 'dots' ?
      range(picture.each).map(j => <circle key={j} cx={28 * (j % 3 - 1)} cy={34 * (Math.floor(j / 3) - 1)} r="11" fill={green}/>) :
      <Fish first={i === 0 && step === 1}/>}
    {i < n && <text fill={green} y="123" fontSize="31">{i + 1}</text>}
    {step > 0 && i === 0 && <text y="-101" fontSize="30" fill={warm}>{item === 'cake' ? picture.berries + ' ' + picture.material.fruitUnits[0] : picture.each + ' ' + picture.unit}</text>}
  </g>)}</>;
}

export function LessonIllustration({ frame, preview, finished }: { frame: LessonFrame; preview: number | null; finished: boolean }) {
  const { picture } = frame;
  // 连续添组时，先收完手势，等当前句结束再露出落点的数。-1 表示还没碰到第一件实物。
  const progress = { step: frame.step, fraction: finished ? 1 : preview ?? -1 };
  const math = useMathPicture(picture.kind === 'mathLesson' && !picture.instrument && picture.tool.kind !== 'instrument');
  if (picture.kind === 'mathLesson') return math && <math.MathLessonPicture drawing={frame.drawing} tool={picture.tool} graph={picture.graph} piece={picture.piece} {...progress}/>;
  if (picture.kind === 'explore') return <ExploreIllustration picture={picture} {...progress}/>;
  if (picture.kind === 'review') return <ReviewIllustration picture={picture} {...progress}/>;
  if (picture.kind === 'distance') return <DistanceIllustration picture={picture} {...progress} demo={!!frame.demo}/>;
  if (picture.kind === 'campus') return <CampusIllustration picture={picture} {...progress} demo={!!frame.demo}/>;
  if (picture.kind === 'sorting') return <SortingIllustration picture={picture} {...progress} demo={!!frame.demo}/>;
  if (picture.kind === 'timesLesson') return <TimesLessonIllustration picture={picture} {...progress} demo={!!frame.demo}/>;
  if (picture.kind === 'sharingLesson') return <SharingLessonIllustration picture={picture} {...progress} demo={!!frame.demo}/>;
  if (picture.kind === 'relations') return <RelationIllustration picture={picture} {...progress} demo={!!frame.demo}/>;
  if (picture.kind === 'practice') return <PracticeIllustration picture={picture} {...progress} demo={frame.demo}/>;
  if (picture.kind === 'connections') return <ConnectionIllustration picture={picture} {...progress}/>;
  if (picture.kind === 'study') return <StudyIllustration picture={picture} {...progress} demo={!!frame.demo}/>;
  if (picture.kind === 'arithmetic') return <ArithmeticIllustration picture={picture} {...progress}/>;
  if (picture.kind === 'tracks' || picture.kind === 'pond') return <TrackScene picture={picture} {...progress}/>;
  if (picture.kind === 'word') return <WordIllustration picture={picture} {...progress}/>;
  if (picture.kind === 'multiples') return <MultiplesIllustration picture={picture} step={frame.step}
    fraction={finished ? 1 : preview ?? -1}/>;
  if (picture.kind === 'reasoning') return <ReasoningIllustration picture={picture} step={frame.step}
    fraction={finished ? 1 : preview ?? -1}/>;
  const step = frame.step + (finished ? 1 : 0), fraction = preview ?? 0;
  switch (picture.kind) {
    case 'share': return <Share {...picture} step={step} fraction={fraction}/>;
    case 'berries': return <Berries {...picture} step={step} fraction={fraction}/>;
    case 'columns': return <Columns {...picture} step={step} fraction={fraction}/>;
    case 'week': return <Week {...picture} step={step} fraction={fraction}/>;
    case 'lotus': return <Lotus {...picture} step={step} fraction={fraction}/>;
    case 'cards': return <Cards {...picture} step={step} fraction={fraction}/>;
    case 'petals': return <Petals {...picture} step={step} fraction={fraction}/>;
    case 'objects': return <Objects {...picture} step={step} fraction={fraction}/>;
    case 'array': case 'machine': case 'formula':
      return <DivisionIllustration picture={picture} step={step} fraction={fraction} demo={!!frame.demo}/>;
    case 'deal': case 'sticks': case 'baskets':
      return <SharingIllustration picture={picture} step={step} fraction={fraction}/>;
  }
}
