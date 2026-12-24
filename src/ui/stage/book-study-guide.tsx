/**
 * 单元复习的跟学教具。活动图和已讲板书采用同一组行列和手指坐标。
 * 空格按讲解进度填入，独立书写的答案和孩子的涂画都不进入这里。
 */
import { bandSizes, divisionCell, divisionPrinted, triangleCells } from '../../schema/book-study.ts';
import { bandX, bandY, triangleAt, tableAt, cardMove, divisionTarget, guessCell, type StudyPicture } from '../../schema/book-study-steps.ts';
import { multiplicationFact, num } from '../../schema/book-lesson-story.ts';

const ink = '#173e4b', teal = '#08776d', mint = '#ccefe6', amber = '#a74b14', yellow = '#ffe19b', blue = '#245fb2';
const at = (x: number, y: number) => 'translate(' + x + ' ' + y + ')';
const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const axis = range(9).map(i => i + 1);
const mix = (a: number, b: number, t: number) => a + (b - a) * Math.max(0, t);
type Scene = { index: number; step: number; fraction: number; demo: boolean };

function Bands({ index, fraction, demo }: Scene) {
  const active = Math.floor(index / 2), dividing = index % 2 === 1;
  const paints = ['#b3def3', '#bfebda', '#ffe19b', '#facbd4'];
  return <g fill={ink} fontSize="27">
    {bandSizes.map((size, row) => {
      const pieces = 16 / size, y = bandY(row), now = active === row;
      const mul = row < active || now && (dividing || demo);
      const div = row < active || now && dividing && demo;
      return <g key={size} opacity={row > active ? .48 : 1}>
        {now && <rect x="5" y={y - 36} width="790" height="72" rx="16" fill="#edf7f5"/>}
        {range(pieces).map(j => {
          const seen = mul || now && fraction >= 0 && Math.round(fraction * (pieces - 1)) >= j;
          return <g key={j} transform={at(bandX(size, j), y)}>
            <rect x={1 - size * 12} y="-24" width={size * 24 - 2} height="48" rx="5" fill={paints[row]}
              stroke={seen && now ? teal : '#799699'} strokeWidth={seen && now ? 2.2 : 1}/>
            <text y="9">{size}</text>
          </g>;
        })}
        <g transform={at(0, y + 9)}>
          <text x="444" fill={mul ? blue : ink}>{mul ? size : '□'}</text>
          <text x="478">×</text><text x="510" fill={mul ? blue : ink}>{mul ? pieces : '□'}</text>
          <text x="563">= 16</text>
          <text x="649">16 ÷</text><text x="696" fill={div ? blue : ink}>{div ? pieces : '□'}</text>
          <text x="747">= {size}</text>
          {now && dividing && fraction >= 0 && !demo && <g transform={at(mix(510, 696, fraction), -9)}>
            <circle r="21" fill={mint} stroke={teal} strokeWidth="2"/><text y="9" fill={teal}>{pieces}</text>
          </g>}
        </g>
      </g>;
    })}
  </g>;
}

function Symbols({ index, fraction, demo }: Scene) {
  return <g fill={ink} fontSize="36">
    {[0, 1].map(g => {
      const base = g * 2, triangle = g ? 9 : 8, active = Math.floor(index / 2) === g;
      const first = index > base || index === base && demo;
      const second = index > base + 1 || index === base + 1 && demo;
      return <g key={g} transform={at(g * 392, 0)} opacity={index < base ? .5 : 1}>
        <rect x="21" y="33" width="366" height="270" rx="28" fill={g ? '#fff3d9' : '#e6f4f8'}
          stroke={active ? teal : 'none'} strokeWidth="2"/>
        {[100, 236].map((y, line) => {
          const next = line === 1 && index === base + 1;
          return <g key={line} transform={at(0, y)}>
            <text x="79" y="13" fill={first ? blue : teal}>{first && (!next || demo) ? triangle : '△'}</text>
            <text x="143" y="13">{g ? '+' : '×'}</text>
            <text x="207" y="13" fill={(line ? second : g && first) ? blue : teal}>
              {line ? second ? (g ? 18 : 7) : '□' : g ? first ? 9 : '△' : 6}
            </text>
            <text x="266" y="13">=</text><text x="328" y="13">{g ? line ? 27 : 18 : line ? 56 : 48}</text>
          </g>;
        })}
        {index === base + 1 && fraction >= 0 && !demo && <g transform={at(79, mix(100, 236, fraction))}>
          <circle r="29" fill={mint} stroke={teal} strokeWidth="2"/><text y="12" fill={teal}>{triangle}</text>
        </g>}
      </g>;
    })}
  </g>;
}

function Slips({ index, demo, fraction }: Scene) {
  return <g>
    {[24, 316].map(y => <path key={y} d={'M42 ' + y + 'h260'} stroke="#976b36" strokeWidth="8"/>)}
    {['七九六十三', '八九七十二', '九九八十一'].map((line, j) =>
      <g key={line} transform={at(89 + 80 * j, 0)}>
        <rect x="-37" y="9" width="74" height="322" rx="7" fill={j === 2 ? '#ffde9f' : '#efd399'} stroke="#bf9755" strokeWidth="2"/>
        {[24, 316].map(y => <path key={y} d={'M-37 ' + y + 'h74'} stroke="#946836" strokeWidth="6"/>)}
        {[...line].map((ch, n) => <text key={n} y={82 + n * 51} fontFamily="Kaiti SC,STKaiti,KaiTi,serif" fontSize="40"
          fill={!index && j === 2 && fraction >= n / 4 ? teal : '#614324'}>{ch}</text>)}
      </g>)}
    {['两千多年前', '九九八十一', '一一得一'].map((line, n) => {
      if (index <= n) return null;
      return <g key={line} transform={at(570, (n + 1) * 94 - 18)}>
        <rect x="-160" y="-35" width="320" height="70" rx="21" fill={n === index - 1 ? mint : '#f5f1e6'}/>
        <text y="12" fill={n === index - 1 ? teal : ink} fontSize="34">{n === index - 1 && !demo && n > 0 ? '第一句' : line}</text>
      </g>;
    })}
    {!index && <text x="570" y="182" fill={ink} fontSize="36">{demo ? '简牍' : '竹片、木片'}</text>}
  </g>;
}

function Cards({ index, step, demo, fraction, division }: Scene & { division: boolean }) {
  const check = !division && index === 1;
  const first = division ? '二三得六' : check ? '54 ÷ 9 = 6' : '六九五十四';
  const cards: [number, string][] = division ? [[260, step ? '6 ÷ 2 = 3' : '□ ÷ 2'], [540, demo ? '6 ÷ 3 = 2' : '□ ÷ 3']]
    : check ? [[400, demo ? '6 × 9 = 54' : '□ × 9 = 54']]
    : [[250, '6 × 9 = 54'], [550, demo ? '54 ÷ 9 = 6' : '□ ÷ 9']];
  const move = cardMove(division, check);
  return <g fontSize="36" fill={ink}>
    <rect x="219" y="32" width="362" height="88" rx="22" fill={mint}/>
    <text x="400" y="88">{first}</text>
    {cards.map(([x, label]) => <g key={x} transform={at(x, 233)}>
      <rect x={check ? -172 : -132} y="-49" width={check ? 344 : 264} height="98" rx="19" fill="#fff3d9" stroke="#d8ad58" strokeWidth="2"/>
      <text y="12" fill={label.includes('□') ? amber : blue}>{label}</text>
    </g>)}
    {!step && fraction >= 0 && move.gesture === 'drag' &&
      <text x={mix(move.from[0], move.to[0], fraction)} y={mix(move.from[1], move.to[1], fraction) + 12} fill={teal}>
      {division || check ? 6 : 54}
    </text>}
  </g>;
}

function Sixes({ index, fraction, demo }: Scene) {
  const add = index === 2;
  return <g>
    {range(add ? 8 : 9).map(j => {
      const last = j === (add ? 7 : 8);
      const x = last ? add ? mix(728, 604, demo ? 1 : fraction) : mix(676, 757, fraction) : 100 + 72 * j;
      if (demo && j === 8) return null;
      return <g key={j} transform={at(x, 173)} opacity={last && !add ? 1 - Math.max(0, fraction) * .7 : 1}>
        <rect x="-31" y="-98" width="62" height="196" rx="21" fill={last ? '#ffebc2' : mint}/>
        {range(6).map(k => <circle key={k} cy={k * 30 - 75} r="11" fill={last ? amber : teal}/>)}
        {(!last || demo) && <text y="134" fontSize="25" fill={ink}>{j + 1}</text>}
      </g>;
    })}
  </g>;
}

function Triangle({ index, step, demo, fraction }: Scene) {
  const target = triangleCells[index - 1];
  const large = index === 8 && demo;
  const t = demo ? 1 : fraction;
  return <>
    {axis.map(r => axis.map(c => {
      const gap = triangleCells.findIndex(([row, col]) => row === r && col === c);
      const white = r === 6 || c === 6;
      const swap = index === 8 && step > 0 && c === 3 && r === 2;
      if (c > r && !large && !swap) return null;
      const pair = index === 5 && (r === 1 || r === 9 || step > 0);
      const focus = index === 0 ? r === 7 && c <= 3
        : target ? r === target[0] && (c === target[1] || c === target[1] - 1)
        : index === 6 ? r === 6 : index === 7 ? c === 6 : index === 8 && (r === 3 && c === 2 || swap || r === 6 && c === 6);
      const seen = focus && (demo || (index === 7 ? r - 6 <= t * 3 : index === 6 ? c - 1 <= t * 5
        : target ? c < target[1] || t >= 1 : c - 1 <= t * 2));
      const shown = gap < 0 || gap + 1 < index || (gap + 1 === index && demo);
      const label = !shown ? gap === 0 ? '□七□□□' : gap === 2 ? '五八□□' : '□□□'
        : c > r ? num(c) + num(r) + (c * r < 10 ? '得' : '') + num(c * r) : multiplicationFact(c, r);
      return <g key={10 * r + c} transform={at(...triangleAt(r, c))}>
        <rect x="-42" y="-17" width="84" height="34" rx="4"
          fill={pair ? ['#ffe4af', '#c5e1f8', '#f9d6ce', '#c1ebdf', '#eee2f7'][Math.min(r, 10 - r) - 1]
            : seen ? mint : !shown ? yellow : white ? 'white' : c > r ? '#fce9cc' : '#edf5f5'}
          stroke={focus ? teal : '#adcacc'} strokeWidth={focus ? 2 : 1}/>
        <text y="5" fill={!shown ? amber : gap >= 0 || swap ? blue : seen ? teal : ink} fontSize="15.5">{label}</text>
      </g>;
    }))}
    {!large && <text x="570" y="104" fontSize="29" fill={teal}>
      {target ? demo ? multiplicationFact(target[0], target[1]) : multiplicationFact(target[0], target[1] - 1) :
        index === 0 ? '三七二十一' : index === 5 ? step ? '四个十，还剩五句' : '1 + 9 = 10' :
          index === 6 ? '横着读' : index === 7 ? '拐弯读' : step ? '三二得六' : '二三得六'}
    </text>}
  </>;
}

type Guess = {
  selected: [number, number];
  covered: boolean;
  choose?(r: number, c: number): void;
};

export function StudyTable({ index, step, fraction, demo, hide, game }: Scene & { hide: boolean; game?: Guess }) {
  const [r, c] = game?.selected ?? (hide ? guessCell : divisionTarget(index) ?? (index === 1 ? [1, 1] : index === 72 ? [2, 2] : [6, 5]));
  const covered = game?.covered ?? (hide && (index === 0 ? demo : !demo));
  const single = !hide && index >= 2 && index < 72;
  const cross = !hide && index >= 73;
  const along = !step || demo;
  const vertical = step > 0;
  function highlight(row: number, col: number) {
    const rowHit = row === r, colHit = col === c;
    if (game) return rowHit && colHit;
    if (hide) return rowHit && colHit || index === 1 && (step > 0 && rowHit && col <= c || step > 1 && colHit && row <= r);
    if (cross) return index === 73 ? rowHit && colHit : index === 74 ? rowHit && Math.abs(col - c) <= 1 : colHit && Math.abs(row - r) <= 1;
    if (single) return rowHit && col <= c || vertical && colHit && row <= r;
    return rowHit && along || colHit && vertical;
  }
  return <g fill={ink}>
    <text x="43" y="26" fontSize="14">商＼除数</text>
    {axis.map(n => <g key={n} fill={teal} fontSize="22">
      <g transform={at(...tableAt(0, n))}>
        <rect x="-38" y="-15" width="76" height="30" rx="5" fill={highlight(0, n) ? yellow : mint}/><text y="8">{n}</text>
      </g>
      <g transform={at(...tableAt(n, 0))}>
        <rect x="-38" y="-15" width="76" height="30" rx="5" fill={highlight(n, 0) ? yellow : mint}/><text y="8">{n}</text>
      </g>
    </g>)}
    {axis.map(row => axis.map(col => {
      const target = row === r && col === c;
      const focus = highlight(row, col);
      const printed = divisionPrinted(row, col);
      const delta = Math.abs(row - 6) + Math.abs(col - 5);
      const shown = hide || printed || single && target && demo || index === 72 && row === 1 && col === 5 || index >= 72 && (index > 72 || demo) &&
        (delta !== 1 || row === 6 && (index > 74 || index === 74 && demo) || col === 5 && index === 75 && demo);
      const masked = covered && target;
      const progress = fraction >= 0 && (index === 72 ? ((vertical ? row : col) - 2) / 5 : vertical ? row / r : col / c) <= fraction;
      return <g key={10 * row + col} transform={at(...tableAt(row, col))}
        {...game && {
          role: 'button', tabIndex: game.choose ? 0 : -1, 'data-guess': row + '-' + col, 'aria-pressed': masked,
          'aria-label': '第' + row + '行第' + col + '列，' + (masked ? '揭开' : '盖住'),
          onClick: () => game.choose?.(row, col),
          onKeyDown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); game.choose?.(row, col); } },
        }}>
        <rect x="-38" y="-15.5" width="76" height="31" rx="4" stroke={focus ? teal : '#c0d4d3'} strokeWidth={focus ? 2 : 1}
          fill={masked ? teal : cross && delta <= 1 ? yellow : target ? '#ffe8bb' : focus ? progress ? '#ade8d7' : mint : 'white'}/>
        <text y="7" fontSize="20" fill={masked ? 'white' : printed ? ink : focus ? teal : blue}>
          {masked ? '？' : shown ? divisionCell(row, col) : single && target || index === 72 && focus ? '□÷' + col : ''}
        </text>
      </g>;
    }))}
  </g>;
}

export function StudyIllustration({ picture, ...progress }: Omit<Scene, 'index'> & { picture: StudyPicture }) {
  const { task, index } = picture;
  const props = { index, ...progress };
  switch (task) {
    case 'bands': return <Bands {...props}/>;
    case 'symbols': return <Symbols {...props}/>;
    case 'history': return <Slips {...props}/>;
    case 'recall': return index < 2 ? <Cards {...props} division={false}/> : <Sixes {...props}/>;
    case 'triangle': return <Triangle {...props}/>;
    case 'divisionTable': return index === 0 ? <Cards {...props} division/> : <StudyTable {...props} hide={false}/>;
    case 'hideCell': return <StudyTable {...props} hide/>;
  }
}
