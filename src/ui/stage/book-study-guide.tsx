/**
 * 单元复习的跟学教具。活动图和已讲板书采用同一组行列和手指坐标。
 * 空格按讲解进度填入，独立书写的答案和孩子的涂画都不进入这里。
 */
import { useState } from 'react';
import type { LessonFrame } from '../../schema/book-lesson-steps.ts';
import type { StudyMaterial } from '../../schema/book-study-source.ts';
import { divisionCell, divisionPrinted, offset, overview, symbolValues, type Cell } from '../../schema/book-study.ts';
import { bandX, bandY, triangleAt, tableAt, cardMove, divisionTarget, groupX, groupMove, type StudyPicture } from '../../schema/book-study-steps.ts';
import { multiplicationFact, num, product, quotient } from '../../schema/book-lesson-story.ts';
import { Demo } from './book-lesson-notes.tsx';
import './book-study-guide.css';

const ink = '#173e4b', teal = '#08776d', mint = '#ccefe6', amber = '#a74b14', yellow = '#ffe19b', blue = '#245fb2';
const at = (x: number, y: number) => 'translate(' + x + ' ' + y + ')';
const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const axis = range(9).map(i => i + 1);
const mix = (a: number, b: number, t: number) => a + (b - a) * Math.max(0, t);
type Scene = { index: number; step: number; fraction: number; demo: boolean };

type Props<K extends keyof StudyMaterial> = Scene & { material: StudyMaterial[K] };

function Bands({ index, fraction, demo, material: { sizes, total } }: Props<'bands'>) {
  const active = Math.floor(index / 2), dividing = index % 2 === 1;
  const paints = ['#b3def3', '#bfebda', '#ffe19b', '#facbd4'];
  return <g fill={ink} fontSize="27">
    {sizes.map((size, row) => {
      const pieces = total / size, width = 384 / pieces, y = bandY(row), now = active === row;
      const mul = row < active || now && (dividing || demo);
      const div = row < active || now && dividing && demo;
      return <g key={size} opacity={row > active ? .48 : 1}>
        {now && <rect x="5" y={y - 36} width="790" height="72" rx="16" fill="#edf7f5"/>}
        {range(pieces).map(j => {
          const seen = mul || now && fraction >= 0 && Math.round(fraction * (pieces - 1)) >= j;
          return <g key={j} transform={at(bandX(pieces, j), y)}>
            <rect x={1 - width / 2} y="-24" width={width - 2} height="48" rx="5" fill={paints[row]}
              stroke={seen && now ? teal : '#799699'} strokeWidth={seen && now ? 2.2 : 1}/>
            <text y="9">{size}</text>
          </g>;
        })}
        <g transform={at(0, y + 9)}>
          <text x="444" fill={mul ? blue : ink}>{mul ? size : '□'}</text>
          <text x="478">×</text><text x="510" fill={mul ? blue : ink}>{mul ? pieces : '□'}</text>
          <text x="563">= {total}</text>
          <text x="649">{total} ÷</text><text x="696" fill={div ? blue : ink}>{div ? pieces : '□'}</text>
          <text x="747">= {size}</text>
          {now && dividing && fraction >= 0 && !demo && <g transform={at(mix(510, 696, fraction), -9)}>
            <circle r="21" fill={mint} stroke={teal} strokeWidth="2"/><text y="9" fill={teal}>{pieces}</text>
          </g>}
        </g>
      </g>;
    })}
  </g>;
}

function Symbols({ index, fraction, demo, material: m }: Props<'symbols'>) {
  const values = symbolValues(m);
  return <g fill={ink} fontSize="36">
    {[0, 1].map(g => {
      const base = g * 2, triangle = values[base], active = Math.floor(index / 2) === g;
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
              {line ? second ? values[base + 1] : '□' : g ? first ? triangle : '△' : m.factor}
            </text>
            <text x="266" y="13">=</text><text x="328" y="13">{(g ? m.sums : m.products)[line]}</text>
          </g>;
        })}
        {index === base + 1 && fraction >= 0 && !demo && <g transform={at(79, mix(100, 236, fraction))}>
          <circle r="29" fill={mint} stroke={teal} strokeWidth="2"/><text y="12" fill={teal}>{triangle}</text>
        </g>}
      </g>;
    })}
  </g>;
}

function Slips({ index, demo, fraction, material: m }: Props<'history'>) {
  const lines = m.slips.map(pair => multiplicationFact(...pair));
  return <g>
    {[24, 316].map(y => <path key={y} d={'M42 ' + y + 'h260'} stroke="#976b36" strokeWidth="8"/>)}
    {lines.map((line, j) =>
      <g key={j} transform={at(89 + 80 * j, 0)}>
        <rect x="-37" y="9" width="74" height="322" rx="7" fill={j === 2 ? '#ffde9f' : '#efd399'} stroke="#bf9755" strokeWidth="2"/>
        {[24, 316].map(y => <path key={y} d={'M-37 ' + y + 'h74'} stroke="#946836" strokeWidth="6"/>)}
        {[...line].map((ch, n) => <text key={n} y={82 + n * 51} fontFamily="Kaiti SC,STKaiti,KaiTi,serif" fontSize="40"
          fill={!index && j === 2 && fraction >= n / (line.length - 1) ? teal : '#614324'}>{ch}</text>)}
      </g>)}
    {[m.era, lines[2], multiplicationFact(...m.last)].map((line, n) => {
      if (index <= n) return null;
      return <g key={n} transform={at(570, (n + 1) * 94 - 18)}>
        <rect x="-160" y="-35" width="320" height="70" rx="21" fill={n === index - 1 ? mint : '#f5f1e6'}/>
        <text y="12" fill={n === index - 1 ? teal : ink} fontSize="34">{n === index - 1 && !demo && n > 0 ? '第一句' : line}</text>
      </g>;
    })}
    {!index && <text x="570" y="182" fill={ink} fontSize="36">{demo ? m.name : m.material}</text>}
  </g>;
}

function Cards({ index, step, demo, fraction, division, fact: [a, b] }: Scene & { division: boolean; fact: Cell }) {
  const check = !division && index === 1, total = a * b;
  const first = check ? quotient(total, b) : multiplicationFact(a, b);
  const cards: [number, string][] = division
    ? [[260, step ? quotient(total, a) : '□ ÷ ' + a], [540, demo ? quotient(total, b) : '□ ÷ ' + b]]
    : check ? [[400, demo ? product(a, b) : '□ × ' + b + ' = ' + total]]
    : [[250, product(a, b)], [550, demo ? quotient(total, b) : '□ ÷ ' + b]];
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
      {check ? a : total}
    </text>}
  </g>;
}

function Groups({ index, fraction, demo, material: { fact: [each], groups } }: Props<'recall'>) {
  const add = index === 2, move = groupMove(groups, add);
  const spacing = Math.min(30, 168 / (each - 1));
  return <g>
    {range(add || demo ? groups : groups + 1).map(j => {
      const last = j === (add ? groups - 1 : groups);
      const x = last && move.gesture === 'drag' ? mix(move.from[0], move.to[0], demo ? 1 : fraction) : groupX(j);
      return <g key={j} transform={at(x, 173)} opacity={last && !add ? 1 - Math.max(0, fraction) * .7 : 1}>
        <rect x="-31" y="-98" width="62" height="196" rx="21" fill={last ? '#ffebc2' : mint}/>
        {range(each).map(k => <circle key={k} cy={(k - (each - 1) / 2) * spacing} r={Math.min(11, spacing * .42)} fill={last ? amber : teal}/>)}
        {(!last || demo) && <text y="134" fontSize="25" fill={ink}>{j + 1}</text>}
      </g>;
    })}
  </g>;
}

function Triangle({ index, step, demo, fraction, material: { gaps, focus: n, swap: [a, b] } }: Props<'triangle'>) {
  const target = gaps[index - 1], [intro, end] = gaps[0];
  const reverse = (r: number, c: number) => num(c) + num(r) + multiplicationFact(r, c).slice(2);
  const large = index === 8 && demo;
  const t = demo ? 1 : fraction;
  return <>
    {axis.map(r => axis.map(c => {
      const gap = gaps.findIndex(([row, col]) => row === r && col === c);
      const white = r === n || c === n;
      const swap = index === 8 && step > 0 && c === a && r === b;
      if (c > r && !large && !swap) return null;
      const pair = index === 5 && (r === 1 || r === 9 || step > 0);
      const focus = index === 0 ? r === intro && c < end
        : target ? r === target[0] && (c === target[1] || c === target[1] - 1)
        : index === 6 ? r === n : index === 7 ? c === n : index === 8 && (r === a && c === b || swap || r === n && c === n);
      const seen = focus && (demo || (index === 7 ? r - n <= t * (9 - n) : index === 6 ? c - 1 <= t * (n - 1)
        : target ? c < target[1] || t >= 1 : c - 1 <= t * (end - 2)));
      const shown = gap < 0 || gap + 1 < index || (gap + 1 === index && demo);
      const label = !shown ? gap === 0 ? '□' + num(r) + '□□□' : gap === 2 ? num(c) + num(r) + '□□' : '□□□'
        : c > r ? reverse(r, c) : multiplicationFact(c, r);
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
        index === 0 ? multiplicationFact(intro, end - 1) : index === 5 ? step ? '四个十，还剩五句' : '1 + 9 = 10' :
          index === 6 ? '横着读' : index === 7 ? '拐弯读' : step ? reverse(b, a) : multiplicationFact(a, b)}
    </text>}
  </>;
}

type Guess = {
  selected: [number, number];
  covered: boolean;
  choose?(r: number, c: number): void;
};

function StudyTable({ index, step, fraction, demo, material: m, game }: Props<'divisionTable' | 'hideCell'> & { game?: Guess }) {
  const hide = 'cell' in m, last = hide ? -1 : overview(m);
  const [start, end] = hide ? [0, 1] : m.scan;
  const [r, c] = game?.selected ?? (hide ? m.cell : divisionTarget(m, index) ??
    (index === 1 ? [1, 1] : index === last ? [start, start] : m.cross));
  const offsetOfFirst = !hide && index === last ? offset(divisionTarget(m, 2)) : -1;
  const covered = game?.covered ?? (hide && (index === 0 ? demo : !demo));
  const single = !hide && index >= 2 && index < last;
  const cross = !hide && index > last;
  const along = !step || demo;
  const vertical = step > 0;
  function highlight(row: number, col: number) {
    const rowHit = row === r, colHit = col === c;
    if (game) return rowHit && colHit;
    if (hide) return rowHit && colHit || index === 1 && (step > 0 && rowHit && col <= c || step > 1 && colHit && row <= r);
    if (cross) return index === last + 1 ? rowHit && colHit : index === last + 2 ? rowHit && Math.abs(col - c) <= 1 : colHit && Math.abs(row - r) <= 1;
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
      const printed = divisionPrinted(m, row, col);
      const delta = Math.abs(row - r) + Math.abs(col - c);
      const shown = hide || printed || single && target && demo ||
        index === last && (demo && Math.abs(row - m.cross[0]) + Math.abs(col - m.cross[1]) !== 1 ||
          offsetOfFirst === (row - 1) * 9 + col - 1) ||
        cross && (delta !== 1 || row === r && (index > last + 2 || index === last + 2 && demo) ||
          col === c && index === last + 3 && demo);
      const masked = covered && target;
      const progress = fraction >= 0 && (index === last ? ((vertical ? row : col) - start) / (end - start) : vertical ? row / r : col / c) <= fraction;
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
          {masked ? '？' : shown ? divisionCell(row, col) : single && target || index === last && focus ? '□÷' + col : ''}
        </text>
      </g>;
    }))}
  </g>;
}

export function StudyIllustration({ picture, ...progress }: Omit<Scene, 'index'> & { picture: StudyPicture }) {
  const { task, material, index } = picture;
  const props = { index, ...progress };
  switch (task) {
    case 'bands': return <Bands {...props} material={material}/>;
    case 'symbols': return <Symbols {...props} material={material}/>;
    case 'history': return <Slips {...props} material={material}/>;
    case 'recall': return index < 2 ? <Cards {...props} division={false} fact={material.fact}/> : <Groups {...props} material={material}/>;
    case 'triangle': return <Triangle {...props} material={material}/>;
    case 'divisionTable': return index === 0 ? <Cards {...props} division fact={material.fact}/> : <StudyTable {...props} material={material}/>;
    case 'hideCell': return <StudyTable {...props} material={material}/>;
  }
}

// 开场读题稿里的示范。孩子自行选格后再按所选格求商，回看时不改动前面的示范。
export function GuessTable({ frame, paused, material }: { material: StudyMaterial['hideCell']; frame: LessonFrame; paused: boolean }) {
  const [choice, setChoice] = useState<{ selected: [number, number]; covered: boolean }>();
  const game = choice ?? { selected: material.cell, covered: false };
  const [r, c] = game.selected;
  const choose = (row: number, col: number) => setChoice({ selected: [row, col], covered: !game.covered || r !== row || c !== col });
  return <div className="bk-page-art">
    <span className="bk-lesson-title">{frame.title}</span>
    <svg viewBox="0 0 800 340" textAnchor="middle" aria-label="猜算式">
      <StudyTable material={material} index={1} step={frame.step} fraction={-1} demo game={{ ...game, choose: paused ? undefined : choose }}/>
    </svg>
    <span className="bk-lesson-caption">{game.covered ? '看行找商，看列找除数' : frame.caption}</span>
    <span className="bk-lesson-answer" aria-label="老师示范">
      {!game.covered && frame.demo && <Demo lines={choice ? [quotient(r * c, c)] : frame.demo}/>}
    </span>
  </div>;
}
