/**
 * 比较两数时上下对齐数位，划过相同的数字，停在第一处不同的数位。
 * 多张卡逐次拖到下排。示范后可收回任意卡重新排，不用自己的排序替换答卷。
 */
import type { PlayMode } from './book-explore-material.tsx';
import { useState } from 'react';
import { cardX, digitX, rankFacts, type RankTool } from '../../schema/book-explore-rank.ts';
import { places } from '../../schema/book-explore-place.ts';
import { sea, clay, ink, mist, sand, steps, at, progress, mix } from './book-explore-shapes.ts';

type Scene = { tool: RankTool; step: number; fraction: number };
function Compare({ tool, step, fraction }: Scene) {
  const { width, first, second, sign, place } = rankFacts(tool);
  const passed = step > 1 ? Math.floor(progress(step, fraction, 1) * width) : 0;
  const done = step >= 3 || step === 2 && fraction >= 1;
  return <>
    {steps(width).map(i => {
      const p = width - 1 - i;
      const same = i < passed && p > place, different = done && p === place;
      return <g key={p} transform={at(digitX(p), 0)}>
        <text y="44" fontSize="27" fill={ink}>{places[p]}位</text>
        <rect x="-37" y="59" rx="12" width="74" height="213" fill={different ? sand : same ? mist : '#f2f6f8'}
          stroke={different ? clay : same ? sea : 'transparent'} strokeWidth="3"/>
        {[first[i], second[i]].map((char, j) => <text key={j} y={124 + j * 119} fontSize="54"
          fill={different ? clay : same ? sea : ink}>{char}</text>)}
      </g>;
    })}
    <path d={'M' + (digitX(width - 1) - 53) + ' 166H569'} stroke={sea} strokeWidth="2"/>
    <circle cx="662" cy="166" r="54" fill={done ? mist : '#f2f6f8'}/>
    <text x="662" y="186" fontSize="61" fill={sea}>{done ? sign : '？'}</text>
    <text x="400" y="324" fontSize="29" fill={ink}>{done
      ? place < 0 ? '每一位都相同' : first[0] === ' ' || second[0] === ' ' ? '先比较位数' : '先比出不同的是' + places[place] + '位'
      : '从最高位开始比'}</text>
  </>;
}
function Cards({ tool, line, moving, fraction = 0 }: { tool: RankTool; line: number[]; moving?: number; fraction?: number }) {
  const size = tool.numbers.length, x = (i: number) => cardX(size, i);
  const width = Math.min(218, 706 / size), n = line.length;
  return <>
    {steps(size).map(i => <g key={i}>
      <rect x={x(i) - width / 2} y="192" width={width} height="108" rx="18"
        fill="#f6faf7" stroke="#8db7b6" strokeWidth="2.5" strokeDasharray="6 6"/>
      <text x={x(i)} y="258" fontSize="34" fill="#598682">{i + 1}</text>
    </g>)}
    {tool.numbers.map((number, i) => {
      const placed = line.indexOf(i);
      const slot = placed >= 0 ? placed : n;
      const f = placed >= 0 ? 1 : moving === i ? fraction : 0;
      return <g key={i} transform={at(mix(x(i), x(slot), f), mix(83, 246, f))}>
        <rect x={-width / 2} y="-54" width={width} height="108" rx="18"
          fill={f > 0 ? mist : sand} stroke={f > 0 ? sea : clay} strokeWidth="3"/>
        <text y="15" fill={ink} fontSize={Math.min(52, width * .3)}>{number}</text>
      </g>;
    })}
  </>;
}

export function Rank(props: Scene) {
  const { tool, step, fraction } = props;
  if (tool.mode === 'compare') return <Compare {...props}/>;
  const { order } = rankFacts(tool);
  return <Cards tool={tool} line={order.slice(0, step)} moving={order[step]} fraction={Math.max(0, fraction)}/>;
}

export function RankPlay({ tool, title, paused, demo, trial }: PlayMode & { tool: RankTool; paused: boolean }) {
  const [played, setPlayed] = useState<number[] | null>(null);
  const attempt = trial ? trial.draft.cards ?? [] : played;
  const setAttempt = (cards: number[] | null) => trial ? trial.change({ cards: cards ?? [] }) : setPlayed(cards);
  const line = attempt ?? rankFacts(tool).order;
  const toggle = (i: number) => setAttempt(line.includes(i) ? line.filter(k => k !== i) : [...line, i]);
  return <div className={trial ? 'bk-try-play bk-clock-play' : 'bk-page-art bk-clock-play'}>
    {trial ? <span>点数卡，按顺序排到下面。</span> : <span className="bk-lesson-title">{title}</span>}
    <svg viewBox="0 0 800 340" textAnchor="middle" data-rank={line.join(',')} aria-label="点数卡排队">
      <Cards tool={tool} line={line}/>
      {tool.numbers.map((number, i) => {
        const slot = line.indexOf(i), size = tool.numbers.length;
        const x = cardX(size, slot >= 0 ? slot : i), w = Math.min(232, 732 / size);
        return <rect key={i} x={x - w / 2} y={slot >= 0 ? 184 : 21} width={w} height="123" fill="transparent"
          role="button" aria-label={'数卡' + number} aria-pressed={slot >= 0} tabIndex={paused ? -1 : 0}
          onClick={() => { if (!paused) toggle(i); }}
          onKeyDown={e => { if (!paused && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); toggle(i); } }}/>;
      })}
    </svg>
    <div className="bk-clock-tools" role="group" aria-label="自己排数卡">
      {!trial && <button type="button" disabled={paused} onClick={() => setAttempt([])}>自己排</button>}
      <button type="button" disabled={paused || !line.length} onClick={() => setAttempt(line.slice(0, -1))}>退一张</button>
      <button type="button" disabled={paused} onClick={() => setAttempt(null)}>还原</button>
    </div>
    {!trial && <span className="bk-lesson-answer" aria-label="老师示范">{attempt === null
      ? demo.map(s => <span key={s}>{s}</span>)
      : <span>{line.length === tool.numbers.length ? '读一读排好的数' : '点数卡，按顺序排到下面'}</span>}</span>}
  </div>;
}
