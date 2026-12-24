/**
 * 小导游的校园图、人物与方向牌。教具只依赖当前帧和手势进度；举手时地图不动，
 * 转动纸牌时人物不动。四张小牌和单张大牌从同一套顺时针坐标取字。
 */
import { directionAt, directions, hands, quarter } from '../../schema/book-campus-material.ts';
import { campusAt, cardAt, center, crossAt } from '../../schema/book-campus-points.ts';
import type { CampusPicture } from '../../schema/book-campus-steps.ts';
import type { Point } from '../../schema/book-lesson-story.ts';
import { CampusMap, Observer } from './book-campus-map.tsx';
import { Compass, EnquiryPicture, Sun } from './book-campus-enquiry.tsx';

const ink = '#203d56', teal = '#08796f', coral = '#bc5624', mint = '#d4f5e8';
const at = ([x, y]: Point) => 'translate(' + x + ' ' + y + ')';
type View<V extends CampusPicture['view']> = Extract<CampusPicture, { view: V }>;
type Scene<T = CampusPicture> = { picture: T; step: number; fraction: number; demo: boolean };

function Walk({ picture: { sites, path, placement }, step, fraction, demo }: Scene<View<'walk'>>) {
  const lit = step + Number(fraction >= 0 || demo);
  const placed = path.slice(0, demo ? path.length : lit);
  const focus = placement ? placed : path.slice(0, demo ? path.length : step + 1);
  const hidden = placement ? path.filter(id => !placed.includes(id)) : [];
  return <>
    <CampusMap sites={sites} hidden={hidden} focus={focus}/>
    {!placement && path.slice(1).map((id, j) => {
      const [x, y] = campusAt(path[j]), [u, v] = campusAt(id);
      const t = demo || step > j ? 1 : step === j ? Math.max(0, fraction) : 0;
      if (!t) return null;
      const a = Math.atan2(v - y, u - x) * 180 / Math.PI;
      return <g key={id} transform={at([x, y]) + ' rotate(' + a + ') translate(' + (x === u ? 42 : 108) + ' 0)'}>
        <path d={'M0 0H' + t * 31} stroke={teal} strokeWidth="7" strokeLinecap="round"/>
        <path d="M-11-10L2 0L-11 10" transform={at([t * 31, 0])} fill="none" stroke={teal}
          strokeLinecap="round" strokeLinejoin="round" strokeWidth="6"/>
      </g>;
    })}
  </>;
}

function Turn({ picture: { sites, turns, hand }, step, fraction, demo }: Scene<View<'turn'>>) {
  const j = Math.min(step, turns.length - 1), t = Math.max(0, fraction);
  const angle = turns[j] + ((turns[j + 1] ?? turns[j]) - turns[j]) * t;
  const raised = demo || step >= turns.length - 1 && fraction >= 0 ? hand : undefined;
  return <>
    <CampusMap sites={sites} hidden={[4]} focus={[[1, 5, 7, 3][quarter(Math.round(angle))]]}/>
    <g transform={at(center)}>
      <circle r="78" fill="white" stroke="#85afa6" strokeWidth="2"/>
      <Observer angle={angle} hand={raised}/>
      {raised !== undefined && <g transform="translate(101 -57)">
        <rect x="-44" y="-23" width="88" height="46" rx="19" fill="#ffedc7"/>
        <text y="11" fontSize="32" fill={coral}>{hands[raised]}手</text>
      </g>}
    </g>
  </>;
}

function Body({ picture: p, step, demo, fraction }: Scene<View<'body'>>) {
  const current = p.targets[step];
  return <>
    <circle cx="400" cy="170" r="143" stroke="#bddad9" fill="#f6fbfd" strokeWidth="3" strokeDasharray="8 9"/>
    <path d="M400 31V309M260 170H540" stroke="#bedad7" strokeWidth="4" strokeDasharray="8 9"/>
    {p.sun && <g transform={at([p.face === 1 ? 655 : 145, 140])}><Sun/></g>}
    {directions.map((d, i) => {
      const relative = (4 + i - p.face) % 4;
      const target = p.targets.indexOf(i);
      const active = target >= 0 && (target < step || demo);
      const point = crossAt(i, 126);
      const [x, y] = point;
      const title = ['前面', '右手', '身后', '左手'][relative];
      const known = i === p.face && !p.sun;
      const k = i === 3 ? -1 : 1;
      return <g key={d} transform={at(point)}>
        <circle r="36" fill={active ? mint : known ? '#fff2d5' : '#fff'} stroke={active ? teal : '#8fb7b8'} strokeWidth="3"/>
        <text y="14" fontSize="42" fill={known ? coral : teal}>{active || known ? d : '？'}</text>
        {!p.sun && <text x={x === 400 ? -119 : 0} y={y === 170 ? k * 70 + 10 : 11} fontSize="32" fill={ink}>{title}</text>}
      </g>;
    })}
    <g transform={at(center)}>
      <Observer angle={p.face} hand={fraction >= 0 && current !== undefined && current % 2 !== p.face % 2 ?
        (current - p.face + 4) % 4 === 1 ? 1 : 0 : undefined}/>
    </g>
  </>;
}

function Cards({ picture: p, step, fraction, demo }: Scene<View<'card'>>) {
  const n = p.tops.length;
  const spin = (p.spin ?? 0) * (demo ? 1 : step === p.targets.length ? Math.max(0, fraction) : 0);
  const half = n === 1 ? 145 : n === 2 ? 133 : 90;
  const scale = 1 - .23 * Math.sin(Math.abs(spin) * Math.PI);
  return <>
    {p.tops.map((top, j) => {
      const cx = cardAt(0, n, j)[0];
      const radius = n === 4 ? 21 : 32;
      return <g key={top} transform={at([cx, 170]) + ' scale(' + scale + ') rotate(' + spin * 90 + ')'}>
        <rect x={-half} y={-half} width={half * 2} height={half * 2} rx="12" fill="#fff6dc" stroke="#bb9966" strokeWidth="3"/>
        {directions.map((_, side) => {
          const [x, y] = cardAt(side, n, j), d = directionAt(top, side);
          const focused = p.targets.slice(0, step).includes(n > 1 ? directions.indexOf(d) : side);
          const visible = (n > 1 ? p.known.includes(directions.indexOf(d)) : p.known.includes(side)) || focused;
          const color = focused ? teal : '#877459';
          return <g key={d}>
            <path d={'M0 0L' + (x - cx) + ' ' + (y - 170)} stroke="#cebf93" strokeWidth="3" strokeDasharray="6 5"/>
            <g transform={at([x - cx, y - 170]) + ' rotate(' + -spin * 90 + ')'}>
              <circle r={radius} fill={focused ? mint : 'white'} stroke={color} strokeWidth="2.5"/>
              <text y={radius * .38} fontSize={radius * 1.24} fill={visible ? ink : '#b09970'}>{visible ? d : '？'}</text>
            </g>
          </g>;
        })}
        <circle r={n === 4 ? 10 : 15} fill={coral}/>
      </g>;
    })}
    {p.observer && <>
      <g transform="translate(130 184)"><Observer angle={0}/></g>
      <text x="130" y="77" fontSize="33" fill={teal}>面向{p.observer}</text>
      <text x="652" y="75" fontSize="34" fill={ink}>远边</text>
      <text x="652" y="287" fontSize="34" fill={ink}>近边</text>
      <path d="M596 65H558M596 275H558" stroke={ink} strokeWidth="3"/>
    </>}
  </>;
}

export function CampusIllustration(scene: Scene) {
  const { picture: p, demo, step, fraction } = scene;
  switch (p.view) {
    case 'walk': return <Walk {...scene} picture={p}/>;
    case 'turn': return <Turn {...scene} picture={p}/>;
    case 'body': return <Body {...scene} picture={p}/>;
    case 'card': return <Cards {...scene} picture={p}/>;
    case 'tool': return p.compass ? <g transform="translate(400 170)"><Compass label={demo} needle={p.needle}/></g> : <>
      <g transform="translate(203 126)">
        <rect x="-181" y="-100" width="362" height="276" rx="26" fill="#e1f3fd"/>
        <Sun/>
        <path d="M-181 55Q-85 15 0 65Q86 31 181 49V150Q181 176 155 176H-155Q-181 176-181 150Z" fill="#6cb48c"/>
        {(demo || step > 0) && <text y="144" fontSize="37" fill="white">{p.event}</text>}
      </g>
      <g transform="translate(607 170) scale(.88)"><Compass label={false} needle={p.needle}/></g>
      {(demo || step > 0 && fraction >= 0) && <text x="607" y="332" fontSize="30" fill={ink}>指南针</text>}
    </>;
    default: return <EnquiryPicture {...scene} picture={p}/>;
  }
}
