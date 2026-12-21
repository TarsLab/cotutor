/**
 * 数学填空在写字格内交题，勋章始终取自家庭服务。保存笔迹和交题走不同连接，
 * 只在老师明确还没读到新笔迹时短等重试，断线或读图超时不自动重复扣费。
 */
import type { PaperVerdict, SquareHelp, SquareProgress } from '../../schema/book-squares.ts';
import { useEffect, useMemo, useReducer } from 'react';
import type { GridSession } from './protocol.ts';

type Strokes = [number, number][][];
type Verdict = PaperVerdict | 'pending';
export type GradeItem = { cell: string; strokes: Strokes };
type Result = { passed: string[]; medal: boolean; verdict?: Verdict };
const empty: Result = { passed: [], medal: false };

// 同一课可跨多页，按这次实际命中的题建立独立的请求序号和计时器。
function gradeFor(url: string, zone: string, refresh: () => void) {
  let result: { grade: Result; message?: string } | undefined;
  const setResult = (next: typeof result) => { result = next; refresh(); };
  let serial = 0, timer = 0;
  const seen = new Map<string, SquareHelp>();
  // 只在开启引导、第一次显示得数时记一次。和手写交卷分开，遇到断线交卷时也带上。
  const remember = (cell: string, progress: SquareProgress) => {
    const key = url + '/' + cell;
    const previous = seen.get(key);
    if (!url || progress.phase === 'write' || progress.phase === 'submitted' || previous === 'shown') return;
    const help = progress.phase === 'result' || progress.phase === 'fill' || (progress.phase === 'count' && progress.row === 4)
      ? 'shown' : 'guided';
    if (previous === help) return;
    seen.set(key, help);
    void fetch(url, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ cell, help }), keepalive: true })
      .catch(() => {});
  };
  const load = () => {
    const id = ++serial;
    const restore = async () => {
      if (!url) return;
      try {
        const res = await fetch(url, { cache: 'no-store' });
        const grade = res.ok ? await res.json() as Result : null;
        if (id === serial && grade && Array.isArray(grade.passed)) setResult({ grade });
      } catch { /* 离线仍可看题，不在本地猜测完成度。 */ }
    };
    void restore();
    return () => { serial++; clearTimeout(timer); };
  };
  const invalidate = (cells: string[]) => {
    ++serial;
    clearTimeout(timer);
    if (result) setResult({ grade: { passed: result.grade.passed.filter(id => !cells.includes(id)), medal: false } });
  };
  const submitGroup = async (items: GradeItem[], work?: Strokes, oral?: string): Promise<Result> => {
    const submissions = items.map(item => ({ ...item, help: seen.get(url + '/' + item.cell) }));
    if (!url) return { ...empty, verdict: 'unavailable' };
    // 新笔已交，旧勋章不能在请求中断后继续显示。最终凭据由原页回读。
    invalidate(items.map(item => item.cell));
    const id = serial;
    try {
      for (const delay of [100, 220, 500, 1000, 1600]) {
        await new Promise(resolve => setTimeout(resolve, delay));
        if (id !== serial) break;
        const response = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(zone || submissions.length > 1 ? { submissions, work, oral } : submissions[0]), signal: AbortSignal.timeout(35000) });
        if (!response.ok) break;
        const grade = await response.json() as Result;
        if (id !== serial || !Array.isArray(grade.passed)) break;
        if (grade.verdict === 'pending') continue;
        const message = grade.verdict === 'correct' ? zone
          ? (grade.medal ? '这一题完成啦！' : '写好啦！') : (grade.medal ? '三幅图都答对了！' : '这一空答对了！') : undefined;
        setResult({ grade, message });
        if (message) timer = window.setTimeout(() => {
          if (id === serial) setResult({ grade });
        }, 2300);
        return grade;
      }
    } catch { /* 保留原笔，由孩子决定何时再交。 */ }
    return { ...empty, verdict: 'unavailable' };
  };
  const snapshot = () => ({ ...(result?.grade ?? empty), message: result?.message, submitGroup, remember, invalidate });
  return { load, snapshot };
}

type Grade = ReturnType<ReturnType<typeof gradeFor>['snapshot']>;
export function usePageGrades(session: GridSession | undefined, base: string | undefined, revision: string | undefined,
  questions: { zone: string }[]): Record<string, Grade> {
  const url = session && base && revision ? '/api/kid/textbook/grid-grade?' + new URLSearchParams({ ...session, base, revision }) : '';
  const [, refresh] = useReducer(n => n + 1, 0);
  const grades = useMemo(() => questions.map(({ zone }) =>
    ({ zone, ...gradeFor(url && zone ? url + '&zone=' + encodeURIComponent(zone) : url, zone, refresh) })), [url, questions]);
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
