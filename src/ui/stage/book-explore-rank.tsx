/** 探究课试排和示范后的数卡。点卡可收回重排，本次尝试不写入答卷。 */
import type { PlayMode } from './book-explore-material.tsx';
import { useState } from 'react';
import { cardX, rankFacts, type RankTool } from '../../schema/book-explore-rank.ts';
import { sea, clay, ink, mist, sand, steps, at } from './book-explore-shapes.ts';

function Cards({ tool, line }: { tool: RankTool; line: number[] }) {
  const size = tool.numbers.length, x = (i: number) => cardX(size, i);
  const width = Math.min(218, 706 / size);
  return <>
    {steps(size).map(i => <g key={i}>
      <rect x={x(i) - width / 2} y="192" width={width} height="108" rx="18"
        fill="#f6faf7" stroke="#8db7b6" strokeWidth="2.5" strokeDasharray="6 6"/>
      <text x={x(i)} y="258" fontSize="34" fill="#598682">{i + 1}</text>
    </g>)}
    {tool.numbers.map((number, i) => {
      const placed = line.indexOf(i);
      return <g key={i} transform={at(placed >= 0 ? x(placed) : x(i), placed >= 0 ? 246 : 83)}>
        <rect x={-width / 2} y="-54" width={width} height="108" rx="18"
          fill={placed >= 0 ? mist : sand} stroke={placed >= 0 ? sea : clay} strokeWidth="3"/>
        <text y="15" fill={ink} fontSize={Math.min(52, width * .3)}>{number}</text>
      </g>;
    })}
  </>;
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
