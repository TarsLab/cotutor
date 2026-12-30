/** 除法表跟学结束后，可在原表上轮流盖住和揭开任意一格。只保留本次尝试，回看不改示范。 */
import { useState } from 'react';
import type { LessonFrame } from '../../schema/book-lesson-steps.ts';
import type { StudyMaterial } from '../../schema/book-study-source.ts';
import { divisionCell, divisionPrinted } from '../../schema/book-study.ts';
import { tableAt } from '../../schema/book-lesson-geometry.ts';
import { quotient } from '../../schema/book-lesson-story.ts';
import { Demo } from './book-lesson-notes.tsx';
import './book-study-guide.css';

const ink = '#173e4b', teal = '#08776d', mint = '#ccefe6', blue = '#245fb2';
const at = (x: number, y: number) => 'translate(' + x + ' ' + y + ')';
const axis = Array.from({ length: 9 }, (_, i) => i + 1);

// 开场读题稿里的示范。孩子自行选格后再按所选格求商，回看时不改动前面的示范。
export function GuessTable({ frame, paused, material }: { material: StudyMaterial['hideCell']; frame: LessonFrame; paused: boolean }) {
  const [choice, setChoice] = useState<{ selected: [number, number]; covered: boolean }>();
  const game = choice ?? { selected: material.cell, covered: false };
  const [r, c] = game.selected;
  const choose = (row: number, col: number) => setChoice({ selected: [row, col], covered: !game.covered || r !== row || c !== col });
  return <div className="bk-page-art">
    <span className="bk-lesson-title">{frame.title}</span>
    <svg viewBox="0 0 800 340" textAnchor="middle" aria-label="猜算式">
      <g fill={ink}>
        <text x="43" y="26" fontSize="14">商＼除数</text>
        {axis.map(n => <g key={n} fill={teal} fontSize="22">
          <g transform={at(...tableAt(0, n))}>
            <rect x="-38" y="-15" width="76" height="30" rx="5" fill={mint}/><text y="8">{n}</text>
          </g>
          <g transform={at(...tableAt(n, 0))}>
            <rect x="-38" y="-15" width="76" height="30" rx="5" fill={mint}/><text y="8">{n}</text>
          </g>
        </g>)}
        {axis.map(row => axis.map(col => {
          const target = row === r && col === c, masked = game.covered && target;
          const printed = divisionPrinted(material, row, col);
          const toggle = () => { if (!paused) choose(row, col); };
          return <g key={10 * row + col} transform={at(...tableAt(row, col))}
            role="button" tabIndex={paused ? -1 : 0} data-guess={row + '-' + col} aria-pressed={masked}
            aria-label={'第' + row + '行第' + col + '列，' + (masked ? '揭开' : '盖住')}
            onClick={toggle} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } }}>
            <rect x="-38" y="-15.5" width="76" height="31" rx="4" stroke={target ? teal : '#c0d4d3'} strokeWidth={target ? 2 : 1}
              fill={masked ? teal : target ? '#ffe8bb' : 'white'}/>
            <text y="7" fontSize="20" fill={masked ? 'white' : printed ? ink : target ? teal : blue}>
              {masked ? '？' : divisionCell(row, col)}
            </text>
          </g>;
        }))}
      </g>
    </svg>
    <span className="bk-lesson-caption">{game.covered ? '看行找商，看列找除数' : frame.caption}</span>
    <span className="bk-lesson-answer" aria-label="老师示范">
      {!game.covered && frame.demo && <Demo lines={choice ? [quotient(r * c, c)] : frame.demo}/>}
    </span>
  </div>;
}
