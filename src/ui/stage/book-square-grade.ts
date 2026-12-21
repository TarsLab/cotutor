/**
 * 数学填空在写字格内交题，勋章始终取自家庭服务。保存笔迹和交题走不同连接，
 * 只在老师明确还没读到新笔迹时短等重试，断线或读图超时不自动重复扣费。
 */
import type { PaperVerdict, SquareHelp, SquareProgress } from '../../schema/book-squares.ts';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { GridSession } from './protocol.ts';

type Strokes = [number, number][][];
type Verdict = PaperVerdict | 'pending';
export type GradeItem = { cell: string; strokes: Strokes };
type Result = { passed: string[]; medal: boolean; verdict?: Verdict };
const empty: Result = { passed: [], medal: false };

export function useSquareGrade(session: GridSession | undefined, base: string | undefined, revision: string | undefined, zone?: string) {
  const url = session && base && revision ? '/api/kid/textbook/grid-grade?' + new URLSearchParams({ ...session, base, revision, ...(zone ? { zone } : {}) }) : '';
  const [result, setResult] = useState<{ url: string; grade: Result; message?: string }>();
  const serial = useRef(0);
  const seen = useRef(new Map<string, SquareHelp>());
  // 只在开启引导、第一次显示得数时记一次。和手写交卷分开，遇到断线交卷时也带上。
  const remember = useCallback((cell: string, progress: SquareProgress) => {
    const key = url + '/' + cell;
    const previous = seen.current.get(key);
    if (!url || progress.phase === 'write' || progress.phase === 'submitted' || previous === 'shown') return;
    const help = progress.phase === 'result' || progress.phase === 'fill' || (progress.phase === 'count' && progress.row === 4)
      ? 'shown' : 'guided';
    if (previous === help) return;
    seen.current.set(key, help);
    void fetch(url, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ cell, help }), keepalive: true })
      .catch(() => {});
  }, [url]);
  const timer = useRef(0);
  useEffect(() => {
    const id = ++serial.current;
    const restore = async () => {
      if (!url) return;
      try {
        const res = await fetch(url, { cache: 'no-store' });
        const grade = res.ok ? await res.json() as Result : null;
        if (id === serial.current && grade && Array.isArray(grade.passed)) setResult({ url, grade });
      } catch { /* 离线仍可看题，不在本地猜测完成度。 */ }
    };
    void restore();
    return () => { serial.current++; clearTimeout(timer.current); };
  }, [url]);
  const invalidate = (cells: string[]) => {
    ++serial.current;
    clearTimeout(timer.current);
    setResult(last => last?.url === url
      ? { url, grade: { passed: last.grade.passed.filter(id => !cells.includes(id)), medal: false } } : last);
  };
  const submitGroup = async (items: GradeItem[], work?: Strokes): Promise<Result> => {
    const submissions = items.map(item => ({ ...item, help: seen.current.get(url + '/' + item.cell) }));
    if (!url) return { ...empty, verdict: 'unavailable' };
    // 新笔已交，旧勋章不能在请求中断后继续显示。最终凭据由原页回读。
    invalidate(items.map(item => item.cell));
    const id = serial.current;
    try {
      for (const delay of [100, 220, 500, 1000, 1600]) {
        await new Promise(resolve => setTimeout(resolve, delay));
        if (id !== serial.current) break;
        const response = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(zone ? { submissions, work } : submissions[0]), signal: AbortSignal.timeout(35000) });
        if (!response.ok) break;
        const grade = await response.json() as Result;
        if (id !== serial.current || !Array.isArray(grade.passed)) break;
        if (grade.verdict === 'pending') continue;
        const message = grade.verdict === 'correct' ? zone
          ? (grade.medal ? '这一题完成啦！' : '写好啦！') : (grade.medal ? '三幅图都答对了！' : '这一空答对了！') : undefined;
        setResult({ url, grade, message });
        if (message) timer.current = window.setTimeout(() => {
          if (id === serial.current) setResult({ url, grade });
        }, 2300);
        return grade;
      }
    } catch { /* 保留原笔，由孩子决定何时再交。 */ }
    return { ...empty, verdict: 'unavailable' };
  };
  const current = url && result?.url === url ? result : undefined;
  const submit = async (cell: string, strokes: Strokes) => (await submitGroup([{ cell, strokes }])).verdict ?? 'unavailable';
  return { ...(current?.grade ?? empty), message: current?.message, submit, submitGroup, remember, invalidate };
}

export function usePageGrades(session: GridSession | undefined, base?: string, revision?: string): Record<string, ReturnType<typeof useSquareGrade>> {
  return {
    '76-1.1': useSquareGrade(session, base, revision, '76-1.1'),
    '76-1.2': useSquareGrade(session, base, revision, '76-1.2'),
    '76-1.4': useSquareGrade(session, base, revision, '76-1.4'),
    '76-1.5': useSquareGrade(session, base, revision, '76-1.5'),
  };
}
