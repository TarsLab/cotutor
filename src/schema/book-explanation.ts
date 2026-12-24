/** 教材资源包里给孩子播放的讲解。坐标相对整张 PDF，移格按原图从上到下、从左到右编号。每一步由同一句配音的起点触发。 */
import { z } from 'zod';
import { SQUARE_PHASES } from './book-squares.ts';
import { PermilleBoxSchema } from './regions.ts';
import { MathCueSchema, RideFrameSchema, ShareFrameSchema, mathToolProblem } from './book-math.ts';
import { WorkInputSchema, workEntry } from './book-work.ts';
import { gridCells, gridToolProblem } from './book-grid.ts';
import { markingStep } from './book-mark.ts';
import { ProsePositionSchema } from './book-prose.ts';

const name = z.string().min(1).max(80);
const bands = z.array(name).min(2).max(10);
const box = PermilleBoxSchema.refine(b => b[0] < b[2] && b[1] < b[3], '讲解框须有宽高');
const count = z.int().min(1).max(32);
const cell = z.int().min(0).max(1023);
const delta = z.int().min(-31).max(31);
const point = z.tuple([z.number().min(0).max(32), z.number().min(0).max(32)]);
const permille = z.number().min(0).max(1000);
const percent = z.number().min(0).max(100);
const sound = z.tuple([z.string().regex(/^\p{Script=Han}{1,6}$/u), z.string().regex(/^[a-züāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]{1,6}(?: [a-züāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]{1,6}){0,5}$/)]);
const grid = z.strictObject({
  box, rows: z.array(z.tuple([z.int().min(0).max(31), count])).min(1).max(32),
  cut: z.strictObject({ line: z.tuple([point, point]), cells: z.array(cell).min(1).max(1024), pivot: point, to: point, quarters: z.int().min(-2).max(2) }).optional(),
});
const step = z.strictObject({
  say: z.string().min(1).max(240), caption: z.string().min(1).max(240).optional(),
  /** 从本步点入可单听的提示、当前小问各有几步。只有作者明确标出的片段才能当提示。 */
  /** 观察图形就能再试时，可只播放提示开头的一段。 */
  peekSteps: z.int().positive().max(158).optional(),
  hintSteps: z.int().positive().max(159).optional(),
  partSteps: z.int().positive().max(160).optional(),
  /** 点中这组框可以从这一步开始。light 只在当前一步描亮。 */
  hit: name.optional(), light: z.array(name).max(64).optional(),
  /** 只描框，不给框内的插图或留白上色。 */
  outline: name.optional(),
  /** 当前一句的题下演示。两个角色的位置按横向百分比给出，读音按整词给出，音节以空格分开。 */
  motion: z.array(z.strictObject({ label: z.string().min(1).max(3), from: percent, to: percent })).length(2).optional(),
  sounds: z.array(sound).min(1).max(2).optional(),
  /** 本步在原页上已经连好的端点，以及涂红的椭圆（如消寒图的花瓣）。 */
  links: z.array(z.tuple([name, name])).max(64).optional(), tint: z.array(name).max(64).optional(),
  write: z.array(z.strictObject({ at: name, text: z.string().min(1).max(40) })).max(32).optional(),
  paper: z.string().min(1).max(100).optional(),
  jump: z.strictObject({ from: name, to: name, label: z.string().min(1).max(8) }).optional(),
  workMoves: z.array(WorkInputSchema).min(1).max(128).optional(),
  tool: MathCueSchema.optional(), share: ShareFrameSchema.optional(), ride: RideFrameSchema.optional(),
  groups: z.strictObject({ each: count, from: count, to: count }).optional(),
  /** 每步给本幅图的完整姿势。原始编号在平移、换讲法、倒回时都不变。 */
  grid: z.strictObject({
    id: name, cut: z.enum(['line', 'move', 'joined']).optional(), lit: z.array(cell).max(1024).optional(),
    moves: z.array(z.tuple([cell, delta, delta])).max(1024).optional(),
    /** 仅主讲法小问的起步可挂教具。移排复用本问的 moves，拼块复用原图的 cut。 */
    tool: z.enum(['rows', 'slide', 'cut']).optional(),
  }).optional(),
});
// 同题的普通讲解和互动跟学各自分句。沿用主讲法的 hit 绑定，夹在两帧间的
// 数词由手势触发。几何和可执行动作属于播放器，题稿只能选定动作及其文字。
const spoken = z.string().trim().min(1).max(180);
const followFrame = z.strictObject({
  phase: z.enum(SQUARE_PHASES), speech: spoken, caption: spoken.optional(),
  gesture: z.enum(['tap', 'swipe', 'drag']).optional(),
  counts: z.array(spoken).min(1).max(32).optional(),
  demo: z.array(spoken).min(1).max(12).optional(),
  ms: z.int().min(0).max(15000),
});
export const BookFollowSchema = z.strictObject({
  v: z.literal(1),
  entries: z.array(z.discriminatedUnion('kind', [
    z.strictObject({ kind: z.literal('lesson'), hit: name, title: spoken, frames: z.array(followFrame).min(1).max(64) }),
    z.strictObject({ kind: z.literal('page'), hit: name, frames: z.array(followFrame).min(1).max(64) }),
    z.strictObject({ kind: z.literal('grid'), hit: name, cues: z.array(spoken).min(1).max(64) }),
  ])).min(1).max(160),
});
export type BookFollow = z.infer<typeof BookFollowSchema>;

export const BookExplanationSchema = z.strictObject({
  follow: BookFollowSchema.optional(),
  /** 轻点要读原文的题，在原页空白处放「讲一讲」。同一 topic 的讲法共用选组框。 */
  entry: z.tuple([permille, permille]).optional(),
  /** 例题印了解答时，试做和提示只露到这一行（相对整页的千分比）。 */
  practiceBottom: permille.optional(),
  /** 同题的追问印在解答下方时，按主讲法触点单独给出试做的上、下沿（整页千分比）。 */
  practiceRows: z.record(name, z.tuple([permille, permille])).optional(),
  targets: z.record(name, z.array(box).min(1).max(128)).optional(),
  /** 同一幅方格图的原页行框和列框。几个小问共用图形，按各自的 light 演示圈法。 */
  array: z.strictObject({ rows: bands, columns: bands }).optional(),
  grids: z.record(name, grid).optional(),
  /** fit 是要始终同屏的一块原图，例如同一则故事的全部插图。 */
  methods: z.array(z.strictObject({
    id: name, name, topic: name.optional(), fit: name.optional(), forHit: name.optional(),
    /** 按主法同名触点换小问。旧稿的触点可能只表示这套讲法自己的取景。 */
    startsByHit: z.literal(true).optional(), steps: z.array(step).min(1).max(160),
  })).min(1).max(12),
});
export type BookExplanation = z.infer<typeof BookExplanationSchema>;

/** 切换讲法不换题面。没有独立标注的入口继续使用整题的 practiceBottom。 */
export function guidePracticeRows(script: BookExplanation, method: BookExplanation['methods'][number], from: number) {
  const rows = script.practiceRows;
  if (!rows) return;
  const hit = method.forHit ?? (method.startsByHit || method.id === script.methods[0].id ? method.steps[from]?.hit : undefined);
  return hit && Object.hasOwn(rows, hit) ? rows[hit] : undefined;
}

/** 同一段的声音、无声字幕、提问时的进度都用同一个结束位置（不含）。 */
export function guideEnd(steps: BookExplanation['methods'][number]['steps'], from: number, clip: 'peek' | 'hint' | 'part'): number | undefined {
  const start = steps[from];
  const n = clip === 'peek' ? start?.peekSteps : clip === 'hint' ? start?.hintSteps : start?.partSteps;
  return n && from + n <= steps.length ? from + n : undefined;
}

/** 单播时去掉进入片段之前已经画过的线。反向点莲花要保留到达它的线，等分图形的触点则可以是整张图。 */
export function guideLinks(steps: BookExplanation['methods'][number]['steps'], from: number, step: number, clip?: 'peek' | 'hint' | 'part') {
  const links = steps[step]?.links;
  if (!clip || !from || !links?.length) return links;
  const entry = steps[from].hit;
  const prior = steps.slice(0, from).flatMap(s => s.links ?? []);
  return links.filter(([a, b]) => a === entry || b === entry || !prior.some(([x, y]) => a === x && b === y));
}

/** 只有标了 startsByHit 才按主法的触点找同一小问。其余备选按整题、forHit 或 topic 选用。 */
export function guideStarts(script: BookExplanation, method: BookExplanation['methods'][number]): Record<number, number> | undefined {
  const first = script.methods[0];
  if (!method.startsByHit) return;
  const starts: Record<number, number> = {};
  for (const [i, step] of first.steps.entries()) {
    if (!step.hit) continue;
    const from = method.steps.findIndex(s => s.hit === step.hit);
    if (from >= 0) starts[i] = from;
  }
  return starts;
}

type GuideSteps = BookExplanation['methods'][number]['steps'];
function distributing(steps: GuideSteps, i: number) {
  const s = steps[i];
  if (s.workMoves) return true;
  if (markingStep(steps, i)) return true;
  if (s.groups && Math.abs(s.groups.to - s.groups.from) > 1) return true;
  const tool = steps[0].tool;
  if (tool?.kind === 'petals' && s.hit && (s.tint?.length ?? 0) > tool.printed) return true;
  if (s.share || (s.ride && s.ride.boarded !== (steps[i - 1]?.ride?.boarded ?? 0))) return true;
  // 起步就能看到一整组。接着圈其余各组时，按这句话的进度逐组添上。
  return !s.tool && (s.light?.length ?? 0) > 1 && steps.some((entry, j) =>
    entry.tool?.kind === 'array' && j < i && i < j + (entry.partSteps ?? steps.length));
}

/** 整页直接读取和装包后按题读取都要给播放器同一组需要逐帧更新的步号。 */
export function movingSteps(method: BookExplanation['methods'][number]): number[] {
  return method.steps.flatMap((s, i) => s.motion || distributing(method.steps, i) || s.grid?.moves?.length || s.grid?.cut === 'move' ? [i] : []);
}

/** 分物、换乘、逐组圈数和染花瓣跟着整句讲词走，不能把所有组挤在一次移格的时间里。 */
export function sharingSteps(method: BookExplanation['methods'][number]): number[] {
  return method.steps.flatMap((_, i) => distributing(method.steps, i) ? [i] : []);
}

const bookFrame = {
  base: z.string().min(1).max(1024), revision: z.string().regex(/^[a-f0-9]{16}$/), generation: z.uuid().optional(),
};
/** 题下试写交给老师时，按纸面版本和小问键核对。按住说话时记下当时拼到第几步，摆法由服务端还原。 */
export const BookPracticePositionSchema = z.object({
  ...bookFrame, key: z.string().min(1).max(160),
  square: z.strictObject({
    cell: z.string().min(1).max(80), phase: z.enum(SQUARE_PHASES), step: z.int().min(0).max(7).optional(), closed: z.boolean().optional(),
    row: z.int().min(1).max(4).optional(), lit: z.int().min(0).max(8).optional(), spoken: z.int().min(0).max(8).optional(),
    reviewStart: z.int().min(0).max(159).optional(),
  }).optional(),
  cut: z.strictObject({ moves: z.int().nonnegative(), open: z.boolean() }).optional(),
  prose: ProsePositionSchema.optional(),
});
export type BookPracticePosition = z.infer<typeof BookPracticePositionSchema>;

/** 孩子在书页上提问时定格的位置。讲稿和题面由服务端从同版教材取，客户端只给位置和播放状态。 */
export const BookGuidePositionSchema = z.object({
  ...bookFrame, page: z.int().positive(),
  id: name, method: name, from: z.int().min(0).max(159), step: z.int().min(0).max(159),
  fraction: z.number().min(0).max(1), audio: z.boolean(), done: z.boolean(), closed: z.literal(true).optional(),
  origin: z.int().min(0).max(159).optional(),
  clip: z.enum(['peek', 'hint', 'part']).optional(),
}).refine(p => p.from <= p.step);
export type BookGuidePosition = z.infer<typeof BookGuidePositionSchema>;

/** 文件过了形状检查，再核对它引的原格、图、位置。移格的末帧仍是同一批互不重叠的小方格。 */
export function explanationProblems(e: BookExplanation, regions: readonly { id: string }[], area?: readonly number[]): string[] {
  const errors: string[] = [];
  if (e.array && !e.methods[0].steps.some(s => s.tool?.kind === 'array')) errors.push('方格行列须对应主讲法的圈一圈入口');
  if (area && e.practiceBottom !== undefined && (e.practiceBottom <= area[1] || e.practiceBottom >= area[3]))
    errors.push('试做时露出的下沿须在题区内');
  for (const [hit, [top, bottom]] of Object.entries(e.practiceRows ?? {})) {
    if (e.methods[0].steps.filter(s => s.hit === hit).length !== 1)
      errors.push('试做范围须对应唯一的主讲法触点「' + hit + '」');
    if (top >= bottom || (area && (top < area[1] || bottom > area[3])))
      errors.push('「' + hit + '」的试做范围须有高度且在题区内');
  }
  if (new Set(e.methods.map(m => m.id)).size !== e.methods.length) errors.push('讲法编号重复');
  if (e.methods.some(m => m.topic) && e.methods.some(m => !m.topic || !Object.hasOwn(e.targets ?? {}, m.topic) || e.targets![m.topic].length !== 1))
    errors.push('分组讲解的每种讲法都要指向一个选组框');
  if (e.methods.some(m => m.fit && (!Object.hasOwn(e.targets ?? {}, m.fit) || e.targets![m.fit].length !== 1)))
    errors.push('同屏取景要指向一个原图框');
  if (e.methods.some((m, i) => m.forHit && (!i || !e.methods[0].steps.some(s => s.hit === m.forHit))))
    errors.push('备选讲法的小问要对应默认讲法的触点');
  if (e.methods.some((m, i) => m.startsByHit && (!i || m.topic || m.forHit || !m.steps[0].hit)))
    errors.push('按触点换法只用于从小问开始的备选讲法，不能再指定选组或单一触点');
  const pronunciations = new Map<string, string>();
  for (const m of e.methods) for (const [i,s] of m.steps.entries()) {
    const problem = (message: string) => errors.push(m.name + '第 ' + (i + 1) + ' 步，' + message);
    if (s.partSteps && !guideEnd(m.steps, i, 'part')) problem('小问超过讲稿末尾');
    if (s.peekSteps && (!s.hintSteps || s.peekSteps >= s.hintSteps)) problem('观察段须比提示短');
    if (m.startsByHit && s.hit) {
      if (e.methods[0].steps.filter(t => t.hit === s.hit).length !== 1 || m.steps.findIndex(t => t.hit === s.hit) !== i)
        problem('备选讲法的触点要与默认讲法一一对应');
      const next = m.steps.findIndex((t, j) => j > i && t.hit);
      if (next >= 0 && (!s.partSteps || i + s.partSteps > next)) problem('备选讲法不能串到下一小问');
    }
    if (s.hintSteps) {
      if (s.hintSteps >= (s.partSteps ?? m.steps.length - i)) problem('提示后要留一步给孩子');
      if (m.steps.slice(i, i + s.hintSteps).some(t => t.write?.length)) problem('提示不能写入示范答案');
    }
    const targets = [...(s.light ?? []), ...(s.tint ?? []), ...(s.links ?? []).flat(), ...(s.hit ? [s.hit] : []), ...(s.jump ? [s.jump.from, s.jump.to] : [])];
    if (s.outline) targets.push(s.outline);
    if (s.tool) {
      const why = m === e.methods[0] ? mathToolProblem(e, i, area) : '教具只能放在主讲法的小问起点';
      if (why) problem(why);
    }
    if (s.ride && e.methods[0].steps[0].tool?.kind !== 'ride') problem('换乘示范须有整题的换乘教具');
    if (s.ride && s.grid) problem('同一步不能同时演示换乘和方格');
    if (s.workMoves && !workEntry(m.steps, 0, i)) problem('示范动作须在对应教具的小问里');
    if ([s.motion, s.sounds, s.groups, s.share, s.ride, s.workMoves].filter(Boolean).length > 1) problem('同一步只能放一种题下演示');
    for (const [word, py] of s.sounds ?? []) {
      if ([...word].length !== py.split(' ').length || !s.say.includes(word)) problem('读音要与本句示范的整词逐字对应');
      if (pronunciations.has(word) && pronunciations.get(word) !== py) problem('同一个词标了不同读音');
      pronunciations.set(word, py);
    }
    if (targets.some(k => !Object.hasOwn(e.targets ?? {}, k))) problem('讲解找不到原图位置');
    if (s.write?.some(w => !regions.some(r => r.id === w.at))) problem('讲解找不到示范格');
    if (!s.grid) continue;
    const g = e.grids?.[s.grid.id];
    if (!g || !Object.hasOwn(e.grids ?? {}, s.grid.id)) { problem('讲解找不到方格图'); continue; }
    if (s.grid.tool) {
      const why = m === e.methods[0] ? gridToolProblem(e, i) : '教具只能放在主讲法的小问起点';
      if (why) problem(why);
    }
    const cells = gridCells(g, s.grid.cut ? g.cut : undefined);
    const width = Math.max(...g.rows.map(([x, n]) => x + n));
    const moves = s.grid.moves ?? [];
    if (s.grid.cut) {
      const cut = g.cut;
      if (!cut || moves.length || new Set(cut.cells).size !== cut.cells.length || cut.cells.some(i => !cells[i])) { problem('切下的方格与图不符'); continue; }
    }
    if (new Set(moves.map(([i]) => i)).size !== moves.length || s.grid.lit?.some(i => i >= cells.length)) problem('讲解的方格编号有误');
    for (const [i, dx, dy] of moves) {
      const c = cells[i];
      if (!c) { problem('讲解要移动的方格不存在'); continue; }
      c[0] += dx; c[1] += dy;
    }
    if (new Set(cells.map(c => c.join(','))).size !== cells.length || cells.some(([x, y]) => !Number.isInteger(x) || !Number.isInteger(y) || x < 0 || x >= width || y < 0 || y >= g.rows.length)) problem('讲解移格后有重叠或超出图框');
  }
  return errors;
}
