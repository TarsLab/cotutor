/**
 * 随书教具的面板与方格交互。舞台和给老师看的题图共用画法，拖动中只在本地预览，
 * 松手才按格送一步，避免把手指经过的每个位置都记成孩子的尝试。
 */
import { useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { cutLimits, cutTiles, gridFrame, gridChallenge, gridLabels, gridStart, slideLimits } from '../../chalk/kit/book-cut.ts';
import type { BookCutAction, BookCutPose, BookCutState, BookGridPose, BookGridTool, BookMathTool } from '../../schema/index.ts';
import { isWork, sameWork, workStart } from '../../schema/book-work-moves.ts';
import { drawWork, WorkCanvas } from './book-work.tsx';
import { MathCanvas, MathControls, drawMath } from './book-math.tsx';
import { RideCanvas, RideControls } from './book-ride.tsx';
import { drawRide } from './book-ride-draw.ts';
import { ArrayCanvas, ArrayControls, arrayInstruction, drawArray, type ArrayChoice } from './book-array.tsx';
import { GardenCanvas, GardenControls, gardenInstruction, type GardenPage, type GardenPick } from './book-garden.tsx';
import { MarkCanvas, markInstruction } from './book-mark.tsx';
import './book-cut.css';

const cols = 11, rows = 7;
export const cutHeight = (width: number) => width * rows / cols;
// gridFrame 在原图四周各留一格。显示、触摸和键盘都用原图左上角作原点，小图不放大到撑满面板。
function layout(tool: BookGridTool, width: number) {
  const frame = gridFrame(tool), height = cutHeight(width);
  const unit = Math.min(width / Math.max(cols, frame.cols), height / Math.max(rows, frame.rows));
  const left = (width - (frame.cols - 2) * unit) / 2, top = (height - (frame.rows - 2) * unit) / 2;
  return { unit, left, top };
}
function rowSpan(tool: BookGridTool, pose: BookGridPose, row: number) {
  const [x, width] = tool.rows[row];
  const lit = 'rows' in pose ? pose.rows.includes(row) : tool.mode === 'slide' && tool.moving.includes(row);
  return { x: lit && 'shift' in pose ? x + pose.shift : x, width, lit };
}
function atStart(tool: BookMathTool, p: BookGridPose, seed?: number[]) {
  if ('work' in p) return isWork(tool) && sameWork(p.values, seed ?? workStart(tool));
  if ('marks' in p) return !p.marks.length;
  if ('lines' in p) return p.lines.every(i => i < 0);
  if ('paint' in p) return tool.mode === 'petals' && !p.paint.slice(tool.printed).some(Boolean);
  if ('bands' in p) return !p.bands.length;
  if ('rows' in p) return !p.rows.length;
  if ('shift' in p) return p.shift === 0;
  if ('groups' in p) return tool.mode === 'groups' && p.groups === tool.from;
  if ('jumps' in p) return !p.jumps.length;
  if ('piles' in p) return !p.piles.some(Boolean) && ('parts' in tool || p.piles.length === 1);
  if ('cars' in p) return !p.gathered && p.cars.length === 1 && !p.cars[0].length;
  const start = gridStart(tool);
  return 'turns' in start && p.x === start.x && p.y === start.y && p.turns === start.turns;
}
function instruction(tool: BookMathTool, pick?: GardenPick) {
  if (isWork(tool)) return tool.instruction;
  if (tool.mode === 'mark') return markInstruction(tool);
  if (tool.mode === 'links' || tool.mode === 'petals') return gardenInstruction(tool, pick);
  if (tool.mode === 'array') return gridLabels.array;
  if (tool.mode === 'groups') return '每组' + tool.each + '个，添一组或拿一组';
  if (tool.mode === 'jump') return '从' + tool.start + '出发，每次跳' + tool.stride;
  if (tool.mode === 'share') return '点盘子，' + ('parts' in tool ? '平均分成' + tool.parts + '份' : '每盘放' + tool.each + '个');
  if (tool.mode === 'ride') return '点车让小朋友上车，每辆坐' + tool.seats + '人';
  if (tool.mode === 'rows') return '一排一排点亮，数一数';
  if (tool.mode === 'slide') return '左右拖动橙色方格，试着对齐';
  return '拖动橙色块，拼成' + (tool.shape === 'square' ? '正方形' : '长方形');
}
const keyboard = {
  rows: '用上下键选排，空格键点亮或熄灭',
  slide: '用左右键移动',
  stair: '用方向键移动',
};
const blue = '#65a4e5', orange = '#f69a43';
type Turn = { from: BookCutPose; left: number };

/** 题图左上角为 (x,y)，教具共用 11:7 的画布。 */
export function drawCut(ctx: CanvasRenderingContext2D, tool: BookMathTool, pose: BookGridPose, x: number, y: number, width: number, turn?: Turn, paper?: HTMLCanvasElement, pageRatio?: number) {
  if (isWork(tool)) {
    if ('work' in pose && pose.work === tool.mode) drawWork(ctx, tool, pose.values, x, y, width, paper, pageRatio);
    return;
  }
  // 连线、染色和圈组由课本页直接叠到原题，不再追加一张图。
  if (tool.mode === 'links' || tool.mode === 'petals' || tool.mode === 'mark') return;
  if (tool.mode === 'array') {
    if ('bands' in pose) drawArray(ctx, tool, pose, x, y, width, cutHeight(width));
    return;
  }
  if (tool.mode === 'ride') {
    if ('cars' in pose) drawRide(ctx, tool, pose, x, y, width);
    return;
  }
  if (!('rows' in tool)) return drawMath(ctx, tool, pose, x, y, width);
  if ('shift' in pose && pose.compare) {
    const next = gridChallenge(tool, pose);
    if (next) return drawCut(ctx, next, { rows: pose.pick === undefined ? [] : [pose.pick] }, x, y, width);
  }
  const { left, top, unit } = layout(tool, width), height = cutHeight(width);
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, width, height);
  ctx.translate(left, top);
  ctx.scale(unit, unit);
  ctx.lineCap = 'butt';
  ctx.fillStyle = '#cedbd8';
  ctx.beginPath();
  const radius = .036;
  // 格心有时正落在画布边上，两侧都只画完整的点。
  const first = (margin: number) => .5 - Math.floor(margin / unit + .5 - radius);
  for (let i = first(left); i + radius < (width - left) / unit; i++) {
    for (let j = first(top); j + radius < (height - top) / unit; j++) {
      ctx.moveTo(i + radius, j);
      ctx.arc(i, j, radius, 0, 2 * Math.PI);
    }
  }
  ctx.fill();
  drawTiles(ctx, tool, pose, turn);
  if (tool.mode === 'slide' && 'shift' in pose && pose.point !== undefined) {
    const { x, width } = rowSpan(tool, pose, pose.point);
    ctx.strokeStyle = '#115847';
    ctx.lineWidth = .09;
    ctx.strokeRect(x, pose.point, width, 1);
  }
  ctx.restore();
}

function drawTiles(ctx: CanvasRenderingContext2D, tool: BookGridTool, pose: BookGridPose, turn?: Turn) {
  function tile(x: number, y: number, color: string, stacked = false) {
    ctx.save();
    ctx.translate(x, y);
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(.025, .025, .95, .95, .09);
    else ctx.rect(.025, .025, .95, .95);
    ctx.clip();
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, 1, 1);
    if (stacked) {
      // 叠住时仍能看到两种颜色，孩子可以自己分开再摆。
      ctx.strokeStyle = blue;
      ctx.lineWidth = .16;
      ctx.beginPath();
      for (let i = 0; i < 2; i += .4) { ctx.moveTo(i, 0); ctx.lineTo(i - 1, 1); }
      ctx.stroke();
    }
    ctx.fillStyle = '#fff4';
    ctx.fillRect(0, 0, 1, .09);
    ctx.fillStyle = '#30241418';
    ctx.fillRect(0, .88, 1, .12);
    ctx.restore();
  }
  if (tool.mode !== 'stair') {
    for (let row = 0; row < tool.rows.length; row++) {
      const { x, width, lit } = rowSpan(tool, pose, row);
      for (let i = 0; i < width; i++) tile(x + i, row, lit ? orange : blue);
    }
    return;
  }
  if (!('turns' in pose)) return;
  const { fixed, moving, overlap, width, height } = cutTiles(pose, tool);
  for (const [x, y] of fixed) tile(x, y, blue);
  if (turn) {
    // 转过直角后宽高对调，靠边时整块还会往里挪。中心从原位平滑移到新位置。
    const cx = pose.x + width / 2, cy = pose.y + height / 2;
    ctx.translate(cx + (turn.from.x + height / 2 - cx) * turn.left, cy + (turn.from.y + width / 2 - cy) * turn.left);
    ctx.rotate(Math.PI / 2 * turn.left);
    ctx.translate(-cx, -cy);
  }
  for (const [x, y] of moving) tile(x, y, orange, !turn && overlap.some(([a, b]) => a === x && b === y));
  if (!turn && atStart(tool, pose)) {
    ctx.strokeStyle = '#4a5056';
    ctx.lineWidth = .055;
    ctx.setLineDash([.14, .10]);
    ctx.beginPath();
    ctx.moveTo(...tool.line[0]);
    ctx.lineTo(...tool.line[1]);
    ctx.stroke();
  }
}

type Props = GardenPage & {
  tool: BookMathTool;
  state: BookCutState;
  onAction: (action: BookCutAction) => void;
  onDemo: () => void;
  onHint?: () => void;
  suggestion?: 'hint' | 'example';
  readonly?: boolean;
};

export function GridCanvas({ tool, state, onAction, readonly, task, pointing }: Pick<Props, 'state' | 'onAction' | 'readonly'> & {
  tool: BookGridTool; task?: string; pointing?: boolean;
}) {
  const { pose } = state, { mode } = tool, rowCount = tool.rows.length;
  const stair = 'turns' in pose ? pose : undefined;
  const litRows = 'rows' in pose ? pose.rows.join(',') : undefined;
  const slide = 'shift' in pose ? pose : undefined;
  const shift = slide?.shift;
  const canvas = useRef<HTMLCanvasElement>(null);
  const previous = useRef(pose);
  const frame = useRef(0);
  const focusRow = useRef<number>();
  const drag = useRef<{ id: number; x: number; y: number; unit: number; row: number } | null>(null);
  function paint(p: BookGridPose, turn?: Turn) {
    const c = canvas.current, ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    drawCut(ctx, tool, p, 0, 0, c.width, turn);
    // 键盘焦点只在孩子屏幕上显示，不能画进交给老师的图。
    if (('rows' in p || pointing) && focusRow.current !== undefined && focusRow.current < rowCount) {
      const { left, top, unit } = layout(tool, c.width);
      const { x, width } = rowSpan(tool, p, focusRow.current);
      ctx.lineWidth = .06 * unit;
      ctx.strokeStyle = '#164c44';
      ctx.strokeRect(left + x * unit, top + focusRow.current * unit, width * unit, unit);
    }
  }
  useLayoutEffect(() => {
    const old = previous.current;
    previous.current = pose;
    drag.current = null;
    if ('turns' in old && 'turns' in pose && (old.turns + 1) % 4 === pose.turns && state.actions.at(-1)?.op === 'turn' &&
        !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const start = performance.now();
      const turn = () => {
        const left = Math.max(0, 1 - (performance.now() - start) / 210);
        paint(pose, left ? { from: old, left: left * left } : undefined);
        if (left) frame.current = requestAnimationFrame(turn);
      };
      turn();
    } else paint(pose);
    return () => cancelAnimationFrame(frame.current);
  }, [tool, stair?.x, stair?.y, stair?.turns, litRows, shift, slide?.point, pointing, readonly, state.revision]);

  function down(e: PointerEvent<HTMLCanvasElement>) {
    if (readonly || drag.current || e.button !== 0) return;
    const rect = e.currentTarget.getBoundingClientRect(), { left, top, unit } = layout(tool, rect.width);
    const x = (e.clientX - rect.left - left) / unit, y = (e.clientY - rect.top - top) / unit;
    // 小屏上的单格可能比指尖还窄。只往空白处放宽，不把蓝色块算成能拖的橙色块。
    const pad = e.pointerType === 'touch' ? Math.max(0, 16 / unit - .5) : 0;
    const row = Math.min(rowCount - 1, Math.max(0, Math.floor(y)));
    if (tool.mode === 'stair') {
      if (!stair) return;
      const { fixed, moving } = cutTiles(stair, tool);
      const hit = (extra: number) => ([a, b]: [number, number]) =>
        x >= a - extra && x < a + 1 + extra && y >= b - extra && y < b + 1 + extra;
      if (!moving.some(hit(0)) && (!pad || fixed.some(hit(0)) || !moving.some(hit(pad)))) return;
    } else {
      if (y < -pad || y >= rowCount + pad) return;
      const span = rowSpan(tool, pose, row);
      if ((mode === 'slide' && !pointing && !span.lit) || x < span.x - pad || x >= span.x + span.width + pad) return;
    }
    cancelAnimationFrame(frame.current);
    focusRow.current = undefined;
    paint(pose);
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, unit, row };
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* 合成笔事件没有可捕获的指针 */ }
  }

  function move(dx: number, dy: number, commit: boolean) {
    if (tool.mode === 'slide' && 'shift' in pose) {
      const { min, max } = slideLimits(tool);
      const next = Math.min(max, Math.max(min, Math.round(pose.shift + dx)));
      if (!commit) paint({ shift: next });
      else if (next !== pose.shift) onAction({ op: 'slide', shift: next });
    } else if (tool.mode === 'stair' && 'turns' in pose) {
      const { minX, maxX, minY, maxY } = cutLimits(pose, tool);
      const x = Math.min(maxX, Math.max(minX, Math.round(pose.x + dx)));
      const y = Math.min(maxY, Math.max(minY, Math.round(pose.y + dy)));
      if (!commit) paint({ ...pose, x, y });
      else if (x !== pose.x || y !== pose.y) onAction({ op: 'move', x, y });
    }
  }
  function follow(e: PointerEvent<HTMLCanvasElement>) {
    const d = drag.current;
    if (!d || e.pointerId !== d.id) return;
    const up = e.type === 'pointerup';
    const dx = (e.clientX - d.x) / d.unit, dy = (e.clientY - d.y) / d.unit;
    if (up) drag.current = null;
    if ('rows' in pose || pointing) {
      if (Math.hypot(dx, dy) > Math.max(.5, 8 / d.unit)) drag.current = null;
      else if (up) onAction({ op: pointing ? 'point' : 'row', row: d.row });
    } else {
      if (up) paint(pose);
      move(dx, dy, up);
    }
  }
  function cancel(e: PointerEvent<HTMLCanvasElement>) {
    if (drag.current?.id !== e.pointerId) return;
    drag.current = null;
    paint(pose);
  }
  function onKey(e: KeyboardEvent<HTMLCanvasElement>) {
    if (readonly || drag.current || e.ctrlKey || e.altKey || e.metaKey) return;
    const dx = +(e.key === 'ArrowRight') - +(e.key === 'ArrowLeft');
    const dy = +(e.key === 'ArrowDown') - +(e.key === 'ArrowUp');
    if ('rows' in pose || pointing) {
      const direct = /^[1-9]$/.test(e.key) && Number(e.key) <= rowCount;
      if (!dy && !direct && e.key !== ' ' && e.key !== 'Enter') return;
      e.preventDefault();
      const row = direct ? Number(e.key) - 1 : Math.min(rowCount - 1, Math.max(0, (focusRow.current ?? 0) + dy));
      focusRow.current = row;
      paint(pose);
      if (!dy && !e.repeat) onAction({ op: pointing ? 'point' : 'row', row });
    } else if (dx || (dy && stair)) {
      e.preventDefault();
      move(dx, dy, true);
    }
  }
  return <canvas ref={canvas} className="bk-cut-grid" width={cols * 100} height={rows * 100}
    data-mode={mode} data-rows={litRows} data-shift={shift} data-point={slide?.point} data-pointing={pointing}
    data-x={stair?.x} data-y={stair?.y} data-turns={stair?.turns}
    data-overlap={stair && tool.mode === 'stair' ? cutTiles(stair, tool).overlap.length : undefined}
    aria-label={readonly ? gridLabels[mode] : (task ?? instruction(tool)) + '，也可以' + keyboard[pointing ? 'rows' : mode]} tabIndex={readonly ? -1 : 0}
    onPointerDown={down} onPointerMove={follow} onPointerUp={follow} onPointerCancel={cancel} onLostPointerCapture={cancel}
    onKeyDown={onKey}
    onFocus={e => {
      if (readonly || (mode !== 'rows' && !pointing) || !CSS.supports('selector(:focus-visible)') || !e.currentTarget.matches(':focus-visible')) return;
      focusRow.current = 0;
      paint(pose);
    }}
    onBlur={() => { if (focusRow.current !== undefined) { focusRow.current = undefined; paint(pose); } }} />;
}

export function BookCutPanel({ tool, state, onAction: send, onDemo, onHint, suggestion, readonly, paper, pageRatio, onFocusStart }: Props) {
  const { pose } = state, { mode } = tool;
  const [take, setTake] = useState(false);
  const [choice, choose] = useState<ArrayChoice>();
  const [pick, select] = useState<GardenPick>();
  const taking = take && 'piles' in pose && pose.piles.some(Boolean);
  const controls = isWork(tool) || mode === 'links' || mode === 'mark' || (mode === 'petals' && !pick) ? 0
    : 'rows' in tool ? Number(mode === 'stair') : 'parts' in tool ? 1 : 2;
  const onAction = (a: BookCutAction) => {
    setTake(false);
    choose(undefined);
    // 放大另一朵后撤回，退掉的可能是上一朵的笔迹。这时回到整枝，让孩子看得见变化。
    const before = a.op === 'undo' && state.history.at(-1);
    if (mode === 'links' || a.op === 'reset' || (pick && before && 'paint' in before && 'paint' in pose &&
        before.paint.some((mask, i) => i !== pick.index && mask !== pose.paint[i]))) select(undefined);
    send(a);
  };
  const array = tool.mode === 'array' && 'bands' in pose && { tool, pose, choice, choose, onAction };
  const stop = (e: PointerEvent) => e.stopPropagation();
  return <div className="bk-cut-backdrop" onPointerDown={stop} onPointerMove={stop} onPointerUp={stop}
    onPointerCancel={stop} onWheel={e => e.stopPropagation()}>
    <section className="bk-cut-panel" data-mode={mode} data-work={isWork(tool) || undefined} aria-label={gridLabels[mode]}>
      <div className="bk-cut-head">
        <span>{readonly ? gridLabels[mode] : array ? arrayInstruction(array.tool, array.pose, choice) : taking ? '点盘子，收回一个' : instruction(tool, pick)}</span>
        {!readonly && <button type="button" className="bk-cut-close" onClick={() => onAction({ op: 'close' })}>收起</button>}
      </div>
      {isWork(tool) ? 'work' in pose && pose.work === mode &&
        <div className="bk-work-area" data-values={pose.values.join(',')}>
          <WorkCanvas tool={tool} values={pose.values} readonly={readonly} paper={paper} pageRatio={pageRatio}
            send={input => onAction({ op: 'work', input })} />
        </div>
        : 'rows' in tool ? <GridCanvas tool={tool} state={state} onAction={onAction} readonly={readonly} />
        : tool.mode === 'mark' ? 'marks' in pose && <MarkCanvas tool={tool} pose={pose} onAction={onAction}
          readonly={readonly} paper={paper} pageRatio={pageRatio} />
        : tool.mode === 'links' || tool.mode === 'petals' ? <GardenCanvas tool={tool} pose={pose} pick={pick} select={select}
          onAction={onAction} readonly={readonly} paper={paper} pageRatio={pageRatio} onFocusStart={onFocusStart} />
        : tool.mode === 'array' ? array && <ArrayCanvas {...array} readonly={readonly} />
        : tool.mode === 'ride' ? 'cars' in pose && <RideCanvas tool={tool} pose={pose} onAction={onAction} readonly={readonly} />
        : <MathCanvas tool={tool} pose={pose} onAction={onAction} readonly={readonly} taking={taking} />}
      {!readonly && <div className="bk-cut-tools" data-count={3 + controls + Number(!!onHint)}>
        {mode === 'stair' && <button type="button" className="bk-cut-turn" onClick={() => onAction({ op: 'turn' })}>转一转</button>}
        {tool.mode === 'links' || tool.mode === 'petals' ? <GardenControls tool={tool} pose={pose} pick={pick} select={select} onAction={onAction} />
          : tool.mode === 'array' ? array && <ArrayControls {...array} />
          : tool.mode === 'ride' ? 'cars' in pose && <RideControls tool={tool} pose={pose} onAction={onAction} />
          : !isWork(tool) && !('rows' in tool) && tool.mode !== 'mark' && <MathControls tool={tool} pose={pose} onAction={onAction} taking={taking} setTake={setTake} />}
        <button type="button" className="bk-cut-undo" disabled={!state.history.length} onClick={() => onAction({ op: 'undo' })}>退一步</button>
        <button type="button" className="bk-cut-reset" disabled={atStart(tool, pose, state.seed?.values)} onClick={() => onAction({ op: 'reset' })}>重来</button>
        {onHint && <button type="button" className="bk-cut-hint" data-suggested={suggestion === 'hint' || undefined} onClick={onHint}>给点提示</button>}
        <button type="button" className="bk-cut-demo" data-suggested={suggestion === 'example' || undefined} onClick={onDemo}>看示范</button>
      </div>}
    </section>
  </div>;
}
