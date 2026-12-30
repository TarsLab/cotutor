/**
 * 课页点题、点铅笔分别打开跟学和答卷。外层面板和本题画法并行加载，等两者齐备再挂载，
 * 避免空画面先播出第一句或在答格出现之前恢复书写位置。等待时可以随时回到原页。
 */
import { forwardRef, useEffect, useMemo, useState, type ComponentPropsWithoutRef } from 'react';
import type { LoadPaper } from './book-paper-load.ts';
import { bookPlan, mathLessonPlan, type CompiledActivity } from '../../schema/book-activity.ts';
import { usePaperModule } from './book-lesson-modules.ts';
import { useOpening, OpenTools, useToolScope } from './book-resources.tsx';
import type { GuideBoards } from './book-guide-boards.ts';
import { Waiting } from './book-lesson-waiting.tsx';
import { moduleLoader } from './book-module.ts';

const useGuide = moduleLoader(() => import('./book-lesson-guide.tsx'));
const usePaper = moduleLoader(() => import('./book-lesson-paper.tsx'));

// 逐问跟学用讲稿自带的图面，只有带独立草稿的示范才需答卷参数。
function useDetails(load: LoadPaper | undefined, zone: string, start?: number) {
  const plan = bookPlan(zone);
  const lesson = plan?.layout === 'mathLesson' ? plan : undefined;
  const paper = start === undefined;
  const needed = paper ? plan?.paperKey || lesson?.parts.some(p => p.sheet.reads?.some(r => r.zone))
    : plan?.paperKey && lesson?.parts[lesson.starts.indexOf(start)]?.sheet.scratch;
  const [ready, set] = useState<{ plan: CompiledActivity; ok: boolean }>();
  useEffect(() => {
    if (!plan || !load || !needed) return;
    let live = true;
    load(zone, paper).then(() => { if (live) set({ plan, ok: true }); },
      () => { if (live) set({ plan, ok: false }); });
    return () => { live = false; };
  }, [load, plan, zone, paper, needed]);
  if (!needed || !plan) return true;
  if (!load) return !plan.paperKey;
  return ready?.plan === plan ? ready.ok : undefined;
}

type GuideProps = Omit<ComponentPropsWithoutRef<typeof import('./book-lesson-guide.tsx').LessonGuide>, 'history'>;
export function LessonGuide({ pending, loadPaper, ...props }: GuideProps & { pending?: boolean; loadPaper?: LoadPaper }) {
  // 只在同一次接讲之间保留板书。切问仍重建取件、手势、草稿和声音，收起或换代释放全部静帧。
  const scope = useToolScope();
  const history = useMemo<GuideBoards>(() => new Map(), [props.zone, props.script, scope]);
  return <GuidePart key={props.start} {...props} history={history} pending={pending} loadPaper={loadPaper}/>;
}

function GuidePart({ pending, loadPaper, ...props }: GuideProps & { history: GuideBoards; pending?: boolean; loadPaper?: LoadPaper }) {
  const plan = mathLessonPlan(props.zone);
  const files = useOpening(plan, props.start);
  const guide = useGuide(), ready = useDetails(loadPaper, props.zone, props.start);
  if (!ready || pending || files === undefined || !guide)
    return <Waiting failed={ready === false || guide === null} onClose={props.onClose}/>;
  return <OpenTools.Provider value={files}><guide.LessonGuide {...props}/></OpenTools.Provider>;
}

type PaperProps = ComponentPropsWithoutRef<typeof import('./book-lesson-paper.tsx').LessonPaper>;
export const LessonPaper = forwardRef<HTMLDivElement, PaperProps & { loadPaper?: LoadPaper }>(function LessonPaper({ loadPaper, ...props }, ref) {
  const files = useOpening(mathLessonPlan(props.zone));
  const paper = usePaper(), fields = usePaperModule();
  const ready = useDetails(loadPaper, props.zone);
  if (!ready || files === undefined || !paper || !fields)
    return <Waiting failed={ready === false || paper === null || fields === null} onClose={props.onClose}/>;
  return <OpenTools.Provider value={files}>
    <paper.LessonPaper {...props} ref={ref}/>
  </OpenTools.Provider>;
});
