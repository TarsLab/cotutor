/**
 * 互动数学课本的题号、原图和页边铅笔。印刷答格直接落笔，附卷才另设铅笔。
 */
import { memo, useLayoutEffect, useRef, type MutableRefObject } from 'react';
import type { Grade } from './book-square-grade.ts';
import type { Question } from './book-practice-questions.ts';
import { readCuts } from '../../schema/book-operations.ts';
import { bookPlan, answerKind, type AnswerKind } from '../../schema/book-activity.ts';
import { pageOptions, type MathBlank } from '../../schema/book-lesson-ink.ts';
import { questionName } from '../../schema/book-division.ts';
import type { SceneCell } from '../../chalk/index.ts';
import type { BookInk, Box } from '../../schema/index.ts';
import { paperNotes, pencilY, questionAnchor } from '../../schema/book-squares.ts';
import { PrintedColors } from './book-explore-paint.tsx';
import './book-practice-page.css';

// 书上把「□○□＝□」印成四个格子。整行共用一支笔，触摸等号或任一格都落到同一答题框。
export type WritingCell = SceneCell & { equation?: true; response?: AnswerKind; checkbox?: boolean;
  option?: MathBlank };
export function joinEquations(cells: SceneCell[], zones: string[] = []): WritingCell[] {
  const lines = zones.flatMap(zone => {
    const plan = bookPlan(zone);
    if (!plan?.marks?.merge) return [];
    const ids = plan.groups.flat();
    return plan.marks.merge.map(line => line.map(i => plan.page + '.' + ids[i]));
  });
  const blanks = zones.flatMap(zone => {
    const plan = bookPlan(zone);
    if (!plan) return [];
    // 通用答卷已有公开的原格与选项。原页只给本题声明的格子挂上触控和笔迹。
    if (plan.layout === 'mathLesson') {
      const options = pageOptions(plan);
      return plan.printed.map(id => ({ id: plan.page + '.' + id, response: answerKind(zone, id),
        option: options.get(id), resized: false, checkbox: false }));
    }
    const ids = plan.groups.flat(), marks = plan.marks;
    return marks?.cells?.map(i => ({ id: plan.page + '.' + ids[i], response: answerKind(zone, ids[i]),
      option: undefined, resized: !!marks.resized?.includes(i), checkbox: !!marks.checkbox })) ?? [];
  });
  if (!lines.length && !blanks.length) return cells;
  const byId = new Map<string, WritingCell>(cells.map(cell => [cell.id, cell]));
  for (const { id, response, resized, checkbox, option } of blanks) {
    const cell = byId.get(id);
    if (!cell) continue;
    // 印刷括号的文字框可能只覆盖半行，按原中心给两个字留出同样的位置。
    if (resized) {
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
type Marks = { questions: Question[]; ink?: BookInk['cells']; grades: Record<string, Grade> };
type Actions = {
  mark(id: string, strokes: BookInk['ink']): void;
  onLearn(zone: string, start?: number): void;
  onWrite(zone: string): void;
};

// 每次开收一题都重建整课的题号和铅笔会产生大量 SVG 节点。保留原页，只在题面、
// 原笔或成绩变化时重绘。点击仍交给本次提交的处理函数，不沿用打开上一题时的视口和进度。
export function PageMarks({ questions, ink, grades, ...actions }: Marks & Actions) {
  const current = useRef(actions);
  useLayoutEffect(() => { current.current = actions; });
  return <PrintedMarks questions={questions} ink={ink} grades={grades} actions={current}/>;
}

const PrintedMarks = memo(function PrintedMarks({ questions, ink, grades, actions }: Marks & { actions: MutableRefObject<Actions> }) {
  const areas = questions.map(q => q.area);
  const spaces = pencilSpaces(areas);
  // 单行题的题号下方放不下铅笔。同一张纸上的铅笔一起借右页边，避免遮住题号或题干。
  const rightMargin = new Set(areas.filter(area => {
    const y = pencilY(area.id);
    return bookPlan(area.id)?.marks?.rightMargin || y !== undefined && Math.abs(y - questionAnchor(area.id, area.box)[1]) * area.sy < 52;
  }).map(area => area.page));
  return <>
    {questions.map(({ zone, area }) => {
      const plan = bookPlan(zone);
      return plan?.marks?.paints?.map(({ index, count, centers }) => {
        const cell = 'notes' in plan && plan.notes?.[index];
        return cell && <PrintedColors key={cell} area={area} paint={{ cell, count, centers }} ink={ink}/>;
      });
    })}
    {questions.map(({ zone, area }) => {
      if (!bookPlan(zone)?.marks?.stamp) return null;
      return (area.ownRegions ?? area.regions).map(r => {
        const id = area.page + '.' + r.id;
        const [l, t, right, bottom] = r.box;
        const picked = !!ink?.[id]?.length;
        return <button type="button" key={id} className="bk-page-note" data-note={id}
          aria-label={r.label} aria-pressed={picked}
          style={{ left: l, top: area.top + area.sy * t, width: right - l, height: (bottom - t) * area.sy }}
          onPointerDown={e => e.stopPropagation()}
          onClick={() => actions.current.mark(id, picked ? [] : [[[500, 500], [501, 501]]])}>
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
        data-column={column(area.id) && !grades[area.id].medal || undefined}
        aria-label={title(area.id) + (grades[area.id].medal ? '已得勋章，再听一遍' : '跟着学')}
        style={{ left: x, top: area.top + area.sy * y }}
        onPointerDown={e => e.stopPropagation()} onClick={() => actions.current.onLearn(area.id)}>
        <svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="10" fill="white" /><path fill="#0b83af" d="M7 5L15 10L7 15Z" /></svg>
      </button>;
    })}
    {questions.map(({ area, zone }) => {
      return bookPlan(zone)?.marks?.targets?.map(({ label, start, box: [l, t, r, b] }) =>
        <button key={zone + '/' + start} type="button" className="bk-pond-flower"
          aria-label={label} onPointerDown={e => e.stopPropagation()} onClick={() => actions.current.onLearn(zone, start)}
          style={{ left: l, top: area.top + t * area.sy, width: r - l, height: (b - t) * area.sy }}>
          <svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="10" fill="white" /><path fill="#0b83af" d="M7 5L15 10L7 15Z" /></svg>
        </button>);
    })}
    {questions.map(({ area, zone }) => {
      return bookPlan(zone)?.marks?.rows?.map(({ label, y, start }, i) =>
        <button key={zone + '/' + i} type="button" className="bk-reflection-row" data-row={i}
          style={{ top: area.top + area.sy * y }}
          aria-label={label} onPointerDown={e => e.stopPropagation()}
          onClick={() => actions.current.onLearn(zone, start)}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="#fff"/>
            <path d="M9 6.5 17 12 9 17.5Z" fill="#167699"/></svg>
        </button>);
    })}
    {questions.map(({ area, zone, groups }) => {
      const row = (area.ownRegions ?? area.regions)[0]?.box;
      const y = bookPlan(zone)?.marks?.centerFirst && row ? (row[1] + row[3]) / 2 : pencilY(zone);
      if (y === undefined) return null;
      const written = (id: string) => !!ink?.[id]?.length;
      const used = !!ink && (groups.some(group => group.some(written)) || paperNotes(zone).some(written));
      return <button key={zone} type="button" className="bk-page-pencil" data-zone={zone} data-written={used}
        data-right-margin={rightMargin.has(area.page) || undefined} data-math-lesson={bookPlan(zone)?.layout === 'mathLesson' || undefined}
        aria-label={title(zone) + (grades[zone].medal ? '看答卷' : used ? '接着写' : '自己写')}
        style={{ top: area.top + area.sy * y, maxHeight: spaces.get(zone) }}
        onPointerDown={e => e.stopPropagation()} onClick={() => actions.current.onWrite(zone)}>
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
    {ink && questions.map(q => <PageLines key={q.zone} q={q} ink={ink}/>)}
    <PageBlanks questions={questions} />
  </>;
});

// 回显格内笔迹。分割线按网格坐标投影，连线只从该格的候选终点取坐标。
function PageLines({ q, ink }: { q: Question; ink: BookInk['cells'] }) {
  const { top, sy } = q.area;
  const { grid, links } = bookPlan(q.zone)?.marks ?? {};
  if (!grid && !links) return null;
  const ids = q.groups.flat();
  return <svg aria-hidden="true" width="1000" height={1000 * sy} viewBox="0 0 1000 1000"
    preserveAspectRatio="none" style={{ position: 'absolute', left: 0, top, pointerEvents: 'none' }}>
    {grid?.boxes.map(([left, upper, right, bottom], i) => {
      const id = ids[i];
      const x = (col: number) => left + (right - left) * col / grid.cols;
      const y = (row: number) => upper + (bottom - upper) * row / grid.rows;
      return readCuts(ink[id], grid).map(([a,b,c,d], j) => <line key={id + '/' + j} data-cut={id}
        x1={x(a)} y1={y(b)} x2={x(c)} y2={y(d)} stroke="#165975" strokeWidth="2.5" strokeLinecap="round"
        vectorEffect="non-scaling-stroke"/>);
    })}
    {links?.map(({ index, source, from, to, width }) => {
      const id = ids[index], strokes = ink[id], end = strokes?.[0]?.[0];
      if (!end || end[0] !== source || !Number.isInteger(end[1]) || !to[end[1]]) return null;
      if (source === 998 && (strokes.length !== 1 || strokes[0].length !== 1)) return null;
      const [x, y] = to[end[1]];
      return <line key={id} data-link={id} x1={from[0]} y1={from[1]} x2={x} y2={y}
        stroke="#165975" strokeWidth={width} strokeLinecap="round" vectorEffect="non-scaling-stroke"/>;
    })}
  </svg>;
}

function column(zone: string) {
  const plan = bookPlan(zone);
  return plan?.layout === 'mathLesson' ? plan.kind === 'column' : plan?.marks?.column;
}

function title(zone: string) {
  return (bookPlan(zone)?.marks?.title ?? questionName(zone)) + '，';
}

function PageBlanks({ questions }: { questions: Question[] }) {
  return <div aria-hidden="true" style={{ pointerEvents: 'none', color: '#287085' }}>
    {questions.map(({ area, zone, groups }) => {
      const { top, sy } = area;
      const marks = bookPlan(zone)?.marks;
      if (!marks?.underline) return null;
      const ids = groups.flat();
      return <div key={zone}>
        {(area.ownRegions ?? area.regions).map(({ id, box: [l, t, r, b] }) => {
          const label = marks.labels?.[ids.indexOf(area.page + '.' + id)];
          return <div key={id} className="bk-page-mark" data-cell={area.page + '.' + id} style={{
            position: 'absolute', left: l, top: top + t * sy, width: r - l, height: (b - t) * sy,
            borderBottom: '1.5px solid #84b7c6', lineHeight: (b - t) * sy + 'px', fontSize: 21,
          }}>
            {label && <><span style={{ position: 'absolute', right: '108%', whiteSpace: 'nowrap' }}>{label.before}</span>
              <span style={{ position: 'absolute', left: '108%' }}>{label.after}</span></>}
          </div>;
        })}
      </div>;
    })}
  </div>;
}
