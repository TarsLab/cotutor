/**
 * 课页点题、点铅笔分别打开跟学和答卷。外层面板和本题画法并行加载，等两者齐备再挂载，
 * 避免空画面先播出第一句或在答格出现之前恢复书写位置。等待时可以随时回到原页。
 */
import { forwardRef, type ComponentPropsWithoutRef } from 'react';
import { mathLessonPlan } from '../../schema/book-activity.ts';
import { lessonEntry, useIllustration, usePaperModule, useMathPicture } from './book-lesson-modules.ts';
import { useOpening, OpenTools } from './book-resources.tsx';
import { Waiting } from './book-lesson-waiting.tsx';
import { moduleLoader } from './book-module.ts';

const useGuide = moduleLoader(() => import('./book-lesson-guide.tsx'));
const usePaper = moduleLoader(() => import('./book-lesson-paper.tsx'));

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
