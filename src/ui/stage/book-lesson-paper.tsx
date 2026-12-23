/**
 * 数学原书的独立作答。点题面选空，在固定位置放大手写，应用题另铺全宽答卷。
 * 有依赖的空连同算式一起交，其他答案可以分次交。圈画和分物不算答案。
 */
import { forwardRef, useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { afterHandIn, collectAnswers } from './book-paper-batch.ts';
import type { SceneCell } from '../../chalk/index.ts';
import type { BookInk } from '../../schema/index.ts';
import { CAKE_QUESTION, decodeOral, encodeOral, lessonExtras, SQUARES_MARKS, SQUARES_ZONE, wholeGroup, type BlankSize } from '../../schema/book-squares.ts';
import type { useSquareGrade } from './book-square-grade.ts';
import { divisionPlan, questionName } from '../../schema/book-division.ts';
import { activityPlan, answerKind, multiplesPlan, reasoningPlan } from '../../schema/book-activity.ts';
import { AnswerSheet, onSheet, ReasoningTask } from './book-reasoning-paper.tsx';
import { MultiplesPaper } from './book-multiples-paper.tsx';
import { ActivityPaper } from './book-activity-paper.tsx';
import { DivisionPaper } from './book-division-paper.tsx';
import { GridFigures, PageExercises } from './book-page-pad.tsx';
import { BlankTarget, BlankZoom } from './book-blank.tsx';
import { WRITE_INK } from './cell-pad.tsx';
import { capturePaper } from './book-hand-in.ts';
import { PaperActions } from './book-paper-actions.tsx';
import { GroupArrows, usePaperTurns, type GroupMemory } from './book-paper-turns.tsx';
import { PaperReply, usePaperFeedback } from './book-paper-feedback.tsx';
import type { GridVoice } from './book-grid-voice.ts';
import { LotusLinks, PaperCrop, type PaperImage, ShareObjects } from './lesson-paper-tools.tsx';
import { usePaperPen } from './paper-pen.ts';
import './book-lesson-paper.css';

type Ink = BookInk['ink'];
interface Props extends PaperImage {
  voice?: GridVoice;
  zone: string; group: number; start: string; size: BlankSize; cells: SceneCell[];
  written?: BookInk['cells']; grade: ReturnType<typeof useSquareGrade>;
  paperCell(id: string): SceneCell | undefined;
  onWrite(cell: string): void; save(id: string, ink: Ink): void;
  groups?: string[][]; onFlip(id: string): void;
  onSubmit(): void; onGuide(): void; onClose(): void;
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

// 每组独立接笔、翻页。讲评和待订正的位置属于整道题，跨组定位时保留。
export const LessonPaper = forwardRef<HTMLDivElement, Props>(function LessonPaper(props, ref) {
  const feedback = usePaperFeedback(props.voice, props.grade.medal);
  const [retry, setRetry] = useState<string[]>([]);
  const memory = useRef<GroupMemory>(new Map());
  const previous = useRef(props.group);
  useLayoutEffect(() => { previous.current = props.group; }, [props.group]);
  return <GroupPaper key={props.group} {...props}
    ref={ref} feedback={feedback} retry={retry} setRetry={setRetry} memory={memory.current} from={previous.current}/>;
});

const GroupPaper = forwardRef<HTMLDivElement, Props & {
  memory: GroupMemory; from: number; feedback: ReturnType<typeof usePaperFeedback>;
  retry: string[]; setRetry: React.Dispatch<React.SetStateAction<string[]>>;
}>(function GroupPaper({
  zone, group, start, size, cells, paperCell, grade, voice, written, crop, sy, onWrite, save, onSubmit, onGuide, onClose,
  groups = [], memory, from, onFlip, feedback, retry, setRetry,
}, ref) {
  const plan = divisionPlan(zone);
  const activity = activityPlan(zone), multiples = multiplesPlan(zone);
  const reasoning = reasoningPlan(zone), sheet = onSheet(reasoning);
  const fingers = reasoning?.task === 'fingers', pose = reasoning?.task === 'pose';
  const cake = zone === '79-1.3', card = zone === '74-2', links = zone === '74-1.3';
  const row = wholeGroup(zone), ids = cells.map(c => c.id);
  const grid = zone === SQUARES_ZONE, pageExercise = !grid && zone.startsWith('76-');
  const marks = lessonExtras(zone, group)[1];
  const paper = useWorkBox();
  const [active, setActive] = useState(start);
  const [correction, setCorrection] = useState<string>();
  const [editing, setEditing] = useState(false);
  const { reply, pending, submit, dismiss, showMedal } = feedback;
  const [message, setMessage] = useState('');
  const [printing, setPrinting] = useState<number[]>();
  const printRoot = useRef<HTMLDivElement>(null);
  const oralId = cake ? CAKE_QUESTION : ids[0];
  const [oral, setOral] = useState(() => card || cake ? decodeOral(written?.[oralId]) : '');
  const allPassed = ids.every(id => grade.passed.includes(id));
  const cakeAnswer = cake && allPassed ? grade.openAnswers?.[ids[0]] : undefined;
  const readOnly = allPassed && !editing;
  const blocked = pending || readOnly;
  const edit = () => {
    dismiss();
    if (!readOnly) return;
    setEditing(true);
    if (row) setRetry(old => [...old.filter(id => !ids.includes(id)), ...ids]);
  };
  const select = (id: string) => { setActive(id); onWrite(id); };
  const commit = (id: string, strokes: Ink) => {
    dismiss();
    setCorrection(undefined);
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
    input.save(id, strokes);
  };
  // 口诀的键盘听写和手写得数是同一个答案，编码后的文字不能当笔迹画在数字上。
  const digitInk = card && decodeOral(written?.[oralId]) ? { ...written, [oralId]: [] } : written;
  // 只看当前卷真正能擦的区域。分物的摆法、听写编码和上组笔迹都不能唤出橡皮。
  const figure = (index: number) => activity && 'picture' in activity ? activity.picture : picture(zone, index);
  const targets = grid ? [...ids, ...SQUARES_MARKS] : figure(group) ? [...ids, marks]
    : fingers || (pose && decodeOral(written?.[ids[0]])) ? ids.slice(1) : ids;
  const input = usePaperPen({
    written: digitInk, pending, targets, readOnly,
    editOnDown: cake || sheet ? edit : undefined,
    replace: id => sheet ? id === correction : !cake && (grade.passed.includes(id) || retry.includes(id)),
    onActive(id) {
      if (ids.includes(id)) select(id);
      else if (grid) select(ids[SQUARES_MARKS.indexOf(id)]);
    },
    onFull() { setMessage('纸上写满了，可以用橡皮擦一擦。'); },
    onSave: commit,
  });
  const { down, move, end, ink, pen, pencil } = input;
  const turns = usePaperTurns({ groups, group, active, memory, disabled: pending,
    busy: () => !!pen.current, voice, passed: grade.passed, onFlip(id) { feedback.reset(); onFlip(id); } });
  useLayoutEffect(() => {
    if (from === group || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const node = turns.question.current!;
    const row = node.querySelector('.bk-times-rows');
    for (const el of row ? [row] : [...node.children]) {
      el.animate([{ translate: '0 ' + Math.sign(group - from) * 36 + 'px', opacity: .45 }, { translate: '0 0', opacity: 1 }],
        { duration: 235, easing: 'ease-out' });
    }
  }, [group]);
  const at = (id: string) => ink[id] ?? digitInk?.[id] ?? [];
  const change = (id: string, strokes: Ink) => {
    if (pen.current || pending) return;
    edit();
    input.save(id, strokes);
    select(strokes.length ? ids[1] : ids[0]);
  };
  const answer = (cell: string) => card && oral ? encodeOral(oral) : at(cell);
  const batches = collectAnswers(groups.length ? groups : [ids], row, grade.passed, retry, answer);
  const here = batches.find(batch => batch.index === group);
  const single = batches[0]?.index;
  const scope = !turns.multiple || !batches.length ? undefined : batches.length > 1 ? '共 ' + batches.length + ' 组'
    : here ? '本组' : !multiples ? '第 ' + (single + 1) + ' 组'
    : single + 2 + (multiples.motif === 'tangram' ? ' 个拼图' : ' 朵花');
  const ready = !!batches.length && (!(cake || oral) || !!oral.trim());
  const check = async (root: HTMLElement, only = false) => {
    if (pending || pen.current || !ready || (only && !here)) return;
    const rows = only ? [here!] : batches;
    const items = rows.flatMap(batch => batch.items);
    const indexes = rows.map(batch => batch.index);
    pencil.write(); setMessage(''); onSubmit();
    const checking = rows.length > 1 ? '我在看你写的' + rows.length + '组答案…'
      : links ? '我在看你连的线…' : cake || pose ? '我在看你的问题和解答…' : oral ? '我在看你的口诀…'
      : fingers ? '我在看你的手势和答案…' : sheet ? '我在看你的算式和答句…'
      : row ? '我在看你写的算式…' : items.length > 1 ? '我在看这几处答案…' : '我在看你的答案…';
    const result = await submit(checking, () => {
      if (rows.length === 1 && here && !only) return grade.submitGroup(items, capturePaper(root, ids), undefined, oral || undefined);
      // 离屏排出本次涉及的各行。题图在 layout effect 就绪，全程不切换孩子看到的那一组。
      try {
        flushSync(() => setPrinting(indexes));
        const sheet = capturePaper(printRoot.current!, rows.flatMap(batch => batch.cells));
        return grade.submitGroup(items, sheet);
      } finally { setPrinting(undefined); }
    });
    if (!result?.verdict || result.verdict === 'unavailable' || result.verdict === 'pending') return;
    const review = afterHandIn(rows, result.passed, retry);
    setRetry(review.retry);
    const next = result.corrections?.find(id => review.retry.includes(id)) ?? review.next;
    setCorrection(next);
    if (next && !ids.includes(next)) {
      memory.set(group, active);
      onFlip(next);
    } else if (next) select(next);
    else if (!result.medal && result.verdict === 'correct' && ids.every(id => result.passed.includes(id))) {
      setEditing(false);
      turns.advance(result.passed, result.spoken);
    } else if (result.medal) setEditing(false);
  };
  const area = (id: string, label: string, kind: 'work' | 'marks', w: number, h: number) => {
    const free = kind === 'work';
    return <svg key={id} role="img" aria-label={label} data-cell={id}
      className={free ? 'bk-lesson-work' : 'bk-lesson-marks'}
      data-paper-ink={free ? '' : undefined} ref={free ? paper.ref : undefined}
      viewBox={free ? paper.box(at(id)) : `0 0 ${w} ${h}`} preserveAspectRatio="none"
      onPointerDown={e => {
        if (turns.multiple && e.pointerType === 'touch' && !pencil.erasing) return;
        down(e, id);
      }} onPointerMove={move} onPointerUp={end}
      onPointerCancel={end} onLostPointerCapture={end}>
      {paths(at(id), free ? 4 : 5, free ? WRITE_INK : '#b74c1e')}
    </svg>;
  };
  const slot = (i: number, cell = cells[i]) => {
    const kind = answerKind(zone, cell.id);
    const shape: BlankSize = ['fact', 'product', 'division', 'equation', 'question'].includes(kind) ? 'long' : size;
    return { cell, label: '第 ' + (i + 1) + ' 空', size: shape, strokes: at(cell.id) };
  };
  const current = fingers || (pose && decodeOral(at(ids[0]))) ? ids[1] : active;
  const field = (i: number) => <BlankTarget {...slot(i)} active={current === ids[i]} disabled={pending}
    checking={pending && here?.items.some(item => item.cell === ids[i])}
    onPick={() => {
      if (pen.current) return;
      edit(); setMessage(''); select(ids[i]);
    }}/>;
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
  const blank = (text: string) => <span>{text}</span>;
  const gesture = { image, blocked, onSave: storeMove };
  const numbered = reasoning ?? multiples ?? activity ?? plan;
  const number = numbered?.badge ?? (card ? '★' : zone.split(/[.-]/).at(-1));
  const printField = (g: number, i: number) => {
    const cell = paperCell(groups[g][i]);
    if (!cell) throw new Error('交卷图缺少原书格');
    return <BlankTarget {...slot(i, cell)} active={false} disabled onPick={() => {}}/>;
  };
  // 屏幕和交卷图使用同一份题干、图示和作答格。数轴和口诀表由各行共用。
  const question = (group: number, ids: string[], field: (i: number) => React.ReactNode, printGroups?: number[]) => {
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
    return <>
      <div className="bk-lesson-stem">
        <div className="bk-lesson-heading">
          {!printGroups && <button type="button" className="bk-paper-number" aria-label={questionName(zone) + (showMedal ? '，已获得勋章' : '') + '，跟着老师学'} disabled={pending}
            data-medal={showMedal} onClick={() => { if (!pen.current) onGuide(); }}>{number}</button>}
          {(!printGroups || !(pageExercise || reasoning) || group === printGroups[0]) && blank(numbered?.heading ?? headings[zone][group] ?? headings[zone][0])}
          {!printGroups && turns.multiple && !multiples && <GroupArrows group={group} count={groups.length} disabled={pending} turn={turns.turn}/>}
        </div>
        {grid && <GridFigures input={input} at={at} field={field}/>}
        {reasoning ? <ReasoningTask plan={reasoning} ids={ids} group={group} printing={!!printGroups}
          openAnswer={grade.openAnswers?.[ids.at(-1)!]}
          disabled={pending || !!printGroups} field={field} illustrate={illustrate} at={at} change={change}/>
          : multiples ? <MultiplesPaper plan={multiples} group={group} field={field} illustration={illustrate} paperCell={paperCell} at={at}
          disabled={pending} onFlip={turns.turn} printGroups={printGroups} printField={printField}/>
          : activity ? <ActivityPaper {...gesture} blocked={blocked || pencil.erasing} zone={zone} active={ids.indexOf(active)}
          plan={activity} field={field} illustration={illustrate} at={at}/>
          : plan ? <DivisionPaper plan={plan} field={field} illustration={illustrate}/> : illustrate()}
        {share && <ShareObjects {...gesture} {...share} blocked={blocked || pencil.erasing} id={layout} marks={at(layout)} />}
        {links && <LotusLinks key={String(pencil.erasing)} {...gesture} blocked={pending} edit={edit} pencil={pencil} ids={ids} at={at} />}
        {card && <div className="bk-lesson-cards">{blank('4')}{blank('7')}</div>}
        {zone === '79-1.1' && flower()}
      </div>
      <div className="bk-lesson-answers">
        {pageExercise && <PageExercises zone={zone} group={group} ids={ids} field={field}/>}
        {assignment && <div className="bk-lesson-statement">{assignment}</div>}
        {row && !plan && !reasoning && <div className="bk-lesson-equation">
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
        {cake && <div className="bk-cake-question">
          {say('用键盘听写或写下你的问题')}
          {cakeAnswer?.value && <span className="bk-open-answer" data-paper-nav="">
            答：{cakeAnswer.value}<span className="bk-open-unit">{cakeAnswer.unit}</span>。
          </span>}
        </div>}
      </div>
    </>;
  };
  const zoom = !links && !cake && !oral && !sheet;
  const stop = (e: React.SyntheticEvent) => e.stopPropagation();
  return <div className={'bk-page-pad bk-answer-paper bk-lesson-paper' + (grid ? ' bk-grid-paper' : '')} ref={ref}
    data-zoom={zoom} data-task={reasoning?.task} data-sheet={sheet} data-feedback={reply?.state}
    data-zone={zone} data-group={group} data-readonly={readOnly} data-erasing={pencil.erasing}
    onPointerDownCapture={turns.cancel} onPointerDown={stop} onPointerUp={stop} onPointerMove={stop} onPointerCancel={stop} onWheel={stop}>
    <button type="button" className="bk-page-close bk-square-exit" aria-label="返回课本" disabled={pending}
      onClick={() => { if (!pen.current) onClose(); }}>返回</button>
    <div className="bk-lesson-question" ref={turns.question} {...turns.handlers}>
      {question(group, ids, field)}
    </div>
    {printing && <div className="bk-paper-print" aria-hidden="true" ref={printRoot}>
      {(multiples ? printing.slice(0, 1) : printing).map(g => <div className="bk-lesson-question" key={g}>
        {question(g, groups[g], i => printField(g, i), printing)}
      </div>)}
    </div>}
    <PaperReply reply={reply}/>
    {zoom && <BlankZoom {...slot(ids.indexOf(current))} input={input} pending={blocked}/>}
    {sheet && reasoning && <AnswerSheet plan={reasoning} ids={ids} at={at} input={input} correction={correction}/>}
    {cake && area(ids[0], '在白纸上写出算式', 'work', 1000, 500)}
    <div className="bk-page-note" role="status">{message}</div>
    {!pending && (!readOnly || ready || !grade.medal && turns.resume) && <PaperActions ready={ready} pencil={pencil}
      scope={scope}
      onSubmit={allPassed && !ready ? undefined : check}
      onCurrent={batches.length > 1 && here ? root => check(root, true) : undefined}
      onResume={!ready && allPassed && !grade.medal ? turns.resume : undefined}/>}
  </div>;
});

export { lessonPaperShot } from './book-hand-in.ts';
