/**
 * 课页点题、点铅笔分别打开跟学和答卷。外层面板和本题画法并行加载，等两者齐备再挂载，
 * 避免空画面先播出第一句或在答格出现之前恢复书写位置。等待时可以随时回到原页。
 */
import { forwardRef, useEffect, type ComponentPropsWithoutRef } from 'react';
import { mathLessonPlan } from '../../schema/book-activity.ts';
import { lessonEntry, useIllustration, usePaperModule, useMathPicture } from './book-math-modules.ts';
import { useOpening, OpenTools } from './book-resources.tsx';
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
export function LessonGuide({ pending, ...props }: GuideProps & { pending?: boolean }) {
  const plan = mathLessonPlan(props.zone);
  const part = plan?.parts[plan.starts.indexOf(props.start)];
  const math = !!part && !part.instrument && part.tool.kind !== 'instrument';
  const files = useOpening(plan, props.start);
  const guide = useGuide(), picture = useMathPicture(math);
  const legacy = !plan && !pending && !lessonEntry(props.zone, props.start, props.script)?.stage?.instrument;
  const illustration = useIllustration(legacy);
  if (pending || files === undefined || !guide || math && !picture || legacy && !illustration)
    return <Waiting failed={guide === null || picture === null || illustration === null} onClose={props.onClose}/>;
  return <OpenTools.Provider value={files}><guide.LessonGuide {...props}/></OpenTools.Provider>;
}

type PaperProps = ComponentPropsWithoutRef<typeof import('./book-lesson-paper.tsx').LessonPaper>;
export const LessonPaper = forwardRef<HTMLDivElement, PaperProps>(function LessonPaper(props, ref) {
  const math = mathLessonPlan(props.zone);
  const files = useOpening(math);
  const paper = usePaper(), fields = usePaperModule(math);
  if (files === undefined || !paper || math && !fields) return <Waiting failed={paper === null || fields === null} onClose={props.onClose}/>;
  return <OpenTools.Provider value={files}><paper.LessonPaper {...props} ref={ref}/></OpenTools.Provider>;
});
