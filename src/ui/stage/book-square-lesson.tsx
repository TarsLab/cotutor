/**
 * 二上第 76 页三图跟学。点括号后老师从摆法讲到得数，拼成的图和示范留在纸上供回看。
 * 演示和填空分两次挂载，只通知课本切换，不把示范笔迹或数字交给孩子的写字格。
 */
import { questionName } from '../../schema/book-division.ts';
import { bookPlan } from '../../schema/book-activity.ts';
import { useEffect, useLayoutEffect, useMemo, useState, useSyncExternalStore } from 'react';
import type { BookCutAction, BookGridTool, BookMathTool, BookPractice } from '../../schema/index.ts';
import type { BookGuideArea } from '../../chalk/kit/book-guide.ts';
import { PAGE_STARTS, questionAnchor, SQUARES_PAGE, SQUARES_ZONE, SQUARES_CELLS, type SquareProgress } from '../../schema/book-squares.ts';
import { legacyGrid } from '../../schema/book-grid-legacy.ts';
import { GridGuide, GridPicture } from './book-grid-guide.tsx';
import { gridReview } from './book-grid-steps.ts';
import type { GridVoice } from './book-grid-voice.ts';
import { GuideRoll } from './book-guide-roll.tsx';
import { TouchCue } from './book-touch-cue.tsx';
import './book-page-guide.css';
import './book-paper.css';
import './book-square-lesson.css';

const modes = ['rows', 'slide', 'stair'] as const;
const names = { rows: '左图', slide: '中图', stair: '右图' };

/** 同样会切拼的其他课本仍按各自讲稿走。按实际作答区绑定，缺一幅图或换了题形就不开。 */
export function squareLesson(areas?: BookGuideArea[], tools?: Record<string, BookMathTool>) {
  const area = areas?.find(a => a.page === SQUARES_PAGE && a.id === SQUARES_ZONE);
  if (!area || !tools) return;
  const regions = area.regions.filter(r => r.kind === 'write' && r.cell === 'blank').sort((a, b) => a.box[0] - b.box[0]);
  const keys = Object.keys(tools).filter(k => k.startsWith(area.page + '.' + area.id + '/'))
    .sort((a, b) => Number(a.split('/').at(-1)) - Number(b.split('/').at(-1)));
  if (keys.length !== 3 || regions.length !== 3 || modes.some((mode, i) => {
    const tool = tools[keys[i]], ref = legacyGrid(mode);
    return regions[i].id !== SQUARES_CELLS[i] || tool.mode !== mode || !('rows' in tool) ||
      JSON.stringify(tool.rows) !== JSON.stringify(ref.rows) ||
      (tool.mode === 'slide' && tool.moving.join() !== '1,2') ||
      (tool.mode === 'stair' && ref.mode === 'stair' &&
        (tool.shape !== ref.shape || tool.cells.join() !== ref.cells.join() || tool.line.join() !== ref.line.join()));
  })) return;
  return { area, keys, cells: regions.map(r => area.page + '.' + r.id) };
}

export function squareIndex(q: BookPractice | undefined, lesson: ReturnType<typeof squareLesson>) {
  return q && lesson ? lesson.keys.indexOf(q.page + '.' + q.zone + '/' + q.start) : -1;
}

interface Props {
  tool: BookGridTool; voice: GridVoice;
  index: number; tools: BookGridTool[]; writeLabel?: string;
  onNext(index: number): void;
  onReview(index?: number): void;
  onAction(action: BookCutAction): void;
  onProgress(progress: SquareProgress): void;
  onLeave(write: boolean): void;
}

function Formula({ frame }: { frame: ReturnType<typeof gridReview>[number] }) {
  return <div className="bk-square-review" data-phase={frame.progress.phase}>
    {frame.progress.phase === 'count' ? <span>{frame.expression}</span> :
      <strong>{frame.expression}{frame.result !== undefined && <> <span>{frame.result}</span></>}</strong>}
    {frame.progress.phase === 'fill' && <div className="bk-square-demo">
      <span>（</span><span className="bk-square-filled">{frame.result}</span><span>）个</span>
    </div>}
  </div>;
}

function Figure({ tool, live, children }: {
  tool: BookGridTool; live?: React.ReactNode; children: React.ReactNode;
}) {
  return <div className="bk-square-focus">
    <div className="bk-square-name">{names[tool.mode]}</div>
    <div className="bk-square-figure" data-mode={tool.mode} style={{ aspectRatio: (tool.mode === 'rows' ? 8 : 9) + ' / ' + tool.rows.length }}>
      {live ?? <GridPicture tool={tool}/>}
    </div>
    <div className="bk-square-expression" aria-live={live ? 'polite' : undefined}>{children}</div>
  </div>;
}

export function SquareLesson({ tool, voice, index, tools, writeLabel, onNext, onReview, onAction, onProgress, onLeave }: Props) {
  // 从答卷求助时可能直接进中图或右图，前面没有亲手做过的图不凭空出现。
  const [first] = useState(index);
  const past = tools.slice(first, index).map((item, i) => ({
    start: first + i, content: <Figure tool={item}><Formula frame={gridReview(item).at(-1)!}/></Figure>,
  }));
  const paused = useSyncExternalStore(voice.subscribe, voice.isPaused);
  const steps = useMemo(() => gridReview(tool), [tool]);
  // -1 指拼好后等待点括号。翻到下一幅时只换教具，保留滚动位置和本次跟学的起点。
  const [review, setReview] = useState<{ index: number; at: number }>();
  const at = review?.index === index ? review.at : undefined;
  const finished = at === steps.length;
  const current = at === undefined ? undefined : steps[Math.min(at, steps.length - 1)];
  const step = current ? 'sum' : at === -1 ? 'blank' : 'move';
  useEffect(() => {
    voice.prepare(SQUARES_ZONE, PAGE_STARTS[SQUARES_ZONE][index]);
    onAction({ op: 'open', mode: tool.mode, tool });
    // 再听一遍时从印刷原图开始。服务端对尚未移动过的原图忽略此动作。
    onAction({ op: 'reset' });
    return () => voice.stop();
  }, [tool, voice, index]);

  useLayoutEffect(() => { if (current) onProgress(current.progress); }, [current, onProgress]);
  useEffect(() => {
    if (!current || at === undefined || finished) return;
    let stopped = false, cancelHold: () => void;
    const hold = new Promise<void>(resolve => { cancelHold = voice.after(current.ms, resolve); });
    void Promise.all([voice.speak(current.speech), hold]).then(() => {
      if (!stopped) setReview({ index, at: at + 1 });
    });
    return () => { stopped = true; cancelHold(); };
  }, [current, voice, finished, index, at]);

  const stop = (e: React.SyntheticEvent) => e.stopPropagation();
  return <section className="bk-square-lesson bk-page-guide bk-answer-paper" aria-label={names[tool.mode] + '，跟老师做'} data-step={step}
    data-phase={current?.progress.phase} data-row={current?.progress.row} data-paused={paused} data-ready={finished}
    onPointerDownCapture={() => voice.unlock()} onTouchEndCapture={() => voice.unlock()}
    onPointerDown={stop} onPointerMove={stop} onPointerUp={stop} onPointerCancel={stop} onWheel={stop}>
    <button type="button" className="bk-square-exit bk-page-close" onClick={() => onLeave(false)} aria-label="回到原题">收起</button>
    <GuideRoll voice={voice} current={index} past={past} onReview={onReview} ready={finished}
      onNext={index + 1 < tools.length ? () => onNext(index + 1) : undefined}>
      <Figure key={index} tool={tool} live={<GridGuide tool={tool} onAction={onAction}
        onReady={() => setReview({ index, at: -1 })} speak={key => voice.speak(key)}
        onProgress={onProgress} counted={current?.progress.row} paused={paused} />}>
        {current ? <Formula frame={current}/> :
          <button type="button" className="bk-square-blank" aria-label="点括号，听算式" disabled={at !== -1 || paused}
            onClick={() => { voice.unlock(); setReview({ index, at: 0 }); }}>
            {step === 'blank' && !paused && <svg className="bk-square-point" viewBox="0 0 64 64" aria-hidden="true">
              <TouchCue gesture="tap" from={[32, 32]} />
            </svg>}
            <span>（</span><span>）个</span>
          </button>}
      </Figure>
    </GuideRoll>
    <footer className="bk-paper-actions">
      {(finished || index > first) && <button type="button" className="bk-page-submit bk-lesson-write" disabled={paused}
        onClick={() => { if (!voice.isPaused()) onLeave(true); }}>{writeLabel ?? '我来写'}</button>}
    </footer>
  </section>;
}

/** 金色弧线逐空增加，题号一直可读。完成后仍在原位置，不挡下一题。 */
export function SquareMedal({ area, count, earned, total = 3 }: { area: BookGuideArea; count: number; earned: boolean; total?: number }) {
  const plan = bookPlan(area.id);
  const n = plan && 'badge' in plan ? plan.badge : area.id === '74-2' ? '★' : area.id.slice(-1);
  if (!count) return null;
  const [x, top] = questionAnchor(area.id, area.box), y = area.top + area.sy * top;
  return <svg className="bk-square-medal" role="img" data-zone={area.id} aria-label={questionName(area.id) + (earned ? '已通关' : '已完成 ' + count + ' 空')}
    data-earned={earned} data-count={count} viewBox="0 0 60 72" style={{ left: x - 23, top: y - 23 }}>
    {earned && <path fill="#df7940" d="M15 44L9 69L20 64L25 71L30 51L36 71L41 64L52 69L45 44Z" />}
    <circle cx="30" cy="30" r="23" fill="#087fa9" stroke="#d6e5e7" strokeWidth="5" />
    {Array.from({ length: count }, (_, i) => <circle key={i} cx="30" cy="30" r="23" transform={'rotate(' + (i * 360 / total - 87) + ' 30 30)'}
      fill="none" stroke="#f8b933" strokeWidth="6" strokeLinecap="round" strokeDasharray={(144.5 / total - 6) + ' 145'} />)}
    {earned && <><circle cx="30" cy="30" r="23" fill="#ffce52" stroke="#dd8b17" strokeWidth="3" />
      <circle cx="30" cy="30" r="18.5" fill="none" stroke="#fff0a7" strokeWidth="2" /></>}
    <text x="30" y="40" fontWeight="750" fontSize="29" textAnchor="middle" fill={earned ? '#784202' : 'white'}>{n}</text>
  </svg>;
}
