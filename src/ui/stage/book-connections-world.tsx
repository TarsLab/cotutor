/**
 * 方向、校园局部图和测量板书。疏散箭头只在走廊里，指北标志随图，不能把两者混读。
 * 尺子和两个端点共用刻度坐标，屏幕缩放只改变示意图尺寸。
 */
import { poles, places, tick, north, compassIndex, directions, type ConnectionPicture } from '../../schema/book-connections-steps.ts';
import { ink, green, mint, warm, honey, blue, ice, red, gray, range, progress, Label, type Board, type Scene } from './book-connections-art.tsx';

function Branches(p: Board) {
  const { moved } = progress(p);
  return <>
    {[-1, 1].map((sign, i) => <g key={i}>
      <path d={`M108 170l268 ${sign * 90}`} stroke="#d7e6e8" strokeWidth={10}/>
      <path d={`M108 170l${268 * moved(i)} ${sign * 90 * moved(i)}`} stroke={green} strokeWidth={10}/>
      <rect x={286} y={42 + i * 180} width={180} height={76} rx={32} fill={i ? honey : mint}/>
      <Label x={376} y={80 + i * 180} text={i ? '测量' : '方向'}/>
      {moved(i) === 1 && <>
        <path d={`M466 ${80 + i * 180}h36`} stroke={gray} strokeWidth={4}/>
        <Label x={634} y={80 + i * 154} text={i ? '长度单位、线段' : '东　南　西　北'} size={32}/>
        {i === 1 && <Label x={634} y={290} text="身体上的尺子" size={32}/>}
      </>}
    </g>)}
    <circle cx={108} cy={170} r={80} fill={ice}/>
    <Label x={108} y={170} text="本领" fill={blue}/>
  </>;
}

function Compass(p: Scene<'compass'>) {
  const { index: i } = p, { moved } = progress(p);
  const turn = i === 3 ? 90 * p.material.turn * moved(0) : 0;
  return <g transform={`rotate(${turn} 400 170)`}>
    <circle cx={400} cy={170} r={128} fill="#f4faf8" stroke="#b5d5d1" strokeWidth={4}/>
    {range(32).map(j => <path key={j} transform={`rotate(${j * 11.25} 400 170)`} d="M400 52V65" stroke={gray} strokeWidth={3}/>)}
    <path d="M400 70L419 170H381Z" fill={red}/><path d="M400 270L419 170H381Z" fill={blue}/>
    <path d="M300 170L400 156L500 170L400 184Z" fill="#89bcb1"/>
    {i === 1 && <path d={`M400 42v${256 * moved(0)}M528 170h${-256 * moved(1)}`} stroke={green} strokeWidth={6}/>}
    {i === 2 && range(4).map(j => {
      const [x, y] = poles[compassIndex(p.material.start, j)], [ex, ey] = poles[compassIndex(p.material.start, j + 1)];
      return moved(j) === 1 && <path key={j} d={`M${x} ${y}A128 128 0 0 1 ${ex} ${ey}`} fill="none" stroke={green} strokeWidth={10}/>;
    })}
    <circle cx={400} cy={170} r={10} fill={ink}/>
    {poles.map(([x, y], j) => {
      const shown = i !== 1 || j < 2 || moved(j - 2) === 1;
      return <g key={j} transform={`rotate(${-turn} ${x} ${y})`}>
        <circle cx={x} cy={y} r={35} fill={j ? mint : '#ffdfdc'}/>
        <Label x={x} y={y} text={shown ? directions[j] : '?'} fill={j ? green : red} size={39}/>
      </g>;
    })}
  </g>;
}

function School(p: Scene<'route'>) {
  const { rooms, exits, origin, places: labels } = p.material;
  const { index: i } = p, { moved } = progress(p);
  return <>
    <rect x={84} y={36} width={536} height={242} rx={6} fill="#eef6f6" stroke={ink} strokeWidth={3}/>
    {rooms.map((s, j) => <g key={j}>
      <rect x={85 + 192 * j} y={37} width={j === 2 ? 150 : 192} height={77} fill={ice} stroke={ink} strokeWidth={2}/>
      <Label x={181 + 192 * j} y={76} text={s} size={30}/>
    </g>)}
    <Label x={43} y={153} text={exits[0]} size={29}/>
    <path d="M553 176v44m-12-14l12 14 12-14" stroke={red} fill="none" strokeWidth={5}/>
    <Label x={553} y={250} text={exits[1]} size={29}/>
    {places.map(([x, y], j) => {
      const on = j !== origin ? i === 2 && moved(0) === 1 : i !== 1;
      return <g key={j}>
        <rect x={x - 100} y={190} width={201} height={88} fill={on ? mint : 'white'} stroke={ink} strokeWidth={2}/>
        <Label x={x} y={y} text={labels[j]} fill={on ? green : ink}/>
      </g>;
    })}
    {range(3).map(j => <path key={j} transform={`translate(${112 + 160 * j} 152)`} d="M0 0H96M20 -12L0 0L20 12" stroke={red} fill="none" strokeWidth={5}/>)}
    <Label x={352} y={311} text="校园示意图（局部）" size={26} fill={gray}/>
    {i === 2 && <path d={`M${places[origin][0]} 264h${(origin ? -201 : 201) * moved(0)}`} stroke={green} strokeWidth={6}/>}
    <g transform={`translate(${north[0]} ${north[1]})`}>
      <Label x={0} y={-53} text="北" fill={red} size={32}/>
      <path d="M0 -32L19 0H-19Z" fill={red}/>
      {i === 1 && moved(0) === 1 && <>
        <path d="M-36 0H36M0 0V32" stroke={green} strokeWidth={5}/>
        <Label x={0} y={54} text="南" size={28}/>
        <Label x={-59} y={0} text="西" size={28} fill={origin ? green : ink}/>
        <Label x={59} y={0} text="东" size={28} fill={origin ? ink : green}/>
      </>}
    </g>
  </>;
}

function Ruler(p: Board & { span: [number, number] }) {
  const { index: i } = p, { moved } = progress(p);
  const [start, end] = p.span, draw = i === 5, y = draw ? 105 : 88;
  const length = end - start, to = draw ? start + length * moved(0) : end;
  return <>
    <rect x={54} y={115} width={692} height={159} rx={9} fill={honey} stroke="#bd884f" strokeWidth={3}/>
    {range(41).map(j => <path key={j} d={`M${tick(j / 10)} 115v${j % 10 ? j % 5 ? 23 : 36 : 56}`} stroke={ink} strokeWidth={j % 10 ? 2 : 4}/>)}
    {range(5).map(j => <Label key={j} x={tick(j)} y={211} text={j} size={40}/>)}
    <Label x={170} y={239} text="厘米" size={25} fill={warm}/>
    <path d={`M${tick(start)} ${y}H${tick(to)}`} stroke={ink} strokeWidth={6}/>
    {i === 3 && p.span.map((x, j) => <path key={j} d={`M${tick(x)} 88v${90 * moved(j)}`} stroke={green} strokeWidth={7} strokeDasharray="9 4"/>)}
    {i === 4 && range(length).map(j => {
      const bright = j === 0 ? moved(0) : moved(1) * (length - 1) - j + 1;
      return bright > 0 && <g key={j}>
        <path d={`M${tick(start + j)} 88h${150 * Math.min(1, bright)}`} stroke={j === 1 ? blue : green} strokeWidth={11}/>
        {bright >= 1 && <Label x={tick(start + j + .5)} y={43} text="1 厘米" size={29} fill={j === 1 ? blue : green}/>}
        {j > 0 && <circle cx={tick(start + j)} cy={88} r={8} fill={ink}/>}
      </g>;
    })}
    {[start, to].map((x, j) => <circle key={j} cx={tick(x)} cy={y} r={10} fill={ink}/>)}
  </>;
}

function Classroom({ room }: { room: string }) {
  return <>
    <rect x="105" y="32" width="590" height="186" rx="10" stroke={gray} strokeWidth={4} fill={ice}/>
    <rect x="255" y="50" width="286" height="105" rx="6" stroke="#d1a361" strokeWidth={8} fill={green}/>
    <Label x={398} y={101} text={room} fill="white"/>
    {range(4).map(j => <g key={j} transform={`translate(${174 + 150 * j} 168)`}>
      <path d="M-38 8V50M38 8V50" stroke={ink} strokeWidth={7}/>
      <rect x={-57} width={114} height={21} rx={5} fill="#d1a361"/>
    </g>)}
  </>;
}

export function World(p: Board & { picture: Extract<ConnectionPicture, { task: 'compass' | 'route' }> }) {
  const { index: i, picture } = p, { moved, passed } = progress(p);
  if (picture.task === 'route') {
    const { material } = picture;
    if (i <= 2) return <School {...p} material={material}/>;
    if (i < 5) return <Ruler {...p} span={material.span}/>;
    return <>
      <Classroom room={material.room}/>
      <path d="M96 245v18H704v-18" fill="none" stroke={gray} strokeWidth={4}/>
      <path d={`M96 263h${608 * moved(0)}`} stroke={green} strokeWidth={8}/>
      {moved(0) === 1 && <Label x={400} y={305} text="用米量" fill={green}/>}
    </>;
  }
  const { material } = picture;
  if (i === 0) return <Branches {...p}/>;
  if (i <= 3) return <Compass {...p} material={material}/>;
  if (i === 5) return <Ruler {...p} span={[0, material.length]}/>;
  if (i === 4) return <>
    <rect x={75} y={136} width={225} height={46} rx={6} fill="#ffbf52"/>
    <path d="M300 136L349 159L300 182Z" fill="#cb9b69"/>
    <path d="M331 151L349 159L331 167Z" fill={ink}/>
    <rect x={75} y={136} width={34} height={46} rx={6} fill="#d76464"/>
    <path d="M445 47H727V245H445ZM445 47L551 117H621L727 47M445 245L551 175H621L727 245M551 117V175M621 117V175" stroke={gray} fill={ice} strokeWidth={4}/>
    {[210, 586].map((x, j) => <Label key={j} x={x} y={295} text={material.examples[j] + (moved(j) === 1 ? j ? '　米' : '　厘米' : '')}/>)}
  </>;
  return <>
    <path d="M72 116H728M72 224H728" stroke={gray} strokeWidth={3} strokeDasharray="10 10"/>
    {range(material.steps).map(j => <g key={j} transform={`translate(${112 + j * 576 / (material.steps - 1)} ${j % 2 ? 190 : 150})`} fill={j < passed(0, material.steps) ? green : mint}>
      <ellipse cx={13} rx={25} ry={18}/><circle cx={-22} r={14}/>
    </g>)}
  </>;
}
