/**
 * 探究题的实物和数卡。上排的每件物品都沿自己的轨迹进组，未分出的仍在原位。
 * 预演只改变画面，回看、重播与擦改答卷都不替孩子落笔。
 */
import { distribution, type DivisionTool } from '../../schema/book-explore-math.ts';
import { cluePoint, sourcePoint, trayPoint, type ExplorePicture } from '../../schema/book-explore-steps.ts';
import type { Point } from '../../schema/book-lesson-story.ts';

import { sea, ink, clay, mist, sand, steps, mix, at, progress } from './book-explore-shapes.ts';
import { Column } from './book-explore-column.tsx';
import { Ratio } from './book-explore-ratio.tsx';
import { Rank } from './book-explore-rank.tsx';
import { Abacus } from './book-explore-abacus.tsx';
import { Axis } from './book-explore-axis.tsx';
import { Place } from './book-explore-place.tsx';
import { Clock } from './book-explore-clock.tsx';
import { Cycle, Flower } from './book-explore-cycle.tsx';

export type ExploreScene = { picture: ExplorePicture; step: number; fraction: number };

export function Piece({ item }: Pick<DivisionTool, 'item'>) {
  switch (item) {
    case 'cake': return <g><rect x="-19" y="-10" width="38" height="29" rx="4" fill="#f5ba70" stroke="#ab752f"/>
      <path d="M-18-8H18M-18 6H18" stroke="#fff9ea" strokeWidth="6"/>
      <circle r="7" cy="-15" fill="#e33856"/><path d="M0-20q2-5 7-5" stroke={sea} fill="none" strokeWidth="2"/></g>;
    case 'bread': return <g transform="rotate(-24)"><ellipse rx="23" ry="15" fill="#e8a14c" stroke="#ad6b25"/>
      <path d="M-13-10l4 10M-3-13L1-2M7-12L11-1" stroke="#ffedc9" strokeWidth="4" strokeLinecap="round"/></g>;
    case 'rose': return <Flower fill="#e84757"/>;
    case 'coin': return <g><circle r="20" stroke="#aa7023" strokeWidth="2" fill="#ffdb7a"/>
      <text y="9" fill="#8a5213" fontSize="24">1</text></g>;
    case 'chick': return <g><circle r="18" fill="#ffdd64" stroke="#bb742f"/>
      <path d="M-9-16Q-11-27-2-20Q6-27 7-17" fill="#ef5341"/>
      <circle cx="-7" cy="-3" r="2" fill={ink}/><circle cx="7" cy="-3" r="2" fill={ink}/>
      <path d="M-6 3H6L0 10Z" fill="#e76115"/></g>;
    case 'egg': return <path d="M0-21C-17-20-26 21 0 21S17-20 0-21" fill="#ffe3c1" stroke="#aa713b" strokeWidth="1.8"/>;
    case 'apple': case 'pear': case 'peach': return <g><path d="M0-10V-23Q13-24 14-17L0-17" stroke="#488b4a" fill="#73b65b" strokeWidth="2"/>
      <path d={item === 'pear' ? 'M-9-10Q0-23 9-10C9 1 30 19 0 20S-9 1-9-10' :
        'M0-12C28-24 20 23 0 18C-20 23-28-24 0-12'} stroke="#a66839" fill={item === 'apple' ? '#ed5960' : item === 'pear' ? '#c7df75' : '#ffadbb'}/></g>;
    case 'pencil': return <g transform="rotate(24)">
      <rect x="-5" y="-23" width="10" height="39" rx="2" fill="#efaa31" stroke="#924615" strokeWidth="1.3"/>
      <path d="M-5-16H5M-5-20H5" stroke="#d94753" strokeWidth="4"/>
      <path d="M-5 16H5L0 26Z" fill="#f9cd96" stroke="#924615"/><path d="M-2 22H2L0 26Z" fill={ink}/>
    </g>;
    case 'star': return <path d="M0-20L6-6 21-6 9 4 13 19 0 10-13 19-9 4-21-6-6-6Z" stroke="#b94b3a" strokeWidth="2" fill="#ff9d77"/>;
    case 'stick': return <rect x="-4" y="-23" width="8" height="46" rx="4" fill="#67c6a5" stroke={sea} strokeWidth="1.6"/>;
    case 'berry': return <g><path d="M0 21C-30-2-15-22 0-14C15-22 30-2 0 21Z" fill="#df545b"/>
      <path d="M-12-14L-4-15 0-23 4-15 12-14 0-7Z" fill="#428657"/><path d="M-8-5v2M7-5v2M0 3v2" stroke={sand} strokeWidth="3"/></g>;
    case 'book': return <g><rect x="-16" y="-20" width="32" height="40" rx="3" fill="#8ad7df" stroke={ink} strokeWidth="1.6"/>
      <path d="M-10-20V20M-5-9H10" stroke={ink} strokeWidth="1.4"/></g>;
    case 'sweet': return <g><path d="M0 0V24" stroke="#ae8062" strokeWidth="4"/><circle cy="-8" r="14" fill="#e0c948"/><circle cy="-8" r="8" fill="#f8f1bb"/></g>;
    case 'box': return <g><rect x="-15" y="-20" width="30" height="40" rx="4" fill="#c4deff" stroke={ink} strokeWidth="1.5"/><path d="M-14-11H14M-14 12H14" stroke="white" strokeWidth="5"/></g>;
    case 'triangle': return <path d="M0-19L21 17H-21Z" fill="#ffc28b" stroke={clay} strokeWidth="1.5"/>;
    case 'dot': return <circle r="17" fill="#63bbcd" stroke="#20768a" strokeWidth="1.8"/>;
  }
}

function Division({ tool, step, fraction }: { tool: DivisionTool; step: number; fraction: number }) {
  const { q, used, left, groups, size } = distribution(tool);
  const f = (n: number) => progress(step, fraction, n);
  if (tool.mode === 'column') {
    const digit = (n: number, y: number, color: string) => [...String(n)].reverse().map((v, i) =>
      <text key={i} x={412 - 56 * i} y={y} fill={color}>{v}</text>);
    return <g fontSize="46" fontWeight="600">
      <rect x="251" y="93" width="62" height="63" rx="13" fill={f(0) ? mist : sand}/>
      <text x="282" y="140" fill={ink}>{tool.by}</text>
      <path d="M310 157Q331 126 325 85H451" stroke={ink} strokeWidth="4" fill="none"/>
      {digit(tool.total, 140, ink)}
      <rect x="382" y="12" width="60" height="61" rx="14" stroke={sea} fill={mist} strokeDasharray={f(1) < 1 ? '6 5' : undefined} strokeWidth="2"/>
      {step === 1 && f(1) < 1 && <g transform={at(mix(597, 412, f(1)), mix(60, 43, f(1)))}>
        <rect x="-39" y="-31" width="78" height="62" rx="17" fill={sand} stroke={clay} strokeWidth="2"/>
        <text y="11" fontSize="30" fill={clay}>商</text>
      </g>}
      {f(1) === 1 && digit(q, 59, sea)}
      {step >= 2 && <path d="M314 222H452" stroke={ink} strokeWidth="3"/>}
      {f(2) > 0 && <g opacity={f(2)}>{digit(used, 205, ink)}
        <text x="585" y="196" fontSize="29" fill={sea}>{tool.by} × {q}</text></g>}
      {step >= 3 && <rect x="382" y="236" width="61" height="63" rx="13" fill={sand}/>}
      {f(3) === 1 && <>{digit(left, 283, clay)}<text x="585" y="280" fontSize="29" fill={clay}>{left ? '还剩' : '正好分完'}</text></>}
    </g>;
  }
  if (tool.mode === 'limit') return <g fill={ink}>
    <text x="400" y="99" fontSize="52" letterSpacing="5">□ × {tool.by} ＜ <tspan fill={clay}>{tool.total}</tspan></text>
    {steps(9).map(i => <g key={i} transform={at(98 + i * 75, 216)}>
      <rect x="-33" y="-52" width="66" height="105" rx="13" fill={f(1) * 9 > i ? i < q ? mist : sand : '#f4f7f8'}/>
      <text y="-10" fontSize="28">{i + 1}</text>
      {f(1) * 9 > i && <text y="30" fontSize="30" fill={i < q ? sea : clay}>{(i + 1) * tool.by}</text>}
      {i === q - 1 && f(1) === 1 && <path d="M-22 58H22" stroke={sea} strokeWidth="5" strokeLinecap="round"/>}
    </g>)}
  </g>;
  const deal = tool.mode === 'deal', width = 712 / groups, first = tool.by;
  const cols = Math.min(size, Math.max(3, Math.floor((width - 16) / 37))), rows = Math.ceil(size / cols);
  const scale = Math.min(1, (width - 18) / (cols * 48), 119 / (rows * 52));
  const shape = !deal && tool.item === 'stick' && size >= 3 && size <= 6;
  const edge = Math.min(46, (width - 24) * Math.sin(Math.PI / size) * .94);
  const apothem = edge / (2 * Math.tan(Math.PI / size));
  const sourceRows = Math.ceil(tool.total / 22);
  const startSize = Math.min(1, 15 / Math.ceil(tool.total / sourceRows), 2 / sourceRows);
  const phase = used > first ? 3 : 2;
  const placed = (i: number) => i >= used ? 0 : i < first ? f(1)
    : Math.max(0, Math.min(1, f(2) * (used / first - 1) - (Math.floor(i / first) - 1)));
  return <>
    {steps(groups).map(i => {
      if (!deal && i && !placed(i * size) && step < phase) return null;
      const done = placed(deal ? (size - 1) * groups + i : (i + 1) * size - 1) === 1;
      return <g key={i} transform={at(...trayPoint(tool, i))}>
        <rect x={7 - width / 2} y="-67" width={width - 14} height="134" rx="18"
          fill={done ? mist : '#f5faf9'} stroke={sea} strokeWidth="2.3" strokeDasharray={done ? undefined : '7 6'}/>
        {(done || deal) && <text y="99" fontSize="24" fill={sea}>{deal ? '第' + (i + 1) + '份' : i + 1}</text>}
      </g>;
    })}
    {steps(tool.total).map(i => {
      const j = deal ? i % groups : Math.floor(i / size), k = deal ? Math.floor(i / groups) : i % size;
      const [sx, sy] = sourcePoint(tool, i), [cx, cy] = trayPoint(tool, j);
      const angle = 2 * Math.PI * k / size, t = placed(i);
      const x = cx + (shape ? apothem * Math.sin(angle) : (k % cols - (cols - 1) / 2) * 46 * scale);
      const y = cy + (shape ? apothem * Math.cos(angle) : (Math.floor(k / cols) - (rows - 1) / 2) * 49 * scale);
      const turn = shape ? 90 - 360 * k / size : 0;
      return <g key={i} transform={at(mix(sx, x, t), mix(sy, y, t)) + ' rotate(' + mix(tool.item === 'stick' ? 18 : 0, turn, t) + ') scale(' + mix(startSize, shape ? edge / 46 : scale, t) + ')'}>
        {i >= used && step >= phase && <circle r="30" fill={sand} stroke={clay} strokeWidth="2" strokeDasharray="5 3"/>}
        <Piece item={tool.item}/>
      </g>;
    })}
  </>;
}

export function ExploreIllustration({ picture: { tool }, step, fraction }: ExploreScene) {
  if (tool.kind === 'divide') return <Division tool={tool} step={step} fraction={fraction}/>;
  if (tool.kind === 'column') return <Column tool={tool} step={step} fraction={fraction}/>;
  if (tool.kind === 'ratio') return <Ratio tool={tool} step={step} fraction={fraction}/>;
  if (tool.kind === 'clock') return <Clock tool={tool} step={step} fraction={fraction}/>;
  if (tool.kind === 'rank') return <Rank tool={tool} step={step} fraction={fraction}/>;
  if (tool.kind === 'abacus') return <Abacus tool={tool} step={step} fraction={fraction}/>;
  if (tool.kind === 'axis') return <Axis tool={tool} step={step} fraction={fraction}/>;
  if (tool.kind === 'place') return <Place tool={tool} step={step} fraction={fraction}/>;
  if (tool.kind === 'cycle') return <Cycle tool={tool} step={step} fraction={fraction}/>;
  const n = tool.cards.length, f = progress(step, fraction, 1);
  const from = cluePoint(n, n - 1), to = cluePoint(n, 0);
  const point: Point = [mix(from[0], to[0], f), mix(from[1], to[1], f)];
  const width = n > 4 ? 220 : 334;
  return <>
    {tool.cards.map((label, i) => {
      const active = i === 0 ? step > 0 : f > 0;
      return <g key={i} transform={at(...cluePoint(n, i))}>
        <rect x={-width / 2} y="-48" width={width} height="96" rx="18" stroke={active ? sea : '#b4cdd0'}
          fill={active ? mist : '#f5f8f8'} strokeWidth="2.5"/>
        <text y="10" fill={ink} fontWeight="550" fontSize={Math.min(36, (width - 18) / [...label].length)}>{label}</text>
      </g>;
    })}
    {f > 0 && f < 1 && <circle cx={point[0]} cy={point[1]} r="20" fill={clay} opacity=".55"/>}
  </>;
}
