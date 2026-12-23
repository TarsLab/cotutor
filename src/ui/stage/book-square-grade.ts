/**
 * 数学填空在写字格内交题，勋章始终取自家庭服务。保存笔迹和交题走不同连接，
 * 只在老师明确还没读到新笔迹时短等重试，断线或读图超时不自动重复扣费。
 */
import { bookPlan } from '../../schema/book-activity.ts';
import type { OpenAnswers, PaperFeedback, PaperVerdict, SquareHelp, SquareProgress } from '../../schema/book-squares.ts';
import { useEffect, useMemo, useReducer } from 'react';
import type { HandInPaper } from '../../schema/index.ts';
import type { GridSession } from './protocol.ts';

type Strokes = [number, number][][];
type Verdict = PaperVerdict | 'pending';
export type GradeItem = { cell: string; strokes: Strokes };
export type GradeResult = {
  passed: string[]; medal: boolean; verdict?: Verdict;
  feedback?: PaperFeedback; corrections?: string[]; openAnswers?: OpenAnswers;
};
const empty: GradeResult = { passed: [], medal: false };

// 同一课可跨多页。保留各题的完成度和原笔对应的答句，讲评只归这次交卷的答卷。
function gradeFor(url: string, refresh: () => void) {
  let result = empty;
  const setResult = ({ passed, medal, openAnswers }: GradeResult) => { result = { passed, medal, openAnswers }; refresh(); };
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
    const help = progress.phase === 'result' || progress.phase === 'fill' || (progress.phase === 'count' && progress.row === 4)
      ? 'shown' : 'guided';
    if (previous === help) return;
    seen.set(key, help);
    if (!pendingHelp.size) queueMicrotask(flush);
    pendingHelp.set(cell, help);
  };
  const load = () => {
    const id = ++serial;
    const restore = async () => {
      if (!url) return;
      try {
        const res = await fetch(url, { cache: 'no-store' });
        const grade = res.ok ? await res.json() as GradeResult : null;
        if (id === serial && grade && Array.isArray(grade.passed)) setResult(grade);
      } catch { /* 离线仍可看题，不在本地猜测完成度。 */ }
    };
    void restore();
    return () => { serial++; };
  };
  const invalidate = (cells: string[]) => {
    ++serial;
    if (!result.passed.length && !result.openAnswers) return;
    const openAnswers = result.openAnswers && { ...result.openAnswers };
    if (openAnswers) for (const id of cells) delete openAnswers[id];
    setResult({ passed: result.passed.filter(id => !cells.includes(id)), medal: false, openAnswers });
  };
  const submitGroup = async (items: GradeItem[], paper: HandInPaper | undefined, work?: Strokes, oral?: string): Promise<GradeResult> => {
    const submissions = items.map(item => ({ ...item, help: seen.get(url + '/' + item.cell) }));
    if (!url) return { ...empty, verdict: 'unavailable' };
    // 新笔已交，旧勋章不能在请求中断后继续显示。最终凭据由原页回读。
    invalidate(items.map(item => item.cell));
    const id = serial;
    const body = JSON.stringify({ submissions, work, oral, paper });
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
  const snapshot = () => ({ ...result, submitGroup, remember, invalidate });
  return { load, snapshot };
}

type Grade = ReturnType<ReturnType<typeof gradeFor>['snapshot']>;
export function usePageGrades(session: GridSession | undefined, base: string | undefined, revision: string | undefined,
  questions: { zone: string }[]): Record<string, Grade> {
  const url = session && base && revision ? '/api/kid/textbook/grid-grade?' + new URLSearchParams({ ...session, base, revision }) : '';
  const [, refresh] = useReducer(n => n + 1, 0);
  const grades = useMemo(() => questions.map(({ zone }) =>
    ({ zone, ...gradeFor(bookPlan(zone)?.groups.length === 0 ? '' : url && zone ? url + '&zone=' + encodeURIComponent(zone) : url, refresh) })), [url, questions]);
  useEffect(() => {
    const off = grades.map(g => g.load());
    return () => off.forEach(stop => stop());
  }, [grades]);
  return Object.fromEntries(grades.map(g => [g.zone, g.snapshot()]));
}

const grid = [{ zone: '' }];
export function useSquareGrade(session: GridSession | undefined, base: string | undefined, revision: string | undefined) {
  return usePageGrades(session, base, revision, grid)[''];
}
