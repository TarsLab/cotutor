/**
 * 课页点题、点铅笔分别打开跟学和答卷。外层面板和本题画法并行加载，等两者齐备再挂载，
 * 避免空画面先播出第一句或在答格出现之前恢复书写位置。等待时可以随时回到原页。
 */
import { forwardRef, useEffect, type ComponentPropsWithoutRef } from 'react';
import { mathLessonPlan } from '../../schema/book-activity.ts';
import { needsLegacyLesson, useLegacyDrawings, useLegacyPrograms, useLegacyLesson, useMathPaper, useMathPicture } from './book-math-modules.ts';
import { moduleLoader } from './book-module.ts';

const useGuide = moduleLoader(() => import('./book-lesson-guide.tsx'));
const usePaper = moduleLoader(() => import('./book-lesson-paper.tsx'));

function Waiting({ failed, onClose }: { failed: boolean; onClose(): void }) {
  // 分片不可用时退回原页，不能让空白面板盖住课本。
  useEffect(() => { if (failed) onClose(); }, [failed, onClose]);
  return <div className="bk-page-guide" aria-busy="true">
    <div role="status">正在打开…</div>
    <button type="button" className="bk-page-exit bk-page-close bk-square-exit" onClick={onClose}>收起</button>
  </div>;
}

type GuideProps = ComponentPropsWithoutRef<typeof import('./book-lesson-guide.tsx').LessonGuide>;
export function LessonGuide(props: GuideProps) {
  const plan = mathLessonPlan(props.zone), math = !!plan;
  const guide = useGuide(), picture = useMathPicture(math);
  const old = needsLegacyLesson(props), legacy = useLegacyLesson(old);
  const fallback = !!(plan && picture && !props.script?.drawings && plan.parts.some(p => picture.usesDrawing(p.tool.kind)));
  const oldProgram = fallback || !!props.script?.drawings && Object.values(props.script.drawings).some(d => d.v === 1);
  const drawings = useLegacyDrawings(fallback), programs = useLegacyPrograms(oldProgram);
  if (!guide || math && !picture || old && !legacy || fallback && !drawings || oldProgram && !programs)
    return <Waiting failed={guide === null || picture === null || legacy === null || drawings === null || programs === null} onClose={props.onClose}/>;
  return <guide.LessonGuide {...props}/>;
}

type PaperProps = ComponentPropsWithoutRef<typeof import('./book-lesson-paper.tsx').LessonPaper>;
export const LessonPaper = forwardRef<HTMLDivElement, PaperProps>(function LessonPaper(props, ref) {
  const math = !!mathLessonPlan(props.zone);
  const paper = usePaper(), fields = useMathPaper(math);
  if (!paper || math && !fields) return <Waiting failed={paper === null || fields === null} onClose={props.onClose}/>;
  return <paper.LessonPaper {...props} ref={ref}/>;
});
