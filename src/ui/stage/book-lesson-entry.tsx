/**
 * 课页点题、点铅笔分别打开跟学和答卷。外层面板和本题画法并行加载，等两者齐备再挂载，
 * 避免空画面先播出第一句或在答格出现之前恢复书写位置。等待时可以随时回到原页。
 */
import { forwardRef, type ComponentPropsWithoutRef } from 'react';
import { explorePlan, mathLessonPlan } from '../../schema/book-activity.ts';
import { usePaperModule } from './book-lesson-modules.ts';
import { useOpening, OpenTools } from './book-resources.tsx';
import { Waiting } from './book-lesson-waiting.tsx';
import { moduleLoader } from './book-module.ts';

const useGuide = moduleLoader(() => import('./book-lesson-guide.tsx'));
const useUnit = moduleLoader(() => import('./book-unit-paper.tsx'));
const useExplore = moduleLoader(() => import('./book-explore-paper.tsx'));
const usePaper = moduleLoader(() => import('./book-lesson-paper.tsx'));

type GuideProps = ComponentPropsWithoutRef<typeof import('./book-lesson-guide.tsx').LessonGuide>;
export function LessonGuide({ pending, ...props }: GuideProps & { pending?: boolean }) {
  const plan = mathLessonPlan(props.zone);
  const files = useOpening(plan, props.start);
  const guide = useGuide();
  if (pending || files === undefined || !guide)
    return <Waiting failed={guide === null} onClose={props.onClose}/>;
  return <OpenTools.Provider value={files}><guide.LessonGuide {...props}/></OpenTools.Provider>;
}

type PaperProps = Omit<ComponentPropsWithoutRef<typeof import('./book-lesson-paper.tsx').LessonPaper>, 'unit' | 'explore'>;
export const LessonPaper = forwardRef<HTMLDivElement, PaperProps>(function LessonPaper(props, ref) {
  const math = mathLessonPlan(props.zone);
  const files = useOpening(math);
  const paper = usePaper(), fields = usePaperModule(math);
  const probing = !!explorePlan(props.zone);
  const unit = useUnit(!math && !probing), explore = useExplore(probing);
  const content = math ? fields : probing ? explore : unit;
  if (files === undefined || !paper || !content)
    return <Waiting failed={paper === null || content === null} onClose={props.onClose}/>;
  return <OpenTools.Provider value={files}>
    <paper.LessonPaper {...props} ref={ref} unit={unit ?? undefined} explore={explore ?? undefined}/>
  </OpenTools.Provider>;
});
