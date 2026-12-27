/**
 * 孩子当前小问里的尝试。摆法随小问保留到收起，换到示范再回来仍用自己的摆法。
 * 这里只接收题面条件。没有自动分组、示范答案或写入答卷的路径。
 */
import type { ExplorePart, ExploreTool } from '../../schema/book-explore-source.ts';
import type { Column } from '../../schema/book-explore-abacus.ts';
import { clockFacts, type Hand } from '../../schema/book-explore-clock.ts';
import { ClockPlay, Dial } from './book-explore-clock.tsx';
import { RankPlay } from './book-explore-rank.tsx';
import { AxisPlay } from './book-explore-axis.tsx';
import { AbacusPlay } from './book-explore-abacus.tsx';
import { countingStart } from '../../schema/book-explore-place.ts';
import { CounterTry } from './book-explore-place.tsx';
import type { Scratch } from './book-explore-scratch.tsx';
import { Piece } from './book-explore-picture.tsx';
import { steps } from './book-explore-shapes.ts';
import './book-explore-material.css';

export interface TryDraft {
  scratch?: Scratch;
  resume?: number;
  moves?: number[];
  cards?: number[];
  pin?: number;
  rods?: number[];
  clock?: { hand: Hand; time: number };
  abacus?: { cols: Column[]; offset: number; focus: number };
}

export interface TryProps {
  draft: TryDraft; change(next: TryDraft): void; paused: boolean;
}

function Pieces({ count, item }: { count: number; item: Extract<ExploreTool, { kind: 'divide' }>['item'] }) {
  return <>{steps(count).map(i => <svg key={i} viewBox="-28 -28 56 56" aria-hidden="true"><Piece item={item}/></svg>)}</>;
}

// 同一套教具在独立操作和示范后都能玩。读题时没有示范文字，复位只回到初始条件。
export type PlayMode = { title: string; demo: string[]; trial?: never }
  | { title?: never; demo?: never; trial: TryProps };

// 圈组只接收总量。无论是每组几个，还是自选一种分法，画面不能替孩子圈定一组的大小。
function Pack({ item, total, draft, change, paused }: TryProps & Pick<Extract<ExploreTool, { kind: 'divide' }>, 'item' | 'total'>) {
  const groups = draft.moves ?? [];
  const remaining = total - groups.reduce((a, b) => a + b, 0);
  return <div className="bk-try-divide" data-kind="pack" aria-label="自己圈一圈">
    <div className="bk-try-instruction">
      <span>{remaining ? '从左往右数，点到哪儿就圈成一组。' : '分好了，说说你是怎样分的。'}</span>
      <button type="button" disabled={paused || !groups.length} onClick={() => change({ moves: groups.slice(0, -1) })}>撤回一组</button>
    </div>
    <div className="bk-try-loose">
      {steps(remaining).map(i => <button type="button" key={i} disabled={paused} aria-label={'圈前' + (i + 1) + '个'}
        onClick={() => change({ moves: [...groups, i + 1] })}><Pieces count={1} item={item}/></button>)}
    </div>
    <div className="bk-try-sets" aria-live="polite">
      {groups.map((n, i) => <span key={i} data-size={n} role="img" aria-label={'第' + (i + 1) + '组有' + n + '个'}>
        <Pieces count={n} item={item}/>
      </span>)}
    </div>
  </div>;
}

// 平均分只画题里给定的几份，允许孩子暂时分得不一样多、有剩余，按动手顺序撤回。
function Deal({ item, total, by, draft, change, paused }: TryProps & Pick<Extract<ExploreTool, { kind: 'divide' }>, 'item' | 'total' | 'by'>) {
  const moves = draft.moves ?? [];
  return <div className="bk-try-divide" data-kind="deal" aria-label="自己分一分">
    <div className="bk-try-instruction">
      <span>{moves.length < total ? '点下面的框，每次放一个。' : '各份一样多吗？'}</span>
      <button type="button" disabled={paused || !moves.length} onClick={() => change({ moves: moves.slice(0, -1) })}>撤回一个</button>
    </div>
    <div className="bk-try-loose"><Pieces item={item} count={total - moves.length}/></div>
    <div className="bk-try-sets">
      {steps(by).map(i => {
        const n = moves.filter(m => m === i).length;
        return <button type="button" key={i} data-size={n} disabled={paused || moves.length === total}
          aria-label={'第' + (i + 1) + '份，已有' + n + '个'} onClick={() => change({ moves: [...moves, i] })}>
          <span>第{i + 1}份</span><span><Pieces count={n} item={item}/></span>
        </button>;
      })}
    </div>
  </div>;
}

export function TryMaterial({ part, ...props }: TryProps & { part: ExplorePart }) {
  const { tool } = part;
  if (tool.kind === 'clock') {
    if (tool.mode === 'parts' || tool.mode === 'ticks') return part.crop ? null :
      <svg className="bk-try-dial" viewBox="54 0 336 340" role="img" aria-label="钟面">
        <Dial seconds={clockFacts(tool).start} showSeconds={tool.mode === 'parts'}/>
      </svg>;
    // 有原图的填空题只给原图。经过时间题的起点可能要自己推，先让孩子拨。
    if (tool.mode === 'read' && part.crop && part.slots.length) return null;
    return <ClockPlay tool={tool} trial={props} paused={props.paused} blank={!!part.crop || tool.mode === 'span'}/>;
  }
  if (tool.kind === 'abacus') {
    if (tool.mode === 'read' && part.crop) return null;
    return <AbacusPlay tool={tool} trial={props} paused={props.paused}/>;
  }
  if (tool.kind === 'rank' && tool.mode !== 'compare')
    return <RankPlay tool={tool} trial={props} paused={props.paused}/>;
  // 数轴和跳格题保留原图。指明上珠或下珠的题用算盘，十进位计数器不区分两类珠子。
  if (tool.kind === 'place' && tool.mode === 'count' && !part.crop) {
    const start = countingStart(tool, part.prompt, part.lines);
    if (part.prompt.includes('算盘') && /[上下]珠/.test(part.prompt))
      return <AbacusPlay tool={{ kind: 'abacus', mode: 'read', amount: start, offset: 0 }} trial={props} paused={props.paused}/>;
    return <CounterTry tool={tool} start={start} {...props}/>;
  }
  if (tool.kind === 'place' && (tool.mode === 'exchange' || tool.mode === 'build'))
    return <CounterTry tool={tool} {...props}/>;
  if (tool.kind === 'axis' && !part.crop)
    return <AxisPlay tool={tool} trial={props} paused={props.paused}/>;
  if (tool.kind === 'divide') {
    if (tool.mode === 'pack') return <Pack {...props} total={tool.total} item={tool.item}/>;
    if (tool.mode === 'deal') return <Deal {...props} total={tool.total} item={tool.item} by={tool.by}/>;
  }
  return null;
}
