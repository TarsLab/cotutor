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
import { byDigit, longProductWork, productDraft } from '../../schema/book-math-long-product.ts';
import { divisionDraft, divisionWork } from '../../schema/book-math-division.ts';
import { dependsOnRow } from '../../schema/book-row-check.ts';
import { decodeOral, encodeOral, lessonExtras, type BlankSize } from '../../schema/book-squares.ts';
import type { Grade } from './book-square-grade.ts';
import { divisionPlan, questionName } from '../../schema/book-division.ts';
import { reviewPlan } from '../../schema/book-review.ts';
import { OperationPaper } from './book-operation-paper.tsx';
import { SharingPaper } from './book-sharing-paper.tsx';
import { mathRows, localMathBlank } from '../../schema/book-math-lesson.ts';
import { useMathPaper } from './book-math-modules.ts';
import { DistancePaper } from './book-distance-paper.tsx';
import { CampusPaper } from './book-campus-paper.tsx';
import { SortingPaper } from './book-sorting-paper.tsx';
import { operationFor, distanceMove, campusMove, isSortingMark, sortingMove, timesMove } from '../../schema/book-operations.ts';
import { TimesPaper, timesPicture } from './book-times-paper.tsx';
import { TimesChoice } from './book-times-choice.tsx';
import { SharingChoice } from './book-sharing-choice.tsx';
import { RelationPaper } from './book-relation-paper.tsx';
import { tableHeaders } from '../../schema/book-practice-tables.ts';
import { ExplorePaper } from './book-explore-paper.tsx';
import { PracticePaper } from './book-practice-paper.tsx';
import { ProductPaper } from './book-product-paper.tsx';
import { StudyPaper } from './book-study-paper.tsx';
import { TrackPaper } from './book-track-paper.tsx';
import { activityPlan, sharingOperation, hasQuestionPair, trackPlan, wordPlan, bookPlan, answerKind, multiplesPlan, reasoningPlan } from '../../schema/book-activity.ts';
import { AnswerSheet, onSheet, ReasoningTask } from './book-reasoning-paper.tsx';
import { MultiplesPaper } from './book-multiples-paper.tsx';
import { ActivityPaper } from './book-activity-paper.tsx';
import { DivisionPaper } from './book-division-paper.tsx';
import { IllustrationStem, PageExercises } from './book-page-pad.tsx';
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
  voice?: GridVoice;
  zone: string; start: string; sizes?: BlankSize[]; browse: boolean; groups: string[][];
  written?: BookInk['cells']; grade: Grade;
  cells: Map<string, SceneCell>;
  onWrite(cell: string): void; save(id: string, ink: Ink): void;
  place?: PaperPlace;
  onSubmit(): void; onGuide(place: PaperPlace): void; onClose(): void;
}

// 原始 PDF 中的题图，坐标为横纵方向各千分之一。
type Illustration = [string, number, number, number, number];
function picture(zone: string, group: number): Illustration | undefined {
  const spec = bookPlan(zone);
  if (spec?.layout === 'illustration') {
    // 花瓣格、连线端点和数列追问另取题图，不在卷面再放一张可圈画的副本。
    if (spec.task === 'petals' || spec.task === 'links' || spec.task === 'jump') return;
    return spec.pictures?.[group] ?? undefined;
  }
  if (spec?.layout === 'explore') return spec.parts.filter(p => p.slots.length)[group]?.crop;
  if (spec?.layout === 'lengthLesson') return 'pictures' in spec.material ? spec.material.pictures[group] : undefined;
  if (spec?.layout === 'campus') {
    if (spec.task === 'clues') return spec.material.items[group]?.picture;
    return 'pictures' in spec.material ? spec.material.pictures[group] : undefined;
  }
  if (spec?.layout === 'sorting') return !group && 'picture' in spec.material ? spec.material.picture : undefined;
  if (spec?.layout === 'timesLesson') return timesPicture(spec, group);
  if (spec?.layout === 'sharingLesson') return 'pictures' in spec.material ? spec.material.pictures[group] : undefined;
  if (spec?.layout === 'relations' && !group && 'picture' in spec.model) return spec.model.picture;
  if (spec?.layout === 'practice' && !group && 'picture' in spec.material) return spec.material.picture;
  const review = reviewPlan(zone);
  if (review?.material && !group && 'picture' in review.material) return review.material.picture;
  const reasoning = reasoningPlan(zone);
  if (reasoning?.task === 'intervals') return reasoning.material.picture;
  if (reasoning?.task === 'patterns') return reasoning.material.pictures[group];
  if (spec?.layout === 'multiples' || spec?.layout === 'array' || spec?.layout === 'meaning') return spec.picture;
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
  zone, groups, start, sizes, browse, place, cells, grade, voice, written, crop, sy, onWrite, save, onSubmit, onGuide, onClose,
}, ref) {
  const [retry, setRetry] = useState(place?.retry ?? []);
  const { reply, pending, submit, dismiss, remind, showMedal } = usePaperFeedback(voice, grade.medal);
  const plan = divisionPlan(zone);
  const activity = activityPlan(zone), multiples = multiplesPlan(zone);
  const spec = bookPlan(zone), track = trackPlan(zone);
  const practice = spec?.layout === 'practice' ? spec : undefined;
  const relation = spec?.layout === 'relations' ? spec : undefined;
  const sharing = spec?.layout === 'sharingLesson' ? spec : undefined;
  const times = spec?.layout === 'timesLesson' ? spec : undefined;
  const distance = spec?.layout === 'lengthLesson' ? spec : undefined;
  const campus = spec?.layout === 'campus' ? spec : undefined;
  const sorting = spec?.layout === 'sorting' ? spec : undefined;
  const moveTask = timesMove(zone);
  const choice = sharingOperation(zone) ?? moveTask ?? sortingMove(zone) ?? campusMove(zone) ?? distanceMove(zone);
  const asking = relation?.model.kind === 'ask';
  const matching = practice?.task === 'matchFacts';
  const linkIds = matching ? groups.map(row => row[1]) : [];
  const math = spec?.layout === 'mathLesson' ? spec : undefined;
  const mathPaper = useMathPaper(!!math);
  const maths = math ? mathRows(math.parts) : [];
  const actions = new Set(maths.flatMap((p, g) => p.blanks.flatMap((b, i) => localMathBlank(b) ? [groups[g][i]] : [])));
  const markCell = (id: string) => actions.has(id) || linkIds.includes(id) || !!sorting && isSortingMark(zone, id);
  const review = reviewPlan(zone), operation = operationFor(zone);
  const reasoning = reasoningPlan(zone), writtenTask = reasoning ?? wordPlan(zone) ?? review, sheet = onSheet(writtenTask);
  const fingers = reasoning?.task === 'fingers', pose = asking || hasQuestionPair(zone);
  const illustrated = spec?.layout === 'illustration' ? spec : undefined;
  const task = illustrated?.task;
  const cake = task === 'cake', links = task === 'links' || track?.layout === 'lotus';
  const card = illustrated?.task === 'cards' ? illustrated.card : undefined;
  const ids = groups.flat();
  const arithmetic = spec?.layout === 'arithmetic' ? new Map(ids.map((id, i) => [id, spec.expressions[i]])) : undefined;
  const grid = task === 'grid';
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
  const cakeAnswer = cake && grade.medal ? grade.openAnswers?.[ids[0]] : undefined;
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
  const figure = (index: number) => activity && 'picture' in activity ? activity.picture : picture(zone, index);
  // 收起时只有能直接擦写的纸面和题图参与判断。口述编码、手势和分物都不是笔迹。
  const marks = grid ? illustrationInk(zone).marks : groups.flatMap((_, g) =>
    divisionDraft(maths[g]?.tool) || productDraft(maths[g]?.tool) || times?.task === 'circles' || figure(g) && (!multiples || !g) ? [lessonExtras(zone, g)[1]] : []);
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
  const answer = (cell: string) => card ? oral ? encodeOral(oral.trim()) : at(cell)
    : pose && decodeOral(at(cell)) && !decodeOral(at(cell)).trim() ? [] : at(cell);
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
    const checking = distance && choice ? (choice === 'line' || choice === 'tick' ? '我在看你选的刻度…'
      : choice === 'join' || choice === 'match' ? '我在看你的连线…' : '我在看你选的结果…')
      : campus?.task === 'plan' ? '我在看你标的地点和路线…' : sorting ? '我在看你分的结果…' : choice === 'check' ? '我在看你选的分法…' : choice === 'match' ? '我在看你连的线…'
      : moveTask === 'river' ? '我在看你走的路线…' : moveTask === 'triples' ? '我在看你圈的点…'
      : moveTask === 'houses' ? '我在看你连的线…'
      : operation?.kind === 'order' ? '我在看你排的算式…'
      : operation?.kind === 'partition' ? '我在看你分的图形…'
      : practice?.task === 'homes' ? '我在看你安排的' + practice.material.words.place + '和方向…'
      : practice?.task === 'cars' ? '我在看你的两张分类表…'
      : practice?.task === 'poultry' && pose ? '我在看你的问题和解答…'
      : matching ? '我在看你的连线和得数…' : practice?.task === 'factsLife' ? '我在看你的计算和生活题…'
      : asking ? '我在看你的问题…' : links ? '我在看你连的线…' : cake || pose ? '我在看你的问题和解答…' : oral ? '我在看你的口诀…'
      : fingers ? '我在看你的手势和答案…' : sheet ? '我在看你的算式和答句…' : '我在看你的答案…';
    const fields = ids.filter(id => actions.has(id) || !markCell(id));
    const result = await submit(checking, () => grade.submitGroup(items, operation || choice ? undefined : capturePaper(root, fields), undefined, oral || undefined));
    if (!result?.verdict || ['unavailable', 'pending'].includes(result.verdict)) return;
    const review = afterHandIn(items, result.passed, retry, result.corrections);
    setRetry(review.retry);
    // 分类名称没写全时还不能核对张数，先回到缺的名称。
    const headers = practice?.task === 'classify' || practice?.task === 'cars' ? tableHeaders(practice).map(i => ids[i]) : [];
    const missingLabel = result.verdict === 'answer' ? headers.find(id => missing.includes(id)) : undefined;
    const next = missingLabel ?? review.next ?? (spec?.layout === 'connections' ? first : nearby) ?? first ?? review.retry[0];
    setCorrection(next);
    if (next && ids.includes(next)) select(next);
    if (result.medal) setEditing(false);
  };
  const check = (root: HTMLElement) => {
    if (pending || pen.current || !ready) return;
    pencil.write(); setMessage(''); desk.close();
    if (missing.length) remind(operation?.kind === 'partition' ? '还有 ' + missing.length + ' 个图形没分，可以先交。'
      : operation?.kind === 'order' ? '还有 ' + missing.length + ' 张卡没放，可以先交。'
      : spec?.layout === 'connections' && missing.length > 9 ? '还有空没填，可以先交写好的部分。'
      : matching ? '还有 ' + missing.length + ' 处没完成，可以先交。'
      : links || choice === 'match' ? '还有 ' + missing.length + ' 条线没连，可以先交。'
      : '还有 ' + missing.length + ' 处没写，可以先交。', true);
    else void send(root);
  };
  const area = (id: string, label: string, kind: 'work' | 'marks', w: number, h: number, touch = false) => {
    const free = kind === 'work';
    return <svg key={id} role="img" aria-label={label} data-cell={id}
      className={free ? 'bk-lesson-work' : 'bk-lesson-marks'}
      data-paper-ink={free ? '' : undefined} ref={free ? paper.ref : undefined}
      viewBox={free ? paper.box(at(id)) : `0 0 ${w} ${h}`} preserveAspectRatio="none"
      onPointerDown={e => {
        if (!free && !touch && times?.task !== 'circles' && e.pointerType === 'touch' && !pencil.erasing) return;
        down(e, id);
      }} onPointerMove={move} onPointerUp={end}
      onPointerCancel={end} onLostPointerCapture={end}>
      {paths(at(id), free ? 4 : 5, free ? WRITE_INK : '#b74c1e')}
    </svg>;
  };
  const slot = (g: number, i: number) => {
    const cell = cells.get(groups[g][i])!;
    const kind = answerKind(zone, cell.id);
    const part = maths[g], tool = part?.tool;
    const digit = tool?.kind === 'divisionPuzzle' || tool?.kind === 'longDivision' && tool.paper === 'digits' && i < divisionWork(tool).fields.length ||
      tool?.kind === 'longProduct' && byDigit(tool) && i < longProductWork(tool).fields.length + Number(tool.paper === 'align') ||
      tool?.kind === 'product' && tool.paper === 'digits' &&
      i < String(tool.a * tool.b).length - (tool.prefill ?? 0);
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
  const blank = (text: string) => <span>{text}</span>;
  const gesture = { image, blocked, onSave: storeMove };
  const number = spec && 'badge' in spec ? spec.badge : undefined;
  // 栏目名可能有好几个字，放进印刷题号的圆圈会遮到题干。完整名称仍由按钮读出。
  const badge = (spec?.layout === 'mathLesson' || spec?.layout === 'explore') && number && !/^([0-9]{1,2}|.)$/u.test(number) ? '学' : number;
  const headings = illustrated?.headings;
  const title = lessonHeading(zone);
  const question = (ids: string[], group: number) => {
    const field = (i: number) => fieldAt(group, i);
    const illustrate = () => illustration(group);
    return <div className="bk-paper-row" data-group={group} key={ids[0]}>
      <div className="bk-lesson-stem">
        {headings && headings.length > 1 && <div className="bk-row-heading">{headings[group]}</div>}
        {track ? <TrackPaper plan={track} field={fieldAt} {...gesture} blocked={pending} edit={edit}
          pencil={pencil} ids={groups.flat()} at={at}/>
          : writtenTask ? <ReasoningTask plan={writtenTask} ids={ids} group={group}
          openAnswer={grade.openAnswers?.[ids.at(-1)!]}
          disabled={pending} field={field} illustrate={illustrate} at={at} change={change}/>
          : multiples ? <MultiplesPaper plan={multiples} group={desk.zoom ? groupOf(desk.zoom) : -1} field={fieldAt} illustration={illustrate}/>
          : activity ? <ActivityPaper {...gesture} blocked={blocked || pencil.erasing} zone={zone} active={ids.indexOf(active)}
          plan={activity} field={field} illustration={illustrate} at={at}/>
          : plan ? <DivisionPaper plan={plan} field={field} illustration={illustrate}/> : illustrate()}
        {illustrated && <IllustrationStem {...gesture} plan={illustrated} ids={ids} group={group} field={field}
          input={input} marks={marks} layout={lessonExtras(zone, group)[2]} at={at} edit={edit} pending={pending}/>}
      </div>
      <div className="bk-lesson-answers">
        {illustrated && <PageExercises plan={illustrated} group={group} ids={ids} field={field}/>}
        {arithmetic && <div className="bk-lesson-facts bk-arithmetic" data-cols={ids.length}>{ids.map((id, i) =>
          <div key={id}>{blank(arithmetic.get(id)!.replace('-', '−') + ' =')}{field(i)}</div>)}</div>}
        {card && <div className="bk-lesson-card-answer">
          {!oral && <div className="bk-lesson-equation">{blank(card.join(' × ') + ' =')}{field(0)}</div>}
          {say(oral ? '说出口诀' : '或用键盘听写说出口诀')}
        </div>}
        {cake && <div className="bk-cake-question">
          {say('用键盘听写或写下你的问题')}
          {cakeAnswer?.value && <span className="bk-open-answer" data-paper-nav="">
            答：{cakeAnswer.value}<span className="bk-open-unit">{cakeAnswer.unit}</span>。
          </span>}
        </div>}
      </div>
    </div>;
  };
  const choiceProps = {
    groups, field: fieldAt, illustrate: illustration, ids, active, correction, disabled: pending, pencil,
    edit: () => { edit(); desk.close(); }, select, save: input.save, at,
  };
  const zoom = desk.zoom;
  const stop = (e: React.SyntheticEvent) => e.stopPropagation();
  return <div className={'bk-page-pad bk-answer-paper bk-lesson-paper' + (grid ? ' bk-grid-paper' : '')} ref={ref}
    data-zoom={!!zoom} data-task={reasoning?.task ?? review?.task ?? practice?.task ?? relation?.model.kind ?? sharing?.task ?? times?.task ?? sorting?.task ?? campus?.task ?? distance?.task} data-sheet={sheet} data-feedback={reply?.state}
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
      {operation ? <OperationPaper operation={operation} ids={ids} active={active} select={select} correction={correction}
        blocked={pending} pencil={pencil} at={at} save={(id, strokes) => {
          if (pending) return;
          edit(); select(id); input.save(id, strokes);
        }}/>
        : math ? mathPaper && <mathPaper.MathLessonPaper zone={zone} voice={voice} plan={math} groups={groups} field={fieldAt} at={at} disabled={pending} {...image}
          draft={g => area(lessonExtras(zone, g)[1], '在这里列竖式或验算', 'marks', 1000, 800, true)}
          note={(id, strokes) => { if (!pending && !pen.current) { edit(); input.save(id, strokes); } }}
          change={(id, strokes) => {
            if (pending || pen.current) return;
            edit(); desk.close(); select(id); input.save(id, strokes);
          }}/>
        : spec?.layout === 'explore' ? <ExplorePaper plan={spec} field={fieldAt} illustrate={illustration}/>
        : distance ? <div className="bk-lesson-stem bk-relation-paper bk-distance-paper">
          <DistancePaper plan={distance} {...choiceProps}/>
        </div>
        : campus ? <div className="bk-lesson-stem bk-relation-paper bk-campus-paper">
          <CampusPaper plan={campus} {...choiceProps}/>
        </div>
        : sorting ? <div className="bk-lesson-stem bk-relation-paper bk-sorting-paper">
          <SortingPaper plan={sorting} {...choiceProps}/>
        </div>
        : times ? <div className="bk-lesson-stem bk-relation-paper bk-times-paper">
          {moveTask ? <TimesChoice plan={times} ids={ids} active={active} correction={correction}
            disabled={pending} pencil={pencil} edit={edit} select={select} save={input.save} at={at}/>
            : <TimesPaper plan={times} groups={groups} field={fieldAt} illustrate={illustration}
              disabled={pending} at={at} change={change} openAnswer={grade.openAnswers?.[ids.at(-1)!]}
              scratch={g => <div className="bk-times-scratch">{area(lessonExtras(zone, g)[1], '画圆', 'marks', 1000, 280)}</div>}/>}
        </div>
        : sharing ? <div className="bk-lesson-stem bk-relation-paper bk-division-work">
          {choice ? <SharingChoice plan={sharing} ids={ids} active={active} correction={correction}
            disabled={pending} pencil={pencil} edit={edit} select={select} save={input.save} at={at}/>
            : <SharingPaper plan={sharing} field={fieldAt} illustrate={illustration}/>}
        </div>
        : relation ? <div className="bk-lesson-stem bk-relation-paper">
          <RelationPaper plan={relation} groups={groups} field={fieldAt} illustrate={() => illustration(0)}
            disabled={pending} at={at} change={change} openAnswer={grade.openAnswers?.[ids.at(-1)!]}/>
        </div>
        : practice ? <div className="bk-lesson-stem">
          <PracticePaper plan={practice} groups={groups} ids={ids} field={fieldAt} illustrate={() => illustration(0)}
            {...gesture} blocked={pending} pencil={pencil} edit={() => { edit(); desk.close(); }} at={at} change={change}
            openAnswer={grade.openAnswers?.[ids.at(-1)!]} correction={correction}/>
        </div>
        : spec?.layout === 'connections' && spec.task === 'products' ? <ProductPaper material={spec.material} field={fieldAt}/>
        : spec?.layout === 'study' ? <StudyPaper plan={spec} field={fieldAt}/>
        : multiples || track || review ? question(groups[0], 0) : groups.map(question)}
    </div>
    <PaperReply bottom={!sheet && !cake} reply={reply} resume={resume} send={send}/>
    {zoom && <BlankZoom key={zoom} {...slot(groupOf(zoom), groups[groupOf(zoom)].indexOf(zoom))} input={input} pending={blocked}/>}
    {sheet && writtenTask && <AnswerSheet plan={writtenTask} ids={ids} at={at} input={input} correction={correction}/>}
    {cake && area(ids[0], '在白纸上写出算式', 'work', 1000, 500)}
    <div className="bk-page-note" role="status">{message}</div>
    {!pending && !readOnly && reply?.state !== 'confirm' && <PaperActions ready={ready} pencil={pencil}
      onSubmit={grade.medal ? undefined : check}/>}
  </div>;
});
