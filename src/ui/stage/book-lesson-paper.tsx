/**
 * 数学原书一道题共用一张可滚动的答卷。选格才浮起白板，应用题另铺全宽答卷。
 * 交卷和老师看到的题面都取自这份排版。圈画和分物不算答案。
 */
import { illustrationInk } from '../../schema/book-illustration.ts';
import { forwardRef, useLayoutEffect, useRef, useState } from 'react';
import { lessonHeading } from './book-lesson-heading.ts';
import { afterHandIn, collectAnswers } from './book-paper-batch.ts';
import type { SceneCell } from '../../chalk/index.ts';
import type { BookInk } from '../../schema/index.ts';
import { dependsOnRow } from '../../schema/book-row-check.ts';
import { decodeOral, encodeOral, lessonExtras, type BlankSize } from '../../schema/book-squares.ts';
import type { Grade } from './book-square-grade.ts';
import { usePaperModule } from './book-lesson-modules.ts';
import { questionName } from '../../schema/book-division.ts';
import { bookPlan, answerKind } from '../../schema/book-activity.ts';
import { BlankTarget, BlankZoom } from './book-blank.tsx';
import { capturePaper } from './book-hand-in.ts';
import { PaperActions } from './book-paper-actions.tsx';
import { type PaperPlace, usePaperDesk } from './book-paper-desk.ts';
import { PaperReply, usePaperFeedback } from './book-paper-feedback.tsx';
import type { GridVoice } from './book-grid-voice.ts';
import { PaperCrop, type PaperImage } from './lesson-paper-tools.tsx';
import { usePaperPen, WRITE_INK } from './paper-pen.ts';
import './book-lesson-paper.css';

type Ink = BookInk['ink'];
interface Props extends PaperImage {
  unit?: typeof import('./book-unit-paper.tsx');
  explore?: typeof import('./book-explore-paper.tsx');
  voice?: GridVoice;
  zone: string; start: string; sizes?: BlankSize[]; browse: boolean; groups: string[][];
  written?: BookInk['cells']; grade: Grade;
  cells: Map<string, SceneCell>;
  onWrite(cell: string): void; save(id: string, ink: Ink): void;
  place?: PaperPlace;
  onSubmit(): void; onGuide(place: PaperPlace): void; onClose(): void;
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
  unit, explore, zone, groups, start, sizes, browse, place, cells, grade, voice, written, crop, sy, onWrite, save, onSubmit, onGuide, onClose,
}, ref) {
  const [retry, setRetry] = useState(place?.retry ?? []);
  const { reply, pending, submit, dismiss, remind, showMedal } = usePaperFeedback(voice, grade.medal);
  const spec = bookPlan(zone);
  const layout = unit?.unitPaper(zone, groups);
  const { choice, operation, fingers, pose, matching, cake, links, card, grid, sheet, task } = layout ?? {};
  const linkIds = matching ? groups.map(row => row[1]) : [];
  const math = spec?.layout === 'mathLesson' ? spec : undefined;
  const mathPaper = usePaperModule(math);
  const rowFields = math ? mathPaper?.paperFields(math, groups) : undefined;
  const actions = rowFields?.actions ?? new Set<string>();
  const markCell = (id: string) => actions.has(id) || linkIds.includes(id) || layout?.isMark(id);
  const ids = groups.flat();
  const paper = useWorkBox();
  const [active, setActive] = useState(start);
  const groupOf = (id: string) => groups.findIndex(row => row.includes(id));
  const group = groupOf(active);
  const [correction, setCorrection] = useState(place?.correction);
  const [editing, setEditing] = useState(place?.editing ?? false);
  const [message, setMessage] = useState('');
  const oralId = cake ? illustrationInk(zone).question : ids[0];
  const [oral, setOral] = useState(() => card || cake ? decodeOral(written?.[oralId]) : '');
  const canZoom = !links && !cake && !sheet && !operation && !choice;
  const initial = place ? place.zoom : browse || grade.medal || !canZoom || markCell(start) || (card && oral) ? undefined : fingers ? ids[1]
    : pose && decodeOral(written?.[start]) ? groups[groupOf(start)][1] : start;
  const desk = usePaperDesk(initial, () => !!pen.current, dismiss, place?.top);
  // 铅笔打开附卷。首行上方留出第（4）问题干和大表末行，接着写时也让待写算式靠近卷首。
  useLayoutEffect(() => {
    const view = desk.question.current;
    if (!view || !browse || place || (spec?.layout !== 'connections' && spec?.layout !== 'explore')) return;
    const row = view.querySelector('[data-group="' + group + '"]');
    if (row) view.scrollTop += row.getBoundingClientRect().top - view.getBoundingClientRect().top - view.clientHeight / 4;
    desk.reveal(start);
  }, []);
  // 等讲评占好卷尾再定位，否则收起白板、出现讲评时会把订正格挤到屏外。
  useLayoutEffect(() => {
    if (correction && !desk.zoom) desk.reveal(correction);
  }, [correction, reply?.state, desk.zoom]);
  const readOnly = grade.medal && !editing && !desk.zoom;
  const blocked = pending || readOnly;
  const edit = () => {
    dismiss();
    setCorrection(undefined);
    if (readOnly) setEditing(true);
  };
  const select = (id: string) => { setActive(id); onWrite(id); };
  const pick = (id: string) => {
    if (pen.current || pending) return;
    edit(); setMessage(''); select(id);
    if (desk.zoom === id) desk.reveal(id);
    else desk.open(id);
  };
  const commit = (id: string, strokes: Ink) => {
    dismiss();
    setCorrection(undefined);
    if (ids.includes(id) || cake && id === oralId) {
      const changed = cake ? ids : dependsOnRow(zone, id) ? groups[groupOf(id)] : [id];
      grade.invalidate(changed);
      setRetry(old => old.filter(c => !changed.includes(c)));
    }
    setMessage('');
    save(id, strokes);
  };
  const storeMove = (id: string, strokes: Ink) => {
    if (pen.current || pending || (readOnly && !links && !matching)) return;
    if (ids.includes(id)) select(id);
    input.save(id, strokes);
  };
  const digitInk = card && decodeOral(written?.[oralId]) ? { ...written, [oralId]: [] } : written;
  const figure = (index: number) => spec?.layout === 'explore'
    ? spec.parts.filter(p => p.slots.length)[index]?.crop : layout?.figure(index);
  // 收起时只有能直接擦写的纸面和题图参与判断。口述编码、手势和分物都不是笔迹。
  const marks = grid ? illustrationInk(zone).marks : groups.flatMap((_, g) =>
    rowFields?.draft(g) || layout?.circles || figure(g) && (!layout?.onFirst || !g) ? [lessonExtras(zone, g)[1]] : []);
  const writable = !canZoom || desk.zoom ? ids.filter(id =>
    !actions.has(id) && (!fingers || id !== ids[0]) && (!pose || !decodeOral(written?.[id]))) : linkIds;
  const input = usePaperPen({
    written: digitInk, pending, targets: [...marks, ...writable], readOnly,
    editOnDown: cake || sheet ? edit : undefined,
    replace: id => sheet ? id === correction : !cake && (grade.passed.includes(id) || retry.includes(id)),
    onActive(id) {
      if (ids.includes(id)) select(id);
      else if (grid) select(ids[marks.indexOf(id)]);
      else if (!desk.zoom && marks.includes(id)) select(groups.find((_, g) => lessonExtras(zone, g)[1] === id)![0]);
    },
    onFull() { setMessage('纸上写满了，可以用橡皮擦一擦。'); },
    onSave: commit,
  });
  const { down, move, end, ink, pen, pencil } = input;
  const at = (id: string) => ink[id] ?? digitInk?.[id] ?? [];
  const change = (id: string, strokes: Ink) => {
    if (pen.current || pending) return;
    edit();
    input.save(id, strokes);
    const row = groups[groupOf(id)];
    select(strokes.length && row.length > 1 ? row[1] : row[0]);
  };
  const answer = (cell: string) => {
    const strokes = at(cell);
    // 标点等中间状态照常保存、回显，整题交卷只送已经画完的格。
    if (rowFields?.checks.get(cell)?.(strokes) === false) return [];
    if (card) return oral ? encodeOral(oral.trim()) : strokes;
    const text = pose && decodeOral(strokes);
    return text && !text.trim() ? [] : strokes;
  };
  const { items, missing, waiting, nearby } = collectAnswers(zone, groups, grade.passed, retry, answer);
  if (cake && !oral.trim()) missing.unshift(oralId);
  const ready = !!(items.length || waiting || (cake && oral.trim() && !grade.medal && !retry.length));
  const first = missing[0];
  const resume = () => {
    if (!first || pen.current || pending) return;
    dismiss();
    if (cake && first === oralId) {
      desk.question.current?.querySelector<HTMLInputElement>('.bk-lesson-oral')?.focus();
    } else if (!canZoom || markCell(first) || (fingers && first === ids[0])) {
      select(first);
      setCorrection(first);
    } else pick(first);
  };
  const send = async (root: HTMLElement) => {
    if (pending || pen.current || !ready) return;
    if (!items.length || (cake && !oral.trim())) {
      remind(waiting ?? (oral.trim() ? '还要写出解答这个问题的算式。' : '还要写下你提出的问题。'));
      return;
    }
    onSubmit();
    const checking = layout?.checking(oral) ?? '我在看你的答案…';
    const fields = ids.filter(id => actions.has(id) || !markCell(id));
    const result = await submit(checking, () => grade.submitGroup(items, operation || choice ? undefined : capturePaper(root, fields), undefined, oral || undefined));
    if (!result?.verdict || ['unavailable', 'pending'].includes(result.verdict)) return;
    const review = afterHandIn(items, result.passed, retry, result.corrections);
    setRetry(review.retry);
    // 分类名称没写全时还不能核对张数，先回到缺的名称。
    const headers = layout?.headers ?? [];
    const missingLabel = result.verdict === 'answer' ? headers.find(id => missing.includes(id)) : undefined;
    const next = missingLabel ?? review.next ?? (spec?.layout === 'connections' ? first : nearby) ?? first ?? review.retry[0];
    setCorrection(next);
    if (next && ids.includes(next)) select(next);
    if (result.medal) setEditing(false);
  };
  const check = (root: HTMLElement) => {
    if (pending || pen.current || !ready) return;
    pencil.write(); setMessage(''); desk.close();
    if (missing.length) remind(layout?.incomplete(missing.length) ?? ('还有 ' + missing.length + ' 处没写，可以先交。'), true);
    else void send(root);
  };
  const area = (id: string, label: string, kind: 'work' | 'marks', w: number, h: number, touch = false) => {
    const free = kind === 'work';
    return <svg key={id} role="img" aria-label={label} data-cell={id}
      className={free ? 'bk-lesson-work' : 'bk-lesson-marks'}
      data-paper-ink={free ? '' : undefined} ref={free ? paper.ref : undefined}
      viewBox={free ? paper.box(at(id)) : `0 0 ${w} ${h}`} preserveAspectRatio="none"
      onPointerDown={e => {
        if (!free && !touch && !layout?.circles && e.pointerType === 'touch' && !pencil.erasing) return;
        down(e, id);
      }} onPointerMove={move} onPointerUp={end}
      onPointerCancel={end} onLostPointerCapture={end}>
      {paths(at(id), free ? 4 : 5, free ? WRITE_INK : '#b74c1e')}
    </svg>;
  };
  const slot = (g: number, i: number) => {
    const cell = cells.get(groups[g][i])!;
    const kind = answerKind(zone, cell.id);
    const digit = rowFields?.digit(g, i);
    const size: BlankSize = digit ? 'square' : ['fact', 'product', 'division', 'equation', 'question'].includes(kind) ? 'long' : sizes?.[g] ?? 'wide';
    return { cell, label: '第 ' + (ids.indexOf(cell.id) + 1) + ' 空', size, strokes: at(cell.id), question: kind === 'question' };
  };
  const fieldAt = (g: number, i: number) => {
    const id = groups[g][i];
    return <BlankTarget {...slot(g, i)} active={(desk.zoom ?? correction) === id} disabled={pending}
      checking={pending && items.some(item => item.cell === id)} onPick={() => pick(id)}/>;
  };
  const image = { crop, sy };
  const illustration = (group: number) => {
    const fig = figure(group);
    if (!fig) return null;
    const [label, l, t, r, b] = fig;
    const w = r - l, h = (b - t) * sy, ratio = w / h;
    const width = Math.round(Math.min(1000, 1000 * ratio)), height = Math.round(width / ratio);
    return <div className="bk-lesson-picture" style={{ aspectRatio: String(ratio), width: 'min(100%, var(--picture-size) * ' + ratio + ')' }}>
      <PaperCrop {...image} box={[l, t, r, b]} label={label} />
      {area(lessonExtras(zone, group)[1], '在' + label + '上做记号', 'marks', width, height)}
    </div>;
  };
  const say = (hint: string) => <input className="bk-lesson-oral" data-cell={oralId} aria-label={hint}
    hidden={!!card && !!at(ids[0]).length}
    disabled={pending} value={oral} maxLength={180} placeholder={hint} autoComplete="off" enterKeyHint="done"
    onFocus={() => { edit(); pencil.write(); select(ids[0]); }}
    onChange={e => {
      if (blocked || pen.current) return;
      const text = e.currentTarget.value.slice(0, 180);
      setOral(text); commit(oralId, encodeOral(text));
    }} onKeyDown={e => { e.stopPropagation(); if (e.key === 'Enter' && !e.nativeEvent.isComposing) e.currentTarget.blur(); }} />;
  const number = spec && 'badge' in spec ? spec.badge : undefined;
  // 栏目名可能有好几个字，放进印刷题号的圆圈会遮到题干。完整名称仍由按钮读出。
  const badge = (spec?.layout === 'mathLesson' || spec?.layout === 'explore') && number && !/^([0-9]{1,2}|.)$/u.test(number) ? '学' : number;
  const title = lessonHeading(zone);
  const zoom = desk.zoom;
  const stop = (e: React.SyntheticEvent) => e.stopPropagation();
  return <div className={'bk-page-pad bk-answer-paper bk-lesson-paper' + (grid ? ' bk-grid-paper' : '')} ref={ref}
    data-zoom={!!zoom} data-task={layout?.name} data-sheet={sheet} data-feedback={reply?.state}
    data-zone={zone} data-illustration={task} data-group={group} data-readonly={readOnly} data-erasing={pencil.erasing}
    {...desk.handlers} onPointerDown={stop} onPointerUp={stop} onPointerMove={stop} onPointerCancel={stop} onWheel={stop}>
    <button type="button" className="bk-page-close bk-square-exit" aria-label="返回课本" disabled={pending}
      onClick={() => { if (!pen.current) onClose(); }}>返回</button>
    <div className="bk-lesson-heading">
      <button type="button" className="bk-paper-number" aria-label={questionName(zone) + (showMedal ? '，已获得勋章' : '') + '，跟着老师学'} disabled={pending}
        data-medal={showMedal} onClick={() => {
          if (!pen.current) onGuide({ cell: active, editing, top: desk.question.current?.scrollTop, zoom, correction, retry });
        }}>{badge}</button>
      <span>{title}</span>
    </div>
    <div className="bk-lesson-question" ref={desk.question}>
      {math ? mathPaper && <mathPaper.MathLessonPaper zone={zone} voice={voice} plan={math} groups={groups} field={fieldAt} at={at} disabled={pending} {...image}
          editAnswer={readOnly ? id => { if (!pending) { edit(); select(id); } } : undefined}
          draft={g => area(lessonExtras(zone, g)[1], '在这里列竖式或验算', 'marks', 1000, 800, true)}
          note={(id, strokes) => { if (!pending && !pen.current) { edit(); input.save(id, strokes); } }}
          change={(id, strokes) => {
            if (pending || pen.current) return;
            edit(); desk.close(); select(id); input.save(id, strokes);
          }}/>
        : spec?.layout === 'explore' ? explore && <explore.ExplorePaper plan={spec} field={fieldAt} illustrate={illustration}/>
        : layout?.body({ input, grade, active, correction, pending, blocked, marks, desk, groupOf, at, edit, select, change,
          storeMove, fieldAt, image, illustration, area, oral, say })}
    </div>
    <PaperReply bottom={!sheet && !cake} reply={reply} resume={resume} send={send}/>
    {zoom && <BlankZoom key={zoom} {...slot(groupOf(zoom), groups[groupOf(zoom)].indexOf(zoom))} input={input} pending={blocked}/>}
    {layout?.extra({ at, input, correction })}
    {cake && area(ids[0], '在白纸上写出算式', 'work', 1000, 500)}
    <div className="bk-page-note" role="status">{message}</div>
    {!pending && !readOnly && reply?.state !== 'confirm' && <PaperActions ready={ready} pencil={pencil}
      onSubmit={grade.medal ? undefined : check}/>}
  </div>;
});
