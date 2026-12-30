/** 竖式示范后的分步回看与验算。只显示落定的进退位，切换验算时从原数重新排式。 */
import { useState } from 'react';
import { columnChecks, columnFacts, columnX, type ColumnTool } from '../../schema/book-explore-column.ts';
import { places, rodsAt } from '../../schema/book-explore-place.ts';
import { sea, ink, clay, mist, sand, steps, at } from './book-explore-shapes.ts';

function Column({ tool, step }: { tool: ColumnTool; step: number }) {
  const { width, changes, sign } = columnFacts(tool);
  const top = rodsAt(tool.left, width), low = rodsAt(tool.right, width);
  const active = changes[step - 1], state = active ?? (step ? changes.at(-1) : undefined);
  const focus = active?.place ?? (step === 0 ? 0 : -1);
  const x = columnX, start = x(width - 1);
  let lines: string[] = [];
  if (active) {
    const c = active, pos = places[c.place] + '位', next = places[c.place + 1] + '位';
    if (c.kind === 'borrow') lines = [next + '退1', pos + '多10', c.left + '＋10＝' + c.total];
    else if (c.kind === 'carry') lines = [pos + '满十', '向' + next + '进1'];
    else lines = [pos + (tool.op === 'add' ? '相加' : '相减'),
      c.left + sign + c.right + (c.extra ? '＋1' : '') + '＝' + c.total,
      c.written[c.place] === '' ? '高位0省去' : '写' + c.digit + (c.total >= 10 ? '，进1' : '')];
  } else if (step === 0) lines = ['个位对个位'];
  else lines = ['从个位算起', changes.some(c => c.kind !== 'write') ? tool.op === 'add' ? '看进位记号' : '看退位记号' : '逐位检查'];
  return <g fontWeight="600" fill={ink} data-calculation={state?.written.slice().reverse().join('') ?? ''}>
    {steps(width).map(i => {
      const adjusted = state?.top[i] ?? top[i], changed = adjusted !== top[i];
      const hot = focus === i || (active?.kind === 'borrow' || active?.kind === 'carry') && focus + 1 === i;
      return <g key={i} transform={at(x(i), 0)}>
        <rect x="-39" y="7" width="78" height="291" rx="14" fill={hot ? mist : '#f5f7f8'}/>
        <text y="36" fontSize="24" fill={hot ? sea : '#587581'}>{places[i]}位</text>
        {i < String(tool.left).length && <text y="104" fontSize="46" fill={changed ? '#697f87' : ink}>{top[i]}</text>}
        {changed && <g>
          <path d="M-17 96L16 61" stroke={clay} strokeWidth="3"/>
          <text y="65" x="19" fontSize="24" fill={clay}>{adjusted}</text>
        </g>}
        {i < String(tool.right).length && <text x="0" y="177" fontSize="46">{low[i]}</text>}
        {!!state?.carry[i] && <text x="26" y="197" fontSize="24" fill={clay}>1</text>}
        <text y="268" fontSize="48" fill={sea}>{state?.written[i]}</text>
      </g>;
    })}
    <text x={start - 69} y="177" fontSize="44">{sign}</text>
    <path d={'M' + (start - 96) + ' 202H520'} fill="none" stroke={ink} strokeWidth="4" strokeLinecap="round"/>
    <g transform={at(656, 0)}>
      {step > 0 && <rect x="-123" y="68" width="246" height="183" rx="18" fill={sand}/>}
      {lines.map((line, i) => <text key={i} y={step === 0 ? 86 : 112 + i * 53} fontSize={line.length > 8 ? 24 : 28}
        fill={i === 1 ? clay : ink}>{line}</text>)}
    </g>
  </g>;
}

export function ColumnPlay({ tool, title, paused, demo }: {
  tool: ColumnTool; title: string; paused: boolean; demo: string[];
}) {
  const checks = [{ name: '原式', tool }, ...columnChecks(tool)];
  const [choice, choose] = useState(0);
  const selected = checks[choice].tool;
  const { changes, demo: line } = columnFacts(selected);
  const [step, set] = useState(changes.length + 1);
  const end = step > changes.length;
  return <div className="bk-page-art bk-clock-play">
    <span className="bk-lesson-title">{title}</span>
    <svg viewBox="0 0 800 340" textAnchor="middle" aria-label="分步回看竖式" data-column-step={step}>
      <Column tool={selected} step={step}/>
    </svg>
    <div className="bk-clock-tools" role="group" aria-label="回看与验算">
      {checks.map(({ name, tool: t }, i) => <button key={name} type="button" aria-pressed={choice === i}
        disabled={paused} onClick={() => { choose(i); set(i === 0 ? columnFacts(t).changes.length + 1 : 0); }}>{name}</button>)}
      <button type="button" disabled={paused || step === 0} onClick={() => set(step - 1)}>上一步</button>
      <button type="button" disabled={paused || end} onClick={() => set(step + 1)}>下一步</button>
    </div>
    <span className="bk-lesson-answer" aria-label="老师示范">
      <span>{end ? choice ? line : demo[0] : step === 0 ? '先对齐数位' : '第' + step + '步　共' + changes.length + '步'}</span>
    </span>
  </div>;
}
