/**
 * 同一幅图串起加减乘除，给孩子看见一组、几组和总数。切换所求的量时，
 * 钱数图和桌子图都留在原处，随手势出现的范围与讲词的计数相同。
 */
import { nodeAt, dotAt, priceAt, deskAt, type ConnectionPicture } from '../../schema/book-connections-steps.ts';
import { ink, green, mint, warm, honey, blue, ice, gray, range, progress, Label, type Board } from './book-connections-art.tsx';
import { World } from './book-connections-world.tsx';
import { Buttons, Products } from './book-connections-table.tsx';

function Network(p: Board) {
  const { index: i } = p, { moved, passed } = progress(p);
  if (i === 2 || i === 3) {
    const hide = moved(0) > 0 && moved(1) < 1;
    return <>
      <Label x={400} y={41} text="95"/>
      <path d="M100 112V95H700V112" stroke={ink} strokeWidth={4} fill="none"/>
      <rect x={100} y={134} width={424} height={114} fill={mint}/>
      <rect x={524} y={134} width={176} height={114} fill={honey}/>
      <path d="M100 134H700V248H100ZM524 134V248" stroke={ink} strokeWidth={3} fill="none"/>
      <Label x={312} y={191} text={hide && i === 3 ? '?' : 67} size={48} fill={green}/>
      <Label x={612} y={191} text={hide && i === 2 ? '?' : 28} size={48} fill={warm}/>
      <path d={`M700 95h${-600 * moved(1)}`} stroke={green} strokeWidth={9}/>
    </>;
  }
  if (i === 4) return <>
    {[28, 37].map((n, j) => <g key={j}>
      <rect x={150 + j * 280} y={266 - 6 * n} width={220} height={6 * n} rx={15} fill={j ? honey : mint}/>
      <Label x={260 + 280 * j} y={166} text={n} size={50} fill={j ? warm : green}/>
    </g>)}
    <path d={`M150 98h${500 * moved(0)}`} fill="none" stroke={green} strokeWidth={4} strokeDasharray="10 6"/>
    <path d="M126 266H674" stroke={ink} strokeWidth={4}/>
  </>;
  if (i === 6) return <>
    <Label x={400} y={43} text="原有 31 张"/>
    <rect x={90} y={118} width={620} height={104} fill="none" strokeDasharray="8 6" stroke={gray} strokeWidth={3}/>
    <rect x={90} y={118} width={240} height={104} fill={mint}/>
    <Label x={210} y={170} text={moved(0) === 1 ? '剩 12 张' : '? 张'} fill={green}/>
    <g transform={`translate(0 ${106 * moved(0)})`}>
      <rect x={330} y={118} width={380} height={104} rx={8} fill={honey} stroke={warm} strokeWidth={3}/>
      <Label x={520} y={170} text="用掉 19 张" fill={warm}/>
    </g>
  </>;
  const pair = i === 5 || i === 7;
  const edges = [[0, 1, 1], [0, 2, 5], [1, 3, 7], [2, 3, 8]];
  return <>
    {edges.map(([a, b, at]) => {
      const [x, y] = nodeAt(a), [u, v] = nodeAt(b);
      const t = at < i ? 1 : at === i ? moved(+pair) : 0;
      return <path key={a + '-' + b} d={`M ${x} ${y} l ${(u - x) * t} ${(v - y) * t}`}
        stroke={at === i ? green : '#a1c7c1'} strokeWidth={8}/>;
    })}
    {range(4).map(j => {
      const [x, y] = nodeAt(j);
      return <g key={j} opacity={i || j % 2 < passed(Math.floor(j / 2), 2) ? 1 : .35}>
        <rect x={x - 80} y={y - 42} width={160} height={84} rx={29} fill={j < 2 ? ice : mint}/>
        <Label x={x} y={y} text={['加法', '减法', '乘法', '除法'][j]} fill={j < 2 ? blue : green} size={40}/>
      </g>;
    })}
    {pair ? range(3).map(j => {
      const on = j < passed(0, 3);
      return <g key={j} transform={`translate(${245 + 155 * j} 166)`} opacity={i === 7 && on ? .18 : 1}>
        <rect x={-63} y={-45} width={126} height={90} rx={42} fill={on ? mint : ice}/>
        {[-26, 26].map(x => <circle key={x} cx={x} r={21} fill={on ? green : blue}/>)}
      </g>;
    }) : i > 0 && <Label x={400} y={170} text={i === 1 ? '3 + 4 = 7' : '6 × 9 = 54'} size={50}/>}
  </>;
}

function Dots(p: Board) {
  const { index: i, step } = p, { moved, passed } = progress(p);
  const cols = i === 7 ? 4 : 3, remove = i === 4 || i === 5;
  const switched = moved(1) > 0;
  const vertical = i === 2 || i === 4 || i === 1 && !switched || i === 6 && switched;
  const n = vertical ? 3 : 2;
  const groups = remove || i === 7 ? step + Number(moved(step) === 1) :
    i === 2 || i === 3 ? Math.max(Number(moved(0) === 1), passed(1, n)) : moved(0) === 1 ? n : 0;
  const size = vertical ? 2 : cols;
  return <>
    {range(n).map(j => {
      const [x, y] = vertical ? dotAt(0, j) : dotAt(j, 0, cols);
      const lit = j < groups;
      return <g key={j} opacity={remove && lit ? .18 : 1}>
        <rect x={x - 41} y={y - 47} width={82 + (vertical ? 0 : 94 * (cols - 1))} height={94 + (vertical ? 128 : 0)}
          rx={41} fill={lit ? mint : 'none'} stroke={lit ? green : 'none'} strokeWidth={3}/>
        {range(size).map(k => {
          const [cx, cy] = vertical ? dotAt(k, j) : dotAt(j, k, cols);
          const picked = (i === 7 || remove ? j === step : !j && !step) && k < passed(step, size);
          return <circle key={k} cx={cx} cy={cy} r={30} fill={picked ? green : blue}/>;
        })}
      </g>;
    })}
    <Label x={608} y={122} text={remove ? '每次拿 ' + size + ' 个' : '每' + (vertical ? '列' : '行') + ' ' + size + ' 个'} />
    <Label x={608} y={212} text={remove ? '剩 ' + (n - groups) * size + ' 个' : n + (vertical ? ' 列' : ' 行')} fill={green} size={42}/>
  </>;
}

function PriceMap(p: Board) {
  const { index: i } = p, { moved, passed } = progress(p);
  const each = i === 3 || i === 4, howMany = i >= 5, all = i < 3;
  const solved = [2, 4, 6].includes(i) && moved(0) === 1;
  return <>
    <path d="M112 100V83H688V100 M112 226V241H688V226" fill="none" stroke={green} strokeWidth={4} strokeLinejoin="round"/>
    {range(3).map(j => {
      const lit = i === 3 ? !j : i === 5 ? false : j < passed(0, 3);
      return <g key={j}>
        <rect x={priceAt(j)[0] - 94} y={115} width={188} height={98} rx={6} fill={lit ? mint : ice}/>
        <Label x={priceAt(j)[0]} y={164} text={each && !solved ? '? 元' : '5 元'} fill={each && !solved ? warm : ink}/>
      </g>;
    })}
    {i !== 0 && <Label x={400} y={39} text={all && !solved ? '? 元' : '15 元'} fill={all ? warm : ink}/>}
    {i === 0 && <Label x={400} y={270 - 228 * moved(1)} text="? 元" fill={warm}/>}
    {(i > 0 || moved(1) === 1) && <Label x={400} y={285} text={howMany && !solved ? '? 个' : '3 个'} fill={howMany ? warm : ink}/>}
  </>;
}

function Desks(p: Board) {
  const { index: i } = p, { moved, passed } = progress(p);
  const across = [0, 1, 4, 5].includes(i) || i === 7 && p.step > 0, dots = i === 5 || i === 6;
  const rows = i === 7 || !across ? passed(0, 4) : moved(0) < 1 ? 0 : i === 5 ? 4 : 1;
  const text = i <= 3 ? ['每排 5 张', '摆成 4 排', i === 3 && rows === 4 ? '一共 20 张' : '一共 ? 张']
    : ['一共 20 张', i === 7 ? '摆成 4 排' : '每排 5 张', i === 7 ? p.step > 1 ? '每排 5 张' : '每排 ? 张' : i === 6 && rows === 4 ? '摆成 4 排' : '摆成 ? 排'];
  return <>
    {range(4).map(r => <g key={r}>
      {r < rows && <rect x={35} y={deskAt(r, 0)[1] - 32} width={398} height={64} rx={32} fill={mint} stroke={green} strokeWidth={3}/>}
      {range(5).map(c => {
        const [x, y] = deskAt(r, c);
        const on = across && !r ? c < passed(i === 7 ? 1 : 0, 5) : r < rows;
        return dots ? <circle key={c} cx={x} cy={y} r={18} fill={on ? green : blue}/> :
          <g key={c} transform={`translate(${x} ${y})`}>
            <path d="M-21 4V19M21 4V19" stroke={ink} strokeWidth={6} strokeLinecap="round"/>
            <rect x={-29} y={-21} width={58} height={31} rx={6} stroke={on ? green : '#ac7743'} fill={on ? '#8bd5c7' : honey} strokeWidth={3}/>
          </g>;
      })}
    </g>)}
    {text.map((line, j) => <Label key={j} x={621} y={87 + j * 82} text={line} fill={j === 2 ? warm : ink}/>)}
  </>;
}

export function ConnectionIllustration({ picture, step, fraction }: { picture: ConnectionPicture; step: number; fraction: number }) {
  const { task, index } = picture;
  const p = { index, step, fraction };
  if (task === 'network') return <Network {...p}/>;
  if (task === 'dots') return <Dots {...p}/>;
  if (task === 'priceMap') return <PriceMap {...p}/>;
  if (task === 'desks') return <Desks {...p}/>;
  if (task === 'buttons') return <Buttons {...p}/>;
  if (task === 'products') return <Products {...p}/>;
  return <World task={task} {...p}/>;
}
