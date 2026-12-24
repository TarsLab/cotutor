/**
 * 互动数学课本的题号、原图和页边铅笔。逐题核对讲稿入口及手写区，
 * 未配齐的题沿用普通讲解。独立的三幅方格还需核对切拼工具。
 */
import { decodeMatch } from '../../schema/book-practice.ts';
import { reviewPlan } from '../../schema/book-review.ts';
import { distanceMove, operationFor, readCuts } from '../../schema/book-operations.ts';
import { pondEntries, pondLine } from '../../schema/book-track-steps.ts';
import { revealedAnswers } from '../../schema/book-lesson-steps.ts';
import { reflectionEntries } from '../../schema/book-relation-steps.ts';
import { usesFullPaper, sharingOperation, relationPlan, practicePlan, hasQuestionPair, connectionPlan, divisionExamples, activityPlan, answerKind, bookPlan, multiplesPlan, reasoningPlan, studyPlan, type AnswerKind } from '../../schema/book-activity.ts';
import { answerRegion, pageCellNames, printedCells } from '../../schema/book-reasoning.ts';
import { divisionPlan, questionName } from '../../schema/book-division.ts';
import type { SceneCell } from '../../chalk/index.ts';
import type { BookGuideArea } from '../../chalk/kit/book-guide.ts';
import type { BookInk, Box } from '../../schema/index.ts';
import { pageParts, pageGroups, pageNumber, pencilY, questionAnchor, PIANO_ZONE, SQUARES_ZONE, SQUARES_PAGE, type PagePart, type SquareProgress } from '../../schema/book-squares.ts';
import './book-practice-page.css';

export function practicePage(guides: BookGuideArea[]) {
  return guides.flatMap(area => {
    const { id: zone, page } = area;
    if (zone === SQUARES_ZONE || pageNumber(zone) !== page) return [];
    const parts = pageParts(zone);
    const groups = pageGroups(zone).map(g => g.map(id => page + '.' + id));
    const ids = pageCellNames(bookPlan(zone)!);
    if (area.regions.length !== ids.length || ids.some(id => !area.regions.some(r =>
      r.id === id && answerRegion(r, true)))) return [];
    const steps = area.script.methods[0].steps;
    const starts = steps.flatMap((s, i) => i === 0 || s.hit ? [i] : []);
    if (starts.length !== parts.length || parts.some((p, i) => starts[i] !== p.start)) return [];
    return [{ zone, area, parts, groups }];
  });
}
// 书上把「□○□＝□」印成四个格子。整行共用一支笔，触摸等号或任一格都落到同一答题框。
export type WritingCell = SceneCell & { equation?: true; response?: AnswerKind; checkbox?: boolean };
export function joinEquations(cells: SceneCell[], zones: string[] = []): WritingCell[] {
  const lines = zones.flatMap(zone => {
    const plan = multiplesPlan(zone);
    return plan?.lines?.map(line => line.map(id => plan.page + '.' + id)) ?? [];
  });
  const blanks = zones.flatMap(zone => {
    const plan = bookPlan(zone);
    if (!plan || !usesFullPaper(plan.layout) && plan.layout !== 'reasoning') return [];
    return printedCells(plan).map(id => ({ id: plan.page + '.' + id, response: answerKind(zone, id),
      checkbox: sharingOperation(zone) === 'check' || distanceMove(zone) === 'check',
      lengthUnit: plan.layout === 'lengthLesson' ? answerKind(zone, id) === 'unit' : plan.layout === 'practice' && plan.task === 'lengthUnits' }));
  });
  if (!lines.length && !blanks.length) return cells;
  const byId = new Map<string, WritingCell>(cells.map(cell => [cell.id, cell]));
  for (const { id, response, lengthUnit, checkbox } of blanks) {
    const cell = byId.get(id);
    if (!cell) continue;
    // 印刷括号的文字框可能只覆盖半行，按原中心给两个字留出同样的位置。
    if (lengthUnit) {
      const [l, t, r, b] = cell.box, x = (l + r) / 2, y = (t + b) / 2;
      byId.set(id, { ...cell, response, box: [x - 22.5, y - 15.5, x + 22.5, y + 15.5] });
    } else byId.set(id, { ...cell, response, ...(checkbox && { checkbox }) });
  }
  for (const line of lines) {
    if (!line.every(id => byId.has(id))) continue;
    const boxes = line.map(id => byId.get(id)!.box);
    const box: Box = [Math.min(...boxes.map(b => b[0])), Math.min(...boxes.map(b => b[1])),
      Math.max(...boxes.map(b => b[2])), Math.max(...boxes.map(b => b[3]))];
    byId.set(line[0], { id: line[0], box, kind: 'blank', equation: true });
    for (const id of line.slice(1)) byId.delete(id);
  }
  return [...byId.values()];
}
type Question = ReturnType<typeof practicePage>[number];

export function firstUnpassed(parts: PagePart[], passed: string[]) {
  // 表格从读表开始，答卷上的求助仍会直接进入所选格。
  const plan = parts.length ? bookPlan(parts[0].zone) : undefined;
  if (plan && !passed.length && usesFullPaper(plan.layout) && plan.layout !== 'study' &&
      (plan.layout !== 'practice' || !parts[0].cells.length)) return parts[0];
  if (plan?.layout === 'study' && (plan.task === 'triangle' || plan.task === 'divisionTable') ||
    plan?.layout === 'practice' && plan.task === 'classify') return parts[0];
  const next = parts.find(p => p.cells.some(id => !passed.includes(id)));
  if (!next) return parts[0];
  // 只剩一空时优先回到该空的专讲，避免重复前面已经做完的总讲。
  const left = next.cells.filter(id => !passed.includes(id));
  if (next.cells.length > 1 && left.length === 1) {
    return parts.find(p => p.cells.length === 1 && p.cells[0] === left[0]) ?? next;
  }
  return next;
}

/** 追问只给老师这一算式、琴键题干、一栏或数列当前一行的印刷原图。 */
export function pageQuestionBox(area: BookGuideArea, part: PagePart): Box | undefined {
  const plan = activityPlan(part.zone);
  if (plan?.layout === 'baskets') return [area.box[0], area.box[1], area.box[2], plan.picture[4]];
  if (area.page !== SQUARES_PAGE || part.zone === PIANO_ZONE) return area.box;
  if (part.zone === '76-1.5') return part.cells[0].includes('上') ? [148, 829, 656, 856] : [148, 870, 881, 897];
  const hit = area.script.methods[0].steps[part.start]?.hit;
  return hit ? area.script.targets?.[hit]?.[0] : undefined;
}

/** 同一段演示可能已讲出同一栏的两个空，或经过本行前面的空，分格记帮助。 */
export function pageHelp(part: PagePart, progress: SquareProgress, remember: (cell: string, p: SquareProgress) => void) {
  if (progress.phase === 'write' || progress.phase === 'submitted') return;
  // 翻卡另出一轮，蛋糕题由孩子自拟。跟过例题不表示看过自己这题的得数。
  if (part.zone === '74-2' || part.zone === '79-1.3' || reviewPlan(part.zone)?.task === 'cube' || divisionPlan(part.zone)?.layout === 'game') {
    for (const cell of pageGroups(part.zone).flat()) remember(pageNumber(part.zone) + '.' + cell, { phase: 'group' });
    return;
  }
  if (practicePlan(part.zone) && part.cells.length && hasQuestionPair(part.zone, part.cells[0])) {
    for (const id of part.cells) remember(id, { phase: 'group' });
    return;
  }
  const step = progress.step ?? 0;
  const shown = revealedAnswers(part, step);
  if (shown) {
    // 附卷的除法只挑两组乘数示范。共享求助入口的其余算式仍是孩子独立写的。
    if (!divisionExamples(part.zone, part.start)) {
      for (const id of part.cells) if (!shown.includes(id)) remember(id, { phase: 'group' });
    }
    for (const id of shown) remember(id, { phase: 'result' });
    return;
  }
  if (divisionPlan(part.zone)?.layout === 'array' && progress.phase === 'fill') {
    for (const cell of pageGroups(part.zone).flat()) remember(pageNumber(part.zone) + '.' + cell, progress);
    return;
  }
  if (part.zone === '76-1.5') {
    const row = pageGroups(part.zone).find(g => g.some(id => part.cells.includes(SQUARES_PAGE + '.' + id)))!;
    for (const id of row.slice(0, step)) remember(SQUARES_PAGE + '.' + id, { phase: 'result' });
  }
  for (const [i, id] of part.cells.entries()) {
    if (part.zone === '76-1.2' && i === 1 && progress.phase === 'result') continue;
    if (part.zone === '76-1.4' && step === 1 && i === part.cells.length - 1) remember(id, { phase: 'result' });
    else remember(id, progress);
  }
}

/** 原书空格本身就是作答入口。另附答卷的题在同侧页边留一支铅笔。 */
export function PageMarks({ questions, squares, ink, written, earned, onLearn, onWrite }: {
  questions: Question[]; squares?: BookGuideArea; ink?: BookInk['cells']; written: (zone: string) => boolean; earned: (zone: string) => boolean;
  onLearn: (zone: string, start?: number) => void; onWrite: (zone: string) => void;
}) {
  const areas = questions.map(q => q.area);
  if (squares) areas.push(squares);
  // 单行题的题号下方放不下铅笔。同一张纸上的铅笔一起借右页边，避免遮住题号或题干。
  const rightMargin = new Set(areas.filter(area => {
    const y = pencilY(area.id);
    return connectionPlan(area.id)?.task === 'products' || y !== undefined && Math.abs(y - questionAnchor(area.id, area.box)[1]) * area.sy < 52;
  }).map(area => area.page));
  return <>
    {areas.sort((a, b) => a.top - b.top || a.box[1] - b.box[1]).map(area => {
      const [x, y] = questionAnchor(area.id, area.box);
      return <button key={area.id} type="button" className="bk-page-number" data-zone={area.id}
        data-column={bookPlan(area.id)?.kind === 'column' && !earned(area.id) &&
          studyPlan(area.id)?.task !== 'history' || undefined}
        aria-label={title(area.id) + (earned(area.id) ? '已得勋章，再听一遍' : '跟着学')}
        style={{ left: x, top: area.top + area.sy * y }}
        onPointerDown={e => e.stopPropagation()} onClick={() => onLearn(area.id)}>
        <svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="10" fill="white" /><path fill="#0b83af" d="M7 5L15 10L7 15Z" /></svg>
      </button>;
    })}
    {questions.map(({ area, zone }) => {
      const plan = bookPlan(zone);
      if (plan?.layout !== 'lotus') return null;
      return pondEntries(plan, area.script).map(({ hit, start, box: [l, t, r, b] }) =>
        <button key={zone + '/' + start} type="button" className="bk-pond-flower"
          aria-label={hit + '，找荷叶'} onPointerDown={e => e.stopPropagation()} onClick={() => onLearn(zone, start)}
          style={{ left: l, top: area.top + t * area.sy, width: r - l, height: (b - t) * area.sy }}>
          <svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="10" fill="white" /><path fill="#0b83af" d="M7 5L15 10L7 15Z" /></svg>
        </button>);
    })}
    {questions.map(({ area, zone, parts }) => {
      const model = relationPlan(zone)?.model;
      if (model?.kind !== 'reflection') return null;
      // 在页边选行，不挡原书右侧涂花和下方自由书写。题号与各行都可单独收起。
      return reflectionEntries(model).map(({ label, y }, i) =>
        <button key={zone + '/' + i} type="button" className="bk-reflection-row" data-row={i}
          style={{ top: area.top + area.sy * y }}
          aria-label={label + '，想一想'} onPointerDown={e => e.stopPropagation()}
          onClick={() => onLearn(zone, parts[i + 1].start)}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="#fff"/>
            <path d="M9 6.5 17 12 9 17.5Z" fill="#167699"/></svg>
        </button>);
    })}
    {questions.map(({ area, zone }) => {
      const row = area.regions[0]?.box;
      const y = zone === PIANO_ZONE && row ? (row[1] + row[3]) / 2 : pencilY(zone);
      if (y === undefined) return null;
      const used = written(zone);
      return <button key={zone} type="button" className="bk-page-pencil" data-zone={zone} data-written={used}
        data-right-margin={rightMargin.has(area.page) || undefined}
        aria-label={title(zone) + (earned(zone) ? '看答卷' : used ? '接着写' : '自己写')}
        style={{ top: area.top + area.sy * y }}
        onPointerDown={e => e.stopPropagation()} onClick={() => onWrite(zone)}>
      <svg viewBox="0 0 48 50" aria-hidden="true" fill="none" strokeLinecap="round" strokeLinejoin="round">
        <g transform="translate(8 38) rotate(40)" stroke="currentColor" strokeWidth="1.65">
          <path d="M-6-34H6V-7L0 3-6-7Z" fill="#ffe4b5" /><path d="M-6-34H6V-7l-3-2-3 2-3-2-3 2Z" fill="#f7bb49" />
          <path d="M-3-31v20" stroke="#ffe798" strokeWidth="3" /><path d="M-6-31v-6q0-4 4-4h4q4 0 4 4v6" fill="#f28974" />
          <path d="M-6-34H6v4H-6Z" fill="#d6e0e6" /><path d="M-2 0H2L0 3Z" fill="currentColor" />
        </g>
        {used && <path d="M7 44q11-5 21-4t-2 4q-7 3 14-1" stroke="#235eaf" strokeWidth="2.3" />}
      </svg>
      </button>;
    })}
    {questions.map(q => (q.zone === '74-1.3' || bookPlan(q.zone)?.layout === 'lotus' ||
      practicePlan(q.zone)?.task === 'matchFacts') && ink && <BookLinks key={q.zone} q={q} ink={ink} />)}
    {ink && questions.map(q => operationFor(q.zone)?.kind === 'partition' &&
      <BookPartitions key={q.zone} q={q} ink={ink}/>)}
    <PageBlanks questions={questions} />
  </>;
}

// 贴合教材上三个蓝框的内边缘，坐标是原页千分比。线层不拦截课本圈画。
function BookPartitions({ q, ink }: { q: Question; ink: BookInk['cells'] }) {
  const { top, sy } = q.area;
  const grid = operationFor(q.zone);
  if (grid?.kind !== 'partition') return null;
  const boxes = [[169, 359], [443, 634], [717, 907]];
  return <svg aria-hidden="true" width="1000" height={1000 * sy} viewBox="0 0 1000 1000"
    preserveAspectRatio="none" style={{ position: 'absolute', left: 0, top, pointerEvents: 'none' }}>
    {q.groups.flat().map((id, i) => {
      const [left, right] = boxes[i];
      const x = (col: number) => left + (right - left) * col / grid.cols;
      const y = (row: number) => 679 + 67 * row / grid.rows;
      return readCuts(ink[id], grid).map(([a,b,c,d], j) => <line key={id + '/' + j} data-cut={id}
        x1={x(a)} y1={y(b)} x2={x(c)} y2={y(d)} stroke="#165975" strokeWidth="2.5" strokeLinecap="round"
        vectorEffect="non-scaling-stroke"/>);
    })}
  </svg>;
}

/** 折起答卷仍能沿着自己的线看两端，线只画在两排之间，避开花里的数字。 */
function BookLinks({ q, ink }: { q: Question; ink: BookInk['cells'] }) {
  const { top, sy } = q.area;
  const p = bookPlan(q.zone);
  // 算式在两侧，口诀在中间。同一句有多个端点时略微错开，线不盖住括号和口诀。
  if (p?.layout === 'practice' && p.task === 'matchFacts') {
    const y = (i: number) => 643.5 + i * 54.3;
    return <svg aria-hidden="true" width="1000" height={1000 * sy} viewBox="0 0 1000 1000"
      preserveAspectRatio="none" style={{ position: 'absolute', left: 0, top, pointerEvents: 'none' }}>
      {q.groups.map(([, id], i) => {
        const target = decodeMatch(ink[id]);
        if (target < 0) return null;
        const left = i < 5, row = i % 5;
        return <line key={id} data-link={id} x1={left ? 351 : 710} y1={y(row)}
          x2={left ? 422 : 617} y2={y(target) + (row - 2) * 2.5}
          stroke="#165975" strokeWidth="2.4" strokeLinecap="round" vectorEffect="non-scaling-stroke"/>;
      })}
    </svg>;
  }
  if (p?.layout === 'lotus') return <svg aria-hidden="true" width="1000" height={1000 * sy}
    viewBox="0 0 1000 1000" preserveAspectRatio="none" style={{ position: 'absolute', left: 0, top, pointerEvents: 'none' }}>
    {q.groups.flat().map((id, i) => {
      const end = ink[id]?.[0]?.[0];
      if (!end || end[0] !== i || !Number.isInteger(end[1]) || end[1] < 0 || end[1] >= p.flowers.length) return null;
      const [[x, y], [u, v]] = pondLine(i, end[1]);
      return <line key={id} data-link={id} x1={x} y1={y} x2={u} y2={v}
        stroke="#165975" strokeWidth="2.6" strokeLinecap="round" vectorEffect="non-scaling-stroke"/>;
    })}
  </svg>;
  const x = (i: number) => 225 + i * 149.5;
  return <svg aria-hidden="true" width="1000" height={72 * sy} viewBox="0 0 1000 72" preserveAspectRatio="none"
    style={{ position: 'absolute', left: 0, top: top + 529 * sy, pointerEvents: 'none' }}>
    {q.groups[0].map((id, i) => {
      const end = ink[id]?.[0]?.[0];
      if (!end || end[0] !== i || !Number.isInteger(end[1]) || end[1] < 0 || end[1] >= q.groups[0].length) return null;
      return <line key={id} data-link={id} x1={x(i)} y1="70" x2={x(end[1])} y2="2"
        stroke="#165975" strokeWidth="2.6" strokeLinecap="round" vectorEffect="non-scaling-stroke" />;
    })}
  </svg>;
}

function title(zone: string) {
  return bookPlan(zone)?.layout !== 'custom' ? questionName(zone) + '，' : zone === '74-2' ? '数学游戏，' : '第 ' + zone.slice(-1) + ' 题，';
}

function PageBlanks({ questions }: { questions: Question[] }) {
  return <div aria-hidden="true" style={{ pointerEvents: 'none', color: '#287085' }}>
    {questions.map(({ area, zone }) => {
      const { top, sy } = area;
      if (zone !== '76-1.1' && zone !== PIANO_ZONE && zone !== '74-1.1' && divisionPlan(zone)?.layout !== 'family'
        && bookPlan(zone)?.layout !== 'arithmetic' && reasoningPlan(zone)?.task !== 'pairs') return null;
      return <div key={zone}>
        {area.regions.map(({ id, box: [l, t, r, b] }) =>
          <div key={id} className="bk-page-mark" data-cell={area.page + '.' + id} style={{
            position: 'absolute', left: l, top: top + t * sy, width: r - l, height: (b - t) * sy,
            borderBottom: '1.5px solid #84b7c6', lineHeight: (b - t) * sy + 'px', fontSize: 21,
          }}>
            {zone === '76-1.2' && <><span style={{ position: 'absolute', right: '108%', whiteSpace: 'nowrap' }}>{id.slice(-2)}</span>
              <span style={{ position: 'absolute', left: '108%' }}>个</span></>}
          </div>)}
      </div>;
    })}
  </div>;
}
