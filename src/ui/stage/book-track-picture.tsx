/**
 * 跟学与回看共用的跳格、连线图。手势和图共用落点，数弧时逐段着色。
 * 线从花瓣边缘接到荷叶边缘，不穿过相邻的莲花。反向查找时从花开始画。
 */
import type { Action } from '../../schema/book-lesson-story.ts';
import { flowerCenter, landing, leafCenter, trackColors, type TrackPicture } from '../../schema/book-track-steps.ts';

type Scene<T extends TrackPicture = TrackPicture> = { picture: T; step: number; fraction: number };
const clamp = (v: number) => Math.min(1, Math.max(0, v));
const ink = '#173f4b';
export const trackRise = 34;
const arcHeight = (t: number) => 4 * trackRise * t * (1 - t);

// 横滑以两行基线的中点分界，包括动物名、数字和弧顶。上下对齐时只接管指引线附近。
export function trackArea(action: Action) {
  if (action.gesture === 'tap') return;
  const [x, y] = action.from;
  const half = (landing(1, 0, 1)[1] - landing(0, 0, 1)[1]) / 2;
  if (action.gesture === 'drag') {
    return { left: x - half, right: x + half, top: Math.min(y, action.to[1]) - half,
      bottom: Math.min(340, Math.max(y, action.to[1]) + half) };
  }
  return { left: 0, top: Math.max(0, y - half), right: 800, bottom: Math.min(340, y + half) };
}

function Tracks({ picture, step, fraction }: Scene<Extract<TrackPicture, { kind: 'tracks' }>>) {
  const { first, row, end, jump } = picture;
  const from = first ?? row;
  const { runners, finish } = picture.material;
  const point = (r: number, n: number) => landing(r, n, finish);
  const [x, y] = point(row, end), y1 = point(from, end)[1];
  const compare = first !== undefined;
  const last = jump ? 1 : compare ? 3 : 2, done = step >= last || (jump && fraction === 1);
  const progress = (s: number) => step > s ? 1 : step === s ? clamp(fraction) : 0;
  const highlight = (r: number) => r === first ? progress(0) : r === row ? progress(jump ? 0 : last - 1) : 0;
  return <>
    {compare && <path d={`M${x} ${y1}V${y1 + (y - y1) * progress(1)}`} stroke="#647d84" strokeWidth="3" strokeDasharray="6 5"/>}
    {runners.map(({ name, stride }, r) => {
      const color = trackColors[r];
      const active = r === first || r === row;
      const before = r === row && jump ? end - stride : 0;
      const [, base] = point(r, 0);
      const t = highlight(r), reach = before + t * (end - before);
      const rise = arcHeight((reach / stride) % 1);
      const target = active && (done || (!jump && (r === from ? step > 0 : step >= 2)));
      return <g key={r} opacity={active ? 1 : .38}>
        <text x="53" y={base} fontSize="32" fill={color}>{name}</text>
        <path d={`M108 ${base}H790l-10 -6m10 6l-10 6`} stroke={ink} strokeWidth="2.4" fill="none"/>
        {Array.from({ length: finish + 1 }, (_, n) => {
          const [u] = point(r, n);
          const labeled = n === 0 || n === before || (n === end && target);
          return <g key={n}>
            <path d={`M${u} ${base}v-10`} stroke={ink} strokeWidth="2"/>
            {n === end && target && <rect x={u - 23} y={base + 3} width="46" height="38" rx="8" fill="#d7f4e9"/>}
            {labeled && <text x={u} y={base + 32} fill={ink} fontSize="30">{n}</text>}
          </g>;
        })}
        {Array.from({ length: finish / stride }, (_, i) => {
          const start = stride * i, [u] = point(r, start), w = stride * 648 / finish;
          // 按横向进度截取同一段二次曲线，描线末端始终贴着圆点。
          const arc = (p: number) => `M${u} ${base}q${w * p / 2} ${-2 * trackRise * p} ${w * p} ${-arcHeight(p)}`;
          const part = clamp((reach - start) / stride);
          return <g key={i}>
            <path d={arc(1)} stroke={color} opacity=".3" strokeWidth="3" fill="none"/>
            {part > 0 && <path d={arc(part)} stroke={color} strokeWidth="6" strokeLinecap="round" fill="none"/>}
            {!jump && part === 1 && <text x={u + w / 2} y={base - 41} fill={color} fontSize="26">{i + 1}</text>}
          </g>;
        })}
        {active && <circle cx={point(r, reach)[0]} cy={base - rise} r="8" stroke="white" strokeWidth="2" fill={color}/>}
      </g>;
    })}
  </>;
}

function Pond({ picture, step, fraction }: Scene<Extract<TrackPicture, { kind: 'pond' }>>) {
  const { expressions, flowers, target, reverse, leaves } = picture;
  const [x, y] = flowerCenter(target);
  return <>
    {leaves.map((i, j) => {
      const [l, t] = leafCenter(i), f = clamp(step - j - 1 + Math.max(0, fraction));
      const path = `M${l} ${t + (i < 6 ? 18 : -18)}L${x + (i % 6 - 2.5) * 7} ${y + (i < 6 ? -32 : 32)}`;
      return f > 0 && <path key={i} d={path} fill="none" stroke="#127567" strokeLinecap="round"
        strokeWidth="5" pathLength="1" strokeDasharray={f + ' 1'} strokeDashoffset={reverse ? f - 1 : 0}/>;
    })}
    {expressions.map((expression, i) => {
      const [l, t] = leafCenter(i), active = leaves.slice(0, reverse ? step : 1).includes(i);
      return <g key={i} transform={`translate(${l} ${t})`}>
        <path d="M-55 -9Q-40 -33 -13 -27Q18 -36 36 -21Q64 -16 55 7Q43 32 17 25Q-16 36 -33 20Q-67 18 -55 -9Z"
          fill={active ? '#9ce4bc' : '#e1f2df'} stroke={active ? '#127567' : '#acd0ad'} strokeWidth={active ? 3 : 1}/>
        <text y="10" fill={ink} fontSize="30">{expression}</text>
      </g>;
    })}
    {flowers.map((value, j) => {
      const [u, v] = flowerCenter(j), active = target === j && (reverse || step > 0);
      return <g key={j} transform={`translate(${u} ${v})`}>
        {[-1, 1].map(k => <path key={k} transform={`scale(${k} 1)`} d="M0 43 Q-52 35 -65 -14 L-40 -6 L-47 -38 Q-8 -30 0 43"
          fill="#f7c3c0" stroke="#eb92a5" strokeWidth="2"/>)}
        <path d="M0 -53 Q-72 21 0 46 Q72 21 0 -53" fill={active ? '#ffc3cd' : '#ffe5e5'} stroke={active ? '#be3661' : '#ec98ac'}
          strokeWidth={active ? 4 : 2}/>
        <text y="15" fill={ink} fontSize="41">{value}</text>
      </g>;
    })}
  </>;
}

export function TrackScene({ picture, step, fraction }: Scene) {
  return picture.kind === 'tracks' ? <Tracks picture={picture} step={step} fraction={fraction}/>
    : <Pond picture={picture} step={step} fraction={fraction}/>;
}
