/**
 * 互动数学课本的题号、原图和页边铅笔。印刷答格直接落笔，附卷才另设铅笔。
 */
import { illustrationTask, illustrationPlan } from '../../schema/book-illustration.ts';
import type { Question } from './book-practice-questions.ts';
import { pageTool } from '../../schema/book-page-steps.ts';
import { matchGroup, printedMatch } from '../../schema/book-practice-lines.ts';
import { decodeMatch } from '../../schema/book-practice.ts';
import { distanceMove, operationFor, readCuts } from '../../schema/book-operations.ts';
import { pondEntries, pondLine } from '../../schema/book-track-steps.ts';
import { explorePlan, usesFullPaper, sharingOperation, relationPlan, practicePlan, connectionPlan, answerKind, bookPlan, multiplesPlan, reasoningPlan, studyPlan, type AnswerKind } from '../../schema/book-activity.ts';
import type { MathBlank } from '../../schema/book-math-lesson.ts';
import { printedCells } from '../../schema/book-reasoning.ts';
import { divisionPlan, questionName } from '../../schema/book-division.ts';
import type { SceneCell } from '../../chalk/index.ts';
import type { BookInk, Box } from '../../schema/index.ts';
import { pencilY, questionAnchor } from '../../schema/book-squares.ts';
import { PrintedColors } from './book-explore-paint.tsx';
import './book-practice-page.css';

// 书上把「□○□＝□」印成四个格子。整行共用一支笔，触摸等号或任一格都落到同一答题框。
export type WritingCell = SceneCell & { equation?: true; response?: AnswerKind; checkbox?: boolean;
  option?: Extract<MathBlank, { kind:'choice'|'integers'|'placeKeys'|'longDigits'|'decimalKeys'|'letterKeys'|'terms'|'trialMarks'|'formulaKeys' }> };
export function joinEquations(cells: SceneCell[], zones: string[] = []): WritingCell[] {
  const lines = zones.flatMap(zone => {
    const plan = multiplesPlan(zone);
    return plan?.lines?.map(line => line.map(id => plan.page + '.' + id)) ?? [];
  });
  const blanks = zones.flatMap(zone => {
    const plan = bookPlan(zone);
    if (!plan || !usesFullPaper(plan.layout) && plan.layout !== 'reasoning') return [];
    const options = new Map<string, WritingCell['option']>();
    if (plan.layout === 'mathLesson') {
      const ids = plan.groups.flat();
      plan.parts.forEach((part, i) => part.blanks.forEach((blank, j) => {
        if (blank.kind === 'integers' || blank.kind === 'placeKeys' || blank.kind === 'longDigits' || blank.kind === 'decimalKeys' || blank.kind === 'letterKeys' || blank.kind === 'terms' || blank.kind === 'trialMarks' || blank.kind === 'formulaKeys' || blank.kind === 'choice' && blank.onPage) options.set(ids[plan.fields[i][j]], blank);
      }));
    }
    return printedCells(plan).map(id => ({ id: plan.page + '.' + id, response: answerKind(zone, id), option: options.get(id),
      checkbox: sharingOperation(zone) === 'check' || distanceMove(zone) === 'check',
      lengthUnit: plan.layout === 'lengthLesson' ? answerKind(zone, id) === 'unit' : plan.layout === 'practice' && plan.task === 'lengthUnits' }));
  });
  if (!lines.length && !blanks.length) return cells;
  const byId = new Map<string, WritingCell>(cells.map(cell => [cell.id, cell]));
  for (const { id, response, lengthUnit, checkbox, option } of blanks) {
    const cell = byId.get(id);
    if (!cell) continue;
    // 印刷括号的文字框可能只覆盖半行，按原中心给两个字留出同样的位置。
    if (lengthUnit) {
      const [l, t, r, b] = cell.box, x = (l + r) / 2, y = (t + b) / 2;
      byId.set(id, { ...cell, response, box: [x - 22.5, y - 15.5, x + 22.5, y + 15.5] });
    } else byId.set(id, { ...cell, response, ...(option && { option }), ...(checkbox && { checkbox }) });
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

// 相邻两道短题可以只隔一行。放大热区时仍各占半个行距，横向保留整块可点的页边。
function pencilSpaces(areas: Question['area'][]) {
  const points = areas.flatMap(({ id, page, sy }) => {
    const plan = bookPlan(id);
    return plan?.layout === 'mathLesson' && plan.pencil !== undefined
      ? [{ id, page, y: plan.pencil * sy }] : [];
  }).sort((a, b) => a.page - b.page || a.y - b.y);
  const spaces = new Map<string, number>();
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i];
    if (a.page !== b.page || b.y === a.y) continue;
    const gap = b.y - a.y;
    spaces.set(a.id, Math.min(spaces.get(a.id) ?? gap, gap));
    spaces.set(b.id, gap);
  }
  return spaces;
}

/** 原书空格本身就是作答入口。另附答卷的题在同侧页边留一支铅笔。 */
export function PageMarks({ questions, ink, written, earned, onLearn, onWrite, mark }: {
  mark?(id: string, strokes: BookInk['ink']): void;
  questions: Question[]; ink?: BookInk['cells']; written: (zone: string) => boolean; earned: (zone: string) => boolean;
  onLearn: (zone: string, start?: number) => void; onWrite: (zone: string) => void;
}) {
  const areas = questions.map(q => q.area);
  const spaces = pencilSpaces(areas);
  // 单行题的题号下方放不下铅笔。同一张纸上的铅笔一起借右页边，避免遮住题号或题干。
  const rightMargin = new Set(areas.filter(area => {
    const y = pencilY(area.id);
    return connectionPlan(area.id)?.task === 'products' || y !== undefined && Math.abs(y - questionAnchor(area.id, area.box)[1]) * area.sy < 52;
  }).map(area => area.page));
  return <>
    {questions.map(({ zone, area }) => explorePlan(zone)?.parts.map(p => p.work?.paint &&
      <PrintedColors key={p.work.paint.cell} area={area} paint={p.work.paint} ink={ink}/>))}
    {mark && questions.map(({ zone, area }) => {
      if (!explorePlan(zone)?.flowers) return null;
      return (area.ownRegions ?? area.regions).map(r => {
        const id = area.page + '.' + r.id;
        const [l, t, right, bottom] = r.box;
        const picked = !!ink?.[id]?.length;
        return <button type="button" key={id} className="bk-page-note" data-note={id}
          aria-label={r.label} aria-pressed={picked}
          style={{ left: l, top: area.top + area.sy * t, width: right - l, height: (bottom - t) * area.sy }}
          onPointerDown={e => e.stopPropagation()}
          onClick={() => mark(id, picked ? [] : [[[500, 500], [501, 501]]])}>
          {picked && <svg viewBox="-50 -50 100 100" aria-hidden="true">
            {[0, 72, 144, 216, 288].map(angle => <circle key={angle} cy="-22" r="18"
              transform={'rotate(' + angle + ')'} fill="#ff9c17"/>)}
            <circle r="14" fill="#ffdf45"/>
          </svg>}
        </button>;
      });
    })}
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
      return model.rows.map(({ label, y }, i) =>
        <button key={zone + '/' + i} type="button" className="bk-reflection-row" data-row={i}
          style={{ top: area.top + area.sy * y }}
          aria-label={label + '，想一想'} onPointerDown={e => e.stopPropagation()}
          onClick={() => onLearn(zone, parts[i + 1].start)}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="#fff"/>
            <path d="M9 6.5 17 12 9 17.5Z" fill="#167699"/></svg>
        </button>);
    })}
    {questions.map(({ area, zone }) => {
      const row = (area.ownRegions ?? area.regions)[0]?.box;
      const y = pageTool(zone) === 'keys' && row ? (row[1] + row[3]) / 2 : pencilY(zone);
      if (y === undefined) return null;
      const used = written(zone);
      return <button key={zone} type="button" className="bk-page-pencil" data-zone={zone} data-written={used}
        data-right-margin={rightMargin.has(area.page) || undefined} data-math-lesson={bookPlan(zone)?.layout === 'mathLesson' || undefined}
        aria-label={title(zone) + (earned(zone) ? '看答卷' : used ? '接着写' : '自己写')}
        style={{ top: area.top + area.sy * y, maxHeight: spaces.get(zone) }}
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
    {questions.map(q => (illustrationTask(q.zone) === 'links' || bookPlan(q.zone)?.layout === 'lotus' ||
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
  return <svg aria-hidden="true" width="1000" height={1000 * sy} viewBox="0 0 1000 1000"
    preserveAspectRatio="none" style={{ position: 'absolute', left: 0, top, pointerEvents: 'none' }}>
    {q.groups.flat().map((id, i) => {
      const [left, upper, right, bottom] = grid.boxes[i];
      const x = (col: number) => left + (right - left) * col / grid.cols;
      const y = (row: number) => upper + (bottom - upper) * row / grid.rows;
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
    return <svg aria-hidden="true" width="1000" height={1000 * sy} viewBox="0 0 1000 1000"
      preserveAspectRatio="none" style={{ position: 'absolute', left: 0, top, pointerEvents: 'none' }}>
      {p.material.expressions.map((_, i) => {
        const id = q.groups[matchGroup(p, i)][1];
        const target = decodeMatch(ink[id], p.material.rhymes.length);
        if (target < 0) return null;
        return <line key={id} data-link={id} {...printedMatch(p.material, i, target)}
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
  if (p?.layout !== 'illustration' || p.task !== 'links') return null;
  const [, l, t, r, b] = p.pictures![0]!;
  const x = (i: number) => l + i * (r - l) / (p.leaves.length - 1);
  return <svg aria-hidden="true" width="1000" height={1000 * sy} viewBox="0 0 1000 1000" preserveAspectRatio="none"
    style={{ position: 'absolute', left: 0, top, pointerEvents: 'none' }}>
    {q.groups[0].map((id, i) => {
      const end = ink[id]?.[0]?.[0];
      if (!end || end[0] !== i || !Number.isInteger(end[1]) || end[1] < 0 || end[1] >= q.groups[0].length) return null;
      return <line key={id} data-link={id} x1={x(i)} y1={b} x2={x(end[1])} y2={t}
        stroke="#165975" strokeWidth="2.6" strokeLinecap="round" vectorEffect="non-scaling-stroke" />;
    })}
  </svg>;
}

function title(zone: string) {
  const plan = illustrationPlan(zone);
  return plan?.task === 'cards' ? '数学游戏，' : plan ? '第 ' + plan.badge + ' 题，' : questionName(zone) + '，';
}

function PageBlanks({ questions }: { questions: Question[] }) {
  return <div aria-hidden="true" style={{ pointerEvents: 'none', color: '#287085' }}>
    {questions.map(({ area, zone, groups }) => {
      const { top, sy } = area;
      const tool = pageTool(zone);
      if (tool !== 'fact' && tool !== 'keys' && illustrationTask(zone) !== 'products' && divisionPlan(zone)?.layout !== 'family'
        && bookPlan(zone)?.layout !== 'arithmetic' && reasoningPlan(zone)?.task !== 'pairs') return null;
      return <div key={zone}>
        {(area.ownRegions ?? area.regions).map(({ id, box: [l, t, r, b] }) =>
          <div key={id} className="bk-page-mark" data-cell={area.page + '.' + id} style={{
            position: 'absolute', left: l, top: top + t * sy, width: r - l, height: (b - t) * sy,
            borderBottom: '1.5px solid #84b7c6', lineHeight: (b - t) * sy + 'px', fontSize: 21,
          }}>
            {tool === 'keys' && <><span style={{ position: 'absolute', right: '108%', whiteSpace: 'nowrap' }}>{groups[0][0] === area.page + '.' + id ? '白键' : '黑键'}</span>
              <span style={{ position: 'absolute', left: '108%' }}>个</span></>}
          </div>)}
      </div>;
    })}
  </div>;
}
