/** 旧版跟学、回看和阅读版共用数学画笔入口。只允许没有随书教具的旧题面选择内置画法。 */
import type { LessonFrame } from '../../schema/book-lesson-steps.ts';
import { useIllustration, useMathPicture } from './book-lesson-modules.ts';

type Props = { frame: LessonFrame; preview: number | null; finished: boolean };

export function LegacyMathIllustration({ frame, preview, finished }: Props) {
  const { picture } = frame;
  const math = useMathPicture(picture.kind === 'mathLesson' && !picture.instrument && picture.tool.kind !== 'instrument');
  if (picture.kind !== 'mathLesson' || !math) return null;
  return <math.MathLessonPicture drawing={frame.drawing} tool={picture.tool} graph={picture.graph}
    piece={picture.piece} step={frame.step} fraction={finished ? 1 : preview ?? -1}/>;
}

export function LegacyIllustration(props: Props) {
  const math = props.frame.picture.kind === 'mathLesson';
  const legacy = useIllustration(!math);
  if (math) return <LegacyMathIllustration {...props}/>;
  return legacy && <legacy.LessonIllustration {...props}/>;
}
