/**
 * 两问应用题的跟学图。按手指走过的位置放笔、分瓶盖、比较单价、取走盆花。
 * 已讲过的板书也画最后一帧，保留第一问的量，便于上下翻看。
 */
import {
  boxPenX, capX, capY, penRow, priceWidth, trayRow, wordX, type WordPicture,
} from '../../schema/book-word-steps.ts';

const ink = '#164655', jade = '#087c72', mint = '#d9f4eb', pale = '#eaf1f6', muted = '#88a6af';
const rust = '#b44a14', peach = '#ffe9ce';
const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const shift = (x: number, y: number) => 'translate(' + x + ' ' + y + ')';
const lit = (n: number, t: number) => t < 0 ? 0 : 1 + Math.round(t * (n - 1));

type Scene = { picture: WordPicture; step: number; fraction: number };

type Icon = WordPicture['material']['icon'];
function Pencil({ active, icon }: { active: boolean; icon: Icon }) {
  if (icon === 'dot') return <circle r="10" fill={active ? jade : muted}/>;
  return <>
    <path d="M-8 45V-34L0-52L8-34V45Z" stroke={active ? '#af6823' : muted} fill="#fce6bd" strokeWidth="2"/>
    <path d="M-8-34H8V39H-8Z" fill={active ? '#ffbf4a' : '#aec6cd'}/>
    <path d="M-2-31V37" stroke={active ? '#fff0c5' : '#e6f4f9'} strokeWidth="4"/>
    <path d="M-4-43L0-52L4-43Z" fill={ink}/>
    <rect x="-9" y="40" width="18" height="12" rx="3" fill={active ? '#d96655' : muted}/>
  </>;
}

function Pencils({ picture: { numbers: [each, boxes, children], second, material: m }, step, fraction }: Scene) {
  const rounds = each * boxes / children;
  if (!second) {
    const done = step > 1 ? boxes : step ? Math.max(1, lit(boxes, fraction)) : 0;
    const width = 646 / boxes;
    return <>{range(boxes).map(i => <g key={i} transform={shift(wordX(boxes, i), 143)}>
      <rect x={-width / 2} y="-95" width={width} height="191" rx="16" fill={i < done ? mint : pale}/>
      {range(each).map(j => <g key={j} transform={shift(boxPenX(boxes, each, j) - wordX(boxes, 0), 0)}>
        <g transform={'scale(' + Math.min(1, 24 / boxes / each) + ' 1.45)'}>
          <Pencil icon={m.icon} active={i < done || !step && !i && j < lit(each, fraction)}/>
        </g>
      </g>)}
      {i < done && <text y="146" fill={jade}>{each} {m.units[0]}</text>}
    </g>)}</>;
  }
  return <>{range(children).map(i => <g key={i} transform={shift(wordX(children, i), 0)}>
    <rect x={-306 / children} y="166" width={612 / children} height="109" rx="12" fill={mint} stroke={jade} strokeWidth="2"/>
    <text y="316" fontSize="25" fill={ink}>{i + 1} 号</text>
    {range(rounds).map(j => {
      const t = j < step ? 1 : j === step ? Math.max(0, fraction) : 0;
      const y = (1 - t) * penRow(rounds, j) + t * trayRow(rounds, j);
      return <g key={j} transform={shift(0, y) + ' rotate(90) scale(' + Math.min(.55, 4 / rounds) + ' .55)'}>
        <Pencil icon={m.icon} active={t > 0}/>
      </g>;
    })}
  </g>)}</>;
}

// 独立答卷上只保留教材给出的那一条。用圆角矩形画瓶盖，交卷图也能照原样重绘。
function Cap({ active, head, icon }: { active: boolean; head: boolean; icon: Icon }) {
  if (icon === 'dot') return <circle r="17" fill={active ? jade : muted}/>;
  return <>
    <rect x="-19" y="-16" width="38" height="38" rx="19" fill={active ? jade : muted}/>
    <rect x="-19" y="-19" width="38" height="38" rx="19" fill={active ? '#96dfd5' : pale} stroke={active ? jade : muted} strokeWidth="2"/>
    {active && (head ? <>
      <path d="M-5-18Q-6-27-13-27M5-18Q6-27 13-27M-6 4Q0 12 6 4" stroke={ink} fill="none" strokeWidth="2"/>
      <path d="M-6-4v2M6-4v2" stroke={ink} strokeWidth="4" strokeLinecap="round"/>
    </> : <path d="M-7 20L-10 26H-14M7 20L4 26H0" stroke={rust} strokeWidth="3" strokeLinecap="round" fill="none"/>)}
  </>;
}

export function CapExample({ each, icon, label }: { each: number; icon: Icon; label: string }) {
  return <svg viewBox={'0 0 ' + 44 * each + ' 68'} aria-label={label}
    style={{ height: '1.7em', verticalAlign: 'middle' }}>
    {range(each).map(j => <g key={j} transform={shift(22 + 44 * j, j % 2 ? 39 : 29)}>
      <Cap icon={icon} active head={!j}/>
    </g>)}
  </svg>;
}

function Caps({ picture: { numbers: [total, size, worms], second, material: m }, step, fraction }: Scene) {
  const rows = second ? worms : total / size, each = total / rows;
  const done = step > 1 ? second ? each : rows : step ? Math.max(1, lit(second ? each : rows, fraction)) : 0;
  const radius = Math.min(26, 104 / rows);
  return <>{range(rows).map(i => {
    const y = capY(rows, i);
    const length = second ? done : i < done ? each : !step && !i ? lit(each, fraction) : 0;
    return <g key={i}>
      {length > 1 && <path d={'M' + capX(each, 0) + ' ' + y + 'H' + capX(each, length - 1)}
        stroke={mint} strokeWidth={radius * 1.7} fill="none"/>}
      {range(each).map(j => {
        const first = second ? i : j, next = second ? j : i;
        const active = next < done || !step && !next && first < lit(second ? rows : each, fraction);
        return <g key={j} transform={shift(capX(each, j), y + (j % 2 ? 4 : -2)) + ' scale(' + radius / 20 + ')'}>
          <Cap icon={m.icon} active={active} head={!j}/>
        </g>;
      })}
      {!second && i < done && <text x="700" y={y + 9} fill={jade} fontSize="26">{i + 1} {m.targetUnit}</text>}
    </g>;
  })}
    {second && range(done).map(i => <text key={i} x={capX(each, i)} y="24" fill={jade} fontSize="24">{i + 1}</text>)}
  </>;
}

function Prices({ picture: { numbers: [money, pens, more], second, material: m }, step, fraction }: Scene) {
  const price = money / pens;
  if (!second) return <>
    <text x="400" y="37" fill={ink}>共 {money} 元</text>
    <path d="M50 70V53H750V70" fill="none" stroke={ink} strokeWidth="3"/>
    {range(pens).map(i => {
      const active = step > 0 || i < lit(pens, fraction);
      const one = step > 0 && !i;
      const size = 700 / pens;
      return <g key={i} transform={shift(wordX(pens, i), 115)}>
        <g transform="scale(.8)"><Pencil icon={m.icon} active={active}/></g>
        <rect x={-size / 2} y="60" width={size} height="78" fill={one ? peach : active ? mint : pale}
          stroke={one ? rust : active ? jade : muted} strokeWidth="2"/>
        <text y="109" fill={one ? rust : jade} fontSize="28">{step > 1 ? price : one ? '？' : ''}</text>
        {one && <text y="185" fontSize="27" fill={rust}>一{m.units[0]}</text>}
      </g>;
    })}
  </>;
  const width = priceWidth(price, more), t = step ? 1 : Math.max(0, fraction);
  return <g transform="translate(192 0)">
    <text x="-96" y="91" fill={ink} fontSize={Math.min(34, 168 / m.item.length)}>{m.item}</text>
    <text x="-96" y="222" fill={ink} fontSize={Math.min(34, 168 / m.target.length)}>{m.target}</text>
    <rect y="181" width={width} height="60" rx="8" fill={pale} stroke={muted} strokeDasharray="6 6" strokeWidth="2"/>
    {[0, t].map((offset, i) => !i || t ? <g key={i} transform={shift(0, offset * 131)}>
      <rect y="50" width={width} height="60" rx="8" fill={mint} stroke={jade} strokeWidth="3"/>
      <text x={width / 2} y="91" fill={jade}>{price} 元</text>
    </g> : null)}
    <rect x={width} y="181" width={538 - width} height="60" rx="8" fill={step > 1 ? peach : '#fff9f3'} stroke={rust} strokeWidth="3"/>
    <text x={269 + width / 2} y={step > 1 ? 222 : 164} fill={rust}>贵 {more} 元</text>
    <path d="M0 254V268H538V254" fill="none" stroke={ink} strokeWidth="3"/>
    <text x="269" y="315" fill={ink}>{step > 1 ? price + more : '？'} 元</text>
  </g>;
}

function Pots({ picture: { numbers: [total, before, after], second, material: m }, step, fraction }: Scene) {
  const groups = total / before;
  const done = step > 1 ? groups : step ? Math.max(1, lit(groups, fraction)) : fraction > 0 ? 1 : 0;
  const positions = [4, 1, 7, 3, 5, 0, 8, 2, 6].slice(0, before);
  const scale = Math.min(1.45, 6.8 / groups);
  return <>{range(groups).map(i => {
    const active = i < done;
    return <g key={i} transform={shift(wordX(groups, i), 156)}>
      <rect x={-320 / groups} y="-83" width={640 / groups} height="166" rx="15" fill={active ? mint : pale}/>
      <g transform={'scale(' + scale + ')'}>
        {positions.map((k, j) => <g key={k} transform={shift((k % 3 - 1) * 29, (Math.floor(k / 3) - 1) * 37)}>
          {second && active && j < before - after ? <circle r="11" stroke={jade} strokeDasharray="3 3" fill="none"/> : m.icon === 'dot' ? <circle r="11" fill={jade}/> : <>
            <path d="M0 7V-5M0 3Q-12 5-12-2Q-5-3 0 3T12-2Q4-3 0 3" stroke={jade} fill={jade}/>
            <path d="M-10 5H10L7 15H-7Z" fill="#a95834"/>
            <path d="M-5-10a5 5 0 1 1 10 0a5 5 0 1 1-5 5a5 5 0 1 1-5-5" fill="#dc5357"/>
            <circle cy="-8" r="3.5" fill="#ffe589"/>
          </>}
        </g>)}
      </g>
      {(active || second) && <text y="141" fontSize="28" fill={jade}>{second ? (active ? after : before) + ' ' + m.units[0] : i + 1}</text>}
    </g>;
  })}</>;
}

export function WordIllustration(props: Scene) {
  const Art = { pencils: Pencils, caps: Caps, prices: Prices, pots: Pots }[props.picture.model];
  return <Art {...props}/>;
}
