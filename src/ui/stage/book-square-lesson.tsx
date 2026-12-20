/**
 * 二上第 76 页三幅图在题干下原地放大。点括号后老师从摆法讲到得数，示范淡出才打开写字格。
 * 演示和填空分两次挂载，只通知课本切换，不把示范笔迹或数字交给孩子的写字格。
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import type { BookCutAction, BookGridTool, BookMathTool, BookPractice } from '../../schema/index.ts';
import type { BookGuideArea } from '../../chalk/kit/book-guide.ts';
import { SQUARES_PAGE, SQUARES_ZONE, SQUARES_CELLS, type SquareProgress } from '../../schema/book-squares.ts';
import { legacyGrid } from '../../schema/book-grid-legacy.ts';
import { GridGuide } from './book-grid-guide.tsx';
import { gridReview } from './book-grid-steps.ts';
import type { GridVoice } from './book-grid-voice.ts';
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
  onAction(action: BookCutAction): void;
  onProgress(progress: SquareProgress): void;
  onLeave(write: boolean): void;
}

export function SquareLesson({ tool, voice, onAction, onProgress, onLeave }: Props) {
  const [ready, setReady] = useState(false);
  const [index, setIndex] = useState(-1);
  const paused = useSyncExternalStore(voice.subscribe, voice.isPaused);
  const steps = useMemo(() => gridReview(tool), [tool]);
  const fading = index === steps.length;
  const current = steps[fading ? index - 1 : index];
  const step = current ? 'sum' : ready ? 'blank' : 'move';
  const phase = current?.progress.phase;
  const leave = useRef(onLeave);
  leave.current = onLeave;
  useEffect(() => {
    onAction({ op: 'open', mode: tool.mode, tool });
    // 再听一遍时从印刷原图开始。服务端对尚未移动过的原图忽略此动作。
    onAction({ op: 'reset' });
    return () => voice.stop();
  }, [tool, voice]);

  useLayoutEffect(() => { if (current) onProgress(current.progress); }, [current, onProgress]);
  // 每句等画面和声音都结束才换下一步。中途退出也要取消最后的自动开格。
  useEffect(() => {
    if (!current) return;
    if (fading) return voice.after(450, () => leave.current(true));
    let stopped = false, cancelHold: () => void;
    const hold = new Promise<void>(resolve => { cancelHold = voice.after(current.ms, resolve); });
    void Promise.all([voice.speak(current.speech), hold]).then(() => {
      if (!stopped) setIndex(i => i + 1);
    });
    return () => { stopped = true; cancelHold(); };
  }, [current, voice, fading]);

  const stop = (e: React.SyntheticEvent) => e.stopPropagation();
  return <section className="bk-square-lesson" aria-label={names[tool.mode] + '，跟老师做'} data-step={step}
    data-phase={phase} data-row={current?.progress.row} data-fading={fading} data-paused={paused}
    onPointerDownCapture={() => voice.unlock()} onTouchEndCapture={() => voice.unlock()}
    onPointerDown={stop} onPointerMove={stop} onPointerUp={stop} onPointerCancel={stop} onWheel={stop}>
    <button type="button" className="bk-square-exit" onClick={() => onLeave(false)} aria-label="回到原题">
      <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true"><path d="M5 5l12 12M5 17L17 5" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="2.4" /></svg>
    </button>
    <div className="bk-square-focus">
      <div className="bk-square-name">{names[tool.mode]}</div>
      <div className="bk-square-figure" data-mode={tool.mode} style={{ aspectRatio: tool.mode === 'rows' ? '8 / 4' : tool.mode === 'slide' ? '9 / 4' : '9 / 5' }}>
        <GridGuide tool={tool} onAction={onAction} onReady={() => setReady(true)} speak={key => voice.speak(key)}
          onProgress={onProgress} counted={current?.progress.row} paused={paused} />
      </div>
      <div className="bk-square-expression" aria-live="polite">
        {current ? <div className="bk-square-review">
          {phase === 'count' ? <span>{current.expression}</span> :
            <strong>{current.expression}{current.result !== undefined && <> <span>{current.result}</span></>}</strong>}
          {phase === 'fill' && <div className="bk-square-demo">
            <span>（</span><span className="bk-square-filled">{current.result}</span><span>）个</span>
          </div>}
        </div> :
          <button type="button" className="bk-square-blank" aria-label="点括号，听算式" disabled={!ready || paused}
            onClick={() => { voice.unlock(); setIndex(0); }}>
            {step === 'blank' && <span className="bk-square-point">点这里
              <svg width="35" height="24" viewBox="0 0 35 24" aria-hidden="true"><path d="M2 12H31M22 3L31 12L22 21" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="3.6" fill="none" /></svg>
            </span>}
            <span>（</span><span>）个</span>
          </button>}
      </div>
    </div>
  </section>;
}

/** 金色弧线逐空增加，题号一直可读。完成后仍在原位置，不挡下一题。 */
export function SquareMedal({ area, count, earned, total = 3 }: { area: BookGuideArea; count: number; earned: boolean; total?: number }) {
  const n = area.id.slice(-1);
  if (!count) return null;
  const x = area.box[0] + 14.5, y = area.top + area.sy * (area.box[1] + 11.5);
  return <svg className="bk-square-medal" role="img" data-zone={area.id} aria-label={'第 ' + n + ' 题' + (earned ? '已通关' : '已完成 ' + count + ' 空')}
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

/** 行首的字也可点。命中时走和原图、原空格相同的通道，接着第一处还没答对的空格。 */
export function squareEntrances(area: BookGuideArea) {
  const blank = area.regions.find(r => r.kind === 'write')!;
  const y = area.top + area.sy * (blank.box[1] + blank.box[3]) / 2;
  return { left: area.box[0] - 6, diagram: y - area.sy * 53, write: y };
}

export function SquareEntrances({ left, diagram, write }: ReturnType<typeof squareEntrances>) {
  return <div className="bk-square-entries" style={{ top: write, left }}>
    <span style={{ top: diagram - write }}>点图学</span>
    <span>自己写</span>
  </div>;
}
