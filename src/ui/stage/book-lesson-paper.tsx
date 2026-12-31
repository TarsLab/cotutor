/**
 * 数学每题一张答卷。随书程序只排本行，宿主负责作答格、口述、圈画、交卷和订正。
 * 交卷和老师看到的题面都取自这份排版。圈画和分物不算答案。
 */
import { illustrationInk } from '../../schema/book-illustration.ts';
import { forwardRef, useLayoutEffect, useState } from 'react';
import { lessonHeading } from './book-lesson-heading.ts';
import { afterHandIn, collectAnswers } from './book-paper-batch.ts';
import type { SceneCell } from '../../chalk/index.ts';
import type { BookInk } from '../../schema/index.ts';
import { dependsOnRow } from '../../schema/book-row-check.ts';
import { decodeOral, encodeOral, lessonExtras, type BlankSize } from '../../schema/book-squares.ts';
import type { Grade } from './book-square-grade.ts';
import { usePaperModule } from './book-lesson-modules.ts';
import { paperFieldIds } from '../../schema/book-operations.ts';
import { questionName } from '../../schema/book-division.ts';
import { bookPlan, answerKind } from '../../schema/book-activity.ts';
import { BlankTarget, BlankZoom } from './book-blank.tsx';
import { capturePaper } from './book-hand-in.ts';
import { PaperActions } from './book-paper-actions.tsx';
import { type PaperPlace, usePaperDesk } from './book-paper-desk.ts';
import { PaperReply, usePaperFeedback } from './book-paper-feedback.tsx';
import type { GridVoice } from './book-grid-voice.ts';
import { PaperCrop, type PaperImage } from './lesson-paper-tools.tsx';
import { paperViewBox, usePaperPen, WRITE_INK } from './paper-pen.ts';
import './book-page-pad.css';
import './book-lesson-paper.css';

type Ink = BookInk['ink'];
interface Props extends PaperImage {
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

export const LessonPaper = forwardRef<HTMLDivElement, Props>(function LessonPaper({
  zone, groups, start, sizes, browse, place, cells, grade, voice, written, crop, sy, onWrite, save, onSubmit, onGuide, onClose,
}, ref) {
  const [retry, setRetry] = useState(place?.retry ?? []);
  const { reply, pending, submit, dismiss, remind, showMedal } = usePaperFeedback(voice, grade.medal);
  const spec = bookPlan(zone);
  const paper = usePaperModule();
  const ids = groups.flat();
  // 整表共用一帧时，提交、批改、求助仍然用原分组和格名。
  const rows = spec?.paper?.whole ? [ids] : groups;
  const fields = spec && paper?.paperFields(spec, rows);
  const actions = fields?.actions ?? new Set<string>();
  const independent = spec?.paper?.rows ?? [];
  const work = independent.some(r => r.work) ? illustrationInk(zone).work : undefined;
  const speech = independent.map(({ oral }, i) => oral && {
    ...oral, id: oral.cell === 'question' ? illustrationInk(zone).question : rows[i][oral.cell],
  });
  const question = speech.find(item => item?.cell === 'question')?.id;
  const oralCells = new Set(speech.flatMap(item => item ? [item.id] : []));
  const [active, setActive] = useState(start);
  const groupOf = (id: string) => groups.findIndex(row => row.includes(id));
  const group = groupOf(active);
  const [correction, setCorrection] = useState(place?.correction);
  const [editing, setEditing] = useState(place?.editing ?? false);
  const [message, setMessage] = useState('');
  const canZoom = (id: string) => !actions.has(id) && !(oralCells.has(id) && decodeOral(written?.[id]));
  const initial = place ? place.zoom : browse || grade.medal || !canZoom(start) ? undefined : start;
  const desk = usePaperDesk(initial, () => !!pen.current, dismiss, place?.top);
  // 前面几行完成首帧后，卷面高度才确定。孩子已开始滚动或书写时，不再代为定位。
  useLayoutEffect(() => {
    const view = desk.question.current;
    if (!view) return;
    const restore = () => {
      if (view.querySelector('section[data-sheet-root]:not([data-sheet-ready])') || !view.querySelector('[data-sheet-ready]')) return;
      observe.disconnect();
      if (pen.current) return;
      if (place?.top !== undefined) view.scrollTop = place.top;
      if (initial) desk.reveal(initial);
      else if (browse && !place) desk.reveal(start, spec?.paperEntry?.pencilFrom !== undefined);
    };
    const observe = new MutationObserver(restore);
    const stop = () => observe.disconnect();
    observe.observe(view, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-sheet-ready'] });
    view.addEventListener('pointerdown', stop, { once: true });
    view.addEventListener('wheel', stop, { once: true });
    restore();
    return () => {
      stop();
      view.removeEventListener('pointerdown', stop);
      view.removeEventListener('wheel', stop);
    };
  }, []);
  // 等讲评占好卷尾再定位，否则收起白板、出现讲评时会把订正格挤到屏外。
  useLayoutEffect(() => {
    if (correction && !desk.zoom) desk.reveal(correction);
  }, [correction, reply?.state, desk.zoom]);
  const readOnly = grade.medal && !editing && !desk.zoom;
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
    if (ids.includes(id) || id === question || id === work) {
      const changed = question || work ? ids : dependsOnRow(zone, id) ? groups[groupOf(id)] : [id];
      grade.invalidate(changed);
      setRetry(old => old.filter(c => !changed.includes(c)));
    }
    setMessage('');
    save(id, strokes);
  };
  const marks = new Map<string, string>();
  for (const [g, row] of rows.entries()) {
    const part = independent[g];
    if (part?.crop || !part?.work && fields?.draft(g)) marks.set(lessonExtras(zone, g)[1], row[0]);
    if (part?.sheet.note) marks.set(lessonExtras(zone, g)[2], row[0]);
    if (part?.work && work) marks.set(work, row[0]);
  }
  // 打开白板后换空仍能连续擦写。独立答卷的连线和圈画也支持橡皮，口述编码不算笔迹。
  const targets = [...marks.keys(), ...(independent.length ? actions : [])];
  if (desk.zoom) targets.push(...ids.filter(canZoom));
  const input = usePaperPen({
    written, pending, targets, readOnly,
    editOnDown: edit,
    replace: id => independent.length ? grade.passed.includes(id) || retry.includes(id) : id === correction,
    onActive(id) {
      if (ids.includes(id)) select(id);
      else if (!desk.zoom && marks.has(id)) select(marks.get(id)!);
    },
    onFull() { setMessage('纸上写满了，可以用橡皮擦一擦。'); },
    onSave: commit,
  });
  const { down, move, end, ink, pen, pencil } = input;
  const at = (id: string) => ink[id] ?? written?.[id] ?? [];
  const oral = decodeOral(at(question ?? speech.find(item => item?.send)?.id ?? ''));
  const answer = (id: string) => {
    const strokes = at(id);
    if (fields?.checks.get(id)?.(strokes) === false) return [];
    const text = oralCells.has(id) && decodeOral(strokes);
    return text && !text.trim() ? [] : strokes;
  };
  // 已保存待一起看的原笔随时可以改。重进时沿用这份记录，改过的格或整行才需要再交。
  const { items, missing, waiting, nearby } = collectAnswers(zone, groups, grade.passed, retry.concat(grade.saved ?? []), answer);
  if (work && !at(work).length) missing.unshift(work);
  if (question && !oral.trim()) missing.unshift(question);
  const ready = !!(items.length || waiting || question && oral.trim() && !grade.medal && !retry.length && !grade.saved?.length);
  const first = missing[0];
  const resume = () => {
    if (!first || pen.current || pending) return;
    dismiss();
    if (first === question) {
      desk.question.current?.querySelector<HTMLInputElement>('.bk-lesson-oral')?.focus();
    } else if (first === work || actions.has(first)) {
      if (first !== work) select(first);
      setCorrection(first);
    } else pick(first);
  };
  const send = async (root: HTMLElement) => {
    if (pending || pen.current || !ready) return;
    if (work && missing.length) {
      remind('把算式和答句一起写完，再交给我看。');
      return;
    }
    if (!items.length || question && !oral.trim()) {
      remind(waiting ?? (oral.trim() ? '还要写出解答这个问题的算式。' : '还要写下你提出的问题。'));
      return;
    }
    onSubmit();
    const boxes = paperFieldIds(zone, groups);
    const result = await submit(grade.local ? '正在保存…' : '我在看你的答案…', () => grade.submitGroup(items,
      boxes && capturePaper(root, boxes), work ? at(work) : undefined, oral || undefined));
    if (!result?.verdict || ['unavailable', 'pending'].includes(result.verdict)) return;
    // 已保存的格不当作订正目标，接着写时留住原笔。
    if (result.verdict === 'saved') {
      setCorrection(undefined);
      return;
    }
    const review = afterHandIn(items, result.passed, retry, result.corrections);
    setRetry(review.retry);
    const next = review.next ?? nearby ?? first ?? review.retry[0];
    setCorrection(next);
    if (next && ids.includes(next)) select(next);
    if (result.medal) setEditing(false);
  };
  const check = (root: HTMLElement) => {
    if (pending || pen.current || !ready) return;
    pencil.write(); setMessage(''); desk.close();
    if (missing.length && !work) remind('还有 ' + missing.length + ' 处没写，可以先交。', true);
    else void send(root);
  };
  const area = (id: string, label: string, kind: 'work' | 'marks', w: number, h: number, touch = false) => {
    const free = kind === 'work';
    return <svg key={id} role="img" aria-label={label} data-cell={id}
      className={free ? 'bk-lesson-work' : 'bk-lesson-marks'}
      data-paper-ink={free ? '' : undefined}
      viewBox={free ? paperViewBox(at(id)) : `0 0 ${w} ${h}`} preserveAspectRatio="none"
      onPointerDown={e => {
        if (!free && !touch && e.pointerType === 'touch' && !pencil.erasing) return;
        down(e, id);
      }} onPointerMove={move} onPointerUp={end}
      onPointerCancel={end} onLostPointerCapture={end}>
      {paths(at(id), free ? 4 : 5, free ? WRITE_INK : '#b74c1e')}
    </svg>;
  };
  const slot = (g: number, i: number) => {
    const cell = cells.get(rows[g][i])!;
    const kind = answerKind(zone, cell.id);
    const digit = fields?.digit(g, i);
    const size: BlankSize = digit ? 'square' : ['fact', 'product', 'division', 'equation', 'question'].includes(kind) ? 'long' : sizes?.[groupOf(cell.id)] ?? 'wide';
    return { cell, label: '第 ' + (ids.indexOf(cell.id) + 1) + ' 空', size, strokes: at(cell.id), question: kind === 'question' };
  };
  const fieldAt = (g: number, i: number) => {
    const id = rows[g][i];
    if (oralCells.has(id) && decodeOral(at(id))) return <span className="bk-blank-target bk-oral-placeholder" aria-hidden="true"/>;
    return <BlankTarget {...slot(g, i)} active={(desk.zoom ?? correction) === id} disabled={pending}
      checking={pending && items.some(item => item.cell === id)} onPick={() => pick(id)}/>;
  };
  const image = { crop, sy };
  const illustration = (group: number) => {
    const row = independent[group];
    if (!row?.crop) return null;
    const label = row.caption ?? row.prompt;
    const [l, t, r, b] = row.crop;
    const w = r - l, h = (b - t) * sy, ratio = w / h;
    const width = Math.round(Math.min(1000, 1000 * ratio)), height = Math.round(width / ratio);
    return <div className="bk-lesson-picture" style={{ aspectRatio: String(ratio), width: 'min(100%, var(--picture-size) * ' + ratio + ')' }}>
      <PaperCrop {...image} box={[l, t, r, b]} label={label} />
      {area(lessonExtras(zone, group)[1], '在' + label + '上做记号', 'marks', width, height)}
    </div>;
  };
  const say = (g: number) => {
    const part = speech[g];
    if (!part) return null;
    const { id, hint } = part;
    const text = decodeOral(at(id));
    const submitted = grade.openAnswers?.[rows[g].at(-1)!];
    return <div className="bk-oral-entry">
      {(text || !at(id).length) && <label className="bk-oral-block">
        <input className="bk-lesson-oral" data-cell={text ? id : undefined} aria-label={hint}
          disabled={pending} value={text} maxLength={180} placeholder={hint} autoComplete="off" enterKeyHint="done"
          onFocus={() => { edit(); pencil.write(); select(id === question ? rows[g][0] : id); }}
          onChange={e => {
            if (!pending && !pen.current) input.save(id, encodeOral(e.currentTarget.value.slice(0, 180)));
          }} onKeyDown={e => { e.stopPropagation(); if (e.key === 'Enter' && !e.nativeEvent.isComposing) e.currentTarget.blur(); }}/>
        {text && <span aria-hidden="true">{text}</span>}
      </label>}
      {submitted && !submitted.handwrittenUnit && (id !== question || grade.medal && submitted.value) && <span data-paper-nav="">
        {submitted.value && '答：' + submitted.value}{submitted.unit}
      </span>}
    </div>;
  };
  const number = spec && 'badge' in spec ? spec.badge : undefined;
  // 栏目名可能有好几个字，放进印刷题号的圆圈会遮到题干。完整名称仍由按钮读出。
  const badge = number && !/^([0-9]{1,2}|.)$/u.test(number) ? '学' : number;
  const title = lessonHeading(zone);
  const zoom = desk.zoom;
  const current = zoom ? rows.findIndex(row => row.includes(zoom)) : -1;
  const stop = (e: React.SyntheticEvent) => e.stopPropagation();
  return <div className="bk-page-pad bk-answer-paper bk-lesson-paper" ref={ref}
    data-zoom={!!zoom} data-feedback={reply?.state}
    data-zone={zone} data-group={group} data-readonly={readOnly} data-erasing={pencil.erasing}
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
      {spec && paper && <paper.MathLessonPaper zone={zone} voice={voice} plan={spec} groups={rows} field={fieldAt} at={at} disabled={pending} {...image}
          erasing={pencil.erasing} illustration={illustration} oral={say}
          editAnswer={readOnly ? id => { if (!pending) { edit(); select(id); } } : undefined}
          draft={g => work && independent[g]?.work ? area(work, '列式答题纸', 'work', 1000, 360) : area(lessonExtras(zone, g)[1], '在这里列竖式或验算', 'marks', 1000, 800, true)}
          note={(id, strokes) => { if (!pending && !pen.current) { edit(); input.save(id, strokes); } }}
          change={(id, strokes) => {
            if (pending || pen.current) return;
            edit(); desk.close(); select(id); input.save(id, strokes);
          }}/>}
    </div>
    {/* 在原纸上补写时保留讲评高度，避免卷尾回弹。打开独立白板后再让出空间。 */}
    <PaperReply bottom keepSpace={!!work && !zoom} reply={reply} resume={resume} send={send}/>
    {zoom && current >= 0 && <BlankZoom key={zoom} {...slot(current, rows[current].indexOf(zoom))} input={input} pending={pending}/>}
    <div className="bk-page-note" role="status">{message}</div>
    {!pending && !readOnly && reply?.state !== 'confirm' && <PaperActions ready={ready} pencil={pencil}
      label={grade.local ? '写好了' : undefined} onSubmit={grade.medal || grade.saved?.length && !ready ? undefined : check}/>}
  </div>;
});
