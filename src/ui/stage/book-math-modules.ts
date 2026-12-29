/** 逐问数学按小问和用途选入口。随书画面无需加载旧画笔和程序，示范后的草稿也可独立打开。 */
import { useEffect, useState } from 'react';
import { bookPlan, type MathLessonPlan } from '../../schema/book-activity.ts';
import type { BookFollow } from '../../schema/book-explanation.ts';
import type { LessonFrame } from '../../schema/book-lesson-steps.ts';
import { paperMode } from './book-paper-mode.ts';
import { moduleLoader } from './book-module.ts';

export const useMathPicture = moduleLoader(() => import('./legacy-math/book-math-lesson-picture.tsx'));
export const useIllustration = moduleLoader(() => import('./book-lesson-picture.tsx'));
const useDraft = moduleLoader(() => import('./book-math-scratch.tsx'));
export function useScratch(frame: LessonFrame) {
  const tool = frame.picture.kind === 'mathLesson' ? frame.picture.tool : undefined;
  return useDraft(!!frame.demo && (tool?.kind === 'studyMap' || tool?.kind === 'dayClock' || tool?.kind === 'almanac'));
}
export const useMathPaper = moduleLoader(() => import('./book-math-lesson-paper.tsx'));

const useLegacyMode = moduleLoader(() => import('./legacy-math/paper-mode.ts'));
const useInstrumentPaper = moduleLoader(() => import('./book-instrument-paper.tsx'));

export function usePaperModule(plan?: MathLessonPlan) {
  const mode = plan && paperMode(plan.parts);
  const legacy = useLegacyMode(mode === 'legacy');
  const generic = mode === 'basic' || !!(legacy && plan && legacy.instrumentPaper(plan.parts));
  const custom = useMathPaper(mode === 'custom' || !!legacy && !generic);
  const basic = useInstrumentPaper(generic);
  const paper = generic ? basic : custom;
  const parts = plan?.parts;
  const waiting = !!paper && !!parts && !paper.ready(parts);
  const [result, setResult] = useState<{ parts: MathLessonPlan['parts']; failed: boolean }>();
  useEffect(() => {
    if (!waiting || !paper || !parts) return;
    let active = true;
    paper.preload(parts).then(() => {
      if (active) setResult({ parts, failed: false });
    }, () => {
      if (active) setResult({ parts, failed: true });
    });
    return () => { active = false; };
  }, [paper, parts, waiting]);
  if (legacy === null || waiting && result?.failed && result.parts === parts) return null;
  if (waiting) return;
  return paper;
}

// 整册探针逐帧同步量取答卷，须在开始前备齐可能命中的入口。
export function preloadMathPaper() {
  return Promise.all([useLegacyMode.preload(), useMathPaper.preload().then(m => m.preload()), useInstrumentPaper.preload()]);
}

export function lessonEntry(zone: string, start: number, script?: BookFollow) {
  const entry = script?.entries[bookPlan(zone)?.starts.indexOf(start) ?? -1];
  return entry?.kind === 'lesson' ? entry : undefined;
}
