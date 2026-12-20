/**
 * 二上第 76 页三幅图在题干下原地放大。动作仍经课页记录，点括号只把刚才的摆法写成算式。
 * 动手与填空分两次挂载，讲解层既不持有答案也不能往写字格落笔。
 */
import { useEffect, useRef, useState } from 'react';
import type { BookCutAction, BookGridTool, BookMathTool, BookPractice } from '../../schema/index.ts';
import type { BookGuideArea } from '../../chalk/kit/book-guide.ts';
import { SQUARES_PAGE, SQUARES_ZONE, SQUARES_CELLS } from '../../schema/book-squares.ts';
import { legacyGrid } from '../../schema/book-grid-legacy.ts';
import { GridGuide } from './book-grid-guide.tsx';
import { GRID_EQUATIONS, type GridVoice } from './book-grid-voice.ts';
import './book-square-lesson.css';

const modes = ['rows', 'slide', 'stair'] as const;
const names = { rows: '左图', slide: '中图', stair: '右图' };
const equations = { rows: '8 + 8 + 8 + 8 = 8 × 4', slide: '4 个 8　8 × 4', stair: '5 个 5　5 × 5' };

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
  onLeave(write: boolean): void;
}

export function SquareLesson({ tool, voice, onAction, onLeave }: Props) {
  const [step, setStep] = useState<'move' | 'blank' | 'sum'>('move');
  const alive = useRef(true);
  const tapped = useRef(false);
  const leave = useRef(onLeave);
  leave.current = onLeave;
  useEffect(() => {
    alive.current = true;
    onAction({ op: 'open', mode: tool.mode, tool });
    // 再听一遍时从印刷原图开始。服务端对尚未移动过的原图忽略此动作。
    onAction({ op: 'reset' });
    return () => { alive.current = false; voice.stop(); };
  }, [tool, voice]);

  const showSum = async () => {
    if (step !== 'blank' || tapped.current) return;
    tapped.current = true;
    voice.unlock();
    setStep('sum');
    await Promise.all([voice.speak(GRID_EQUATIONS[tool.mode]), new Promise(resolve => setTimeout(resolve, 2500))]);
    if (!alive.current) return;
    await new Promise(resolve => setTimeout(resolve, 900));
    if (alive.current) leave.current(true);
  };
  const stop = (e: React.SyntheticEvent) => e.stopPropagation();
  return <section className="bk-square-lesson" aria-label={names[tool.mode] + '，跟老师做'} data-step={step}
    onPointerDownCapture={() => voice.unlock()} onTouchEndCapture={() => voice.unlock()}
    onPointerDown={stop} onPointerMove={stop} onPointerUp={stop} onPointerCancel={stop} onWheel={stop}>
    <button type="button" className="bk-square-exit" onClick={() => onLeave(false)} aria-label="回到原题">
      <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true"><path d="M5 5l12 12M5 17L17 5" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="2.4" /></svg>
    </button>
    <div className="bk-square-focus">
      <div className="bk-square-name">{names[tool.mode]}</div>
      <div className="bk-square-figure" style={{ aspectRatio: tool.mode === 'rows' ? '8 / 4' : tool.mode === 'slide' ? '9 / 4' : '9 / 5' }}>
        <GridGuide tool={tool} onAction={onAction} onReady={() => setStep('blank')} speak={key => voice.speak(key)} />
      </div>
      <div className="bk-square-expression" aria-live="polite">
        {step === 'sum' ? <strong>{equations[tool.mode]}</strong> :
          <button type="button" className="bk-square-blank" aria-label="点括号，听算式" disabled={step !== 'blank'} onClick={() => void showSum()}>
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
export function SquareMedal({ area, count, earned }: { area: BookGuideArea; count: number; earned: boolean }) {
  if (!count) return null;
  const x = area.box[0] + 14.5, y = area.top + area.sy * (area.box[1] + 11.5);
  return <svg className="bk-square-medal" role="img" aria-label={earned ? '第 3 题已通关' : '第 3 题已完成 ' + count + ' 空'}
    data-earned={earned} data-count={count} viewBox="0 0 60 72" style={{ left: x - 23, top: y - 23 }}>
    {earned && <path fill="#df7940" d="M15 44L9 69L20 64L25 71L30 51L36 71L41 64L52 69L45 44Z" />}
    <circle cx="30" cy="30" r="23" fill="#087fa9" stroke="#d6e5e7" strokeWidth="5" />
    {[0, 1, 2].slice(0, count).map(i => <circle key={i} cx="30" cy="30" r="23" transform={'rotate(' + (i * 120 - 87) + ' 30 30)'}
      fill="none" stroke="#f8b933" strokeWidth="6" strokeLinecap="round" strokeDasharray="42 105" />)}
    {earned && <><circle cx="30" cy="30" r="23" fill="#ffce52" stroke="#dd8b17" strokeWidth="3" />
      <circle cx="30" cy="30" r="18.5" fill="none" stroke="#fff0a7" strokeWidth="2" /></>}
    <text x="30" y="40" fontWeight="750" fontSize="29" textAnchor="middle" fill={earned ? '#784202' : 'white'}>3</text>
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
