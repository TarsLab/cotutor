/**
 * 数学填空在答卷里交题，勋章始终取自家庭服务。保存笔迹和交题走不同连接，
 * 只在老师明确还没读到新笔迹时短等重试，断线或读图超时不自动重复扣费。
 */
import { gridDiagram } from '../../schema/book-illustration.ts';
import { bookPlan } from '../../schema/book-activity.ts';
import { pageGroups, pageNumber, type PagePart, type OpenAnswers, type PaperFeedback, type PaperVerdict, type SquareHelp, type SquareProgress } from '../../schema/book-squares.ts';
import type { AnswerBases } from '../../schema/book-answer.ts';
import { useEffect, useMemo, useReducer, useRef } from 'react';
import type { HandInPaper } from '../../schema/index.ts';
import type { GridSession } from './protocol.ts';

// 逐问编排记录每一帧揭晓的格。课页、答卷和原图口算无需为记进度载入整套画法。
export type Reveal = (part: PagePart, step: number) => string[] | undefined;

/** 同一段演示可能已讲出同一栏的两个空，或经过本行前面的空，分格记帮助。 */
export function pageHelp(part: PagePart, progress: SquareProgress, remember: (cell: string, p: SquareProgress) => void,
  reveal?: Reveal) {
  if (progress.phase === 'prompt' || progress.phase === 'write' || progress.phase === 'submitted') return;
  if (progress.phase === 'peek') {
    for (const id of part.cells) remember(id, progress);
    return;
  }
  const plan = bookPlan(part.zone), help = plan?.marks?.help;
  const rule = typeof help === 'object' ? help : undefined;
  if (help === 'guideAll') {
    for (const cell of pageGroups(part.zone).flat()) remember(pageNumber(part.zone) + '.' + cell, { phase: 'group' });
    return;
  }
  const step = progress.step ?? 0;
  const shown = reveal?.(part, step);
  if (shown) {
    // 只选部分格举例时，未演示的格不记为求助。
    if (!rule || !('onlyRevealed' in rule) || plan?.starts[rule.onlyRevealed] !== part.start) {
      for (const id of part.cells) if (!shown.includes(id)) remember(id, { phase: 'group' });
    }
    for (const id of shown) remember(id, { phase: 'result' });
    return;
  }
  if (help === 'fillAll' && progress.phase === 'fill') {
    for (const cell of pageGroups(part.zone).flat()) remember(pageNumber(part.zone) + '.' + cell, progress);
    return;
  }
  if (help === 'rowPrefix') {
    const page = pageNumber(part.zone);
    const row = pageGroups(part.zone).find(g => g.some(id => part.cells.includes(page + '.' + id))) ?? [];
    for (const id of row.slice(0, step)) remember(page + '.' + id, { phase: 'result' });
  }
  for (const [i, id] of part.cells.entries()) {
    if (rule && 'omitResult' in rule && i === rule.omitResult && progress.phase === 'result') continue;
    if (rule && 'lastResultStep' in rule && step === rule.lastResultStep && i === part.cells.length - 1) remember(id, { phase: 'result' });
    else remember(id, progress);
  }
}

type Strokes = [number, number][][];
type AnswerState = { answerBases?: AnswerBases; answerSaving?: Record<string, boolean> };
type Verdict = PaperVerdict | 'pending';
export type GradeItem = { cell: string; strokes: Strokes };
export type GradeResult = {
  passed: string[]; saved?: string[]; medal: boolean; verdict?: Verdict;
  feedback?: PaperFeedback; corrections?: string[]; openAnswers?: OpenAnswers;
};
const empty: GradeResult = { passed: [], medal: false };

// 同一课可跨多页。保留各题的完成度和原笔对应的答句，讲评只归这次交卷的答卷。
function gradeFor(zone: string, url: string, refresh: () => void, versions?: () => AnswerState | undefined, local = false) {
  const gridRows = gridDiagram(zone)?.rows;
  let result = empty;
  const setResult = ({ passed, saved, medal, openAnswers }: GradeResult) => { result = { passed, saved, medal, openAnswers }; refresh(); };
  let serial = 0;
  const seen = new Map<string, SquareHelp>();
  // 只合并同一轮画面更新里的通知，避免整张表揭晓时挤满 iPad 的请求队列。
  const pendingHelp = new Map<string, SquareHelp>();
  const flush = () => {
    for (const help of ['guided', 'shown'] as const) {
      const cells = [...pendingHelp.keys()].filter(id => pendingHelp.get(id) === help);
      if (!cells.length) continue;
      const body = JSON.stringify(cells.length === 1 ? { cell: cells[0], help } : { cells, help });
      void fetch(url, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body, keepalive: true }).catch(() => {});
    }
    pendingHelp.clear();
  };
  // 只在开启引导、第一次显示得数时记一次。和手写交卷分开，遇到断线交卷时也带上。
  const remember = (cell: string, progress: SquareProgress) => {
    const key = url + '/' + cell;
    const previous = seen.get(key);
    if (!url || progress.phase === 'write' || progress.phase === 'submitted' || previous === 'shown') return;
    const help = progress.phase === 'result' || progress.phase === 'fill' || (progress.phase === 'count' && gridRows && progress.row === gridRows)
      ? 'shown' : 'guided';
    if (previous === help) return;
    seen.set(key, help);
    if (!pendingHelp.size) queueMicrotask(flush);
    pendingHelp.set(cell, help);
  };
  // 批量恢复过程中某题已经动笔或交卷，只丢弃这一题的旧结果。
  const restore = () => {
    const id = ++serial;
    return (grade?: GradeResult) => {
      if (id === serial && grade && Array.isArray(grade.passed)) result = grade;
    };
  };
  const invalidate = (cells: string[]) => {
    ++serial;
    if (!result.passed.length && !result.saved?.length && !result.openAnswers) return;
    const openAnswers = result.openAnswers && { ...result.openAnswers };
    if (openAnswers) for (const id of cells) delete openAnswers[id];
    setResult({ passed: result.passed.filter(id => !cells.includes(id)), saved: result.saved?.filter(id => !cells.includes(id)),
      medal: false, openAnswers });
  };
  const submitGroup = async (items: GradeItem[], paper: HandInPaper | undefined, work?: Strokes, oral?: string): Promise<GradeResult> => {
    const submissions = items.map(item => ({ ...item, help: seen.get(url + '/' + item.cell) }));
    if (!url) return { ...empty, verdict: 'unavailable' };
    // 新笔已交，旧勋章不能在请求中断后继续显示。最终凭据由原页回读。
    invalidate(items.map(item => item.cell));
    const id = serial;
    const fields = paper?.fields ?? items;
    const captured = versions?.()?.answerBases;
    const saving = () => fields.some(({ cell }) => versions?.()?.answerSaving?.[cell]);
    for (const ms of [40, 80, 160, 320, 640, 1280, 1600]) {
      if (!saving() || id !== serial) break;
      await new Promise(resolve => setTimeout(resolve, ms));
    }
    if (id !== serial || saving()) return { ...empty, verdict: 'unavailable' };
    const current = versions?.()?.answerBases;
    if (fields.some(({ cell }) => captured?.[cell]?.parent !== current?.[cell]?.parent ||
        captured?.[cell]?.scope !== current?.[cell]?.scope)) return { ...empty, verdict: 'unavailable' };
    const bases = Object.fromEntries(items.flatMap(({ cell }) => current?.[cell] ? [[cell, current[cell]]] : []));
    const grade = { submissions, work, oral, paper };
    const body = JSON.stringify(Object.keys(bases).length ? { version: 1, bases, grade } : grade);
    try {
      for (const delay of [100, 220, 500, 1000, 1600]) {
        await new Promise(resolve => setTimeout(resolve, delay));
        if (id !== serial) break;
        const response = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' },
          body, signal: AbortSignal.timeout((paper?.fields.length ?? 0) > 48 ? 90000 : 35000) });
        if (!response.ok) break;
        const grade = await response.json() as GradeResult;
        if (id !== serial || !Array.isArray(grade.passed)) break;
        if (grade.verdict === 'pending') continue;
        setResult(grade);
        return grade;
      }
    } catch { /* 保留原笔，由孩子决定何时再交。 */ }
    return { ...empty, verdict: 'unavailable' };
  };
  const snapshot = () => ({ ...result, local, submitGroup, remember, invalidate });
  return { restore, snapshot, stop: () => { serial++; } };
}

export type Grade = ReturnType<ReturnType<typeof gradeFor>['snapshot']>;
export function pageGrades(url: string, questions: { zone: string }[], refresh: () => void, versions?: () => AnswerState | undefined, local = false) {
  const controllers = new Map<string, ReturnType<typeof gradeFor>>();
  let active = false;
  for (const { zone } of questions) {
    const enabled = bookPlan(zone)?.groups.length !== 0;
    if (enabled) active = true;
    controllers.set(zone, gradeFor(zone, enabled && url ? url + '&zone=' + encodeURIComponent(zone) : '', refresh, versions, local));
  }
  const load = () => {
    if (!url || !active) return;
    const controller = new AbortController();
    const restore = Array.from(controllers, ([zone, grade]) => ({ zone, apply: grade.restore() }));
    void fetch(url + '&all=1', { cache: 'no-store', signal: controller.signal }).then(async res => {
      if (!res.ok) return;
      const data: Record<string, GradeResult> = await res.json();
      if (controller.signal.aborted) return;
      for (const { zone, apply } of restore) apply(data[zone]);
      refresh();
    }).catch(() => { /* 离线仍可看题，不在本地猜测完成度。 */ });
    return () => {
      controller.abort();
      for (const grade of controllers.values()) grade.stop();
    };
  };
  return { load, snapshot: (): Record<string, Grade> => Object.fromEntries(
    Array.from(controllers, ([zone, grade]) => [zone, grade.snapshot()])) };
}

export function usePageGrades(session: GridSession | undefined, base: string | undefined, revision: string | undefined,
  questions: { zone: string }[], generation?: string, bases?: AnswerState) {
  const local = session?.vision === false;
  const url = session && base && revision ? '/api/kid/textbook/grid-grade?' + new URLSearchParams({
    tutor: session.tutor, date: session.date, thread: session.thread, base, revision,
    ...(generation ? { generation } : {}), ...(local ? { local: '1' } : {}) }) : '';
  const [version, refresh] = useReducer(n => n + 1, 0);
  const versions = useRef(bases);
  versions.current = bases;
  const grades = useMemo(() => pageGrades(url, questions, refresh, () => versions.current, local), [url, questions, local]);
  useEffect(grades.load, [grades]);
  // 交卷、撤回和恢复会刷新版本。开收卷时原书的勋章和各题进度不变。
  return useMemo(() => grades.snapshot(), [grades, version]);
}
