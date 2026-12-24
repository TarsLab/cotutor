/**
 * 分类跟学。物品的起点、目的格和手势共用坐标。只重放当前问做过的动作，
 * 示范末帧可直接还原，不依赖上一问已看过或孩子答卷上的笔迹。
 */
import type { Point } from '../../schema/book-lesson-story.ts';
import { byVehicle } from '../../schema/book-sorting-material.ts';
import {
  binSpot, binX, dotAt, itemSpot, lookAt, pairAt, plotSpot, range, roadAt, shirtAt,
  type SortingPicture,
} from '../../schema/book-sorting-scenes.ts';
import { ButtonPiece, VehiclePiece } from './book-sorting-piece.tsx';
import { SortObject } from './book-sorting-object.tsx';

const ink = '#203e57', teal = '#08796f', paper = '#edf5f8', mint = '#d4f5e8', orange = '#dd702c', yellow = '#fff0cf';
const at = ([x, y]: Point, k = 1) => 'translate(' + x + ' ' + y + ') scale(' + k + ')';
const between = (a: Point, b: Point, t: number): Point => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
type Scene<T = SortingPicture> = { picture: T; step: number; fraction: number; demo: boolean };
type View<K extends SortingPicture['view']> = Extract<SortingPicture, { view: K }>;
const lit = (n: number, f: number) => f < 0 ? 0 : 1 + Math.round((n - 1) * f);

function Bins({ picture: { set }, step, fraction, demo }: Scene<View<'sort'>>) {
  const { item, bins, names, ids } = set;
  const width = 780 / bins.length - 8;
  return <>
    {names.map((label, i) => <g key={label} transform={at([binX(names.length, i), 185])}>
      <rect x={-width / 2} width={width} height="146" rx="18" fill={step > i ? mint : i === step ? yellow : paper}
        stroke={i === step ? orange : '#77a8ab'} strokeWidth="2"/>
      <text y="36" fill={ink} fontSize="30">{label}</text>
    </g>)}
    {bins.map((bin, col) => {
      const t = demo || col < step ? 1 : col === step ? Math.max(0, fraction) : 0;
      const size = item === 'differences' ? .85 : ids.length > 18 ? 1 : ids.length <= 6 ? 1.9 : 1.3;
      const target = item === 'differences' ? .7 : width < 54 * bin.length ? .82 : 1;
      return bin.map((id, i) => <g key={id} transform={at(between(itemSpot(set, id), binSpot(set, col, i), t), size + (target - size) * t)}>
        <SortObject source={set} id={id}/>
      </g>);
    })}
  </>;
}

function Chart({ picture: p, step, fraction, demo }: Scene<View<'chart'>>) {
  const { set, capacity, columns, compare } = p;
  const n = set.names.length, radius = Math.min(capacity > 6 ? 13 : 19, 110 / (capacity - 1));
  const height = (col: number) => {
    const i = columns.indexOf(col), total = set.bins[col].length;
    if (i < 0) return 0;
    if (compare) return demo || i < lit(columns.length, fraction) ? total : 0;
    return i < step || demo ? total : i === step ? lit(total, fraction) : 0;
  };
  return <>
    {set.ids.map((id, i) => {
      const col = set.bins.findIndex(row => row.includes(id));
      const active = set.bins[col].indexOf(id) < height(col);
      return <g key={id} transform={at(plotSpot(set, i))}>
        {active && <rect x="-35" y="-35" width="70" height="70" rx="20" fill={mint} stroke={teal} strokeWidth="3"/>}
        <SortObject source={set} id={id}/>
      </g>;
    })}
    <path d={'M' + (set.ids.length ? 378 : 29) + ' 297H779'} stroke={ink} strokeWidth="2.5"/>
    {set.names.map((name, col) => {
      const count = height(col);
      return <g key={name}>
        {range(capacity).map(r => {
          const on = r < count, given = p.ready && r < set.bins[col].length;
          return <circle key={r} transform={at(dotAt(p, col, r))} r={radius} fill={on ? '#ffad67' : given ? '#fbd3b9' : '#fff'}
            stroke={on ? '#a74614' : '#8295ac'} strokeWidth={on ? 3 : 1.8}/>;
        })}
        <text x={dotAt(p, col, 0)[0]} y="328" fontSize={Math.min(29, (set.ids.length ? 380 : 698) / n / name.length)}
          fill={count ? teal : ink}>{name}</text>
      </g>;
    })}
  </>;
}

function PairTable({ picture: p, step, fraction, demo }: Scene<View<'pairs'>>) {
  const index = Math.min(step, p.picks.length - 1), slot = p.picks[index];
  const { items, needed } = p.material;
  const spot = (i: number): Point => [shirtAt[0], shirtAt[1] + (i - (needed - 1) / 2) * 72];
  const progress = demo ? 1 : Math.max(0, fraction);
  const active = (i: number) => p.picks.indexOf(i) >= 0 && (p.picks.indexOf(i) < step || i === slot && fraction >= 0);
  return <>
    {items.map((row, i) => <g transform={at(pairAt(i))} key={i}>
      <rect x="-124" y="-38" width="248" height="76" rx="13" fill={active(i) ? yellow : paper}
        stroke={active(i) ? orange : '#8aa5ad'} strokeWidth="2"/>
      {range(row.count).map(j => <g key={j} transform={at([(j - (row.count - 1) / 2) * 58, 0])}>
        <ButtonPiece button={row}/>
      </g>)}
    </g>)}
    {p.tryOn ? <>
      <path d="M626 45Q664 99 702 45L756 82L785 153L738 180L726 153V285H602V153L590 180L543 153L572 82Z"
        fill="#f9dd8c" stroke="#ae7028" strokeWidth="3"/>
      <path d="M664 75V285" stroke="#ae7028" strokeWidth="2" strokeDasharray="7 8"/>
      {range(needed).map(i => <circle key={i} cx={shirtAt[0]} cy={spot(i)[1]} r="26"
        fill="#fff9ed" stroke="#b58557" strokeWidth="2" strokeDasharray="6 4"/>)}
      {progress > 0 && range(Math.min(items[slot].count, needed)).map(j =>
        <g key={j} transform={at(between(pairAt(slot), spot(j), progress))}>
          <ButtonPiece button={items[slot]}/>
        </g>)}
    </> : <g transform={at([662, 150])}>
      {(fraction >= 0 || demo) && <g transform="scale(3.3)"><ButtonPiece button={items[slot]}/></g>}
      <text y="141" fill={ink} fontSize="32">{p.note}</text>
    </g>}
  </>;
}

export function SortingIllustration(scene: Scene) {
  const { picture: p, demo, fraction } = scene;
  const f = demo ? 1 : fraction;
  switch (p.view) {
    case 'sort': return <Bins {...scene} picture={p}/>;
    case 'chart': return <Chart {...scene} picture={p}/>;
    case 'pairs': return <PairTable {...scene} picture={p}/>;
    case 'look': return <>{p.ids.map((id, i) => {
      const on = i < lit(p.ids.length, f), width = Math.min(280, 725 / p.ids.length);
      return <g key={id} transform={at(lookAt(p.ids.length, i))}>
        <rect x={-width / 2} y="-109" width={width} height="218" rx="28" fill={on ? mint : paper}/>
        <g transform={at([0, 0], p.item === 'differences' ? 1.8 : 3.2)}><SortObject source={p} id={id}/></g>
        {on && <text y="168" fill={teal} fontSize="38">{p.notes[i]}</text>}
      </g>;
    })}</>;
    case 'road': {
      const chosen = byVehicle(p.material);
      return <>{p.material.items.map(({ name }, i) => {
        const current = Math.floor(i / 4) === p.row;
        const on = current && i % 4 < lit(4, f) || !!p.row && demo && i < 4;
        return <g key={i} transform={at(roadAt(i))}>
          <rect x="-84" y="-78" width="168" height="148" rx="18" fill={current ? paper : '#f9fbfd'}/>
          <g transform="translate(0 -12) scale(2.35)"><VehiclePiece name={name}/></g>
          {on && chosen[i] && <ellipse cy="-12" rx="74" ry="57" fill="none" stroke={orange} strokeWidth="4"/>}
          <text y="60" fontSize="24" fill={on ? teal : ink}>{name}</text>
        </g>;
      })}</>;
    }
  }
}
