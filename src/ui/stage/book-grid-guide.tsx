/**
 * 人教数学二上第 76 页三图，覆盖当前小问的印刷图。每次只留一个可动的提示，
 * 原图和手指按同一个格坐标缩放。数排、平移、切拼都结束后由课本指回这幅图的括号。
 */
import { useLayoutEffect, useRef, useState, type PointerEvent } from 'react';
import { cutTiles } from '../../chalk/kit/book-cut.ts';
import type { BookGridTool } from '../../schema/index.ts';
import type { SquareProgress } from '../../schema/book-squares.ts';
import { finalGridFrame, firstGridFrame, gridAreas, gridGesture, gridSteps, type GridFrame, type GridGuideProps } from './book-grid-steps.ts';
import { TouchCue } from './book-touch-cue.tsx';
import './book-grid-guide.css';

const blue = '#bceaf4', orange = '#ffcc82', mint = '#a2e5d8', teal = '#126479';
const done = (f: GridFrame) => f.step === 'finish' || f.step === 'ready';

function Tile({ x, y, fill }: { x: number; y: number; fill: string }) {
  return <rect x={100 * x} y={100 * y} width="100" height="100" stroke="#447e8d" strokeWidth="3" fill={fill} />;
}

function RowTag({ x, y }: { x: number; y: number }) {
  return <g className="bk-gg-tag" transform={`translate(${x * 100} ${y * 100 + 50})`}>
    <rect x="-48" y="-35" width="96" height="70" rx="35" fill={teal} />
    <text y="18" fill="white">8</text>
  </g>;
}

function Strips({ tool, frame, counted }: {
  tool: Exclude<BookGridTool, { mode: 'stair' }>; frame: GridFrame; counted?: number;
}) {
  const { row, lit, spoken, dx } = frame;
  const complete = done(frame);
  return <>
    {tool.mode === 'slide' && !complete &&
      <rect x="800" y="100" width="100" height="200" className="bk-gg-gap" />}
    {tool.rows.map(([x, n], y) => {
      const moving = tool.mode === 'slide' && tool.moving.includes(y);
      const filled = counted ? y < counted : complete || y < row - 1;
      const rowFill = counted === y + 1 ? '#58cfbd' : moving ? orange : filled ? mint : blue;
      const active = frame.step === 'swipe' && y === row - 1;
      return <g key={y} className={moving ? 'bk-gg-loose' : undefined}
        style={moving ? { transform: 'translateX(' + dx * 100 + 'px)' } : undefined}>
        {Array.from({ length: n }, (_, i) => {
          const saying = active && i === spoken - 1;
          const fill = saying ? teal : active && i < lit ? '#81d9ee' : rowFill;
          return <g key={i}>
            <Tile x={x + i} y={y} fill={fill} />
            {active && i < spoken && <text x={100 * (x + i) + 50} y={100 * y + 68} fill={saying ? 'white' : teal}>{i + 1}</text>}
          </g>;
        })}
        {filled && (counted
          ? <text className="bk-gg-total bk-gg-tag" x="865" y={100 * y + 68} fill={teal}>{(y + 1) * n}</text>
          : <RowTag x={x + n / 2} y={y} />)}
      </g>;
    })}
  </>;
}

function Stair({ tool, frame }: { tool: Extract<BookGridTool, { mode: 'stair' }>; frame: GridFrame }) {
  const { fixed, moving } = cutTiles({ x: 0, y: 1, turns: 0 }, tool);
  const { step, dx, dy } = frame;
  const turn = step === 'turn';
  const transform = `translate(${dx * 100}px,${dy * 100}px) rotate(${turn ? 0 : -90}deg)`;
  return <>
    {fixed.map(([x, y], i) => <Tile key={i} x={x} y={y} fill={blue} />)}
    {step === 'move' && <path className="bk-gg-gap" d="M500 0H900V400H800V300H700V200H600V100H500Z" />}
    <g className="bk-gg-loose" style={{ transform, transformOrigin: '200px 300px' }}>
      {moving.map(([x, y], i) => <Tile key={i} x={x} y={y} fill={orange} />)}
    </g>
    {turn && <path d="M400 100V500" stroke="#bd5409" strokeWidth="7" strokeDasharray="16 10" />}
    {done(frame) && <g className="bk-gg-tag">
      <path d="M358 4H324V496H358" stroke={teal} strokeWidth="6" fill="none" />
      <text x="185" y="268" fill={teal}>5 个 5</text>
    </g>}
  </>;
}

function cue(f: GridFrame, mode: BookGridTool['mode']) {
  if (f.step === 'swipe') return '第' + f.row + '行向右滑';
  if (f.step === 'slide') return '把中间两行向右挪一格';
  if (f.step === 'turn') return '点一下左边的橙色块，转四分之一圈';
  if (f.step === 'move') return '拖动橙色块，拼到右上角';
  return mode === 'stair' ? '拼成了五个五' : '四个八';
}

/** 回看只画上一次拼成的图，不再创建引导手势、配音或收笔记录。 */
export function GridPicture({ tool, frame = finalGridFrame(tool.mode), hint = false, counted }: {
  tool: BookGridTool; frame?: GridFrame; hint?: boolean; counted?: number;
}) {
  const cols = tool.mode === 'rows' ? 8 : 9;
  const action = hint && gridGesture(frame);
  return <svg className="bk-gg-picture" aria-hidden="true" viewBox={`0 0 ${100 * cols} ${100 * tool.rows.length}`} preserveAspectRatio="none">
    {tool.mode === 'stair' ? <Stair tool={tool} frame={frame} /> : <Strips tool={tool} frame={frame} counted={counted} />}
    {action && <TouchCue key={frame.step + '-' + frame.row + '-' + frame.lit} {...action}/>}
  </svg>;
}

export function GridGuide(props: GridGuideProps & { counted?: number; paused: boolean; onProgress(p: SquareProgress): void }) {
  const { tool } = props;
  const cols = tool.mode === 'rows' ? 8 : 9, rows = tool.rows.length;
  const [frame, setFrame] = useState(() => firstGridFrame(tool.mode));
  const [touching, setTouching] = useState(false);
  const hint = !touching && !props.paused;
  const host = useRef(props), steps = useRef<ReturnType<typeof gridSteps>>();
  const finger = useRef<number>();
  useLayoutEffect(() => { host.current = props; });
  // 老师只需要孩子眼下这一步，拖动途中不逐帧发送坐标。
  const { step, row, lit, spoken } = frame;
  const phase = step === 'finish' ? 'ready' : step;
  useLayoutEffect(() => {
    host.current.onProgress(phase === 'swipe' ? { phase, row, lit, spoken } : { phase });
  }, [phase, row, lit, spoken]);
  useLayoutEffect(() => {
    if (!props.paused) return;
    setTouching(false);
    finger.current = undefined;
    steps.current?.cancel();
  }, [props.paused]);
  useLayoutEffect(() => {
    setFrame(firstGridFrame(tool.mode));
    const run = gridSteps(tool.mode, {
      onAction: a => host.current.onAction(a),
      onReady: () => host.current.onReady(),
      script: props.script,
      speak: text => host.current.speak(text),
    }, setFrame);
    steps.current = run;
    return () => { run.stop(); finger.current = undefined; };
  }, [tool.mode, props.script]);
  function point(e: PointerEvent<HTMLButtonElement>, r = e.currentTarget.getBoundingClientRect()): [number, number] {
    return [(e.clientX - r.left) * cols / r.width, (e.clientY - r.top) * rows / r.height];
  }
  function down(e: PointerEvent<HTMLButtonElement>) {
    e.stopPropagation();
    if (finger.current !== undefined || e.button !== 0 || !e.isPrimary || props.paused ||
      !(e.target as Element).classList.contains('bk-grid-area')) return;
    const r = e.currentTarget.getBoundingClientRect();
    if (!steps.current?.down(...point(e, r), r.width / cols)) return;
    finger.current = e.pointerId;
    setTouching(true);
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* 合成的指针捕获不了 */ }
  }
  function follow(e: PointerEvent<HTMLButtonElement>) {
    e.stopPropagation();
    if (e.pointerId !== finger.current) return;
    const up = e.type === 'pointerup';
    if (up) { finger.current = undefined; setTouching(false); }
    steps.current?.follow(...point(e), up);
  }
  function cancel(e: PointerEvent<HTMLButtonElement>) {
    e.stopPropagation();
    if (e.pointerId !== finger.current) return;
    setTouching(false);
    finger.current = undefined;
    steps.current?.cancel();
  }
  return <button className="bk-grid-guide" type="button" aria-label={cue(frame, tool.mode)} data-mode={tool.mode}
    data-step={frame.step} data-row={frame.row} disabled={props.paused}
    onPointerDown={down} onPointerMove={follow} onPointerUp={follow} onPointerCancel={cancel} onLostPointerCapture={cancel}
    onClick={e => { e.stopPropagation(); if (e.detail === 0 && finger.current === undefined) steps.current?.advance(); }}>
    <GridPicture tool={tool} frame={frame} counted={props.counted} hint={hint}/>
    {!props.paused && gridAreas(frame).map(({ left, top, right, bottom }, i) =>
      <span key={i} className="bk-grid-area" aria-hidden="true" style={{
        left: left * 100 / cols + '%', top: top * 100 / rows + '%',
        width: (right - left) * 100 / cols + '%', height: (bottom - top) * 100 / rows + '%',
      }}/>)}
  </button>;
}
