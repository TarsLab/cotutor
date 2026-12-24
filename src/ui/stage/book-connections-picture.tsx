/**
 * 同一幅图串起加减乘除，给孩子看见一组、几组和总数。切换所求的量时，
 * 钱数图和桌子图都留在原处，随手势出现的范围与讲词的计数相同。
 */
import { product } from '../../schema/book-lesson-story.ts';
import { nodeAt, dotAt, splitWidth, dotPitch, priceAt, deskAt, type ConnectionPicture } from '../../schema/book-connections-steps.ts';
import { ink, green, mint, warm, honey, blue, ice, gray, range, progress, Label, type Scene } from './book-connections-art.tsx';
import { World } from './book-connections-world.tsx';
import { Buttons, Products } from './book-connections-table.tsx';

function Network(p: Scene<'network'>) {
  const { index: i } = p, { moved, passed } = progress(p);
  const { parts, stock, used, compare, each, groups, add, fact } = p.material;
  if (i === 2 || i === 3) {
    const sum = parts[0] + parts[1], split = splitWidth(parts[0], sum, 600, 120);
    const hide = moved(0) > 0 && moved(1) < 1;
    return <>
      <Label x={400} y={41} text={sum}/>
      <path d="M100 112V95H700V112" stroke={ink} strokeWidth={4} fill="none"/>
      <rect x={100} y={134} width={split} height={114} fill={mint}/>
      <rect x={100 + split} y={134} width={600 - split} height={114} fill={honey}/>
      <path d={'M100 134H700V248H100ZM' + (100 + split) + ' 134V248'} stroke={ink} strokeWidth={3} fill="none"/>
      <Label x={100 + split / 2} y={191} text={hide && i === 3 ? '?' : parts[0]} size={48} fill={green}/>
      <Label x={400 + split / 2} y={191} text={hide && i === 2 ? '?' : parts[1]} size={48} fill={warm}/>
      <path d={`M700 95h${-600 * moved(1)}`} stroke={green} strokeWidth={9}/>
    </>;
  }
  if (i === 4) return <>
    {compare.map((n, j) => <g key={j}>
      <rect x={150 + j * 280} y={266 - 222 * n / Math.max(...compare)} width={220} height={222 * n / Math.max(...compare)} rx={15} fill={j ? honey : mint}/>
      <Label x={260 + 280 * j} y={224} text={n} size={50} fill={j ? warm : green}/>
    </g>)}
    <path d={`M150 166h${500 * moved(0)}`} fill="none" stroke={green} strokeWidth={4} strokeDasharray="10 6"/>
    <path d="M126 266H674" stroke={ink} strokeWidth={4}/>
  </>;
  const kept = splitWidth(stock - used, stock, 620, 210);
  if (i === 6) return <>
    <Label x={400} y={43} text={'原有 ' + stock + ' 张'}/>
    <rect x={90} y={118} width={620} height={104} fill="none" strokeDasharray="8 6" stroke={gray} strokeWidth={3}/>
    <rect x={90} y={118} width={kept} height={104} fill={mint}/>
    <Label x={90 + kept / 2} y={170} text={moved(0) === 1 ? '剩 ' + (stock - used) + ' 张' : '? 张'} fill={green}/>
    <g transform={`translate(0 ${106 * moved(0)})`}>
      <rect x={90 + kept} y={118} width={620 - kept} height={104} rx={8} fill={honey} stroke={warm} strokeWidth={3}/>
      <Label x={400 + kept / 2} y={170} text={'用掉 ' + used + ' 张'} fill={warm}/>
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
    {pair ? range(groups).map(j => {
      const on = j < passed(0, groups), width = Math.min(126, 280 / (groups - 1));
      return <g key={j} transform={`translate(${245 + 310 / (groups - 1) * j} 166)`} opacity={i === 7 && on ? .18 : 1}>
        <rect x={-width / 2} y={-45} width={width} height={90} rx={42} fill={on ? mint : ice}/>
        {range(each).map(k => <circle key={k} cx={(k - (each - 1) / 2) * width / (each + .5)} r={width / (each + 1) * .49} fill={on ? green : blue}/>)}
      </g>;
    }) : i > 0 && <Label x={400} y={170} text={i === 1 ? add.join(' + ') + ' = ' + (add[0] + add[1]) : product(...fact)} size={50}/>}
  </>;
}

function Dots(p: Scene<'dots'>) {
  const { index: i, step } = p, { moved, passed } = progress(p);
  const { rows, cols: initial, extend } = p.material;
  const cols = i === 7 ? extend : initial, remove = i === 4 || i === 5;
  const switched = moved(1) > 0;
  const vertical = i === 2 || i === 4 || i === 1 && !switched || i === 6 && switched;
  const n = vertical ? cols : rows;
  const groups = remove || i === 7 ? step + Number(moved(step) === 1) :
    i === 2 || i === 3 ? Math.max(Number(moved(0) === 1), passed(1, n)) : moved(0) === 1 ? n : 0;
  const size = vertical ? rows : cols, at = (r: number, c: number) => dotAt(r, c, rows, cols);
  return <>
    {range(n).map(j => {
      const [x, y] = vertical ? at(0, j) : at(j, 0);
      const lit = j < groups;
      return <g key={j} opacity={remove && lit ? .18 : 1}>
        <rect x={x - 41} y={y - 47} width={82 + (vertical ? 0 : dotPitch(cols) * (cols - 1))} height={94 + (vertical ? at(rows - 1, 0)[1] - y : 0)}
          rx={41} fill={lit ? mint : 'none'} stroke={lit ? green : 'none'} strokeWidth={3}/>
        {range(size).map(k => {
          const [cx, cy] = vertical ? at(k, j) : at(j, k);
          const picked = (i === 7 || remove ? j === step : !j && !step) && k < passed(step, size);
          return <circle key={k} cx={cx} cy={cy} r={30} fill={picked ? green : blue}/>;
        })}
      </g>;
    })}
    <Label x={608} y={122} text={remove ? '每次拿 ' + size + ' 个' : '每' + (vertical ? '列' : '行') + ' ' + size + ' 个'} />
    <Label x={608} y={212} text={remove ? '剩 ' + (n - groups) * size + ' 个' : n + (vertical ? ' 列' : ' 行')} fill={green} size={42}/>
  </>;
}

function PriceMap(p: Scene<'priceMap'>) {
  const { index: i } = p, { moved, passed } = progress(p);
  const { price, quantity } = p.material;
  const each = i === 3 || i === 4, howMany = i >= 5, all = i < 3;
  const solved = [2, 4, 6].includes(i) && moved(0) === 1;
  return <>
    <path d="M112 100V83H688V100 M112 226V241H688V226" fill="none" stroke={green} strokeWidth={4} strokeLinejoin="round"/>
    {range(quantity).map(j => {
      const x = priceAt(j, quantity)[0], width = 576 / quantity;
      const lit = i === 3 ? !j : i === 5 ? false : j < passed(0, quantity);
      return <g key={j}>
        <rect x={x - width / 2 + 2} y={115} width={width - 4} height={98} rx={6} fill={lit ? mint : ice}/>
        <Label x={x} y={164} text={each && !solved ? '? 元' : price + ' 元'} fill={each && !solved ? warm : ink}/>
      </g>;
    })}
    {i !== 0 && <Label x={400} y={39} text={all && !solved ? '? 元' : price * quantity + ' 元'} fill={all ? warm : ink}/>}
    {i === 0 && <Label x={400} y={270 - 228 * moved(1)} text="? 元" fill={warm}/>}
    {(i > 0 || moved(1) === 1) && <Label x={400} y={285} text={howMany && !solved ? '? 个' : quantity + ' 个'} fill={howMany ? warm : ink}/>}
  </>;
}

function Desks(p: Scene<'desks'>) {
  const { index: i } = p, { moved, passed } = progress(p);
  const across = [0, 1, 4, 5].includes(i) || i === 7 && p.step > 0, dots = i === 5 || i === 6;
  const { rows, cols } = p.material;
  const visible = i === 7 || !across ? passed(0, rows) : moved(0) < 1 ? 0 : i === 5 ? rows : 1;
  const each = '每排 ' + cols + ' 张', count = '摆成 ' + rows + ' 排', total = '一共 ' + rows * cols + ' 张';
  const text = i <= 3 ? [each, count, i === 3 && visible === rows ? total : '一共 ? 张']
    : [total, i === 7 ? count : each, i === 7 ? p.step > 1 ? each : '每排 ? 张' : i === 6 && visible === rows ? count : '摆成 ? 排'];
  const at = (r: number, c: number) => deskAt(r, c, p.material);
  return <>
    {range(rows).map(r => <g key={r}>
      {r < visible && <rect x={at(r, 0)[0] - 38} y={at(r, 0)[1] - 31} width={at(r, cols - 1)[0] - at(r, 0)[0] + 76}
        height={62} rx={31} fill={mint} stroke={green} strokeWidth={3}/>}
      {range(cols).map(c => {
        const [x, y] = at(r, c);
        const on = across && !r ? c < passed(i === 7 ? 1 : 0, cols) : r < visible;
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
  const { task, index, material } = picture;
  const p = { index, step, fraction };
  if (task === 'network') return <Network {...p} material={material}/>;
  if (task === 'dots') return <Dots {...p} material={material}/>;
  if (task === 'priceMap') return <PriceMap {...p} material={material}/>;
  if (task === 'desks') return <Desks {...p} material={material}/>;
  if (task === 'buttons') return <Buttons {...p} material={material}/>;
  if (task === 'products') return <Products {...p} material={material} corner={picture.corner}/>;
  return <World {...p} picture={picture}/>;
}
