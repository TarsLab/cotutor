/**
 * 纽扣两次分类和乘法表。乘法按整行放大，找规律时只保留小表和行列头。
 * 两种板书都让手势落在计数对象本身，配音和填数共用逐格进度。
 */
import { buttonCell, column, patch, rowEnds, windowCell } from '../../schema/book-connections-steps.ts';
import { ink, green, mint, warm, honey, red, gray, range, progress, Label, type Board } from './book-connections-art.tsx';

function Button({ x, y, square, blue }: { x: number; y: number; square: boolean; blue: boolean }) {
  const shade = blue ? '#185992' : '#ae3d42';
  return <g transform={`translate(${x} ${y})`}>
    <rect x={-25} y={-25} width={50} height={50} rx={square ? 6 : 25} stroke={shade} strokeWidth={3} fill={blue ? '#4d9bd2' : '#ee7068'}/>
    <rect x={-19} y={-19} width={38} height={38} rx={square ? 4 : 19} stroke={shade} strokeWidth={2} fill="none"/>
    {(square ? [-7, 7] : [0]).map(cy => [-7, 7].map(cx => <circle key={cx + ',' + cy} cx={cx} cy={cy} r={4} fill="#fff"/>))}
  </g>;
}
const buttons = [[2, 2], [2, 3], [4, 2], [1, 2]];
export function Buttons(p: Board) {
  const { index: i } = p, { moved } = progress(p);
  return <>
    {buttons.map(([a, b], j) => {
      const r = Math.floor(j / 2), c = j % 2, [x, y] = buttonCell(r, c);
      const lit = !i ? moved(1) > 0 ? !c : !r : i < 3 ? r === i - 1 : moved(i === 3 ? r : c) > 0;
      const count = i > 0 && i < 3 && lit && moved(c) === 1;
      return <g key={j} opacity={lit || i >= 3 ? 1 : .28}>
        <rect x={x - 140} y={y - 80} width={280} height={160} fill={lit ? mint : 'white'} stroke={gray} strokeWidth={2}/>
        {[a, b].map((n, k) => range(n).map(m => <Button key={k + ',' + m} x={x + (m - (n - 1) / 2) * 62} y={y + (2 * k - 1) * 32} square={!c} blue={!!r}/>))}
        {count && <Label x={c ? 725 : 75} y={y} text={a + b} fill={green} size={49}/>}
      </g>;
    })}
    {i >= 3 && range(2).map(j => {
      const row = i === 3;
      const t = moved(j);
      const x = row ? 120 : 120 + j * 280, y = row ? 10 + j * 160 : 10;
      return t > 0 && <g key={j}>
        <rect x={x + 2} y={y + 2} width={row ? 556 * t : 276} height={row ? 156 : 316 * t} rx={14} stroke={green} strokeWidth={6} fill="none"/>
        {t === 1 && <Label x={row || j ? 737 : 63} y={row ? y + 80 : 170} text={row ? 9 : j ? 8 : 10} fill={green} size={44}/>}
      </g>;
    })}
  </>;
}

function Row(p: Board) {
  const { index: i } = p, { passed } = progress(p);
  const ends = rowEnds(i);
  return <>
    {range(10).map(c => {
      const x = column(c);
      const visible = i === c || ends.some((end, j) => (c < i) === (end === 1) && passed(j, Math.abs(end - i) + 1) > Math.abs(c - i));
      return <g key={c}>
        <rect x={x - 37} y={53} width={74} height={70} rx={7} fill="#fff2ee"/>
        <Label x={x} y={88} text={c || '×'} fill={red} size={38}/>
        <rect x={x - 37} y={145} width={74} height={96} rx={7} fill={!c ? '#fff2ee' : c === i ? honey : visible ? mint : '#eff4f3'}/>
        <Label x={x} y={193} text={c ? visible ? i * c : '' : i} size={41} fill={!c ? red : c === i ? warm : green}/>
      </g>;
    })}
  </>;
}

// 在全表里找相邻的格，只标出要比较的数，右边放大同一片区域供手指操作。
function Location(p: Board) {
  const { moved } = progress(p);
  const axis = (n: number) => 26 + n * 32;
  return <>
    {range(10).map(r => range(10).map(c => {
      const x = axis(c), y = axis(r), inFrame = (r === 4 || r === 5) && (c === 5 || c === 6);
      const head = !r || !c, match = r * c === 24;
      return <g key={r + ',' + c}>
        <rect x={x - 15} y={y - 15} width={30} height={30} rx={3}
          fill={head ? '#fff2ee' : match ? honey : inFrame ? mint : '#edf3f4'}/>
        {(head || inFrame || match) && <Label x={x} y={y} size={21} fill={head ? red : match ? warm : green}
          text={head ? c || r || '×' : r * c}/>}
      </g>;
    }))}
    <path d="M234 138L437 45M234 202L437 291" stroke={gray} strokeDasharray="8 6" strokeWidth={3}/>
    <rect x={170} y={138} width={64} height={64} rx={5} fill="none" stroke={green} strokeWidth={4}/>
    {range(2).map(r => range(2).map(c => {
      const [x, y] = windowCell(r, c);
      return <g key={r + ',' + c}>
        <rect x={x - 64} y={y - 60} width={128} height={120} fill={moved(1 - c) > 0 ? mint : '#edf3f4'}/>
        <Label x={x} y={y} text={(4 + r) * (5 + c)} fill={!r && c ? warm : ink} size={48}/>
      </g>;
    }))}
    <rect x={437} y={45} width={260} height={246} rx={6} fill="none" stroke={green} strokeWidth={5}/>
  </>;
}

// 放大观察的四个积，区分题目给的数和刚刚补出的数。
function Patch(p: Board) {
  const { index: i } = p, { moved } = progress(p);
  const first = i === 0 || i === 10, left = i === 12;
  const top = i === 0 ? 4 : i === 10 ? 6 : i === 11 ? 5 : left ? 4 : 6;
  const start = i === 0 ? 4 : left ? 5 : i === 13 ? 8 : 7;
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
          visible = c === 2 || moved(1) === 1;
          lit = visible && c === 1;
        } else if (i === 13) {
          lit = r !== 2 || c !== 2;
          visible = !lit || moved(r === 2 ? 0 : c === 2 ? 1 : 2) === 1;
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

export function Products(p: Board) {
  const { index: i } = p, { moved } = progress(p);
  if (i > 0 && i < 10) return <Row {...p}/>;
  if (i === 14) return <Location {...p}/>;
  if (i !== 15) return <Patch {...p}/>;
  return <>
    {['4 × 6 = 24', '5 × 5 = 25'].map((text, j) => {
      const y = 84 + j * 163;
      return <g key={j}>
        <rect x={21} y={y - 53} width={250} height={106} rx={18} fill={honey}/>
        <Label x={146} y={y} text={text} fill={warm} size={39}/>
        {moved(j) === 1 && <>
          <path d={j ? 'M271 247H405' : 'M271 84H330L405 45M330 84L405 123'} fill="none" stroke={green} strokeWidth={5}/>
          {(j ? ['25 ÷ 5 = 5'] : ['24 ÷ 4 = 6', '24 ÷ 6 = 4']).map((s, k) =>
            <Label key={k} x={570} y={j ? y : 45 + k * 78} text={s} fill={green} size={42}/>)}
        </>}
      </g>;
    })}
  </>;
}
