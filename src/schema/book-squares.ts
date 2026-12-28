/**
 * 人教数学原图练习。书页、舞台和交题共用分组与触点，批改答案只在家庭服务核对。
 * 作答顺序可能按行，也可能按栏，以配置的格组为准。原题常量只给旧接口和实书验收用。
 */
import { computedRow } from './book-math-computed-row.ts';
import { isQuestionPlan, questionField } from './book-practice-combinations.ts';
import { sortingLayouts } from './book-sorting-tasks.ts';
import { productRows } from './book-connections.ts';
import { activities as exercises } from './book-activity-data.ts';
import { workCells } from './book-explore-work.ts';
import { illustrationNotes } from './book-illustration.ts';
import { bookActivities, bookPlan as question, hasQuestionPair, logicalCells, type CompiledActivity } from './book-activity.ts';

export const SQUARES_SOURCE = 'b7c84671803bec668a9f581185780f2295e7fca32f0ed5147854477d1aca0f98';
export const MATH_2B_SOURCE = '5dd2894ca4d2e1fcbdf7b58c217189e74ebf211bc3d0712317d7749c4caa659b';
export type MathSource = typeof SQUARES_SOURCE | typeof MATH_2B_SOURCE;
export function mathSource(source?: string): source is MathSource {
  return source === SQUARES_SOURCE || source === MATH_2B_SOURCE;
}
export const SQUARES_PAGE = 81;
export const SQUARES_ZONE = '76-1.3';
export const SQUARES_CELLS = ['76-格0', '76-格1', '76-格2'];
// 旧答卷另存的演算笔迹。仍能读取，不属于任何一空，也不参加批改。
export const SQUARES_WORK = '81.76-方格演算';
// 三图各有一层记号，提问时只取正在看的那一幅。
export const SQUARES_MARKS = SQUARES_CELLS.map((_, i) => '81.76-方格圈画' + i);
// 琴键答卷另存两块手写区。只有答句的两个数落回原书空格，圈画不参加批改。
export const PIANO_ZONE = '76-1.2';
export const PIANO_WORK = '81.76-琴键算式';
export const PIANO_MARKS = '81.76-琴键圈画';
// 同组数字共用尺寸，整句口诀和整行算式另用长格。原书格框只用来定位。
export type BlankSize = 'square' | 'wide' | 'long';
// 演算纸以旧版 1000×360 的上沿中点为锚。宽屏两侧可扩展到负横坐标，竖屏向下扩展。
export const PAPER_INK_LIMIT = 10000;
export function paperPoint(x: number, y: number): boolean {
  return Math.abs(x) <= PAPER_INK_LIMIT && y >= 0 && y <= PAPER_INK_LIMIT;
}
export type PaperVerdict = 'correct' | 'unclear' | 'retry' | 'unit' | 'equation' | 'calculation' | 'answer' | 'unavailable';
/** 开放题按每组最后一个答格索引。只回显孩子已写对的答数。 */
export type OpenAnswers = Record<string, { unit: string; value?: string; handwrittenUnit?: boolean }>;

/** 预印明确问到的量词。条件里的数量和单位不决定所求，多个不同量词留给整题批改。 */
export function questionUnit(text: string, extra: string[] = []): string | undefined {
  const units = new Set<string>();
  for (const rest of text.replace(/\s/g, '').split(/多少|几/).slice(1)) {
    let unit = /^(小块|块钱|[行排张幅件颗粒枚个块面元本支只种倍群组笼条顶])/.exec(rest)?.[0];
    for (const candidate of extra) if (candidate.length > (unit?.length ?? 0) && rest.startsWith(candidate)) unit = candidate;
    if (unit) units.add(unit);
  }
  if (units.size === 1) return [...units][0];
}

/** 只含本次可说的一句。voice 是向家庭服务临时取音的编号。 */
export type PaperFeedback = { text: string; voice?: string };
// 家庭服务只说本次可以做什么，舞台未取得讲评时也用同一句。分组与勋章只看凭据。
export const paperPrompt = {
  unavailable: '等一会儿再交给我吧。', unclear: '请把这里再写清楚些。', retry: '再看一看这里。',
  partial: '接着做下一组吧。', complete: '这道题完成了。',
};
export { paperNote } from './paper-note.ts';
// 仅用于旧版讲稿回归，课页的起点由 bookPlan 取得。
export const PAGE_STARTS: Record<string, number[]> = Object.fromEntries(Object.entries(exercises).map(([id, q]) => [id, q.starts]));
export const pageNumber = (zone: string) => question(zone)?.page ?? 0;
export const pageZones = (page: number) => Object.keys(bookActivities()).filter(zone => pageNumber(zone) === page);
export const wholeGroup = (zone: string) => !!question(zone)?.whole;
/** 这些行有多种分法、可交换乘数、不重复要求或开放问题。换一格后要连同本行已有的笔迹复核。 */
export function dependsOnRow(zone: string, cell?: string) {
  const plan = question(zone);
  if (plan?.layout === 'mathLesson') {
    const joint = (part: typeof plan.parts[number]) => part.coupled || computedRow(part);
    if (!cell) return plan.parts.some(joint);
    const slot = plan.groups.flat().indexOf(cell.replace(/^\d+\./, ''));
    return plan.parts.some((part, i) => joint(part) && plan.fields[i].includes(slot));
  }
  if (plan?.layout === 'explore') {
    if (!cell) return true;
    const i = plan.groups.findIndex(row => row.includes(cell.replace(/^\d+\./, '')));
    return !!plan.parts.filter(p => p.slots.length)[i]?.joint;
  }
  // 图尺上每次测量、每个勾选和单位可以单独订正。
  if (plan?.layout === 'lengthLesson') return !cell;
  // 相对方向两对可以交换，但四个字合在一起必须刚好各用一次。
  if (plan?.layout === 'campus') return !cell || plan.task === 'record' && plan.groups[1].includes(cell.replace(/^\d+\./, ''));
  if (plan?.layout === 'sorting') {
    // 只有自填表头的表要连带核对，旁边印有表头的一张可以逐格订正。
    return !cell || sortingLayouts[plan.task].names.length > 0 && plan.groups.at(-1)!.includes(cell.replace(/^\d+\./, ''));
  }
  if (plan?.layout === 'timesLesson') {
    if (!cell) return true;
    // 只有可交换的乘数、方向、补齐策略或自拟题要连带重查。
    return ['purple', 'cake', 'objects', 'bananas', 'rods', 'reverse', 'sixFacts', 'columns',
      'peaches', 'trays', 'cats', 'river'].includes(plan.task) || hasQuestionPair(zone, cell);
  }
  // 同一句口诀和同一图的两道除法需要一起复核，其余格可以独立订正。
  if (plan?.layout === 'sharingLesson') return !cell || plan.task === 'stories' ||
    plan.task === 'carrots' && plan.groups[1].includes(cell.replace(/^\d+\./, ''));
  if (plan?.layout === 'relations') return !cell || plan.model.kind === 'family' || hasQuestionPair(zone, cell);
  if (plan?.layout === 'practice') {
    // 任意换一只动物都要查重。换分类标准只重看第二张表。
    if (plan.task === 'homes' || plan.task === 'cars')
      return !cell || plan.groups[plan.task === 'homes' ? 0 : 1].includes(cell.replace(/^\d+\./, ''));
    if (isQuestionPlan(plan)) {
      if (!cell) return true;
      const slot = plan.groups.flat().indexOf(cell.replace(/^\d+\./, ''));
      if (slot < 0) return false;
      const { question } = questionField(plan, slot);
      return question.kind === 'pose' || question.form === 'split';
    }
    return hasQuestionPair(zone, cell) || plan.task === 'classify';
  }
  if (plan?.layout === 'connections' && plan.task === 'products') {
    if (!cell) return true;
    // 右边小表有两种填法。同一道乘法对应的两道除法也要一起核对。
    const id = cell.replace(/^\d+\./, '');
    return plan.groups.some((row, i) => i >= productRows - 1 && row.length > 1 && row.includes(id));
  }
  if (plan?.layout === 'review') return ['facts', 'order', 'cube'].includes(plan.task);
  if (plan?.layout === 'word') return false;
  if (plan?.layout === 'reasoning') return plan.task === 'intervals' || plan.task === 'pose';
  if (plan?.layout === 'illustration') return ['brushes', 'calendar', 'keys', 'objects', 'cake'].includes(plan.task);
  return wholeGroup(zone);
}
export const extraPaper = (zone: string) => !!question(zone)?.extra;
export const pencilY = (zone: string) => question(zone)?.pencil;
export const questionAnchor = (zone: string, box: number[]): [number, number] =>
  question(zone)?.anchor ?? [box[0] + 14.5, box[1] + 11.5];
export function pageGroups(zone: string): string[][] {
  const q = question(zone);
  return q ? q.groups.map(g => logicalCells(q, g)) : [];
}

/** 同一问的不同触点可共用一行答卷。老师按触点找备课，批改按原页格名找原笔。 */
export function pageParts(zone: string) {
  const q = question(zone);
  if (!q) return [];
  const all = q.groups.flat();
  return q.starts.map((start, i) => {
    const cells = logicalCells(q, q.fields[i].map(index => all[index]));
    return { zone, start, key: q.page + '.' + zone + '/' + start, cells: cells.map(id => q.page + '.' + id) };
  });
}
export type PagePart = ReturnType<typeof pageParts>[number];

// 孩子开口时冻结画面进度。只传动作和位置，数值结论由老师从对应的备课里取。
export const SQUARE_PHASES = ['swipe', 'slide', 'turn', 'move', 'ready', 'count', 'multiply', 'result', 'fill', 'write', 'submitted',
  'fact', 'keys', 'group', 'jump'] as const;
export type SquarePhase = typeof SQUARE_PHASES[number];
// 读题和单句提示只用于提问定位，不是跟学稿的动作，也没有动作步号。
export const PRACTICE_PHASES = [...SQUARE_PHASES, 'prompt', 'peek'] as const;
export type SquareProgress = {
  phase: typeof PRACTICE_PHASES[number]; row?: number; lit?: number; spoken?: number; step?: number;
  /** 回看的已讲小问在同题讲稿中的起点。其余字段仍指向暂停的位置。 */
  reviewStart?: number;
};
export const SQUARE_HELP = ['guided', 'shown'] as const;
export type SquareHelp = typeof SQUARE_HELP[number];

// 附页按原题和作答组保存。重听示范不能覆盖孩子的摆法、圈画和演算。
export function lessonExtras(zone: string, group: number, page = pageNumber(zone)) {
  return ['草稿', '圈画', '摆放'].map(part => page + '.' + zone.replaceAll('.', '-') + '-' + part + group);
}

/** 舞台判断是否已动笔、制稿核对同页冲突要用完全相同的格名。分物时每种分法各有一张摆放图。 */
export function paperNotes(zone: string, plan: CompiledActivity | undefined = question(zone)) {
  if (!plan) return [];
  const special = plan.layout === 'illustration' ? illustrationNotes(zone, plan) :
    plan.layout === 'explore' ? plan.parts.flatMap((p, i) => p.work
      ? workCells(plan.page, zone, i, p.work).flatMap(c => c.timer ? [c.drawing, c.timer] : c.play ? [c.drawing, c.play] : [c.drawing]) : []) : [];
  const rows = plan.layout === 'share' ? plan.parts : plan.groups;
  return special.concat(rows.flatMap((_, i) => lessonExtras(zone, i, plan.page).slice(1)));
}

// 口述用输入法听写，不开第二路麦克风。和本页同一笔迹通道保存，标记点区分一笔写成的数字。
export const CAKE_QUESTION = '84.79-问题';
export function encodeOral(text: string): [number, number][][] {
  if (!text || text.length > 180) return [];
  // 每笔最多 120 点。按每段 90 个码元拆开，第二笔也带标记。
  const ink: [number, number][][] = [];
  for (let i = 0; i < text.length; i++) {
    if (i % 90 === 0) ink.push([[999, 997]]);
    ink.at(-1)!.push([text.charCodeAt(i) >> 9, text.charCodeAt(i) & 511]);
  }
  return ink;
}
export function decodeOral(ink?: [number, number][][]): string {
  if (!ink?.length || ink.length > 2 || ink.some((s, i) =>
    s.length < 2 || s.length > 91 || (i < ink.length - 1 && s.length !== 91) || s[0][0] !== 999 || s[0][1] !== 997)) return '';
  const chars = ink.flatMap(s => s.slice(1));
  if (!chars.every(([a, b]) => Number.isInteger(a) && Number.isInteger(b) && a >= 0 && a < 128 && b >= 0 && b < 512)) return '';
  return String.fromCharCode(...chars.map(([a, b]) => a * 512 + b));
}
