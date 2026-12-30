/**
 * 孩子端课页索引。家庭服务还用同一题材计算答案、示范和批改，不可把那份题材原样带入首屏。
 * 独立答卷已自带公开材料，这里只给原页留定位、选格、跟学入口和原笔分类，跟学画面另按触点取。
 */
import type { CompiledActivity } from '../../schema/book-activity.ts';
import type { ActivityEntry } from '../../schema/book-presentation.ts';
import { jsonDigest } from '../../memory/textbook-pack.ts';
import { shopping } from '../../schema/book-shop.ts';
import type { ZonePage } from '../../schema/index.ts';
import { practiceSummary } from './book-grade-rules.ts';

// 新增公开入口时需同时核对首屏和完整课页，避免两个投影一起遗漏同一个字段。
const entries = { marks: true, player: true, paperEntry: true } satisfies Record<keyof ActivityEntry, true>;
const pageKeys = new Set([
  ...Object.keys(entries),
  'layout', 'task', 'page', 'kind', 'method', 'badge', 'heading', 'anchor', 'pencil', 'extra', 'whole',
  'starts', 'sequence', 'groups', 'fields', 'notes', 'paper', 'picture', 'pictures', 'diagram',
  'lines', 'motif', 'long', 'withResult',
]);
const slots = (items: readonly unknown[]) => items.map(() => '');
const shape = (questions: readonly object[]) => questions.map(q => Object.fromEntries(
  Object.entries(q).filter(([key, value]) => key === 'kind'
    ? value === 'pose' || value === 'equivalent' : ['form', 'printed', 'observe', 'separate'].includes(key)),
));

// 同一个商店小问可能先观察、后作答。只给入口及格型，去掉示范购买、可接受别名和批改规则。
function pageDetails(p: CompiledActivity) {
  if (p.layout === 'relations' || p.layout === 'timesLesson') {
    const shop = shopping(p);
    if (shop) {
      const fields = { questions: shape(shop.questions), intro: shop.intro };
      return p.layout === 'relations' ? { model: { kind: 'shop', ...fields } } : { material: fields };
    }
    if (p.layout === 'relations') {
      const m = p.model, { kind } = m;
      switch (m.kind) {
        case 'reflection': return { model: { kind, title: m.title, rows: m.rows.map(({ label, y }) => ({ label, y })) } };
        case 'compare': return { model: { kind, packs: slots(m.packs), buy: !!m.buy } };
        case 'divide': return { model: { kind, mode: m.mode } };
        case 'rules': return { model: { kind, expressions: slots(m.expressions) } };
        default: return { model: { kind } };
      }
    }
  }
  if (p.layout === 'practice') {
    switch (p.task) {
      case 'cars': return { material: { kinds: slots(p.material.kinds), headings: slots(p.material.headings) } };
      case 'factsLife': return { material: { expressions: slots(p.material.expressions) } };
      case 'matchFacts': return { material: {
        expressions: slots(p.material.expressions), rhymes: slots(p.material.rhymes), links: p.material.links,
      } };
      case 'poultry': case 'compareLengths': case 'sachets': return { material: { questions: shape(p.material.questions) } };
    }
  }
  if (p.layout === 'sorting') return { material: 'title' in p.material ? { title: p.material.title } : {} };
  if (p.layout === 'review' && p.operation)
    return { operation: p.operation.kind === 'partition' ? p.operation : { kind: p.operation.kind } };
  if (p.layout === 'illustration') {
    if (p.task === 'keys') return { material: p.material };
    if (p.task === 'links') return { leaves: slots(p.leaves) };
  }
  if (p.layout === 'lotus') return { flowers: p.flowers };
  if (p.layout === 'multiples' && p.motif === 'recall') return { gaps: p.gaps };
  if (p.layout === 'share') return { parts: slots(p.parts) };
}

export function kidActivity(plan: CompiledActivity) {
  if (plan.layout === 'mathLesson' || plan.layout === 'explore') return plan;
  const page = Object.fromEntries(Object.entries(plan).filter(([key]) => pageKeys.has(key)));
  return { ...page, ...pageDetails(plan) };
}

// 这里只投影编译后的公开对象。判据、识图提示和参考答案都不能影响孩子端答卷的摘要。
export function paperDetail(plan: CompiledActivity) {
  if (plan.paper) return { paper: plan.paper };
  if (plan.layout === 'mathLesson' && plan.parts.some(p => Object.keys(p.sheet.params).length))
    return { params: plan.parts.map(p => p.sheet.params) };
}

export function kidOutline(plan: CompiledActivity) {
  const detail = paperDetail(plan);
  if (!detail) return kidActivity(plan);
  const paperKey = jsonDigest(detail);
  if (plan.layout === 'mathLesson') {
    return { ...plan, paperKey, parts: plan.parts.map(({ sheet, ...part }) => ({
      ...part, sheet: { ...sheet, params: {} },
    })) };
  }
  const { submit, jointGroups } = plan.paper!;
  return { ...kidActivity(plan), paper: undefined, paperKey, paperIndex: { submit, jointGroups } };
}

export function kidPracticeSummary(pages: readonly ZonePage[], source?: string, deferPaper = false) {
  const summary = practiceSummary(pages, source);
  const activities = Object.fromEntries(Object.entries(summary.activities).map(([id, plan]) => [id, deferPaper ? kidOutline(plan) : kidActivity(plan)]));
  return { ...summary, activities };
}
