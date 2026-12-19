/**
 * 数排、平移和切拼共题时，原题和孩子动手的图上下对照。进度从手里的图现算，
 * 退一步、看过示范回来或再进课，都不靠本机记一个步号。新图只在孩子点过一排后出现。
 */
import { useLayoutEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import type { BookCutAction, BookCutState, BookGridTool, BookMathTool, Box } from '../../schema/index.ts';
import { gridProgress } from '../../chalk/kit/book-grid-progress.ts';
import { gridChallenge } from '../../chalk/kit/book-cut.ts';
import { GridCanvas } from './book-cut.tsx';
import './book-grid-practice.css';

/** 只对同一道题中可直接比较的三图启用，单独的数排或切拼仍走普通面板。 */
export function gridSeriesKeys(tools: Record<string, BookMathTool> = {}) {
  const byQuestion = new Map<string, string[]>(), keys: string[] = [];
  for (const key of Object.keys(tools)) {
    const question = key.slice(0, key.lastIndexOf('/'));
    if (!byQuestion.has(question)) byQuestion.set(question, []);
    byQuestion.get(question)!.push(key);
  }
  for (const group of byQuestion.values()) {
    if (group.length !== 3) continue;
    group.sort((a, b) => Number(a.split('/').at(-1)) - Number(b.split('/').at(-1)));
    const [left, middle, right] = group.map(k => tools[k]);
    if (left.mode === 'rows' && middle.mode === 'slide' && right.mode === 'stair' && right.shape === 'square'
        && left.rows.length === 4 && middle.rows.length === 4 && middle.moving.length === 2
        && left.rows.every(([x, n], i) => x === left.rows[0][0] && n >= 2 && n === middle.rows[i][1])) keys.push(...group);
  }
  return keys;
}

const names = { rows: '左图', slide: '中图', stair: '右图' };
export function gridPrediction(mode: BookGridTool['mode'], cut?: BookCutState) {
  if (cut?.moves) return 'shift' in cut.pose && cut.pose.compare ? '接着看刚才的新图。' : '接着看你摆的' + names[mode] + '。';
  if (mode === 'slide') return '猜一猜，中图和左图的方格一样多吗？';
  if (mode === 'rows') return '先看左图。数一排，能知道一共有多少格吗？';
  return '看看右图，能把它拼成什么形状？';
}

type Help = {
  onHint?: () => void;
  onDemo?: () => void;
  suggestion?: 'hint' | 'example';
};
type Send = (a: BookCutAction) => void;
export function GridMore({ entry, onHint, onDemo, suggestion, onAction, state, children }: Help & {
  entry?: boolean; onAction?: Send; state?: BookCutState; children?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (!open) return;
    function away(e: Event) { if (!root.current?.contains(e.target as Node)) setOpen(false); }
    document.addEventListener('pointerdown', away, true);
    return () => document.removeEventListener('pointerdown', away, true);
  }, [open]);
  const recommended = suggestion === 'hint' ? onHint : suggestion === 'example' ? onDemo : undefined;
  return <div ref={root} className="bk-grid-more" onKeyDown={e => {
    if (e.key === 'Escape') { setOpen(false); root.current?.querySelector('button')?.focus(); }
  }}>
    {recommended && !open && <button type="button" data-suggested
      className={suggestion === 'hint' ? entry ? 'bk-hint' : 'bk-cut-hint' : entry ? 'bk-explain' : 'bk-cut-demo'}
      onClick={recommended}>{suggestion === 'hint' ? '看提示' : '看示范'}</button>}
    <button type="button" className="bk-grid-options" aria-label={entry && !recommended ? '帮帮我' : '更多操作'}
      aria-expanded={open} onClick={() => setOpen(!open)}>{entry && !recommended ? '帮帮我' : '•••'}</button>
    {open && <div className="bk-grid-pop" onClick={() => setOpen(false)}>
      {onAction && state?.history.length ? <button type="button" className="bk-cut-undo" onClick={() => onAction({ op: 'undo' })}>退一步</button> : null}
      {onHint && <button type="button" className={entry ? 'bk-hint' : 'bk-cut-hint'} onClick={onHint}>给点提示</button>}
      {onDemo && <button type="button" className={entry ? 'bk-explain' : 'bk-cut-demo'} onClick={onDemo}>看示范</button>}
      {children}
      {onAction && state?.moves ? <button type="button" className="bk-cut-reset" onClick={() => onAction({ op: 'reset' })}>重新摆</button> : null}
    </div>}
  </div>;
}

function taskFor({ pose }: BookCutState, progress: ReturnType<typeof gridProgress>) {
  if (progress?.mode === 'rows') {
    if (!progress.count) return '点亮一排，数数这一排有几格。';
    if (progress.count < progress.total) return '再点亮其他排。每排都一样长吗？';
    return '一共有几排？你会用哪句口诀来算？';
  }
  if (progress?.mode === 'slide' && 'shift' in pose) {
    if (pose.compare) {
      if (pose.pick === undefined) return '只挪位置，新图也能排成左图吗？点一排给我看。';
      return pose.pick === 2 ? '你指了第三排。它和第一排有什么不同？'
        : '把你指的这一排和第三排比一比，你发现了什么？';
    }
    if (!progress.aligned) return pose.shift ? '看看两边，橙色的两排还要往哪边挪？' : '拖一拖橙色的两排，把中图摆整齐。';
    if (pose.point === undefined) return '排齐了。点一排，看看这一排有几格。';
    return '刚才只挪了位置，方格总数变了吗？说说为什么。';
  }
  if (progress?.mode === 'stair' && 'turns' in pose) {
    if (progress.overlap) return '有些格子叠在一起了。试着把它们分开。';
    if (progress.square) return '拼成正方形了。和左图比，哪幅格子多？你是怎么算的？';
    return pose.turns ? '拖一拖橙色块，看看哪儿刚好放得下。' : '拖动橙色块，试试能不能拼成正方形。';
  }
  return '';
}

export function GridPractice({ tool, state, box, draw, readonly, onAction, onHint, onDemo, suggestion }: Help & {
  tool: BookGridTool; state: BookCutState; box: Box; draw: (ctx: CanvasRenderingContext2D) => void;
  readonly?: boolean; onAction: Send;
}) {
  const original = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const ctx = original.current?.getContext('2d');
    if (!ctx) return;
    ctx.save();
    ctx.setTransform(2, 0, 0, 2, -box[0] * 2, -box[1] * 2);
    draw(ctx);
    ctx.restore();
  }, [box, draw]);
  const { pose } = state;
  const slide = 'shift' in pose ? pose : undefined;
  const aligned = gridChallenge(tool, pose);
  const next = slide?.compare && aligned;
  const pointed = slide?.point !== undefined;
  const progress = gridProgress(tool, pose);
  const square = progress?.mode === 'stair' && progress.square;
  const explaining = !!aligned || square || (progress?.mode === 'rows' && progress.count === progress.total);
  const task = taskFor(state, progress);
  const stop = (e: PointerEvent) => e.stopPropagation();
  return <section className="bk-grid-lesson bk-cut-panel" data-mode={tool.mode} data-compare={!!next}
    onPointerDown={stop} onPointerMove={stop} onPointerUp={stop} onPointerCancel={stop} onWheel={e => e.stopPropagation()}>
    <canvas ref={original} className="bk-grid-source" width={Math.ceil(2 * (box[2] - box[0]))}
      height={Math.ceil(2 * (box[3] - box[1]))} aria-label="课本原题和你写的答案" />
    <div className="bk-grid-work">
      <div className="bk-grid-task" aria-live="polite">
        <small>{next ? '换一幅图' : names[tool.mode] + ' · ' + (explaining ? '讲讲理由' : '动手试试')}</small>
        <strong>{task}</strong>
      </div>
      <div className="bk-grid-area">
        {next ? <GridCanvas tool={next} state={{ ...state, pose: { rows: slide.pick === undefined ? [] : [slide.pick] } }}
          task={task} readonly={readonly} onAction={a => { if (a.op === 'row') onAction({ op: 'pick', row: a.row }); }} />
          : <GridCanvas tool={tool} state={state} pointing={!!aligned} task={task} readonly={readonly} onAction={onAction} />}
      </div>
      {!readonly && <div className="bk-cut-tools">
        <button type="button" className="bk-cut-close" onClick={() => onAction({ op: 'close' })}>{explaining && !aligned ? '回去填一填' : '回到课本'}</button>
        {tool.mode === 'stair' && !square && <button type="button" className="bk-cut-turn" onClick={() => onAction({ op: 'turn' })}>转一转</button>}
        {pointed && !next && <button type="button" className="bk-grid-compare" onClick={() => onAction({ op: 'compare' })}>说好了，换一幅图</button>}
        <GridMore onAction={onAction} state={state} onHint={next ? undefined : onHint}
          onDemo={next ? undefined : onDemo} suggestion={suggestion} />
      </div>}
    </div>
  </section>;
}
