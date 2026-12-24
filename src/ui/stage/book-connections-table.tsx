/**
 * 纽扣两次分类和乘法表。乘法按整行放大，找规律时只保留小表和行列头。
 * 两种板书都让手势落在计数对象本身，配音和填数共用逐格进度。
 */
import { buttonTotals, cornerOrder, productWindows } from '../../schema/book-connections.ts';
import { product, quotient } from '../../schema/book-lesson-story.ts';
import { buttonCell, column, patch, rowEnds, windowCell } from '../../schema/book-connections-steps.ts';
import { ink, green, mint, warm, honey, red, gray, range, progress, Label, type Scene } from './book-connections-art.tsx';

function Button({ x, y, square, blue }: { x: number; y: number; square: boolean; blue: boolean }) {
  const shade = blue ? '#185992' : '#ae3d42';
  return <g transform={`translate(${x} ${y})`}>
    <rect x={-25} y={-25} width={50} height={50} rx={square ? 6 : 25} stroke={shade} strokeWidth={3} fill={blue ? '#4d9bd2' : '#ee7068'}/>
    <rect x={-19} y={-19} width={38} height={38} rx={square ? 4 : 19} stroke={shade} strokeWidth={2} fill="none"/>
    {(square ? [-7, 7] : [0]).map(cy => [-7, 7].map(cx => <circle key={cx + ',' + cy} cx={cx} cy={cy} r={4} fill="#fff"/>))}
  </g>;
}
export function Buttons(p: Scene<'buttons'>) {
  const { colors, shapes, lines } = p.material, totals = buttonTotals(p.material);
  const { index: i } = p, { moved } = progress(p);
  return <>
    {lines.map(([a, b], j) => {
      const r = Math.floor(j / 2), c = j % 2, [x, y] = buttonCell(r, c);
      const lit = !i ? moved(1) > 0 ? !c : !r : i < 3 ? r === i - 1 : moved(i === 3 ? r : c) > 0;
      const count = i > 0 && i < 3 && lit && moved(c) === 1;
      return <g key={j} opacity={lit || i >= 3 ? 1 : .28}>
        <rect x={x - 140} y={y - 80} width={280} height={160} fill={lit ? mint : 'white'} stroke={gray} strokeWidth={2}/>
        {[a, b].map((n, k) => range(n).map(m => <Button key={k + ',' + m} x={x + (m - (n - 1) / 2) * 62} y={y + (2 * k - 1) * 32} square={shapes[c] === '方'} blue={colors[r] === '蓝'}/>))}
        {count && <Label x={c ? 725 : 75} y={y} text={a + b} fill={green} size={49}/>}
      </g>;
    })}
    {i >= 3 && range(2).map(j => {
      const row = i === 3;
      const t = moved(j);
      const x = row ? 120 : 120 + j * 280, y = row ? 10 + j * 160 : 10;
      return t > 0 && <g key={j}>
        <rect x={x + 2} y={y + 2} width={row ? 556 * t : 276} height={row ? 156 : 316 * t} rx={14} stroke={green} strokeWidth={6} fill="none"/>
        {t === 1 && <Label x={row || j ? 737 : 63} y={row ? y + 80 : 170} text={totals[i - 1][j]} fill={green} size={44}/>}
      </g>;
    })}
  </>;
}

type Table = Scene<'products'> & { corner?: [number, number] };
function Row(p: Table) {
  const { index: i } = p, { passed } = progress(p);
  const ends = rowEnds(p.material, i), start = p.material.columns[i - 1];
  return <>
    {range(10).map(c => {
      const x = column(c);
      const visible = start === c || ends.some((end, j) => (c < start) === (end === 1) && passed(j, Math.abs(end - start) + 1) > Math.abs(c - start));
      return <g key={c}>
        <rect x={x - 37} y={53} width={74} height={70} rx={7} fill="#fff2ee"/>
        <Label x={x} y={88} text={c || '×'} fill={red} size={38}/>
        <rect x={x - 37} y={145} width={74} height={96} rx={7} fill={!c ? '#fff2ee' : c === start ? honey : visible ? mint : '#eff4f3'}/>
        <Label x={x} y={193} text={c ? visible ? i * c : '' : i} size={41} fill={!c ? red : c === start ? warm : green}/>
      </g>;
    })}
  </>;
}

// 在全表里找相邻的格，只标出要比较的数，右边放大同一片区域供手指操作。
function Location(p: Table) {
  const given = p.material.windows[0], fixed = given[0] === null ? 1 : 0;
  const [{ r: top, c: left }] = productWindows(given);

  const { moved } = progress(p);
  const axis = (n: number) => 26 + n * 32;
  const x0 = axis(left) - 16, y0 = axis(top) - 16;
  return <>
    {range(10).map(r => range(10).map(c => {
      const x = axis(c), y = axis(r), inFrame = (r === top || r === top + 1) && (c === left || c === left + 1);
      const head = !r || !c, match = r * c === given[fixed];
      return <g key={r + ',' + c}>
        <rect x={x - 15} y={y - 15} width={30} height={30} rx={3}
          fill={head ? '#fff2ee' : match ? honey : inFrame ? mint : '#edf3f4'}/>
        {(head || inFrame || match) && <Label x={x} y={y} size={21} fill={head ? red : match ? warm : green}
          text={head ? c || r || '×' : r * c}/>}
      </g>;
    }))}
    <path d={'M' + (x0 + 64) + ' ' + y0 + 'L437 45M' + (x0 + 64) + ' ' + (y0 + 64) + 'L437 291'} stroke={gray} strokeDasharray="8 6" strokeWidth={3}/>
    <rect x={x0} y={y0} width={64} height={64} rx={5} fill="none" stroke={green} strokeWidth={4}/>
    {range(2).map(r => range(2).map(c => {
      const [x, y] = windowCell(r, c);
      return <g key={r + ',' + c}>
        <rect x={x - 64} y={y - 60} width={128} height={120} fill={moved(c === fixed ? 0 : 1) > 0 ? mint : '#edf3f4'}/>
        <Label x={x} y={y} text={(top + r) * (left + c)} fill={!r && c === fixed ? warm : ink} size={48}/>
      </g>;
    }))}
    <rect x={437} y={45} width={260} height={246} rx={6} fill="none" stroke={green} strokeWidth={5}/>
  </>;
}

// 放大观察的四个积，区分题目给的数和刚刚补出的数。
function Patch(p: Table) {
  const { index: i } = p, { moved } = progress(p);
  const first = i === 0 || i === 10, left = i === 12;
  const m = p.material, [given, other] = m.windows;
  const origin = (window: typeof given) => {
    const [{ r, c }] = productWindows(window);
    return [r, c];
  };
  const [top, start] = i === 0 ? m.intro : i === 10 ? m.example : i === 11 ? m.pattern
    : left ? origin(given) : p.corner ?? origin(other);
  const order = cornerOrder(other);
  const header = i === 12 || i === 13 ? moved(0) === 1 : true;
  return <>
    {range(3).map(r => range(3).map(c => {
      const [x, y] = patch(r, c), row = top + r - 1, col = start + c - 1;
      const head = !r || !c;
      let visible = !head || header, lit = false;
      if (!head) {
        if (first) {
          visible = lit = r === 1 && c === 1;
        } else if (i === 11) lit = r === 2 && moved(0) === 1 || c === 1 && moved(1) === 1;
        else if (i === 12) {
          lit = given[c - 1] === null;
          visible = !lit || moved(1) === 1;
        } else if (i === 13) {
          const step = order.indexOf((r - 1) * 2 + c - 1);
          lit = step >= 0;
          visible = !lit || moved(step) === 1;
        }
      }
      return <g key={r + ',' + c}>
        <rect x={x - 85} y={y - 46} width={170} height={92} rx={9} fill={head ? '#fff2ee' : lit && visible ? mint : '#ecf4f6'}/>
        <Label x={x} y={y} text={!r && !c ? '×' : !visible ? '' : head ? r ? row : col : row * col}
          fill={head ? red : lit ? green : ink} size={46}/>
      </g>;
    }))}
    {first && <path d={`M400 204h${-180 * moved(0)}M351 166v${-116 * moved(1)}`} stroke={green} strokeWidth={6} fill="none"/>}
  </>;
}

export function Products(p: Table) {
  const { index: i } = p, { moved } = progress(p);
  if (i > 0 && i < 10) return <Row {...p}/>;
  if (i === 14) return <Location {...p}/>;
  if (i !== 15) return <Patch {...p}/>;
  return <>
    {p.material.divisions.map(([a, b], j) => {
      const y = 84 + j * 163;
      return <g key={j}>
        <rect x={21} y={y - 53} width={250} height={106} rx={18} fill={honey}/>
        <Label x={146} y={y} text={product(a, b)} fill={warm} size={39}/>
        {moved(j) === 1 && <>
          <path d={j ? 'M271 247H405' : 'M271 84H330L405 45M330 84L405 123'} fill="none" stroke={green} strokeWidth={5}/>
          {(j ? [quotient(a * b, a)] : [quotient(a * b, a), quotient(a * b, b)]).map((s, k) =>
            <Label key={k} x={570} y={j ? y : 45 + k * 78} text={s} fill={green} size={42}/>)}
        </>}
      </g>;
    })}
  </>;
}
