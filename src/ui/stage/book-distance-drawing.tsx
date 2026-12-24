/**
 * 厘米尺和小船上的点共用点按与拖线。只在抬笔并落到目标点时保存，拖出、取消、转屏不能留下半条线。
 * 尺子上的位置用原刻度，特别是哥隆尺的第三条刻度线表示 4，不是 2。
 */
import { useRef, useState } from 'react';
import { ink, piece, range, red, ruler, sail, sampleLine, teal, tick, type Point } from '../../schema/book-distance-board.ts';
import { decodeSpan, encodeSpan, golombTicks } from '../../schema/book-distance-material.ts';
import { decodeMatch, encodeMatch } from '../../schema/book-practice.ts';
import { checkInk, readCheck } from '../../schema/book-sharing-tasks.ts';
import { ArticleDrawing, Scale } from './book-distance-lesson.tsx';
import type { DistanceProps } from './book-distance-paper.tsx';
import { capturePencil, usePencilCancel } from './pencil.tsx';

type Target = { n: number; at: Point; label: string };
type Pointer = React.PointerEvent<HTMLButtonElement>;
const width = 800;
function Segment({ a, b, preview }: { a: Point; b: Point; preview?: boolean }) {
  const color = preview ? red : teal;
  return <g>
    <path d={'M' + a + 'L' + b} stroke={color} strokeWidth="7" strokeDasharray={preview ? '9 7' : undefined}/>
    {[a, b].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="8" fill={color}/>)}
  </g>;
}

function Dots({ points, children, disabled, single, boat, choose }: {
  points: Target[]; children: React.ReactNode; disabled: boolean; single?: boolean; boat?: boolean;
  choose(a: number, b: number): void;
}) {
  const height = boat ? 340 : 300;
  const [first, setFirst] = useState<Target>();
  const [preview, setPreview] = useState<[Point, Point]>();
  const pen = useRef<{ surface: HTMLButtonElement; pointer: number; start: Target }>();
  const cancel = () => { pen.current = undefined; setPreview(undefined); };
  usePencilCancel(pen, cancel);
  const nearest = (e: Pointer) => {
    const rect = e.currentTarget.parentElement!.getBoundingClientRect();
    const x = (e.clientX - rect.left) * width / rect.width;
    const y = (e.clientY - rect.top) * height / rect.height;
    let nearest: Target | undefined, distance = boat ? 72 : 57;
    for (const t of points) {
      const dx = x - t.at[0], dy = y - t.at[1];
      const d = Math.hypot(dx, boat ? dy : dy / 3);
      if (d < distance) { nearest = t; distance = d; }
    }
    return nearest;
  };
  const place = (start: Target, end: Target) => {
    if (disabled) return;
    if (single) return choose(end.n, end.n);
    const a = start.n !== end.n ? start : first;
    if (a && a.n !== end.n) choose(a.n, end.n);
    setFirst(a ? undefined : end);
  };
  return <div className="bk-distance-dots" data-boat={!!boat}>
    <svg viewBox={'0 0 ' + width + ' ' + height} textAnchor="middle" aria-hidden="true">
      {children}
      {first && <circle cx={first.at[0]} cy={first.at[1]} r="17" fill="none" stroke={red} strokeWidth="5"/>}
      {preview && <Segment a={preview[0]} b={preview[1]} preview/>}
    </svg>
    {points.map(t => <button type="button" key={t.n} data-point={t.n} disabled={disabled} aria-label={t.label}
      style={{ left: t.at[0] * 100 / width + '%', top: t.at[1] * 100 / height + '%' }}
      onPointerDown={e => {
        if (disabled || pen.current || !e.isPrimary || e.button !== 0) return;
        capturePencil(e);
        pen.current = { surface: e.currentTarget, pointer: e.pointerId, start: t };
      }}
      onPointerMove={e => {
        const drag = pen.current;
        if (!drag || drag.pointer !== e.pointerId || disabled) return;
        const p = nearest(e);
        setPreview(p ? [single ? p.at : drag.start.at, p.at] : undefined);
      }}
      onPointerUp={e => {
        const drag = pen.current;
        if (!drag || drag.pointer !== e.pointerId) return;
        cancel();
        const end = nearest(e);
        if (end) place(drag.start, end);
      }}
      onLostPointerCapture={cancel} onPointerCancel={cancel}
      onClick={e => { if (!e.detail) place(t, t); }}/>)}
  </div>;
}

const boatPoints = [sail[0], sail[2], sail[1]].map((at, n) => ({ n, at, label: ['上面的点', '下面的点', '右边的点'][n] }));
const edges = [[0, 1], [0, 2], [1, 2]];

function Boat({ ids, correction, pencil, at, edit, select, save, disabled }: DistanceProps) {
  const count = ids[3], value = decodeMatch(at(count), 4);
  const join = (a: number, b: number) => {
    const id = ids[edges.findIndex(pair => pair.includes(a) && pair.includes(b))];
    if (!id) return;
    edit();
    save(id, pencil.erasing || readCheck(at(id)) ? [] : checkInk(true));
    select(id);
  };
  return <>
    <div>每两个点连一次。可以点两头，也可以拖线。再连一次就擦掉。</div>
    <Dots points={boatPoints} choose={join} disabled={disabled} boat>
      <ArticleDrawing item={piece('小船', 156, 266, 486, 58)}/>
      <path d="M130 322q20 -11 40 0t40 0t40 0t40 0t40 0t40 0t40 0t40 0t40 0t40 0t40 0t40 0t40 0"
        stroke="#59a4bd" fill="none" strokeWidth="4"/>
      {edges.map(([a, b], i) => readCheck(at(ids[i])) && <g key={i} data-edge={i}>
        <Segment a={boatPoints[a].at} b={boatPoints[b].at}/>
      </g>)}
      {boatPoints.map(({ n, at: [x, y] }) => <circle key={n} cx={x} cy={y} r="12" fill={ink}/>)}
    </Dots>
    <div className="bk-distance-options" data-cell={count} data-focus={correction === count}>
      一共画了几条线段？
      {range(4).map(i => <button key={i} type="button" disabled={disabled} data-option={i} aria-pressed={value === i}
        onClick={() => {
          edit();
          save(count, pencil.erasing || value === i ? [] : encodeMatch(i, 4));
          select(count);
        }}>{i + 1}条</button>)}
    </div>
  </>;
}

const markers = ['花', '大树', '气球'] as const;
function TickBoard({ task, ids, active, correction, at, edit, select, save, disabled, pencil }: DistanceProps) {
  const flag = task === 'flag', max = flag ? 12 : 11;
  const rule = ruler([52, 196], 696 / max, max);
  const words = flag ? ['3厘米处放花', '5厘米处放树', '10厘米处放气球'] : ['比画5厘米', '比画10厘米'];
  const values = ids.map(id => decodeMatch(at(id), max + 1));
  const points = range(max + 1).map(n => ({ n, at: tick(rule, n), label: '刻度' + n }));
  const pick = (n: number) => {
    const id = pencil.erasing ? ids[values.indexOf(n)] : active;
    if (!id) return;
    edit();
    save(id, pencil.erasing || values[ids.indexOf(id)] === n ? [] : encodeMatch(n, max + 1));
    select(id);
  };
  return <>
    <div>{flag ? '从小旗量起，选一种图案，再点它要放的刻度。' : '从0开始，选一个长度，再点另一头的刻度。'}</div>
    <div className="bk-distance-options">
      {ids.map((id, i) => <button key={id} type="button" disabled={disabled} onClick={() => select(id)}
        data-cell={id} data-focus={correction === id} data-to={values[i]} aria-pressed={active === id}>
        {words[i]}{values[i] >= 0 && <small>刻度{values[i]}</small>}
      </button>)}
    </div>
    <Dots points={points} choose={pick} disabled={disabled} single>
      <Scale rule={rule}/>
      {flag && <ArticleDrawing item={piece('小旗', 52, 30, 70, 166)}/>}
      {values.map((n, i) => {
        if (n < 0) return;
        const x = tick(rule, n)[0], y = 56 + 64 * i, color = ids[i] === active ? red : teal;
        return <g key={i}>
          {flag ? <ArticleDrawing item={piece(markers[i], x - 23, y - 50, 46, 50)}/> :
            <path d={'M52 196V' + y + 'H' + x} stroke={color} strokeWidth="6" fill="none"/>}
          <path d={'M' + x + ' ' + y + 'V196'} stroke={color} strokeWidth="4" strokeDasharray="8 6"/>
          <circle cx={x} cy="196" r="7" fill={color}/>
        </g>;
      })}
    </Dots>
  </>;
}

function LineBoard({ task, ids, active, correction, at, edit, select, save, disabled, pencil }: DistanceProps) {
  const sparse = task === 'golomb', copy = task === 'copy';
  const rule = sparse ? ruler([100, 175], 100, 6, 'sparse') : ruler([50, 185], 70, 10);
  const points = (sparse ? golombTicks : range(11)).map(n => ({ n, at: tick(rule, n), label: '刻度' + n }));
  const pair = decodeSpan(at(active));
  const draw = (a: number, b: number) => {
    edit();
    save(active, pencil.erasing ? [] : encodeSpan(a, b));
    select(active);
  };
  const clear = () => { edit(); save(active, []); select(active); };
  return <>
    <div>{sparse ? '选一个长度，在这把尺上找出能量它的两个刻度。'
      : copy ? '用图尺量上面的线段，在尺边画出同样长的一条。' : '用图里的厘米尺画，记得数一数两头之间有几大格。'}</div>
    {sparse && <div className="bk-distance-options">
      {ids.map((id, i) => <button key={id} type="button" disabled={disabled} onClick={() => select(id)}
        data-cell={id} data-focus={id === correction} data-span={decodeSpan(at(id))?.join(',') ?? ''}
        aria-pressed={active === id}>{i + 1}厘米<small>{decodeSpan(at(id))?.join(' 到 ') ?? '选两端'}</small></button>)}
    </div>}
    <Dots key={active} points={points} choose={draw} single={pencil.erasing} disabled={disabled}>
      <Scale rule={rule}/>
      {copy && <path d={'M' + rule.start[0] + ' ' + sampleLine + 'h' + 6 * rule.gap} stroke={ink} strokeWidth="5" fill="none"/>}
      {pair && <Segment a={tick(rule, pair[0])} b={tick(rule, pair[1])}/>}
    </Dots>
    <div className="bk-distance-options" data-cell={sparse ? undefined : active} data-span={pair?.join(',') ?? ''}>
      点两个刻度，或从一头拖到另一头。
      <button type="button" disabled={disabled || !pair} className="bk-distance-clear" onClick={clear}>擦掉这条线</button>
    </div>
  </>;
}

export function DistanceDrawing(props: DistanceProps) {
  if (props.task === 'boat') return <Boat {...props}/>;
  if (props.task === 'flag' || props.task === 'fingers') return <TickBoard {...props}/>;
  return <LineBoard {...props}/>;
}
