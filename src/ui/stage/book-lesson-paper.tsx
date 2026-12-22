/**
 * 数学原书的独立作答。点题面选空，在固定位置放大手写，只有开放的蛋糕题需要另铺纸。
 * 有依赖的空连同算式一起交，其他答案可以分次交。圈画和分物不算答案。
 */
import { forwardRef, useLayoutEffect, useRef, useState } from 'react';
import type { SceneCell } from '../../chalk/index.ts';
import type { BookInk } from '../../schema/index.ts';
import { CAKE_QUESTION, decodeOral, encodeOral, lessonExtras, SQUARES_MARKS, SQUARES_ZONE, wholeGroup, type BlankSize } from '../../schema/book-squares.ts';
import type { useSquareGrade } from './book-square-grade.ts';
import { divisionPlan, questionName } from '../../schema/book-division.ts';
import { activityPlan, answerKind } from '../../schema/book-activity.ts';
import { ActivityPaper } from './book-activity-paper.tsx';
import { DivisionPaper } from './book-division-paper.tsx';
import { GridFigures, PageExercises } from './book-page-pad.tsx';
import { BlankTarget, BlankZoom } from './book-blank.tsx';
import { WRITE_INK } from './cell-pad.tsx';
import { PaperActions } from './book-paper-actions.tsx';
import { PaperReply, usePaperFeedback } from './book-paper-feedback.tsx';
import type { GridVoice } from './book-grid-voice.ts';
import { LotusLinks, PaperCrop, type PaperImage, ShareObjects } from './lesson-paper-tools.tsx';
import { drawPaperInk, usePaperPen } from './paper-pen.ts';
import './book-lesson-paper.css';

type Ink = BookInk['ink'];
interface Props extends PaperImage {
  voice?: GridVoice;
  zone: string; group: number; start: string; size: BlankSize; cells: SceneCell[];
  written?: BookInk['cells']; grade: ReturnType<typeof useSquareGrade>;
  onWrite(cell: string): void; save(id: string, ink: Ink): void;
  onSubmit(): void; onGuide(): void; onClose(): void; onNext?(): void;
}

const headings: Record<string, string[]> = {
  '39-1': ['把苹果平均分给两只小熊。', '把这些苹果每 2 个装一袋。'],
  '39-2': ['圈一圈，填一填。', '把圆片平均分成 3 份。'],
  '39-3': ['把牙刷装进盒子里。', '把牙刷平均装进盒子里。'],
  '74-1.1': ['你用的是哪句口诀？'],
  '74-1.2': ['2 个星期有多少天？', '3 个星期有多少天？'],
  '74-1.3': ['连一连。'],
  '74-2': ['翻到这两张卡片，你会说哪句口诀？'],
  '76-1.1': ['算一算。'],
  [SQUARES_ZONE]: ['每个图中有多少个小正方形？说一说你是怎样算的。'],
  '76-1.4': ['三个算式的得数相等，□ 里应填几？'],
  '76-1.5': ['找规律，填一填。'],
  '79-1.1': ['算一算，写在花瓣上。'],
  '79-1.2': ['看图列式计算。'],
  '79-1.3': ['先提出一个用乘法解决的问题，再写出算式。'],
  '79-1.4': ['填一填。'],
};
const arithmetic: Record<string, string[]> = {
  '74-1.1': ['7 × 4 =', '5 × 7 =', '7 × 6 =', '4 × 7 =', '7 × 5 =', '6 × 7 ='],
  '79-1.4': ['9 × _ = 63', '3 × _ = 21', '_ × 7 = 56', '_ × 6 = 36', '5 × _ = 40', '_ × 8 = 72'],
};

// 原始 PDF 中的题图，坐标为横纵方向各千分之一。
type Illustration = [string, number, number, number, number];
function picture(zone: string, group: number): Illustration | undefined {
  switch (zone) {
    case '39-1': if (group) return ['小熊和苹果', 292, 126, 730, 236]; break;
    case '39-2': if (!group) return ['草莓', 215, 404, 795, 495]; break;
    case '39-3': return ['牙刷', 158, 679, 759, 769];
    case '74-1.2': return ['月历', 148, 224, 381, 403];
    case '79-1.2': return group ? ['积木', 225, 495, 787, 588] : ['七巧板小鱼', 212, 371, 790, 453];
    case '79-1.3': return ['蛋糕', 154, 639, 907, 712];
    case '81-2': return ['方格', 170, 151, 405, 337];
    case '81-3.1': return ['圆片', 158, 480, 490, 585];
    case '82-1': return ['方格', 160, 59, 477, 219];
  }
}
function paths(strokes: Ink, width: number, color = WRITE_INK) {
  return strokes.map((stroke, i) => <path key={i} d={'M' + stroke.join('L') + (stroke.length === 1 ? 'l.1 0' : '')}
    fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round"/>);
}

// 按白纸实际宽高采笔，避免竖屏的算式发给老师时上下压扁。
// 转屏时保留旧笔迹的范围。所有点仍落在原书格的 0..1000 内。
function useWorkBox() {
  const ref = useRef<SVGSVGElement>(null);
  const [ratio, setRatio] = useState(2);
  useLayoutEffect(() => {
    const paper = ref.current;
    if (!paper) return;
    const fit = () => {
      if (paper.clientWidth && paper.clientHeight) setRatio(paper.clientWidth / paper.clientHeight);
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(paper);
    return () => observer.disconnect();
  }, []);
  const box = (ink: Ink) => {
    let half = Math.ceil(500 * Math.min(1, ratio)), bottom = Math.ceil(1000 * Math.min(1, 1 / ratio));
    for (const stroke of ink) for (const [x, y] of stroke) {
      half = Math.max(half, Math.abs(x - 500));
      bottom = Math.max(bottom, y);
    }
    return [500 - half, 0, 2 * half, bottom].join(' ');
  };
  return { ref, box };
}

export const LessonPaper = forwardRef<HTMLDivElement, Props>(function LessonPaper({
  zone, group, start, size, cells, grade, voice, written, crop, sy, onWrite, save, onSubmit, onGuide, onClose, onNext,
}, ref) {
  const plan = divisionPlan(zone);
  const activity = activityPlan(zone);
  const cake = zone === '79-1.3', card = zone === '74-2', links = zone === '74-1.3';
  const row = wholeGroup(zone), ids = cells.map(c => c.id);
  const grid = zone === SQUARES_ZONE, pageExercise = !grid && zone.startsWith('76-');
  const [, marks, layout] = lessonExtras(zone, group);
  const paper = useWorkBox();
  const [active, setActive] = useState(start);
  const [editing, setEditing] = useState(false);
  const { reply, pending, submit, dismiss, showMedal } = usePaperFeedback(voice, grade.medal);
  const [message, setMessage] = useState('');
  const [retry, setRetry] = useState<string[]>([]);
  const [changed, setChanged] = useState<BookInk['cells']>({});
  const oralId = cake ? CAKE_QUESTION : ids[0];
  const [oral, setOral] = useState(() => card || cake ? decodeOral(written?.[oralId]) : '');
  const allPassed = ids.every(id => grade.passed.includes(id));
  const readOnly = allPassed && !editing;
  const blocked = pending || readOnly;
  const edit = () => {
    dismiss();
    if (!readOnly) return;
    setEditing(true);
    if (row) setRetry(ids);
  };
  const select = (id: string) => { setActive(id); onWrite(id); };
  const commit = (id: string, strokes: Ink) => {
    dismiss();
    if (ids.includes(id) || id === CAKE_QUESTION) {
      grade.invalidate(row || cake ? ids : [id]);
      setRetry(old => cake ? [] : old.filter(c => c !== id));
    }
    setMessage('');
    save(id, strokes);
  };
  const storeMove = (id: string, strokes: Ink) => {
    if (pen.current || pending || (readOnly && !links)) return;
    if (ids.includes(id)) select(id);
    setChanged(old => ({ ...old, [id]: strokes }));
    commit(id, strokes);
  };
  // 口诀的键盘听写和手写得数是同一个答案，编码后的文字不能当笔迹画在数字上。
  const digitInk = card && decodeOral(written?.[oralId]) ? { ...written, [oralId]: [] } : written;
  // 只看当前卷真正能擦的区域。分物的摆法、听写编码和上组笔迹都不能唤出橡皮。
  const fig = activity && 'picture' in activity ? activity.picture : picture(zone, group);
  const targets = grid ? [...ids, ...SQUARES_MARKS] : fig ? [...ids, marks] : ids;
  const input = usePaperPen({
    written: links ? { ...digitInk, ...changed } : digitInk, pending, targets, readOnly,
    editOnDown: cake ? edit : undefined,
    replace: id => !cake && (grade.passed.includes(id) || retry.includes(id)),
    onActive(id) {
      if (ids.includes(id)) select(id);
      else if (grid) select(ids[SQUARES_MARKS.indexOf(id)]);
    },
    onFull() { setMessage('纸上写满了，可以用橡皮擦一擦。'); },
    onSave: commit,
  });
  const { down, move, end, ink, pen, pencil } = input;
  const at = (id: string) => changed[id] ?? ink[id] ?? digitInk?.[id] ?? [];
  const answer = (cell: string) => card && oral ? encodeOral(oral) : at(cell);
  const items = ids.filter(id => (row || !grade.passed.includes(id) && !retry.includes(id)) && answer(id).length)
    .map(cell => ({ cell, strokes: answer(cell) }));
  const ready = !allPassed && !!items.length && (!row || items.length === ids.length && retry.length < ids.length) &&
    (!(cake || oral) || !!oral.trim());
  const check = async () => {
    if (blocked || pen.current || !ready) return;
    pencil.write(); setMessage(''); onSubmit();
    const checking = links ? '我在看你连的线…' : cake ? '我在看你的问题和算式…' : oral ? '我在看你的口诀…'
      : row ? '我在看你写的算式…' : items.length > 1 ? '我在看这几处答案…' : '我在看你的答案…';
    const result = await submit(checking, () => grade.submitGroup(items, undefined, oral || undefined));
    if (!result?.verdict || result.verdict === 'unavailable' || result.verdict === 'pending') return;
    const missed = items.map(item => item.cell).filter(id => !result.passed.includes(id));
    const remaining = retry.filter(id => !result.passed.includes(id));
    const next = missed[0] ?? remaining[0] ?? ids.find(id => !result.passed.includes(id));
    if (!next) {
      setRetry([]); setEditing(false);
      return;
    }
    select(next);
    if (!missed.length) return;
    // 列式题只能判断整行，保留整行原笔。改任一空后，连同没改的空一起核对。
    setRetry(old => row ? missed : [...old, ...missed]);
  };

  const area = (id: string, label: string, kind: 'work' | 'marks', w: number, h: number) => {
    const free = kind === 'work';
    return <svg key={id} role="img" aria-label={label} data-cell={id}
      className={free ? 'bk-lesson-work' : 'bk-lesson-marks'}
      data-paper-ink={free ? '' : undefined} ref={free ? paper.ref : undefined}
      viewBox={free ? paper.box(at(id)) : `0 0 ${w} ${h}`} preserveAspectRatio="none"
      onPointerDown={e => down(e, id)} onPointerMove={move} onPointerUp={end}
      onPointerCancel={end} onLostPointerCapture={end}>
      {paths(at(id), free ? 4 : 5, free ? WRITE_INK : '#b74c1e')}
    </svg>;
  };
  const slot = (i: number) => {
    const kind = answerKind(zone, ids[i]);
    const shape: BlankSize = kind === 'fact' || kind === 'product' || kind === 'division' ? 'long' : size;
    return { cell: cells[i], label: '第 ' + (i + 1) + ' 空', size: shape, strokes: at(ids[i]) };
  };
  const field = (i: number) => <BlankTarget {...slot(i)} active={active === ids[i]} disabled={pending}
    checking={pending && items.some(item => item.cell === ids[i])}
    onPick={() => {
      if (pen.current) return;
      edit(); setMessage(''); select(ids[i]);
    }}/>;
  const image = { crop, sy };
  const illustration = () => {
    if (!fig) return null;
    const [label, l, t, r, b] = fig;
    const w = r - l, h = (b - t) * sy, ratio = w / h;
    const width = Math.round(Math.min(1000, 1000 * ratio)), height = Math.round(width / ratio);
    return <div className="bk-lesson-picture" style={{ aspectRatio: String(ratio), width: 'min(100%, var(--picture-size) * ' + ratio + ')' }}>
      <PaperCrop {...image} box={[l, t, r, b]} label={label} />
      {area(marks, '在' + label + '上做记号', 'marks', width, height)}
    </div>;
  };
  const flower = () => <div className="bk-lesson-flower">
    <PaperCrop {...image} box={[364, 150, 592, 311]} label="乘法花" />
    {ids.map((key, i) => {
      const angle = (i + .5) * Math.PI * 2 / 9;
      return <div key={key} style={{ left: 50 + 43 * Math.sin(angle) + '%', top: 50 - 43 * Math.cos(angle) + '%' }}>
        {field(i)}
      </div>;
    })}
  </div>;
  const say = (hint: string) => <input className="bk-lesson-oral" data-cell={oralId} aria-label={hint}
    hidden={card && !!at(ids[0]).length}
    disabled={pending} value={oral} maxLength={180} placeholder={hint} autoComplete="off" enterKeyHint="done"
    onFocus={() => { edit(); pencil.write(); select(ids[0]); }}
    onChange={e => {
      if (blocked || pen.current) return;
      const text = e.currentTarget.value.slice(0, 180);
      setOral(text); commit(oralId, encodeOral(text));
    }} onKeyDown={e => { e.stopPropagation(); if (e.key === 'Enter' && !e.nativeEvent.isComposing) e.currentTarget.blur(); }} />;
  const blank = (text: string) => <span data-copy="">{text}</span>;
  const gap = (i: number) => <span className="bk-lesson-gap">（{field(i)}）</span>;
  const statement = () => {
    switch (zone) {
      case '39-1': return group ? <>{blank('可以装')}{gap(0)}{blank('袋。')}</>
        : <>{blank('每只应分')}{gap(0)}{blank('个苹果。')}</>;
      case '39-2': return group ? <>{blank('9 里面有 3 个')}{gap(0)}{blank('。')}</>
        : <>{blank('24 里面有')}{gap(0)}{blank('个 4。')}</>;
      case '39-3': return group ? <>{blank('平均装在')}{gap(0)}{blank('个盒子里，每盒装')}{gap(1)}{blank('支。')}</>
        : <>{blank('每')}{gap(0)}{blank('支装一盒，可以装')}{gap(1)}{blank('盒。')}</>;
    }
  };
  const assignment = statement();
  const division = zone.startsWith('39-');
  const index = ids.length - 3;
  const share = zone === '39-1' && !group ? { item: 'apple', total: 6, parts: 2 } as const
    : zone === '39-2' && group === 1 ? { item: 'counter', total: 9, parts: 3 } as const : undefined;
  const gesture = { image, blocked, onSave: storeMove };
  const number = activity?.badge ?? plan?.badge ?? (card ? '★' : zone.split(/[.-]/).at(-1));
  const zoom = !links && !cake && !oral && !blocked;
  const stop = (e: React.SyntheticEvent) => e.stopPropagation();
  return <div className={'bk-page-pad bk-answer-paper bk-lesson-paper' + (grid ? ' bk-grid-paper' : '')} ref={ref}
    data-zoom={zoom} data-feedback={reply?.state}
    data-zone={zone} data-group={group} data-readonly={readOnly} data-erasing={pencil.erasing}
    onPointerDown={stop} onPointerUp={stop} onPointerMove={stop} onPointerCancel={stop} onWheel={stop}>
    <button type="button" className="bk-page-close bk-square-exit" aria-label="返回课本" disabled={pending}
      onClick={() => { if (!pen.current) onClose(); }}>返回</button>
    <div className="bk-lesson-question">
      <div className="bk-lesson-stem">
        <div className="bk-lesson-heading">
          <button type="button" className="bk-paper-number" aria-label={questionName(zone) + (showMedal ? '，已获得勋章' : '') + '，跟着老师学'} disabled={pending}
            data-medal={showMedal} onClick={() => { if (!pen.current) onGuide(); }}>{number}</button>
          {blank(activity?.heading ?? plan?.heading ?? headings[zone][group] ?? headings[zone][0])}
        </div>
        {grid && <GridFigures input={input} at={at} field={field}/>}
        {activity ? <ActivityPaper {...gesture} blocked={blocked || pencil.erasing} zone={zone} active={ids.indexOf(active)}
          plan={activity} field={field} illustration={illustration} at={at}/>
          : plan ? <DivisionPaper plan={plan} field={field} illustration={illustration}/> : illustration()}
        {share && <ShareObjects {...gesture} {...share} blocked={blocked || pencil.erasing} id={layout} marks={at(layout)} />}
        {links && <LotusLinks key={String(pencil.erasing)} {...gesture} blocked={pending} edit={edit} pencil={pencil} ids={ids} at={at} />}
        {card && <div className="bk-lesson-cards">{blank('4')}{blank('7')}</div>}
        {zone === '79-1.1' && flower()}
      </div>
      <div className="bk-lesson-answers">
        {pageExercise && <PageExercises zone={zone} group={group} ids={ids} field={field}/>}
        {assignment && <div className="bk-lesson-statement">{assignment}</div>}
        {row && !plan && <div className="bk-lesson-equation">
          {field(index)}{blank(division ? '÷' : '×')}{field(index + 1)}{blank('=')}{field(index + 2)}
        </div>}
        {arithmetic[zone] && <div className="bk-lesson-facts">{arithmetic[zone].map((expr, i) => {
          const [a, b] = expr.split('_');
          return <div key={expr}>{a && blank(a)}{field(i)}{b && blank(b)}</div>;
        })}</div>}
        {card && <div className="bk-lesson-card-answer">
          {!oral && <div className="bk-lesson-equation">{blank('4 × 7 =')}{field(0)}</div>}
          {say(oral ? '说出口诀' : '或用键盘听写说出口诀')}
        </div>}
        {cake && say('用键盘听写或写下你的问题')}
      </div>
    </div>
    <PaperReply reply={reply}/>
    {zoom && <BlankZoom {...slot(ids.indexOf(active))} input={input} pending={pending}/>}
    {cake && area(ids[0], '在白纸上写出算式', 'work', 1000, 500)}
    <div className="bk-page-note" role="status">{message}</div>
    {!pending && (!readOnly || !grade.medal && onNext) && <PaperActions ready={ready} pencil={pencil}
      onSubmit={allPassed ? undefined : check}
      onNext={allPassed && !grade.medal && onNext ? () => { if (!pen.current) onNext(); } : undefined}/>}
  </div>;
});

/** 给老师看的卷面保留原图、操作结果和笔迹，不含工具栏、讲解提示或输入法占位字。 */
export function lessonPaperShot(root: HTMLElement) {
  const canvas = document.createElement('canvas');
  const paper = (root.querySelector('.bk-blank-desk') ? root.querySelector('.bk-lesson-question')! : root).getBoundingClientRect();
  canvas.width = Math.max(1, Math.round(paper.width));
  canvas.height = Math.max(1, Math.round(paper.height));
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = 'white'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  for (const el of root.querySelectorAll('canvas,svg[data-cell]:not(.bk-blank-zoom),[data-copy],input,[data-tray],[data-piece]')) {
    const rect = el.getBoundingClientRect();
    const x = rect.left - paper.left, y = rect.top - paper.top, w = rect.width, h = rect.height;
    const style = getComputedStyle(el);
    if (style.visibility === 'hidden' || !w || !h) continue;
    if (el instanceof HTMLCanvasElement) {
      ctx.save();
      if (style.mixBlendMode === 'multiply') ctx.globalCompositeOperation = 'multiply';
      if (style.objectFit === 'contain') {
        const k = Math.min(w / el.width, h / el.height), dw = el.width * k, dh = el.height * k;
        ctx.drawImage(el, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
      } else if (el.width && el.height) ctx.drawImage(el, x, y, w, h);
      ctx.restore();
    } else if (el instanceof SVGSVGElement) {
      const field = el.classList.contains('bk-page-field');
      drawPaperInk(ctx, el, x, y, w, h, field);
      if (field) {
        ctx.fillStyle = '#78949c'; ctx.fillRect(x, y + h, w, 1.5);
      }
    } else if (el.hasAttribute('data-tray') || el.hasAttribute('data-piece')) {
      if (style.borderStyle === 'none') continue;
      ctx.fillStyle = style.backgroundColor; ctx.strokeStyle = style.borderColor;
      const radius = el.hasAttribute('data-tray') ? parseFloat(style.borderTopLeftRadius) : Math.min(w, h) / 2;
      ctx.beginPath(); ctx.roundRect(x, y, w, h, radius); ctx.fill(); ctx.stroke();
    } else {
      const text = el instanceof HTMLInputElement ? el.value : el.textContent;
      ctx.fillStyle = style.color;
      ctx.font = style.fontWeight + ' ' + style.fontSize + ' ' + style.fontFamily;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      if (text) ctx.fillText(text, x + w / 2, y + h / 2, w);
    }
  }
  return canvas;
}
