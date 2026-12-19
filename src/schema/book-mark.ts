/**
 * 课本原图上可以圈的整组、日历横排和树间路段。装包时核对图框、计数方向和讲解停点。
 * 面板拿到的是书上可点的位置，圈哪几处、按什么顺序圈留给孩子。示范和老师定格共用同一份亮框。
 */
import { z } from 'zod';
import type { BookExplanation } from './book-explanation.ts';
import { PermilleBoxSchema, type PermilleBox } from './regions.ts';

const name = z.string().min(1).max(80);
const box = PermilleBoxSchema.refine(([l, t, r, b]) => l < r && t < b);
const subject = z.enum(['week', 'keys', 'fish', 'blocks', 'sets', 'road']);
const days = z.array(z.int().min(1).max(7)).min(2).max(6).optional();
export const MarkCueSchema = z.strictObject({
  kind: z.literal('mark'), subject, at: name, items: z.array(name).min(2).max(12), trees: name.optional(), days,
});
type MarkCue = z.infer<typeof MarkCueSchema>;
type Method = BookExplanation['methods'][number];
type Steps = Method['steps'];

function ordered(boxes: PermilleBox[], vertical: boolean) {
  const axis = vertical ? 1 : 0, across = 1 - axis;
  // 连划沿同一排或同一列取点，须有一条直线能穿过所有组。
  return Math.max(...boxes.map(b => b[across])) < Math.min(...boxes.map(b => b[across + 2])) &&
    boxes.every((b, i) => !i || boxes[i - 1][axis + 2] <= b[axis]);
}

export const BookMarkToolSchema = z.strictObject({
  mode: z.literal('mark'), subject, box, items: z.array(box).min(2).max(12),
  trees: z.array(box).min(3).max(13).optional(), days,
}).refine(({ subject, box: [x, y, right, bottom], items, trees, days }) => {
  if ([...items, ...(trees ?? [])].some(([l, t, r, b]) => l < x || t < y || r > right || b > bottom) ||
      !ordered(items, subject === 'week')) return false;
  if (subject === 'week') {
    if (!days || days.length !== items.length || days.slice(1, -1).some(n => n !== 7)) return false;
  } else if (days) return false;
  if (subject !== 'road') return !trees;
  // 树和路各是一排。每段的两头须落在对应的两棵树下面，不能把最末一棵也算成一段。
  if (!trees || trees.length !== items.length + 1 || !ordered(trees, false)) return false;
  const below = (x: number, tree: PermilleBox) => x >= tree[0] && x <= tree[2];
  return items.every(([l, t, r], i) => t >= Math.max(trees[i][3], trees[i + 1][3]) &&
    below(l, trees[i]) && below(r, trees[i + 1]));
});

export function compileMark(e: BookExplanation, cue: MarkCue, part: Steps): z.infer<typeof BookMarkToolSchema> | string {
  const find = (key: string) => Object.hasOwn(e.targets ?? {}, key) ? e.targets![key] : [];
  const single = (key: string) => find(key).length === 1 ? find(key)[0] : undefined;
  const frame = single(cue.at), hit = part[0].hit;
  const [top, bottom] = (hit && e.practiceRows?.[hit]) || [0, e.practiceBottom ?? 1000];
  if (!frame || frame[1] < top || frame[3] > bottom) return '圈数用的原图须在本问的试做范围内';
  const parsed = BookMarkToolSchema.safeParse({
    mode: 'mark', subject: cue.subject, box: frame, items: cue.items.map(single),
    ...(cue.trees && { trees: find(cue.trees) }), ...(cue.days && { days: cue.days }),
  });
  if (!parsed.success) return '请核对原图圈数的框、排列次序、日历每排天数或树和路段的位置';
  const sequence = cue.items.filter((_, i) => !cue.days || cue.days[i] === 7);
  let most = 0;
  for (const [i, s] of part.entries()) {
    const tool = s.tool;
    if (s.grid || (tool && (tool.kind !== 'mark' || tool.at !== cue.at || tool.subject !== cue.subject ||
        tool.items.length !== cue.items.length || tool.items.some((k, j) => k !== cue.items[j]) ||
        tool.days?.join() !== cue.days?.join() || tool.trees !== cue.trees)))
      return '圈数示范不能换到另一幅图';
    // 琴键还会单看一组里的黑键、白键。只有数整组的几步才用圈选顺序核对。
    const lit = s.light?.filter(k => cue.items.includes(k)) ?? [];
    if (!lit.length) continue;
    if (lit.length < most || lit.some((k, j) => sequence[j] !== k))
      return '圈数示范须按原图次序逐组添，不能漏组、重圈或把不足七天的一排当成整周';
    if (i < (part[0].hintSteps ?? 0) && lit.length === sequence.length) return '圈数提示须留给孩子继续数';
    most = lit.length;
  }
  if (!most || (cue.subject !== 'week' && most !== cue.items.length)) return '圈数示范须数到本问最后一组';
  return parsed.data;
}

/** 从同一问已经指过的框接着数。一次只添一组的句子（如琴键）仍在开口时点亮。 */
function series(steps: Steps, i: number, from: number) {
  const light = steps[i]?.light;
  if (!light || light.length < 2) return;
  let start = i;
  while (start >= 0 && !steps[start].tool) start--;
  const tool = steps[start]?.tool;
  if (tool?.kind !== 'mark' || i >= start + (steps[start].partSteps ?? steps.length)) return;
  const items = light.filter(k => tool.items.includes(k));
  if (items.length < 2) return;
  const keep = from === i ? 0 : (steps[i - 1]?.light ?? []).filter(k => items.includes(k)).length;
  return items.length - keep > 1 || start === i ? { light, items, keep } : undefined;
}

export const markingStep = (steps: Steps, i: number) => !!series(steps, i, 0);

export function markedLightAt(method: Method, from: number, step: number, fraction: number): string[] | undefined {
  const frame = series(method.steps, step, from);
  if (!frame || step < from) return;
  const { light, items, keep } = frame;
  const duration = method.steps[step].write?.length ? .6 : .88;
  const added = Math.floor((items.length - keep) * Math.max(0, Math.min(1, fraction / duration)));
  return light.filter(k => items.indexOf(k) < keep + added);
}
