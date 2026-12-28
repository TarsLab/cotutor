/** 兼容未绑定教具的旧讲解与回看。逐问数学和其他题图各用自己的按需入口，不使随书教具拉入旧画笔。 */
import type { LessonFrame } from '../../schema/book-lesson-steps.ts';
import { useIllustration, useMathPicture } from './book-math-modules.ts';

export function LegacyIllustration(props: { frame: LessonFrame; preview: number | null; finished: boolean }) {
  const { frame, preview, finished } = props;
  const { picture } = frame;
  const math = useMathPicture(picture.kind === 'mathLesson');
  const legacy = useIllustration(picture.kind !== 'mathLesson');
  if (picture.kind === 'mathLesson') return math && <math.MathLessonPicture drawing={frame.drawing}
    tool={picture.tool} graph={picture.graph} piece={picture.piece} step={frame.step} fraction={finished ? 1 : preview ?? -1}/>;
  return legacy && <legacy.LessonIllustration {...props}/>;
}
