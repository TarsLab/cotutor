/**
 * 家庭服务只从严格解析过的题稿中选取公开字段。原图额外需要的尺寸随跟学资源提供，
 * 不读取板书、示范值或教具动作推算。教师核对列、判据、程序正文不能进入公开题面。
 */
import { mathLessonView } from './book-lesson-material.ts';
import { exploreView } from './book-explore-source.ts';
import {
  activityProblems, materialProblem, GuideActivitySchema, GuidanceDiagramSchema,
  type ActivityItem, type GuideActivity, type GuidanceDiagram,
} from './book-activity-source.ts';
import type { BookExplanation } from './book-explanation.ts';
import { activityEntry } from './book-presentation.ts';
import type { StudyData, ConnectionData } from './book-study-source.ts';
import type { DistanceData } from './book-distance-source.ts';
import type { CampusData } from './book-campus-source.ts';
import type { SortingData } from './book-sorting-source.ts';
import type { SharingData } from './book-sharing-source.ts';
import type { TimesData } from './book-times-source.ts';
import { validPracticeMaterial, type PracticeData } from './book-practice-source.ts';
import { withMaterial } from './book-exercise-material.ts';
import { figureMaterial } from './book-figure-material.ts';

export function checkedActivity(q: ActivityItem, programReference = false) {
  const problems = activityProblems(q, programReference);
  const a = q.teacher?.activity;
  const page = !problems.length && a && q.explanation ? projectActivity(a, q.teacher?.guidance?.diagram) : undefined;
  if (!page || !q.explanation?.follow) return { problems, source: page };
  const entry = activityEntry(q.explanation.follow, page);
  if (typeof entry === 'string') return { problems: [...problems, entry], source: undefined };
  return { problems, source: { ...page, ...entry } };
}

export function publicActivity(a: GuideActivity, script: BookExplanation, diagram?: GuidanceDiagram) {
  if (!materialProblem(a, script, true)) return projectActivity(a, diagram);
}

const publicKeys = new Set([
  'layout', 'groups', 'fields', 'anchor', 'pencil', 'extra', 'whole', 'heading', 'badge', 'sequence',
  'notes', 'parts', 'flowers', 'task', 'model', 'material', 'operation', 'numbers', 'expressions',
  'printed', 'headings', 'picture', 'pictures', 'facts', 'weeks', 'leaves', 'card', 'example',
  'lines', 'gaps', 'pairs', 'jumps', 'relay', 'fingers', 'counts', 'equations', 'poster', 'rows',
  'cols', 'long', 'machines', 'examples', 'item', 'total', 'statements', 'berryGroups', 'dotTotal',
  'withResult', 'motif', 'factor',
] as const);
type PublicKey = typeof publicKeys extends Set<infer K> ? K : never;
type Public<T> = T extends unknown ? Pick<T, Extract<keyof T, PublicKey>> : never;
function publicFields<T>(a: T & object) {
  return Object.fromEntries(Object.entries(a).filter(([k]) => publicKeys.has(k as PublicKey))) as Public<T>;
}

type Figure = Extract<GuideActivity, { layout: 'illustration' }>;
type Prepared<T extends Figure> = T extends { material?: infer M } ? T & { material: NonNullable<M> } : T;
function complete(a: Figure): a is Prepared<Figure> {
  return !Object.hasOwn(figureMaterial, a.task) || ('material' in a && !!a.material);
}

function projectActivity(a: GuideActivity, size?: GuidanceDiagram) {
  // 只用契约挡住陌生字段，沿用原题稿中的键序，避免改写已签摘要。
  const parsed = GuideActivitySchema.safeParse(a);
  if (!parsed.success) return;
  if (size !== undefined && (a.layout !== 'illustration' || !GuidanceDiagramSchema.safeParse(size).success)) return;
  if (a.layout === 'mathLesson') return mathLessonView(a);
  if (a.layout === 'explore') return publicFields(exploreView(a));
  if (a.layout === 'illustration') {
    if (!complete(a)) return;
    const d = size;
    if (a.task === 'keys') return d && 'octaves' in d ? { ...publicFields(a), diagram: d } : undefined;
    if (a.task === 'grid') return d && 'side' in d ? { ...publicFields(a), diagram: d } : undefined;
    if (a.task === 'cake') return d && 'berries' in d && d.slices === a.slices ? { ...publicFields(a), diagram: d } : undefined;
    if (!d) return publicFields(a);
    return;
  }
  const p = publicFields(a);
  // 这些材料的逐项形状已由 GuideActivitySchema 按 task 校验，公开题面必须齐备。
  if (p.layout === 'relations' && parsed.data.layout === 'relations') return { ...p, model: parsed.data.model };
  if (p.layout === 'study') return p.material && (p as Omit<typeof p, 'task' | 'material'> & StudyData);
  if (p.layout === 'connections') return p.material && (p as Omit<typeof p, 'task' | 'material'> & ConnectionData);
  if (p.layout === 'lengthLesson') return p.material && (p as Omit<typeof p, 'task' | 'material'> & DistanceData);
  if (p.layout === 'campus') return p.material && (p as Omit<typeof p, 'task' | 'material'> & CampusData);
  if (p.layout === 'sorting') return p.material && (p as Omit<typeof p, 'task' | 'material'> & SortingData);
  if (p.layout === 'sharingLesson') return p.material && (p as Omit<typeof p, 'task' | 'material'> & SharingData);
  if (p.layout === 'timesLesson') return p.material && (p as Omit<typeof p, 'task' | 'material'> & TimesData);
  if (p.layout === 'practice') {
    if (validPracticeMaterial(p.task, p.material)) return p as Omit<typeof p, 'task' | 'material'> & PracticeData;
    return;
  }
  if (p.layout === 'review') {
    const op = p.operation;
    if (p.task === 'partition') return !p.material && op?.kind === 'partition' && op.boxes
      ? { ...p, task: p.task, operation: { ...op, boxes: op.boxes } } : undefined;
    if (p.task === 'order') return !p.material && op?.kind === 'order' && op.direction
      ? { ...p, task: p.task, operation: { ...op, direction: op.direction } } : undefined;
    if (!op) return withMaterial(p, p.task);
    return;
  }
  if (p.layout === 'reasoning') {
    const { relay, fingers, poster } = p;
    if ((p.task === 'relay') !== !!relay || (p.task === 'fingers') !== !!fingers || (p.task === 'pose') !== !!poster ||
        p.material && (relay || fingers || poster)) return;
    if (p.task === 'relay') return relay && { ...p, task: p.task, relay };
    if (p.task === 'fingers') return fingers && { ...p, task: p.task, fingers };
    if (p.task === 'pose') return poster?.words && { ...p, task: p.task, poster: { ...poster, words: poster.words } };
    return withMaterial(p, p.task);
  }
  if (p.layout === 'word') return p.material && { ...p, material: p.material };
  if (p.layout === 'tracks') return p.material && { ...p, material: p.material };
  if (p.layout === 'array' || p.layout === 'meaning') {
    if (!p.picture || p.picture[1] >= p.picture[3] || p.picture[2] >= p.picture[4]) return;
    if (p.layout === 'meaning') return p.rows && p.cols ? { ...p, rows: p.rows, cols: p.cols, picture: p.picture } : undefined;
    return { ...p, picture: p.picture };
  }
  if (p.layout === 'machine') return p.machines && { ...p, machines: p.machines };
  if (p.layout === 'missing') return p.equations && { ...p, equations: p.equations };
  if (p.layout === 'game') return p.examples && { ...p, examples: p.examples };
  return p;
}
