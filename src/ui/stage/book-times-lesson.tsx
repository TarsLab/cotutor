/** 乘法跟学的实物图和算式卡。按手势完成的组数着色，回看时直接还原示范末帧。 */
import { multiplicationFact } from '../../schema/book-lesson-story.ts';
import { gridOf, groupAt, range, turnGroups, type TimesGroups } from '../../schema/book-times-groups.ts';
import { cellAt, rhymeAt, signAt, signs, tagAt, type Table } from '../../schema/book-times-cards.ts';
import { termAt } from '../../schema/book-sharing-cards.ts';
import { printedProduct } from '../../schema/book-times-material.ts';
import type { TimesLessonPicture } from '../../schema/book-times-lesson.ts';
import { TimesPiece } from './book-times-piece.tsx';
import { MotionIllustration } from './book-times-motion.tsx';

const ink = '#153f51', teal = '#08766d', pale = '#d5f4e9', amber = '#ac5218', gold = '#ffebba', gray = '#edf3f6';
const at = (x: number, y: number, scale = 1) => 'translate(' + x + ' ' + y + ') scale(' + scale + ')';
const lit = (n: number, f: number) => f < 0 ? 0 : 1 + Math.round((n - 1) * f);
type Scene<T = TimesLessonPicture> = { picture: T; step: number; fraction: number; demo: boolean };

function Ant() {
  return <g fill="#594031" stroke="#594031" strokeWidth="1.8">
    {[-1, 1].map(side => <g key={side} transform={'scale(' + side + ' 1)'}>
      <path d="M0-4L15-13L21-10M0 0H17L23 3M0 4L14 11L19 17M0-13L10-22" fill="none"/>
    </g>)}
    <circle cy="-12" r="6"/><circle r="5"/><ellipse cy="13" rx="7" ry="9"/>
  </g>;
}

function Groups({ picture, step, fraction, demo }: Scene<TimesGroups>) {
  const g = picture.turn && step > 0 ? turnGroups(picture) : picture;
  const { sizes, item, start, end, heading, removed, capacity } = g;
  const n = sizes.length, rows = g.direction === 'rows', cols = g.direction === 'columns';
  const visible = demo ? end : start + lit(end - start, fraction);
  const grid = gridOf(g);
  if (grid) {
    const { x, y, dx, dy } = grid;
    const width = dx * (rows ? grid.cols : 1) - 6, height = dy * (rows ? 1 : grid.rows) - 6;
    return <>
      {range(visible).map(i => <g key={i} transform={at(...groupAt(g, i))}>
        <rect x={-width / 2} y={-height / 2} width={width} height={height} rx="14" fill={pale} stroke={teal} strokeWidth="2.5"/>
        <text x={rows ? 344 : 0} y={rows ? 12 : 171} fontSize="30" fill={teal}>{g.labels[i]}</text>
      </g>)}
      {range(grid.rows).map(r => range(grid.cols).map(c =>
        <g key={r * grid.cols + c} transform={at(x(c), y(r), (Math.min(dx, dy) - 10) / 52)}>
          <TimesPiece item={item} group={r} index={c}/>
        </g>))}
    </>;
  }
  const pitch = rows ? Math.min(100, 300 / n) : Math.min(286, 736 / n);
  const w = rows ? Math.min(596, capacity * 86 + 24) : pitch - 8;
  const h = rows ? pitch - 6 : heading ? 176 : 224;
  const lines = cols ? capacity : rows ? 1 : capacity > 3 ? 2 : 1;
  const perLine = Math.ceil(capacity / lines);
  const gap = Math.min((w - 12) / perLine, (h - 10) / lines, 88);
  return <>{sizes.map((size, i) => {
    const active = i < visible, other = g.extra !== undefined && i >= g.extra;
    const color = other ? amber : teal, x = rows ? -40 : 0;
    return <g key={i} transform={at(...groupAt(g, i))}>
      {heading && <text y="-116" fill={ink} fontSize="36">{heading[i]}</text>}
      <rect x={x - w / 2} y={-h / 2} width={w} height={h} rx="17" fill={active ? other ? gold : pale : '#f9fbfc'}
        stroke={active ? color : '#cbd8dd'} strokeWidth={active ? 3 : 1.5} strokeDasharray={active ? undefined : '7 6'}/>
      {item === '数卡' ? <text y="23" fill={ink} fontSize={Math.min(70, w / 2.1)}>{size}{g.unit}</text>
        : item === '蚂蚁' ? <g transform={at(0, 0, Math.min(w, h) / 56)}><Ant/></g>
        : range(size).map(j => {
          const gone = i === n - 1 && j >= size - removed;
          return <g key={j} transform={at(x + (j % perLine - (perLine - 1) / 2) * gap,
            (Math.floor(j / perLine) - (lines - 1) / 2) * gap, gap / 52)}>
            {gone && item === '地砖' ? <rect x="-24" y="-24" width="48" height="48" fill="white" stroke="#d4884b" strokeWidth="2"/>
              : <g opacity={gone ? .22 : 1}><TimesPiece item={item} group={i} index={j}/></g>}
            {gone && active && <path d="M-18 20L18-20" stroke={amber} strokeWidth="4" strokeLinecap="round"/>}
          </g>;
        })}
      {active && <text x={rows ? 316 : 0} y={rows ? 12 : heading ? 137 : 166} fill={color}
        fontSize={Math.min(36, (rows ? 125 : w - 9) / g.labels[i].length)}>{g.labels[i]}</text>}
    </g>;
  })}</>;
}

function Tables({ picture, demo, step, fraction }: Scene<Table>) {
  const { masks, row, col, overview } = picture;
  const f = demo ? 1 : fraction;
  if (masks) return <>{masks.map((line, y) => line.map((label, x) => {
    const r = y + 1, c = x + 1;
    const down = overview && picture.col === 0;
    const active = overview ? down ? r <= lit(row, f) : r === row && c <= lit(col, f) : row === r && col === c;
    const text = !overview && active && demo ? multiplicationFact(c, r) : label.replaceAll('_', '＿');
    return <g key={r * 10 + c} transform={at(...rhymeAt(r, c))}>
      <rect x="-60" y="-24" width="120" height="48" rx="5" fill={active ? pale : '#fff1ce'} stroke={active ? teal : '#e4bd88'} strokeWidth="2"/>
      <text y="9" fontSize={Math.min(28, 114 / text.length)} fill={active ? teal : ink}>{text}</text>
    </g>;
  }))}</>;
  return <>{range(7).map(r => range(7).map(c => {
    const head = !r || !c;
    const here = r === row && c === col && !overview;
    const active = (r === row && (step > 0 || c <= Math.round((col || 6) * f))) || (c === col && step > 0 && r <= row);
    const value = head ? r || c || '×' : printedProduct(picture.printed, r, c) || (here && demo) ? r * c : '';
    return <g key={r * 10 + c} transform={at(...cellAt(r, c))}>
      <rect x="-49" y="-22" width="98" height="44" rx="6" fill={here ? pale : active ? gold : head ? '#fff1e4' : gray}
        stroke={here ? teal : '#d1dfe1'} strokeWidth={here ? 3 : 1}/>
      <text y="11" fontSize="33" fill={head ? '#c83c36' : here ? teal : ink}>{value}</text>
    </g>;
  }))}</>;
}

export function TimesLessonIllustration(scene: Scene) {
  const { picture: p, step, fraction, demo } = scene;
  const f = demo ? 1 : Math.max(0, fraction);
  switch (p.display) {
    case 'groups': return <Groups {...scene} picture={p}/>;
    case 'table': return <Tables {...scene} picture={p}/>;
    case 'tags': return <>{p.labels.map((text, i) => {
      const active = p.order.slice(0, demo ? p.order.length : lit(p.order.length, fraction)).includes(i);
      const w = Math.min(300, 750 / p.labels.length) - 14;
      return <g key={i} transform={at(...tagAt(p.labels.length, i))}>
        <rect x={-w / 2} y="-66" width={w} height="132" rx="21" fill={active ? pale : gray}/>
        <text y="17" fontSize={Math.min(52, (w - 12) / text.length)} fill={active ? teal : ink}>{text === '？' && demo ? p.notes[i] : text}</text>
        {active && <text y="143" fontSize={Math.min(38, w / p.notes[i].length)} fill={teal}>{p.notes[i]}</text>}
      </g>;
    })}</>;
    case 'swap': return <>{[p.a, '×', p.b, '=', p.a * p.b].map((v, i) => {
      const x = termAt(i)[0], j = step ? f : 0;
      const swap = i === 0 ? 1 : i === 2 ? -1 : 0;
      return <g key={i} fill={i === 4 ? amber : ink} fontSize="60">
        <text x={x} y="134">{i === 4 && !step ? '□' : v}</text>
        {!!step && <text x={x + swap * 240 * j} y={257 - swap * 58 * Math.sin(j * Math.PI)} fill={swap ? teal : ink}>{v}</text>}
      </g>;
    })}</>;
    case 'operator': return <>
      {p.line.map((v, i) => <g key={i} transform={at(...termAt(i))}>
        {i === 1 && <circle r="54" fill={pale} stroke={teal} strokeWidth="3"/>}
        <text y="22" fontSize="63" fill={i === 4 && step > 0 ? amber : ink}>{i !== 1 || demo ? v : ''}</text>
      </g>)}
      {signs.map((v, i) => {
        const [x, y] = signAt(i), t = step > 0 && v === p.line[1] && !demo ? f : 0;
        return <g key={v} transform={at(x, y)}>
          <rect x="-54" y="-54" width="108" height="108" rx="18" fill={gold}/>
          <text x={(280 - x) * t} y={22 - 140 * t} fill={ink} fontSize="63">{v}</text>
        </g>;
      })}
    </>;
    case 'chain': return <>
      <rect x="72" y="26" width="378" height="120" rx="16" fill={pale}/>
      <text x="262" y="105" fontSize="59" fill={teal}>{p.a} × {p.b}</text>
      <text x="593" y="105" fontSize="59" fill={step ? ink : '#8c9da6'}>{p.sign} {p.c}</text>
      {!!step && <text x="400" y="258" fontSize="54" fill={ink}>{p.a * p.b} {p.sign} {p.c} = {demo ? p.result : '□'}</text>}
      <path d={'M' + (step ? 252 : 134) + ' ' + (step ? 283 : 125) + 'h' + f * (step ? 300 : 256)} stroke={amber} strokeWidth="6"/>
    </>;
    default: return <MotionIllustration picture={p} step={step} demo={demo} fraction={fraction}/>;
  }
}
