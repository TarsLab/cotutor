/**
 * 数学原书一道题共用一张可滚动的答卷。选格才浮起白板，应用题另铺全宽答卷。
 * 交卷和老师看到的题面都取自这份排版。圈画和分物不算答案。
 */
import { pageTool } from '../../schema/book-page-steps.ts';
import { forwardRef, useLayoutEffect, useRef, useState } from 'react';
import { headings, lessonHeading } from './book-lesson-heading.ts';
import { afterHandIn, collectAnswers } from './book-paper-batch.ts';
import type { SceneCell } from '../../chalk/index.ts';
import type { BookInk } from '../../schema/index.ts';
import { CAKE_QUESTION, decodeOral, dependsOnRow, encodeOral, lessonExtras, SQUARES_MARKS, wholeGroup, type BlankSize } from '../../schema/book-squares.ts';
import type { Grade } from './book-square-grade.ts';
import { divisionPlan, questionName } from '../../schema/book-division.ts';
import { reviewPlan } from '../../schema/book-review.ts';
import { OperationPaper } from './book-operation-paper.tsx';
import { SharingPaper, sharingPicture } from './book-sharing-paper.tsx';
import { DistancePaper, distancePicture } from './book-distance-paper.tsx';
import { CampusPaper, campusPicture } from './book-campus-paper.tsx';
import { SortingPaper, sortingPicture } from './book-sorting-paper.tsx';
import { distanceMove, campusMove, isSortingMark, sortingMove, timesMove } from '../../schema/book-operations.ts';
import { TimesPaper, timesPicture } from './book-times-paper.tsx';
import { TimesChoice } from './book-times-choice.tsx';
import { SharingChoice } from './book-sharing-choice.tsx';
import { RelationPaper } from './book-relation-paper.tsx';
import { PracticePaper } from './book-practice-paper.tsx';
import { ProductPaper } from './book-product-paper.tsx';
import { StudyPaper } from './book-study-paper.tsx';
import { TrackPaper } from './book-track-paper.tsx';
import { activityPlan, sharingOperation, hasQuestionPair, trackPlan, wordPlan, bookPlan, answerKind, multiplesPlan, reasoningPlan } from '../../schema/book-activity.ts';
import { AnswerSheet, onSheet, ReasoningTask } from './book-reasoning-paper.tsx';
import { MultiplesPaper } from './book-multiples-paper.tsx';
import { ActivityPaper } from './book-activity-paper.tsx';
import { DivisionPaper } from './book-division-paper.tsx';
import { GridFigures, PageExercises } from './book-page-pad.tsx';
import { BlankTarget, BlankZoom } from './book-blank.tsx';
import { WRITE_INK } from './cell-pad.tsx';
import { capturePaper } from './book-hand-in.ts';
import { PaperActions } from './book-paper-actions.tsx';
import { type PaperPlace, usePaperDesk } from './book-paper-desk.ts';
import { PaperReply, usePaperFeedback } from './book-paper-feedback.tsx';
import type { GridVoice } from './book-grid-voice.ts';
import { LotusLinks, PaperCrop, type PaperImage, ShareObjects } from './lesson-paper-tools.tsx';
import { usePaperPen } from './paper-pen.ts';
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

const arithmetic: Record<string, string[]> = {
  '74-1.1': ['7 × 4 =', '5 × 7 =', '7 × 6 =', '4 × 7 =', '7 × 5 =', '6 × 7 ='],
  '79-1.4': ['9 × _ = 63', '3 × _ = 21', '_ × 7 = 56', '_ × 6 = 36', '5 × _ = 40', '_ × 8 = 72'],
};

// 原始 PDF 中的题图，坐标为横纵方向各千分之一。
type Illustration = [string, number, number, number, number];
function picture(zone: string, group: number): Illustration | undefined {
  const spec = bookPlan(zone);
  if (spec?.layout === 'lengthLesson') return distancePicture(spec.task, group);
  if (spec?.layout === 'campus') return campusPicture(spec.task, group);
  if (spec?.layout === 'sorting') return sortingPicture(spec.task, group);
  if (spec?.layout === 'timesLesson') return timesPicture(spec.task, group);
  if (spec?.layout === 'sharingLesson') return sharingPicture(spec.task, group);
  if (spec?.layout === 'relations' && !group) {
    if (spec.model.kind === 'family') return ['葫芦挂饰', 164, 82, 455, 237];
    if (spec.model.kind === 'split') return ['平均分的钱', 150, 425, 719, 538];
  }
  if (spec?.layout === 'practice' && !group) {
    if (spec.task === 'classify') return ['二十张卡片', 152, 549, 907, 698];
    if (spec.task === 'sachets') return ['三行香包', 149, 144, 782, 304];
    if (spec.task === 'compareLengths') return ['铅笔、小刀和厘米尺', 318, 416, 698, 532];
    if (spec.task === 'cars') return ['要分类的汽车', 214, 285, 796, 429];
  }
  const review = reviewPlan(zone);
  if (review && !group) {
    switch (review.task) {
      case 'facts': return ['圆点图', 685, 306, 871, 465];
      case 'discs': return ['圆片', 200, 511, 837, 585];
      case 'frame': return ['正方体框架', 685, 157, 870, 282];
      case 'cube': return ['魔方', 708, 301, 845, 399];
      case 'balls': return ['三种球的价格关系', 608, 562, 905, 643];
    }
  }
  const task = reasoningPlan(zone)?.task;
  if (task === 'intervals') return ['十棵树和间隔', 142, 56, 873, 178];
  if (task === 'patterns') {
    // 按原图的七块棋盘分别留白。等差估算图宽会把相邻棋子截进来。
    const [left, right, bottom] = [
      [153, 203, 740], [208, 275, 754], [278, 363, 766], [366, 467, 777],
      [470, 586, 788], [589, 722, 799], [725, 883, 817],
    ][group];
    return ['第' + (group + 1) + '幅棋图', left, 700, right, bottom];
  }
  switch (zone) {
    case '39-1': if (group) return ['小熊和苹果', 292, 126, 730, 236]; break;
    case '39-2': if (!group) return ['草莓', 215, 404, 795, 495]; break;
    case '39-3': return ['牙刷', 158, 679, 759, 769];
    case '73-4': return ['七幅拼图', 194, 320, 837, 524];
    case '75-1': return ['八朵花', 194, 58, 788, 294];
    case '77-1': return ['九九消寒图', 192, 102, 430, 314];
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
  const markCell = (id: string) => linkIds.includes(id) || !!sorting && isSortingMark(zone, id);
  const review = reviewPlan(zone), operation = review?.operation;
  const reasoning = reasoningPlan(zone), writtenTask = reasoning ?? wordPlan(zone) ?? review, sheet = onSheet(writtenTask);
  const fingers = reasoning?.task === 'fingers', pose = asking || hasQuestionPair(zone);
  const cake = zone === '79-1.3', card = zone === '74-2', links = zone === '74-1.3' || track?.layout === 'lotus';
  const ids = groups.flat();
  const tool = pageTool(zone), grid = tool === 'grid';
  const paper = useWorkBox();
  const [active, setActive] = useState(start);
  const groupOf = (id: string) => groups.findIndex(row => row.includes(id));
  const group = groupOf(active);
  const [correction, setCorrection] = useState(place?.correction);
  const [editing, setEditing] = useState(place?.editing ?? false);
  const [message, setMessage] = useState('');
  const oralId = cake ? CAKE_QUESTION : ids[0];
  const [oral, setOral] = useState(() => card || cake ? decodeOral(written?.[oralId]) : '');
  const canZoom = !links && !cake && !sheet && !operation && !choice;
  const initial = place ? place.zoom : browse || grade.medal || !canZoom || markCell(start) || (card && oral) ? undefined : fingers ? ids[1]
    : pose && decodeOral(written?.[start]) ? groups[groupOf(start)][1] : start;
  const desk = usePaperDesk(initial, () => !!pen.current, dismiss, place?.top);
  // 铅笔打开附卷。首行上方留出第（4）问题干和大表末行，接着写时也让待写算式靠近卷首。
  useLayoutEffect(() => {
    const view = desk.question.current;
    if (!view || !browse || place || spec?.layout !== 'connections') return;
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
    if (ids.includes(id) || id === CAKE_QUESTION) {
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
  const marks = grid ? SQUARES_MARKS : groups.flatMap((_, g) =>
    times?.task === 'circles' || figure(g) && (!multiples || !g) ? [lessonExtras(zone, g)[1]] : []);
  const writable = !canZoom || desk.zoom ? ids.filter(id =>
    (!fingers || id !== ids[0]) && (!pose || !decodeOral(written?.[id]))) : linkIds;
  const input = usePaperPen({
    written: digitInk, pending, targets: [...marks, ...writable], readOnly,
    editOnDown: cake || sheet ? edit : undefined,
    replace: id => sheet ? id === correction : !cake && (grade.passed.includes(id) || retry.includes(id)),
    onActive(id) {
      if (ids.includes(id)) select(id);
      else if (grid) select(ids[SQUARES_MARKS.indexOf(id)]);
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
  if (cake && !oral.trim()) missing.unshift(CAKE_QUESTION);
  const ready = !!(items.length || waiting || (cake && oral.trim() && !grade.medal && !retry.length));
  const first = missing[0];
  const resume = () => {
    if (!first || pen.current || pending) return;
    dismiss();
    if (first === CAKE_QUESTION) {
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
      : practice?.task === 'homes' ? '我在看你安排的房间和方向…'
      : practice?.task === 'cars' ? '我在看你的两张分类表…'
      : practice?.task === 'poultry' ? '我在看你的算式、问题和解答…'
      : matching ? '我在看你的连线和得数…' : practice?.task === 'factsLife' ? '我在看你的计算和生活题…'
      : asking ? '我在看你的问题…' : links ? '我在看你连的线…' : cake || pose ? '我在看你的问题和解答…' : oral ? '我在看你的口诀…'
      : fingers ? '我在看你的手势和答案…' : sheet ? '我在看你的算式和答句…' : '我在看你的答案…';
    const fields = ids.filter(id => !markCell(id));
    const result = await submit(checking, () => grade.submitGroup(items, operation || choice ? undefined : capturePaper(root, fields), undefined, oral || undefined));
    if (!result?.verdict || ['unavailable', 'pending'].includes(result.verdict)) return;
    const review = afterHandIn(items, result.passed, retry, result.corrections);
    setRetry(review.retry);
    // 分类名称没写全时还不能核对张数，先回到缺的名称。
    const headers = practice?.task === 'classify' ? groups[0].slice(0, 4) : practice?.task === 'cars' ? groups[1].slice(0, 3) : [];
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
  const area = (id: string, label: string, kind: 'work' | 'marks', w: number, h: number) => {
    const free = kind === 'work';
    return <svg key={id} role="img" aria-label={label} data-cell={id}
      className={free ? 'bk-lesson-work' : 'bk-lesson-marks'}
      data-paper-ink={free ? '' : undefined} ref={free ? paper.ref : undefined}
      viewBox={free ? paper.box(at(id)) : `0 0 ${w} ${h}`} preserveAspectRatio="none"
      onPointerDown={e => {
        if (!free && times?.task !== 'circles' && e.pointerType === 'touch' && !pencil.erasing) return;
        down(e, id);
      }} onPointerMove={move} onPointerUp={end}
      onPointerCancel={end} onLostPointerCapture={end}>
      {paths(at(id), free ? 4 : 5, free ? WRITE_INK : '#b74c1e')}
    </svg>;
  };
  const slot = (g: number, i: number) => {
    const cell = cells.get(groups[g][i])!;
    const kind = answerKind(zone, cell.id);
    const size: BlankSize = ['fact', 'product', 'division', 'equation', 'question'].includes(kind) ? 'long' : sizes?.[g] ?? 'wide';
    return { cell, label: '第 ' + (ids.indexOf(cell.id) + 1) + ' 空', size, strokes: at(cell.id) };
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
  const flower = (field: (i: number) => React.ReactNode) => <div className="bk-lesson-flower">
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
  const blank = (text: string) => <span>{text}</span>;
  const gesture = { image, blocked, onSave: storeMove };
  const numbered = spec?.layout === 'custom' ? undefined : spec;
  const number = numbered?.badge ?? (card ? '★' : zone.split(/[.-]/).at(-1));
  const subheads = headings[zone]?.length > 1;
  const title = lessonHeading(zone);
  const question = (ids: string[], group: number) => {
    const field = (i: number) => fieldAt(group, i);
    const illustrate = () => illustration(group);
    const layout = lessonExtras(zone, group)[2];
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
    return <div className="bk-paper-row" data-group={group} key={ids[0]}>
      <div className="bk-lesson-stem">
        {subheads && <div className="bk-row-heading">{headings[zone][group]}</div>}
        {grid && <GridFigures input={input} at={at} field={field}/>}
        {track ? <TrackPaper plan={track} field={fieldAt} {...gesture} blocked={pending} edit={edit}
          pencil={pencil} ids={groups.flat()} at={at}/>
          : writtenTask ? <ReasoningTask plan={writtenTask} ids={ids} group={group}
          openAnswer={grade.openAnswers?.[ids.at(-1)!]}
          disabled={pending} field={field} illustrate={illustrate} at={at} change={change}/>
          : multiples ? <MultiplesPaper plan={multiples} group={desk.zoom ? groupOf(desk.zoom) : -1} field={fieldAt} illustration={illustrate}/>
          : activity ? <ActivityPaper {...gesture} blocked={blocked || pencil.erasing} zone={zone} active={ids.indexOf(active)}
          plan={activity} field={field} illustration={illustrate} at={at}/>
          : plan ? <DivisionPaper plan={plan} field={field} illustration={illustrate}/> : illustrate()}
        {share && <ShareObjects {...gesture} {...share} blocked={blocked || pencil.erasing} id={layout} marks={at(layout)} />}
        {links && !track && <LotusLinks key={String(pencil.erasing)} {...gesture} blocked={pending} edit={edit} pencil={pencil} ids={ids} at={at} />}
        {card && <div className="bk-lesson-cards">{blank('4')}{blank('7')}</div>}
        {zone === '79-1.1' && flower(field)}
      </div>
      <div className="bk-lesson-answers">
        {tool && tool !== 'grid' && tool !== 'keys' && <PageExercises kind={tool} group={group} ids={ids} field={field}/>}
        {assignment && <div className="bk-lesson-statement">{assignment}</div>}
        {wholeGroup(zone) && !plan && !writtenTask && <div className="bk-lesson-equation">
          {field(index)}{blank(division ? '÷' : '×')}{field(index + 1)}{blank('=')}{field(index + 2)}
        </div>}
        {spec?.layout === 'arithmetic' && <div className="bk-lesson-facts bk-arithmetic" data-cols={ids.length}>{ids.map((id, i) => {
          const expr = spec.expressions[groups.flat().indexOf(id)];
          return <div key={id}>{blank(expr.replace('-', '−') + ' =')}{field(i)}</div>;
        })}</div>}
        {arithmetic[zone] && <div className="bk-lesson-facts">{arithmetic[zone].map((expr, i) => {
          const [a, b] = expr.split('_');
          return <div key={expr}>{a && blank(a)}{field(i)}{b && blank(b)}</div>;
        })}</div>}
        {card && <div className="bk-lesson-card-answer">
          {!oral && <div className="bk-lesson-equation">{blank('4 × 7 =')}{field(0)}</div>}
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
    data-zone={zone} data-group={group} data-readonly={readOnly} data-erasing={pencil.erasing}
    {...desk.handlers} onPointerDown={stop} onPointerUp={stop} onPointerMove={stop} onPointerCancel={stop} onWheel={stop}>
    <button type="button" className="bk-page-close bk-square-exit" aria-label="返回课本" disabled={pending}
      onClick={() => { if (!pen.current) onClose(); }}>返回</button>
    <div className="bk-lesson-heading">
      <button type="button" className="bk-paper-number" aria-label={questionName(zone) + (showMedal ? '，已获得勋章' : '') + '，跟着老师学'} disabled={pending}
        data-medal={showMedal} onClick={() => {
          if (!pen.current) onGuide({ cell: active, editing, top: desk.question.current?.scrollTop, zoom, correction, retry });
        }}>{number}</button>
      <span>{title}</span>
    </div>
    <div className="bk-lesson-question" ref={desk.question}>
      {operation ? <OperationPaper operation={operation} ids={ids} active={active} select={select} correction={correction}
        blocked={pending} pencil={pencil} at={at} save={(id, strokes) => {
          if (pending) return;
          edit(); select(id); input.save(id, strokes);
        }}/>
        : distance ? <div className="bk-lesson-stem bk-relation-paper bk-distance-paper">
          <DistancePaper task={distance.task} {...choiceProps}/>
        </div>
        : campus ? <div className="bk-lesson-stem bk-relation-paper bk-campus-paper">
          <CampusPaper task={campus.task} {...choiceProps}/>
        </div>
        : sorting ? <div className="bk-lesson-stem bk-relation-paper bk-sorting-paper">
          <SortingPaper task={sorting.task} {...choiceProps}/>
        </div>
        : times ? <div className="bk-lesson-stem bk-relation-paper bk-times-paper">
          {moveTask ? <TimesChoice task={moveTask} ids={ids} active={active} correction={correction}
            disabled={pending} pencil={pencil} edit={edit} select={select} save={input.save} at={at}/>
            : <TimesPaper task={times.task} groups={groups} field={fieldAt} illustrate={illustration}
              disabled={pending} at={at} change={change} openAnswer={grade.openAnswers?.[ids.at(-1)!]}
              scratch={g => <div className="bk-times-scratch">{area(lessonExtras(zone, g)[1], '画圆', 'marks', 1000, 280)}</div>}/>}
        </div>
        : sharing ? <div className="bk-lesson-stem bk-relation-paper bk-division-work">
          {choice ? <SharingChoice task={sharing.task} ids={ids} active={active} correction={correction}
            disabled={pending} pencil={pencil} edit={edit} select={select} save={input.save} at={at}/>
            : <SharingPaper task={sharing.task} field={fieldAt} illustrate={illustration}/>}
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
        : spec?.layout === 'connections' ? <ProductPaper field={fieldAt}/>
        : spec?.layout === 'study' ? <StudyPaper plan={spec} field={fieldAt}/>
        : multiples || track || review ? question(groups[0], 0) : groups.map(question)}
    </div>
    <PaperReply bottom={!sheet && !cake} reply={reply} resume={resume} send={send}/>
    {zoom && <BlankZoom {...slot(groupOf(zoom), groups[groupOf(zoom)].indexOf(zoom))} input={input} pending={blocked}/>}
    {sheet && writtenTask && <AnswerSheet plan={writtenTask} ids={ids} at={at} input={input} correction={correction}/>}
    {cake && area(ids[0], '在白纸上写出算式', 'work', 1000, 500)}
    <div className="bk-page-note" role="status">{message}</div>
    {!pending && !readOnly && reply?.state !== 'confirm' && <PaperActions ready={ready} pencil={pencil}
      onSubmit={grade.medal ? undefined : check}/>}
  </div>;
});

export { lessonPaperShot } from './book-hand-in.ts';
