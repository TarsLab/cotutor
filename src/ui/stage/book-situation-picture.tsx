/**
 * 复习情境图随手势展开，给跟学和回看共用。地图保留上一步已入住的伙伴，
 * 分类始终使用同一批车。养殖图用一行表示一种，避免把三种鸭画成三只鸭。
 */
import { animalEntries } from '../../schema/book-practice-combinations.ts';
import { carColumnOf, carSteps, carTotals } from '../../schema/book-practice-tables.ts';
import { poultryCounts } from '../../schema/book-practice.ts';
import type { PracticeMaterial, PracticeData } from '../../schema/book-practice-source.ts';
import { animalCard, carColumn, carPositions, chickHome, flock, pens, residents as occupants } from '../../schema/book-situation-steps.ts';
import type { Point } from '../../schema/book-lesson-story.ts';

const ink = '#163e4b', green = '#08766d', mint = '#d5f3eb', warm = '#aa470d', honey = '#ffedc9';
const at = ([x, y]: Point) => 'translate(' + x + ' ' + y + ')';
const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const reached = (t: number, n: number) => t < 0 ? 0 : 1 + Math.round(t * (n - 1));
const between = ([x, y]: Point, [u, v]: Point, t: number): Point => [x + (u - x) * t, y + (v - y) * t];
type Progress = { index: number; step: number; fraction: number };
function progress({ step, fraction }: Progress, i = 0) {
  return step > i ? 1 : step === i ? fraction : -1;
}

function Animal({ i }: { i: number }) {
  const fur = ['#fff8ed', '#fff', '#ffc365', '#e8ac70'][i];
  return <g stroke="#805840" strokeWidth="1.8" strokeLinejoin="round" fill={fur}>
    {[-1, 1].map(sign => <g key={sign} transform={'scale(' + sign + ' 1)'}>
      {!i && <>
        <ellipse cx="10" cy="-15" rx="6" ry="15"/>
        <ellipse cx="10" cy="-15" rx="3" ry="10" fill="#ffa4a3" stroke="none"/>
      </>}
      {i === 1 && <path d="M12 -4q8 -13 15 -3q-5 12 -15 3" fill="#e5b793"/>}
      {i === 2 && <path d="M4 -7L18 -21L20 0Z"/>}
      {i === 3 && <ellipse cx="17" cy="0" rx="7" ry="15" fill="#895734"/>}
    </g>)}
    <ellipse cy="3" rx="18" ry="16" fill={i === 1 ? '#f5d6ac' : fur}/>
    {i === 1 && <path d="M-17 -4a7 7 0 0 1 9 -11a9 9 0 0 1 16 0a7 7 0 0 1 9 11Q0 1 -17 -4"/>}
    <g stroke="none" fill="#4a3837">
      <circle cx="-7" cy="4" r="2.3"/><circle cx="7" cy="4" r="2.3"/>
      <ellipse cy="9" rx="3" ry="2"/>
    </g>
  </g>;
}

function Homes(p: Progress & { material: PracticeMaterial['homes'] }) {
  const residents = occupants(p.material), { words, center: name } = p.material;
  const centerName = name + words.suffix;
  const i = p.index - 2, a = progress(p), b = progress(p, 1);
  const house = (place: Point, who: number) => {
    const center = who < 0, target = who === i;
    const occupied = center || who < i || target && a === 1;
    return <g key={who} transform={at(place)}>
      <rect x="-65" y="-19" width="130" height="51" rx="4" fill={target ? honey : '#fff'} stroke={target ? warm : '#b29979'} strokeWidth="2"/>
      {words.icon === 'houses' && <path d="M-71 -18L0 -55L71 -18Z" fill={center ? '#159d92' : '#ec7243'} stroke={center ? green : '#bf522d'} strokeWidth="2" strokeLinejoin="round"/>}
      {occupied && <text y="17" fontSize={center ? Math.min(30, 120 / centerName.length) : 29} fill={center ? green : ink}>
        {center ? centerName : residents[who].name}</text>}
      {!center && (who < i || target && b === 1) &&
        <text x={place[0] === chickHome[0] ? 98 : 0} y={place[0] === chickHome[0] ? 14 : 73} fill={green} fontSize="30">{residents[who].direction}</text>}
    </g>;
  };
  return <>
    <rect x="184" y="1" width="610" height="336" rx="27" fill="#fff5e9"/>
    <path d="M465 65V290M279 177H651" stroke="#e9d7b9" strokeWidth="25" fill="none"/>
    <path d="M465 65V290M279 177H651" stroke="#fff" strokeWidth="3" strokeDasharray="8 5"/>
    {i >= 0 && b >= 0 && <line x1={chickHome[0]} y1={chickHome[1]} x2={residents[i].house[0]} y2={residents[i].house[1]}
      stroke={green} strokeWidth="12" pathLength="1" strokeDasharray={b + ' 1'}/>}
    {residents.map(({ house: place }, k) => house(place, k))}
    {p.index === 0 && a >= 0 && <rect x="388" y="113" width="154" height="104" rx="24" fill={mint} stroke={green} strokeWidth="4"/>}
    {house(chickHome, -1)}
    <g transform="translate(732 80)">
      {p.index === 1 && <circle cy="-10" r="53" fill={a >= 0 ? mint : honey}/>}
      <text y="-32" fill={warm} fontSize="30">北</text>
      <path d="M0 -23L-18 30L0 18Z" fill="#168ca2"/><path d="M0 -23L18 30L0 18Z" fill="#e35236"/>
    </g>
    {residents.map(({ name, icon, house: place }, k) => {
      const moving = i === k && a >= 0;
      if (k < i || moving && a === 1) return null;
      return <g key={k} transform={at(moving ? between(animalCard(k), place, a) : animalCard(k))}>
        <rect x="-77" y="-32" width="154" height="64" rx="22" fill={k === i ? honey : '#eff5f5'}/>
        {icon !== undefined && <g transform="translate(-46 1)"><Animal i={icon}/></g>}
        <text x={icon === undefined ? 0 : 24} y="11" fill={ink} fontSize={Math.min(29, (icon === undefined ? 142 : 97) / name.length)}>{name}</text>
      </g>;
    })}
  </>;
}

function Car({ kind: { color, shape, sign, label } }: { kind: PracticeMaterial['cars']['kinds'][number] }) {
  if (shape === 'label') return <g>
    <rect x="-43" y="-19" width="86" height="38" rx="7" stroke={color} strokeWidth="3" fill="white"/>
    <text y="8" fontSize={Math.min(24, 80 / label.length)} fill={ink}>{label}</text>
  </g>;
  return <g stroke="#374e63" strokeWidth="1.7" strokeLinejoin="round">
    {shape === 'truck' ? <>
      <path fill={color} d="M-37 13V0L-25 -16H-11V13ZM-10 8V3L35 -6V8Z"/>
      <path d="M-31 -2L-24 -12H-15V-2Z" fill="#d6f3ff"/>
      <path d="M-10 2V-18H35V-6Z" fill="#dce6ee"/>
    </> : shape === 'van' ? <>
      <path fill={color} d="M-35 12V-1L-25 -17H30Q35 -17 35 -10V12Z"/>
      <g fill="#e7f9fc"><path d="M-30 -2L-22 -14H-14V-2Z"/>{[0, 1, 2].map(i =>
        <rect key={i} x={-10 + 15 * i} y="-14" width="12" height="12" rx="1"/>)}</g>
    </> : <>
      <path d={shape === 'compact' ? 'M-31 11Q-29 -17 -4 -17H5Q21 -17 31 2V11Z' :
        'M-35 12V2Q-34 -4 -21 -4L-8 -15H14L24 -4L34 0V12Z'} fill={color}/>
      <path d={shape === 'compact' ? 'M-23 -2Q-17 -14 -3 -14V-2ZM1 -14Q15 -15 21 -2H1Z' :
        'M-16 -3L-7 -12H0V-3ZM4 -12H13L20 -3H4Z'} fill="#e1f5fa"/>
    </>}
    {sign && <rect x="-6" y="-22" width="14" height="7" rx="2" fill="#e94336"/>}
    {[-20, 20].map(x => <circle key={x} cx={x} cy="12" r="7.8" fill="#becdd8" strokeWidth="4.6"/>)}
  </g>;
}

function Cars(p: Progress & { material: PracticeMaterial['cars'] }) {
  const { material: m, index, step } = p, { rows, kinds, headings, words } = m;
  const { cars, groups } = carPositions(m);
  const { counts } = carTotals(m), { total, compare, labels, amounts } = carSteps(m);
  const kind = index - 1, a = progress(p), second = index >= compare;
  const scan = index === total || index >= amounts && index < amounts + groups.length - 1;
  const scanRows = reached(a, rows.length);
  const selected = cars.filter(c => c.kind === kind).slice(0, step + Number(a === 1));
  const col = index - labels, current = index - amounts;
  const example = groups[col - 1]?.[0];
  const columns = second ? headings.length : kinds.length + 1, width = 732 / columns;
  const column = (k: number) => carColumn(k, columns);
  return <>
    {scan && rows.map((row, i) => <text key={i} x="749" y={44 + i * 52} fill={green} fontSize="30">
      {i < scanRows ? (index === total ? row.length : row.filter(k => carColumnOf(m, k) === current).length) : '·'}
    </text>)}
    {cars.map((car, j) => {
      const k = car.column;
      const on = index === 0 ? j < reached(a, rows[0].length) :
        scan ? car.row < scanRows && (index === total || k === current) :
        index === compare ? car === groups[k][0] && progress(p, k) === 1 :
        second ? col > k : selected.includes(car);
      const faded = index > 0 && index < total && car.kind < kind;
      return <g key={j} transform={at(car.at)} opacity={faded ? .38 : 1}>
        {on && <rect x="-48" y="-24" width="96" height="48" rx="14" fill={second && k % 2 ? honey : mint}
          stroke={second && k % 2 ? '#e9a159' : '#24a589'} strokeWidth="2"/>}
        <Car kind={kinds[car.kind]}/>
      </g>;
    })}
    <g fill={ink} fontSize="28">
      <rect x="34" y="221" width="732" height="108" rx="10" stroke="#79aeb9" strokeWidth="2" fill="white"/>
      <path stroke="#79aeb9" strokeWidth="2" d="M34 273H766"/>
      {range(columns).map(k => {
        const i = k - 1;
        const active = second ? col === k && a < 1 : i >= 0 && kind === i;
        const count = !k ? words.quantity : second
          ? (i < current || i === current && a === 1 ? groups[i].length : '')
          : i < kind ? counts[i] : i === kind && selected.length ? selected.length : '';
        const title = second ? headings[k] : words.kind;
        return <g key={k} transform={at(column(k))}>
          {k > 0 && <path stroke="#79aeb9" strokeWidth="2" d={'M' + -width / 2 + ' -25V83'}/>}
          {active && <rect x={3 - width / 2} y="-22" width={width - 6} height={second ? 46 : 102} rx="6" fill={second ? honey : mint}/>}
          {!second && k ? <Car kind={kinds[i]}/> : (!second || k < col || k === col && a === 1) &&
            <text y="11" fontSize={Math.min(28, (width - 12) / title.length)} fill={k && i % 2 ? warm : green}>{title}</text>}
          <text y="67" fontSize="31">{count}</text>
        </g>;
      })}
      {example && a >= 0 && a < 1 && <g transform={at(between(example.at, column(col), a))}>
        <Car kind={kinds[example.kind]}/>
      </g>}
    </g>
  </>;
}

function Bird({ duck, row }: { duck: boolean; row: number }) {
  const fill = (duck ? ['#fbe089', '#a6d9c5', '#ffeec6', '#efba90'] : ['#ffbf78', '#fff2d3'])[row];
  return <g stroke={ink} strokeWidth="1.7" strokeLinejoin="round">
    {!duck && <path d="M-25 -13q-7 -12 3 -12q4 -10 10 -3q12 -4 8 10L-9 -13Z" fill="#e35e43"/>}
    <path d="M-20 11C-42 -2 -16 -35 -3 -15Q1 -10 -2 -3Q15 3 26 -6Q29 18 11 21Q-13 25 -20 11Z" fill={fill}/>
    <path fill={duck ? '#edac42' : '#c57932'} d={duck ? 'M-25 -9L-39 -6Q-42 0 -26 -1Z' : 'M-25 -9L-36 -6L-25 -1Z'}/>
    <circle cx="-17" cy="-10" r="2.8" fill={ink} stroke="none"/>
    <path d="M-5 8Q-2 1 16 5Q12 19 -3 14" stroke="#987444" fill="#fff7dc"/>
    {!duck && <path d="M-7 22v7h-5M5 22v7H0" strokeWidth="2.5"/>}
  </g>;
}

function Poultry(p: Progress & { material: PracticeMaterial['poultry'] }) {
  const { chickens, ducks } = poultryCounts(p.material);
  const totals = [chickens, ducks], { animals, unit, icon } = p.material.words;
  const draw = (duck: boolean, row: number) => icon === 'birds' ? <Bird duck={duck} row={row}/> :
    <g><rect x="-35" y="-26" width="70" height="52" rx="10" fill={duck ? green : ink}/>
      <text y="8" fill="#fff" fontSize={Math.min(25, 62 / animals[+duck].length)}>{animals[+duck]}</text>
    </g>;
  const { question, observe } = animalEntries(p.material)[p.index], a = progress(p), b = progress(p, 1);
  if (question.kind === 'pose') {
    const difference = question.example === 'difference';
    const order = difference && ducks > chickens ? [1, 0] : [0, 1];
    return <>
      {order.map((j, i) => <g key={j} transform={at(pens[i])}>
        <rect x="-162" y="-139" width="324" height="278" rx="29" fill={j ? mint : honey}/>
        {flock(p.material, !!j).rows.map((n, row, group) => <g key={row} transform={at([0, (row - (group.length - 1) / 2) * (186 / group.length) - 18])}>
          {range(n).map(k => <g key={k} transform={at([(k - (n - 1) / 2) * Math.min(49, 294 / n), 0]) + ' scale(' + Math.min(.66, 4 / n) + ')'}>
            {draw(!!j, row)}
          </g>)}
        </g>)}
        <text y="116" fontSize="35" fill={ink}>{totals[j]} {unit}{animals[j]}</text>
      </g>)}
      {b >= 0 && <g transform="translate(400 167)">
        <circle r={30 * b} fill="#fff"/>{b === 1 && <text y="17" fill={green} fontSize="47">{difference ? '−' : '+'}</text>}
      </g>}
    </>;
  }
  const duck = question.kind === 'product', adding = !observe;
  const { rows, point, scale } = flock(p.material, duck);
  const h = rows.length > 3 ? 64 : 90;
  const lit = reached(adding ? a : b, rows.length);
  return <>{rows.map((n, r) => {
    const y = point(r, 0)[1];
    const highlighted = adding ? (r < lit ? n : 0) : duck ? (r < lit ? n : r ? 0 : reached(a, n)) : reached(r ? b : a, n);
    return <g key={r}>
      <rect x="26" y={y - h / 2} width="748" height={h} rx="26" fill={highlighted === n ? mint : '#eff4f5'}/>
      <text x="102" y={y + 10} fontSize="31" fill={ink}>
        {adding && r < lit ? n + ' ' + unit : '第 ' + (r + 1) + ' 种'}
      </text>
      {range(n).map(c => <g key={c} transform={at(point(r, c)) + ' scale(' + scale + ')'} opacity={c < highlighted ? 1 : .52}>
        {draw(duck, r)}
      </g>)}
    </g>;
  })}</>;
}

export function SituationIllustration(props: Progress & PracticeData) {
  if (props.task === 'homes') return <Homes {...props}/>;
  if (props.task === 'cars') return <Cars {...props}/>;
  if (props.task === 'poultry') return <Poultry {...props}/>;
  return null;
}
