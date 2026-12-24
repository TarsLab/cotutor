/**
 * 逐帧重放乘号、移三角、跳格和圈选。手势进行时按同一条轨迹预演，
 * 放手后才保留本步的图，回看时不再执行动作。
 */
import { timesLayouts } from '../../schema/book-times-tasks.ts';
import { houseAt, landing, stickAt, stoneAt, triangleAt, tripleAt, tripleEnd, type TimesMotion } from '../../schema/book-times-motion.ts';
import { range } from '../../schema/book-times-groups.ts';
import { trackColors } from '../../schema/book-track-steps.ts';
import { SharingPiece } from './book-sharing-piece.tsx';

const ink = '#153f51', teal = '#08766d', pale = '#d5f4e9', amber = '#ac5218', gold = '#ffebba';
const at = (x: number, y: number) => 'translate(' + x + ' ' + y + ')';

type Scene = { picture: TimesMotion; step: number; fraction: number; demo: boolean };
export function MotionIllustration({ picture: p, step, fraction, demo }: Scene) {
  const f = demo ? 1 : Math.max(0, fraction);
  const progress = (i: number) => demo || step > i ? 1 : step === i ? f : 0;
  switch (p.display) {
    case 'shift': {
      const { rows, cols, move } = p.grid;
      const scale = Math.min(1, 3 / rows);
      return <>
        {range(move).map(i => <g key={i} transform={at(...triangleAt(p.grid, 0, i)) + ` scale(${scale})`}>
          <path d="M-32 29L0-29L32 29Z" fill={gold} stroke={amber} strokeDasharray="5 5" strokeWidth="2"/>
        </g>)}
        {[cols - move, ...range(rows - 1).map(() => cols), move].map((n, r) => range(n).map(c => {
          const [x, y] = triangleAt(p.grid, r, c + (r === 0 ? move : 0));
          const t = r === rows ? progress(Number(p.intro) + (p.together ? 0 : c)) : 0;
          return <g key={r * cols + c} transform={at(x, y + (triangleAt(p.grid, 0, c)[1] - y) * t)}>
            <g transform={`scale(${1.4 * scale})`}><SharingPiece item="三角形" index={0}/></g>
          </g>;
        }))}
      </>;
    }
    case 'sign': return p.rotate ? <g transform={'rotate(' + (45 * f) + ' 400 170)'}>
      <path d="M280 170H520M400 50V290" stroke={teal} strokeWidth="25" strokeLinecap="round"/>
    </g> : <g strokeLinecap="round" strokeWidth="24">
      <path d="M305 75L495 265M495 75L305 265" stroke="#dfebed"/>
      <path d={'M305 75l' + 190 * progress(0) + ' ' + 190 * progress(0) + 'M495 75l' + -190 * progress(1) + ' ' + 190 * progress(1)} stroke={teal}/>
    </g>;
    case 'house': {
      const [u, v] = houseAt(p.target);
      return <>
        {p.labels.map((text, i) => <g key={text} transform={at(...houseAt(i))}>
          {i !== 3 && <path d="M-84-40L0-90L84-40" fill={i === 0 ? '#e87655' : i === 1 ? '#eab555' : '#61afac'}/>}
          <rect x="-72" y="-40" width="144" height="96" rx="10" fill={demo && p.target === i ? pale : '#fff3d7'} stroke={teal} strokeWidth="3"/>
          <text y="20" fontSize="44" fill={ink}>{text}</text>
        </g>)}
        <path d={'M400 65l' + (u - 400) * f + ' ' + (v - 65 - (p.target === 3 ? 40 : 90)) * f} stroke={teal} strokeWidth="6" strokeLinecap="round"/>
        <rect x="230" y="18" width="340" height="92" rx="20" fill={gold}/>
        <text x="400" y="80" fontSize="43" fill={ink}>{p.card}</text>
      </>;
    }
    case 'jump': {
      const color = trackColors[p.runner];
      const end = p.jumps * p.stride;
      const x = landing(p.jumps - 1)[0] + 130 * f;
      return <>
        <path d="M58 203H754l-14-8m14 8l-14 8" stroke={ink} strokeWidth="3" fill="none"/>
        {range(5 * p.stride + 1).map(n => <g key={n} transform={at(...landing(n / p.stride))}>
          <path d="M0 0v-15" stroke={ink} strokeWidth="2"/>
          {!!(n % p.stride === 0 || n > end - p.stride && n < end) &&
            <text y={p.stride >= 5 && n % p.stride ? 66 : 39} fill={ink} fontSize={p.stride >= 5 && n % p.stride ? 20 : 28}>{n}</text>}
        </g>)}
        {range(p.jumps).map(k => {
          const t = k + 1 === p.jumps ? f : 1;
          return <path key={k} d={'M' + landing(k)[0] + ' 203q' + 65 * t + ' ' + -130 * t + ' ' + 130 * t + ' ' + -260 * t * (1 - t)}
            fill="none" stroke={color} strokeWidth="5"/>;
        })}
        <g transform={at(x, 203 - 260 * f * (1 - f))}>
          <circle r="11" fill={color}/><text y="-58" fill={color} fontSize="32">{p.name}</text>
        </g>
      </>;
    }
    case 'river': return <>
      <rect x="15" y="69" width="770" height="261" rx="30" fill="#d9effa"/>
      {p.river.animals.map((name, i) => <text key={name} x={120 + i * 186} y="48"
        fontSize="32" fill={p.animal === i ? amber : ink}>{name} {p.river.totals[i]}</text>)}
      {p.river.stones.map((value, i) => {
        const pos = p.route.indexOf(i);
        const on = pos >= 0 && (pos < step || pos === step && fraction >= 0);
        return <g key={i} transform={at(...stoneAt(i))}>
          <ellipse rx="89" ry="36" fill={on ? gold : '#f9fbfb'} stroke={on ? amber : '#87a3b1'} strokeWidth="3"/>
          <text y="10" fontSize="28" fill={on ? amber : ink}>{value}</text>
        </g>;
      })}
    </>;
    case 'triples': return <>{range(timesLayouts.triples.rows.length).map(r => {
      const end = tripleEnd(p.each, r, p.row, demo ? 1 : fraction);
      const [x, y] = tripleAt(p.dots, r, 0);
      return <g key={r}>
        {range(p.dots).map(c => <circle key={c} transform={at(...tripleAt(p.dots, r, c))} r="14"
          fill={c <= end ? teal : '#e0f1fa'} stroke="#5998c5" strokeWidth="1.5"/>)}
        {end >= 0 && <rect x={x - 20} y={y - 22} width={40 + tripleAt(p.dots, r, end)[0] - x}
          height="44" rx="20" stroke={amber} strokeWidth="3" fill="none"/>}
      </g>;
    })}</>;
    case 'sticks': return <>{p.sides.map((n, i) => {
      const width = p.sides.length === 1 ? 270 : 192;
      const height = width * .76;
      const ends = [[-width / 2, 0], [width / 2, 0], [0, -height]];
      const active = demo || i <= f * (p.sides.length - 1) && fraction >= 0;
      return <g key={i} transform={at(...stickAt(p.sides.length, i))}>
        {ends.map(([x, y], side) => range(n).map(k => {
          const dx = (ends[(side + 1) % 3][0] - x) / n, dy = (ends[(side + 1) % 3][1] - y) / n;
          return <path key={side * n + k} d={'M' + (x + dx * (k + .05)) + ' ' + (y + dy * (k + .05)) + 'l' + dx * .9 + ' ' + dy * .9}
            stroke={active ? !side ? amber : teal : '#94a4a6'} strokeWidth="10" fill="none"/>;
        }))}
        {active && <text y="68" fill={teal} fontSize="40">每边 {n} 根</text>}
      </g>;
    })}</>;
    case 'frogs': {
      const n = Math.min(p.end, p.begin + step);
      return <>
        {range(n).map(i => <g key={i} transform={at(400 + (i - (n - 1) / 2) * 125, 100)}>
          <path d="M-20 0L-50-31M-15 17L-40 43M20 0L50-31M15 17L40 43" stroke="#468e52" strokeWidth="14" strokeLinecap="round"/>
          <ellipse rx="42" ry="35" fill="#88ce71"/>
          {[-20, 20].map(x => <g key={x} transform={at(x, -25)}><circle r="14" fill="white" stroke={teal} strokeWidth="3"/><circle r="7" fill={ink}/></g>)}
          <path d="M-20 3Q0 21 20 3" stroke={ink} strokeWidth="4" fill="none"/>
        </g>)}
        {p.parts.map(([label, each], i) => {
          const on = demo || fraction >= 0 && Math.round(f * 2) >= i;
          return <g key={label} transform={at(160 + i * 240, 256)}>
            <rect x="-105" y="-48" width="210" height="96" rx="24" fill={on ? pale : gold}/>
            <text y="12" fontSize="36" fill={ink}>{on ? n * each : '？'} {label}</text>
          </g>;
        })}
      </>;
    }
    case 'forest': return <>{p.positions.map((pos, i) => {
      const on = i < step || (i === step && fraction >= 0);
      return <g key={i} transform={at(...pos)}>
        <rect x="-73" y="-73" width="146" height="146" rx="18" fill={on ? pale : '#edf3f5'}/>
        <text y="41" fontSize="120" fill={on ? teal : ink}>{p.base}</text>
      </g>;
    })}</>;
  }
}
