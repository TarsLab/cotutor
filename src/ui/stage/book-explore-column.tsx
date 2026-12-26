/**
 * 先按同一单位合并、拿走筹码，笔算按位对齐。每次换单位保留前一列的进位或退位，
 * 让孩子回到卡住的一步，换一种验算方法时从同样的三个数重新排式。
 */
import { useState } from 'react';
import { columnChecks, columnFacts, columnX, type ColumnTool } from '../../schema/book-explore-column.ts';
import { places, rodsAt } from '../../schema/book-explore-place.ts';
import { sea, ink, clay, mist, sand, steps, mix, at, progress } from './book-explore-shapes.ts';

type Scene = { tool: ColumnTool; step: number; fraction: number };
function Units({ tool, step, fraction }: Scene) {
  const unit = tool.unit!, name = places[Math.log10(unit)];
  const { result, sign } = columnFacts(tool);
  const a = tool.left / unit, b = tool.right / unit, n = result / unit;
  const add = tool.op === 'add', fixed = add ? a : n;
  const shift = progress(step, fraction, 1), show = progress(step, fraction, 2);
  const x = (i: number) => 76 + (i % 10) * 72, y = (i: number) => 92 + Math.floor(i / 10) * 60;
  const chip = (i: number, moving: boolean) => {
    const j = i - fixed;
    const up = !moving ? 1 : add ? shift : 1 - shift;
    return <g key={i} data-unit={unit} transform={at(mix(x(j), x(i), up), mix(y(j) + 122, y(i), up))}>
      <rect x="-33" y="-25" width="66" height="50" rx="10" fill={moving ? sand : mist} stroke={moving ? clay : sea} strokeWidth="2"/>
      <text y="9" fontSize={unit === 1000 ? 22 : 26} fontWeight="600" fill={moving ? clay : sea}>{unit}</text>
    </g>;
  };
  return <g fill={ink}>
    <text x="400" y="43" fontSize="35">{tool.left}{sign}{tool.right}　每张是1个{name}</text>
    {steps(fixed).map(i => chip(i, false))}
    {steps(b).map(j => chip(fixed + j, true))}
    {shift === 1 && n > 0 && <path d={'M44 58V48H' + (x(Math.min(9, n - 1)) + 32) + 'V58'} stroke={sea} fill="none" strokeWidth="3"/>}
    {show < 1 ? <>
      <rect x="44" y="305" width="712" height="9" rx="4" fill={mist}/>
      <rect x="44" y="305" width={712 * show} height="9" rx="4" fill={sea}/>
    </> : <text x="400" y="330" fontSize="32" fill={sea}>{a}{sign}{b}＝{n}（个{name}）</text>}
  </g>;
}

export function Column({ tool, step, fraction }: Scene) {
  if (tool.unit) return <Units tool={tool} step={step} fraction={fraction}/>;
  const { width, changes, sign } = columnFacts(tool);
  const top = rodsAt(tool.left, width), low = rodsAt(tool.right, width);
  const align = progress(step, fraction, 0);
  const active = changes[step - 1], f = Math.max(0, fraction);
  const done = step > changes.length || f === 1;
  const state = changes[Math.min(step - (done ? 1 : 2), changes.length - 1)];
  const focus = active?.place ?? (step === 0 ? 0 : -1);
  const x = columnX, start = x(width - 1), offset = (1 - align) * 190;
  let lines: string[] = [];
  if (active) {
    const c = active, pos = places[c.place] + '位', next = places[c.place + 1] + '位';
    if (c.kind === 'borrow') lines = [next + '退1', pos + '多10', done ? c.left + '＋10＝' + c.total : ''];
    else if (c.kind === 'carry') lines = [pos + '满十', '向' + next + '进1'];
    else lines = [pos + (tool.op === 'add' ? '相加' : '相减'),
      c.left + sign + c.right + (c.extra ? '＋1' : '') + '＝' + (done ? c.total : '？'),
      !done ? '' : c.written[c.place] === '' ? '高位0省去' : '写' + c.digit + (c.total >= 10 ? '，进1' : '')];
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
        {i < String(tool.right).length && <text x={offset} y="177" fontSize="46">{low[i]}</text>}
        {!!state?.carry[i] && <text x="26" y="197" fontSize="24" fill={clay}>1</text>}
        <text y="268" fontSize="48" fill={sea}>{state?.written[i]}</text>
        {active?.kind === 'write' && focus === i && !done &&
          <rect x="-30" y="215" width="60" height="67" rx="8" fill={sand} stroke={clay} strokeDasharray="5 5"/>}
      </g>;
    })}
    <text x={start - 69} y="177" fontSize="44">{sign}</text>
    <path d={'M' + (start - 96) + ' 202H520'} fill="none" stroke={ink} strokeWidth="4" strokeLinecap="round"/>
    {active && f > 0 && f < 1 && active.kind !== 'write' && <g transform={active.kind === 'borrow'
      ? at(mix(x(focus + 1), x(focus), f), 81 - 25 * Math.sin(f * Math.PI))
      : at(mix(x(focus), x(focus + 1) + 21, f), mix(247, 157, f))}>
      <circle r="23" fill={clay}/><text y="9" fill="#fff" fontSize="25">{active.kind === 'borrow' && f > .5 ? 10 : 1}</text>
    </g>}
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
      <Column tool={selected} step={step} fraction={1}/>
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
