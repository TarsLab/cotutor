/**
 * 原图练习由题稿声明教具和作答组。课本、答卷、提问和批改只按当前题取图和笔迹，
 * 同一课出现两张琴键或两组三图时，各自的圈画、草稿和口述不能共用。
 */
import { paperInfo, bookPlan, type CompiledActivity } from './book-activity.ts';

export type IllustrationPlan = Extract<CompiledActivity, { layout: 'illustration' }>;
export type CakeDiagram = Extract<IllustrationPlan, { task: 'cake' }>['diagram'];
export type IllustrationTask = IllustrationPlan['task'];

export function illustrationPlan(zone: string): IllustrationPlan | undefined {
  const plan = bookPlan(zone);
  if (plan?.layout === 'illustration') return plan;
}

export function gridDiagram(zone: string) {
  const plan = illustrationPlan(zone);
  if (plan?.task === 'grid') return plan.diagram;
}

export const illustrationTask = (zone: string) => illustrationPlan(zone)?.task;

// 演算和自拟问题按题区存放。保留原笔键的写法，权限和用途只取本题声明。圈画仍用每行的 lessonExtras。
export function illustrationInk(zone: string, plan: Pick<CompiledActivity, 'page'> | undefined = bookPlan(zone)) {
  const page = plan?.page ?? 0;
  const name = zone.replaceAll('-', '--').replaceAll('.', '-点-');
  const stem = page + '.题-' + name + '-';
  return {
    work: stem + '琴键算式',
    question: stem + '问题',
  };
}

/** 教具的附加笔迹也走课本原笔通道，制作时要与本页所有作答格一起查重。 */
export function illustrationNotes(zone: string, plan: CompiledActivity) {
  const extra = paperInfo(plan)?.submit.extra;
  return extra === 'work' || extra === 'question' ? [illustrationInk(zone, plan)[extra]] : [];
}

export const repeatsFirst = (task: IllustrationTask) => ['apples', 'brushes', 'calendar', 'petals'].includes(task);
