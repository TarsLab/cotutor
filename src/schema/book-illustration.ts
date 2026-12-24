/**
 * 原图练习由题稿声明教具和作答组。课本、答卷、提问和批改只按当前题取图和笔迹，
 * 同一课出现两张琴键或两组三图时，各自的圈画、草稿和口述不能共用。
 */
import { bookPlan, type CompiledActivity } from './book-activity.ts';
import type { GuideActivity } from './book-activity-source.ts';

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

// 最早交付的三题用纸书页号作前缀。已保存的笔迹和批改凭据仍要按原键读写。
export function illustrationInk(zone: string, plan = illustrationPlan(zone)) {
  const page = plan?.page ?? 0;
  const name = zone.replaceAll('-', '--').replaceAll('.', '-点-');
  const stem = page + '.题-' + name + '-';
  const piano = plan?.task === 'keys';
  const gridStem = zone === '76-1.3' && page === 81 ? '81.76-' : stem;
  const pianoStem = zone === '76-1.2' && page === 81 ? '81.76-' : stem;
  return {
    marks: piano ? [pianoStem + '琴键圈画'] : [0, 1, 2].map(i => gridStem + '方格圈画' + i),
    work: piano ? pianoStem + '琴键算式' : gridStem + '方格演算',
    question: zone === '79-1.3' && page === 84 ? '84.79-问题' : stem + '问题',
  };
}

/** 教具的附加笔迹也走课本原笔通道，制作时要与本页所有作答格一起查重。 */
export function illustrationNotes(zone: string, plan: IllustrationPlan) {
  const { marks, work, question } = illustrationInk(zone, plan);
  if (plan.task === 'keys' || plan.task === 'grid') return [...marks, work];
  return plan.task === 'cake' ? [question] : [];
}

/** 等式保留纸面上的空位。点阵都以已知乘数为每列个数。 */
export function missingFactor(equation: string) {
  const match = /^([1-9]|_)×([1-9]|_)=([1-9]\d?)$/.exec(equation);
  if (!match || (match[1] === '_') === (match[2] === '_')) return;
  const left = match[1] === '_', each = Number(match[left ? 2 : 1]), groups = Number(match[3]) / each;
  if (Number.isInteger(groups) && groups >= 1 && groups <= 9) return { each, groups, left };
}

const sizes: Record<IllustrationTask, number[]> = {
  apples: [4, 4], circles: [4, 4], brushes: [5, 5], products: [6], calendar: [3, 3], links: [5], cards: [1],
  fact: [4, 4, 4], keys: [2], grid: [3], group: [1, 2, 2], jump: [4, 7],
  petals: [9], objects: [3, 3], cake: [1], missing: [6],
};

export const repeatsFirst = (task: IllustrationTask) => ['apples', 'brushes', 'calendar', 'petals'].includes(task);
export function illustrationProblem(a: Extract<GuideActivity, { layout: 'illustration' }>) {
  const { task, pictures, groups, fields } = a;
  const shape = a.task === 'petals' && a.material ? [a.material.factors.length]
    : a.task === 'group' && a.material ? a.material.first.map(n => n ? 2 : 1)
    : sizes[task];
  if (shape.length !== groups.length || shape.some((n, i) => groups[i].length !== n) ||
      !!a.whole !== ['apples', 'circles', 'brushes', 'calendar', 'keys', 'objects'].includes(task) ||
      !!a.extra !== ['links', 'cards', 'cake'].includes(task)) return '原图练习的作答组或附卷方式不符';
  const subheads = ['apples', 'circles', 'brushes', 'calendar'].includes(task);
  if (a.headings.length !== (subheads ? groups.length : 1)) return '原图练习的分组题干不符';
  const required = shape.map((_, i) => task === 'apples' ? i === 1 : task === 'circles' ? i === 0 :
    ['brushes', 'calendar', 'links', 'jump', 'petals', 'objects', 'cake'].includes(task));
  if ((pictures?.length ?? 0) !== (required.some(Boolean) ? shape.length : 0) ||
      required.some((must, i) => must !== !!pictures?.[i]) ||
      pictures?.some(p => p && (p[1] >= p[3] || p[2] >= p[4]))) return '原图练习的裁图或操作范围不符';
  // 换序口算按上下两式成对讲。分物、星期和花瓣的题图总讲与第一格共用答格。
  const byRow = a.whole || task === 'group';
  let pos = 0;
  const rows = shape.map(n => Array.from({ length: n }, () => pos++));
  const expected = task === 'products' ? [0, 3, 1, 4, 2, 5].map(i => [i])
    : byRow ? rows : rows.flat().map(i => [i]);
  if (repeatsFirst(task)) expected.unshift(expected[0]);
  if (fields.length !== expected.length || fields.some((f, i) => f.join() !== expected[i].join()))
    return '原图练习的小问与对应答格不符';
  if (task === 'missing' && a.equations.some(s => !missingFactor(s))) return '补乘数题必须恰有一个空且在表内';
  if (task === 'products' && a.facts.slice(0, 3).some(([x, y], i) =>
    a.facts[i + 3][0] !== y || a.facts[i + 3][1] !== x)) return '换序口算的上下两式须交换乘数';
  if (task === 'links' && (new Set(a.leaves).size !== 5 || a.leaves.some(n => !a.flowers.includes(a.factor * n))))
    return '荷叶与莲花不能一一配对';
  if (task === 'jump' && a.jumps.some(([anchor, delta], i) => {
    const first = anchor - delta * 2, last = anchor + shape[i] * delta;
    return (i ? delta >= 0 : delta <= 0) || Math.min(first, last) < 0 || Math.max(first, last) > 99;
  })) return '数列应先递增再递减，且各项不超出百以内';
}
