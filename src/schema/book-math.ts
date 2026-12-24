/**
 * 随书动手题。装包、课本摘要和老师共用同一套编译规则，按小问从示范取原料。
 * 给孩子的起手图只含题设，添减后的组数、跳到哪里、最后摆几盘都留在讲解里。
 */
import { petalMask } from './book-petals.ts';
import { WorkToolSchema, workProblem } from './book-work.ts';
import { z } from 'zod';
import type { BookExplanation } from './book-explanation.ts';
import { BookGridToolSchema, practiceGrid } from './book-grid.ts';
import { BookMarkToolSchema, MarkCueSchema, compileMark } from './book-mark.ts';
import { PermilleBoxSchema } from './regions.ts';
export { markedLightAt } from './book-mark.ts';

const parts = z.int().min(2).max(10), each = z.int().min(1).max(10), position = z.int().min(0).max(100);
const item = z.enum(['cup', 'counter']), total = z.int().min(1).max(36), demo = z.string().min(1).max(80).optional();
const ride = { cabins: z.int().min(2).max(5), each: z.int().min(2).max(6), seats: z.int().min(2).max(4) };
const name = z.string().min(1).max(80), names = z.array(name).min(2);
const printed = z.int().min(0).max(8);
const box = PermilleBoxSchema.refine(b => b[0] < b[2] && b[1] < b[3]);
const endpoints = z.array(z.strictObject({ name, box })).min(2);
const starts = z.array(z.int().min(0).max(159)).min(2).max(12)
  .refine(a => a[0] === 0 && a.every((n, i) => !i || n > a[i - 1]));
const garden = z.union([
  z.strictObject({ mode: z.literal('links'), leaves: endpoints.max(12), flowers: endpoints.max(10), starts })
    .refine(t => t.leaves.length >= t.flowers.length && t.starts.length === t.leaves.length),
  z.strictObject({ mode: z.literal('petals'), flowers: z.array(z.array(box).min(3).max(9)).min(2).max(9), printed, starts })
    .refine(t => t.printed < t.flowers.length && t.starts.length === t.flowers.length &&
      t.flowers.every(f => f.length === t.flowers[0].length)),
]);
export const MathCueSchema = z.union([
  z.strictObject({ kind: z.literal('work'), board: WorkToolSchema }),
  MarkCueSchema,
  z.strictObject({ kind: z.literal('links'), leaves: names.max(12), flowers: names.max(10), shared: z.literal(true).optional() }),
  z.strictObject({ kind: z.literal('petals'), flowers: z.array(name).min(2).max(9), printed }),
  z.strictObject({ kind: z.literal('array'), each: parts.optional() }),
  z.strictObject({ kind: z.literal('groups') }),
  z.strictObject({ kind: z.literal('jump'), start: position }),
  z.strictObject({ kind: z.literal('share'), parts, demo }),
  z.strictObject({ kind: z.literal('share'), each, demo }),
  z.strictObject({ kind: z.literal('ride'), ...ride, at: z.string().min(1).max(80) }),
]);
/** 换乘示范只写每步末有多少人已经坐车。来源舱按原顺序推算，孩子动手时则逐人记录。 */
export const RideFrameSchema = z.strictObject({ boarded: z.int().min(0).max(30), gathered: z.boolean() });
const rideTool = z.strictObject({ mode: z.literal('ride'), ...ride }).refine(t =>
  t.cabins * t.each % t.seats === 0 && t.cabins * t.each / t.seats <= 10);
export const ShareFrameSchema = z.strictObject({
  item, total, piles: z.array(z.int().min(0).max(36)).min(1).max(10),
}).refine(s => s.piles.reduce((a, b) => a + b, 0) <= s.total, '各盘合计不能多于原物');
const tools = z.union([
  z.strictObject({ mode: z.literal('array'), height: parts, width: parts, each: parts.optional() })
    .refine(t => t.each === undefined || t.each === t.height || t.each === t.width),
  rideTool,
  z.strictObject({ mode: z.literal('groups'), each, from: z.int().min(0).max(12) }),
  z.strictObject({ mode: z.literal('jump'), start: position, stride: z.int().min(1).max(100) }),
  z.strictObject({ mode: z.literal('share'), item, total, parts, demo }).refine(t => t.total % t.parts === 0),
  z.strictObject({ mode: z.literal('share'), item, total, each, demo }).refine(t => t.total % t.each === 0 && t.total / t.each <= 10),
]);
export const BookMathToolSchema = z.union([BookGridToolSchema, tools, garden, BookMarkToolSchema, WorkToolSchema]);
export type BookMathTool = z.infer<typeof BookMathToolSchema>;
type Steps = BookExplanation['methods'][number]['steps'];

/** 一幅图从多个小问进入。端点按书上原序下发，示范的配对和孩子已连的线都不属于起手图。 */
function compileGarden(e: BookExplanation, cue: Extract<NonNullable<Steps[number]['tool']>, { kind: 'links' | 'petals' }>): z.infer<typeof garden> | string {
  const steps = e.methods[0].steps;
  if (steps.some((s, i) => (i && s.tool) || s.grid)) return '同一幅连线或染色图只能在开头挂一个教具';
  const names = cue.kind === 'links' ? [...cue.leaves, ...cue.flowers] : cue.flowers;
  const boxes = (key: string) => Object.hasOwn(e.targets ?? {}, key) ? e.targets![key] : [];
  const all = names.flatMap(boxes);
  if (new Set(names).size !== names.length || names.some(key => boxes(key).length !== (cue.kind === 'links' ? 1 : boxes(names[0]).length)) ||
      new Set(all.map(b => b.join(','))).size !== all.length)
    return cue.kind === 'links' ? '连线的每个端点须各有一个独立框' : '染色的每朵花须有相同数量的独立花瓣框';
  const starts = steps.flatMap((s, i) => s.hit && (cue.kind === 'links' ? s.links : s.tint) ? [i] : []);
  if (starts[0] !== 0 || starts.length !== (cue.kind === 'links' ? cue.leaves.length : cue.flowers.length)) return '每片荷叶或每朵梅花须对应一个小问';
  for (const [n, i] of starts.entries()) {
    const s = steps[i], hit = s.hit!;
    const [top, bottom] = e.practiceRows?.[hit] ?? [0, e.practiceBottom ?? 1000];
    if (all.some(b => b[1] < top || b[3] > bottom)) return '连线或染色的整幅图须在每问试做范围内';
    if (!s.partSteps || !s.hintSteps || s.hintSteps >= s.partSteps || i + s.partSteps > steps.length ||
        steps.some((t, j) => j !== i && t.hit === hit)) return '原图的每一问须有独立触点、提示和示范范围';
    // 第一朵已经印红，观察之后接着讲第二朵。其它入口只演示选中的一问。
    const end = i + s.partSteps, next = starts[n + 1] ?? steps.length;
    const sharedEnd = cue.kind === 'petals' && n < cue.printed && end === next + (steps[next]?.partSteps ?? 0);
    if (end > next && !sharedEnd) return '连线或染色的示范不能跨到另一问';
    if (cue.kind === 'petals' && steps.slice(i, Math.min(next, end)).some(({ tint }) =>
      tint?.length !== n + 1 || tint.some((key, j) => key !== cue.flowers[j])))
      return '梅花须按原图次序每问多染一朵';
  }
  if (cue.kind === 'petals') {
    const result = garden.safeParse({ mode: 'petals', flowers: cue.flowers.map(boxes), printed: cue.printed, starts });
    return result.success ? result.data : '梅花须留有未印红的花朵供孩子染色';
  }
  const last = starts.at(-1)!;
  const pairs = steps[last + steps[last].partSteps! - 1].links ?? [];
  // 同商的除法可以共用一朵花。只有讲稿声明了这种题意，示范才能重复连接。
  if (pairs.length !== starts.length || (cue.shared ? starts.length <= cue.flowers.length : starts.length !== cue.flowers.length) ||
      new Set(pairs.map(p => p[1])).size !== cue.flowers.length || pairs.some(([a, b], i) => a !== cue.leaves[i] || !cue.flowers.includes(b)))
    return cue.shared ? '共用莲花须按小问顺序连完每片荷叶，每朵莲花都要用到' : '荷叶示范须按小问顺序一对一连到各朵莲花';
  for (const [n, start] of starts.entries()) {
    const s = steps[start], end = start + s.partSteps!;
    if (s.hit !== cue.leaves[n]) return '荷叶须按小问触点顺序列出';
    for (let i = start; i < end; i++) {
      const lines = steps[i].links;
      if (lines?.length !== (i < start + s.hintSteps! ? n : n + 1) ||
          lines.some(([a, b], j) => a !== pairs[j][0] || b !== pairs[j][1]))
        return '荷叶示范须保留之前的连线，提示时不能提前连出这一问';
    }
  }
  const endpoints = (keys: string[]) => keys.map(name => ({ name, box: boxes(name)[0] }));
  return { mode: 'links', leaves: endpoints(cue.leaves), flowers: endpoints(cue.flowers), starts };
}

/** 从中间一问开始听也保留前面的整朵，只有新添的花瓣跟着这句配音逐一染红。 */
export function petalsAt(script: BookExplanation, method: BookExplanation['methods'][number], from: number, step: number, fraction: number) {
  const cue = script.methods[0].steps[0].tool, frame = method.steps[step];
  if (cue?.kind !== 'petals' || method.id !== script.methods[0].id || !frame?.tint || step < from) return;
  const size = script.targets?.[cue.flowers[0]]?.length;
  if (!size) return;
  const full = petalMask(size);
  const n = Math.floor(size * Math.max(0, Math.min(1, fraction / .88)));
  const count = frame.tint.length;
  const paint = cue.flowers.map((_, i) => i < cue.printed ? full : i >= count ? 0 :
    frame.hit && i === count - 1 ? petalMask(n) : full);
  return { printed: cue.printed, paint, size };
}

/** 从原页亮框辨认这步圈了哪些行或列。算式、答题格等其它框仍照常描亮。 */
export function arrayBands(script: BookExplanation, cue: Steps[number]) {
  if (!script.array || !cue.light) return;
  const { rows, columns } = script.array;
  const indices = (names: string[]) => cue.light!.map(k => names.indexOf(k)).filter(i => i >= 0);
  const horizontal = indices(rows), vertical = indices(columns);
  if (!!horizontal.length === !!vertical.length) return;
  return horizontal.length ? { axis: 'row' as const, bands: horizontal } : { axis: 'column' as const, bands: vertical };
}

/** 只保留本段已经圈过的组。按句中进度添圈，提问定格和画面用同一份编号。 */
export function arrayAt(script: BookExplanation, method: BookExplanation['methods'][number], from: number, step: number, fraction: number) {
  const cue = method.steps[step], end = cue && arrayBands(script, cue);
  if (!end || step <= from || cue.tool || fraction >= 1) return end;
  const before = arrayBands(script, method.steps[step - 1]);
  const keep = before?.axis === end.axis ? before.bands.length : 0;
  const added = Math.floor((end.bands.length - keep) * Math.min(1, Math.max(0, fraction / .88)));
  return { axis: end.axis, bands: end.bands.slice(0, keep + added) };
}

/** 行框、列框来自同一张图，不能用互不相干的两排格子拼出一个除法题。坐标允许保留一位小数。 */
function compileArray(e: BookExplanation, part: Steps): BookMathTool | string {
  if (!e.array) return '圈一圈须指定原图的行和列';
  const { rows, columns } = e.array, height = rows.length, width = columns.length;
  const target = (key: string) => {
    const boxes = e.targets?.[key];
    return Object.hasOwn(e.targets ?? {}, key) && boxes?.length === 1 ? boxes[0] : undefined;
  };
  const first = target(rows[0]), last = target(rows.at(-1)!);
  if (!first || !last) return '圈一圈找不到原图的行框';
  const [l, t, r] = first, b = last[3];
  const matches = (name: string, expected: number[]) => {
    const box = target(name);
    return box && box.every((v, i) => Math.abs(v - expected[i]) <= .11);
  };
  const x = (i: number) => l + (r - l) * i / width, y = (i: number) => t + (b - t) * i / height;
  if (new Set([...rows, ...columns]).size !== height + width ||
      !rows.every((key, i) => matches(key, [l, y(i), r, y(i + 1)])) ||
      !columns.every((key, i) => matches(key, [x(i), t, x(i + 1), b])))
    return '圈一圈的行列须按从上到下、从左到右等分同一幅方格图';
  const entry = part[0], limits = entry.hit && e.practiceRows?.[entry.hit];
  if (t < (limits ? limits[0] : 0) || b > (limits ? limits[1] : e.practiceBottom ?? 1000))
    return '圈一圈的原图须在试做范围内';
  const axis = arrayBands(e, entry)?.axis;
  const each = entry.tool?.kind === 'array' ? entry.tool.each : undefined;
  if (each !== undefined && each !== (axis === 'row' ? width : height)) return '圈一圈的每组格数与示范方向不符';
  const count = axis === 'row' ? height : width;
  let previous: number[] = [];
  for (const [i, s] of part.entries()) {
    const frame = arrayBands(e, s);
    if (!frame || frame.axis !== axis || s.grid || (s.tool && s.tool.kind !== 'array') ||
        new Set(frame.bands).size !== frame.bands.length || previous.some((n, j) => frame.bands[j] !== n))
      return '圈一圈须沿同一方向逐组圈，不能重圈、换向或丢掉已经圈过的组';
    if (i < (entry.hintSteps ?? 0) && frame.bands.length === count) return '圈一圈提示须留给孩子继续圈';
    previous = frame.bands;
  }
  if (previous.length !== count) return '圈一圈的示范结束时须圈完所有组';
  return { mode: 'array', height, width, ...(each !== undefined && { each }) };
}

/** 按配音进度还原当时的车。新车随第一位乘客出现，提示时不会出现整排空车。 */
export function rideAt(script: BookExplanation, method: BookExplanation['methods'][number], step: number, fraction: number) {
  const source = script.methods[0].steps[0].tool, end = method.steps[step]?.ride;
  if (source?.kind !== 'ride' || !end) return;
  const { cabins, each, seats, at } = source;
  const before = method.steps[step - 1]?.ride?.boarded ?? 0;
  const n = before + Math.floor((end.boarded - before) * Math.min(1, Math.max(0, fraction / .88)));
  const cars: number[][] = [[]];
  for (let i = 0; i < n; i++) {
    if (cars.at(-1)!.length === seats) cars.push([]);
    cars.at(-1)!.push(Math.floor(i / each));
  }
  const tool = { mode: 'ride' as const, cabins, each, seats };
  return { tool, pose: { gathered: end.gathered, cars }, at };
}

/** 整题演示可以含分问触点。两种讲法都要从同一批乘客开始，最后全部坐好。 */
function compileRide(e: BookExplanation, start: number, cue: Extract<NonNullable<Steps[number]['tool']>, { kind: 'ride' }>) {
  const { cabins, each, seats, at } = cue;
  const parsed = rideTool.safeParse({ mode: 'ride', cabins, each, seats });
  if (!parsed.success) return '换乘时须能坐满整车且不超过10辆';
  const box = e.targets?.[at];
  if (!Object.hasOwn(e.targets ?? {}, at) || box?.length !== 1 || (e.practiceBottom !== undefined && box[0][3] > e.practiceBottom))
    return '换乘示范须指向试做范围内的一处图框';
  const main = e.methods[0].steps;
  if (start || (main[0].partSteps ?? main.length) !== main.length || main.slice(1).some(s => s.tool || s.grid?.tool))
    return '换乘教具只能放在整题开头';
  for (const { steps } of e.methods) {
    if (steps !== main && !steps.some(s => s.ride)) continue;
    if (steps[0].ride?.boarded !== 0 || steps[0].ride.gathered || steps.at(-1)?.ride?.boarded !== cabins * each)
      return '换乘示范须从各舱原位开始，到所有人都上车为止';
    for (const [i, s] of steps.entries()) {
      const last = steps[i - 1]?.ride;
      if (!s.ride || (last && (last.boarded > s.ride.boarded || (last.gathered && !s.ride.gathered))))
        return '每步都要交代换乘进度，已下舱的人不能回到轿厢';
      if (s.hintSteps && steps[i + s.hintSteps - 1]?.ride?.boarded === cabins * each)
        return '换乘提示不能提前坐满所有车';
    }
  }
  return parsed.data;
}

/** 讲稿写每步结束的盘面。已有盘轮流添，新盘按顺序装，每一步可独立倒回、定格或交给老师。 */
export function shareAt(steps: Steps, index: number, fraction: number): number[] {
  const s = steps[index], end = s?.share;
  if (!end) return [];
  const before = !s.hit && steps[index - 1]?.share;
  const start = before && before.total === end.total && before.item === end.item ? before.piles : [];
  const piles = end.piles.map((n, i) => Math.min(n, start[i] ?? 0));
  const count = end.piles.reduce((sum, n, i) => sum + n - piles[i], 0);
  let remaining = Math.floor(count * Math.max(0, Math.min(1, fraction / .88)));
  // 提示已摆好一整盘，下一步依样逐盘分。两盘等分的提示则从一开始就摆好两只盘子。
  const batch = start.length && start.length < piles.length;
  while (remaining > 0) {
    for (let i = 0; i < piles.length && remaining; i++) {
      if (piles[i] >= end.piles[i]) continue;
      piles[i]++; remaining--;
      if (batch) break;
    }
  }
  if (batch) while (piles.length > start.length && !piles.at(-1)) piles.pop();
  return piles;
}

/** 一句话摆好几组时，孩子端和提问定格按同一时刻数已经摆好的组。单次添减仍整组显示。 */
export function groupsAt(g: NonNullable<Steps[number]['groups']>, fraction: number): number {
  const diff = g.to - g.from;
  if (Math.abs(diff) < 2) return g.to;
  return g.from + Math.sign(diff) * Math.floor(Math.abs(diff) * Math.max(0, Math.min(1, fraction / .88)));
}

function compile(e: BookExplanation, start: number): BookMathTool | string | undefined {
  const main = e.methods[0], step = main.steps[start], cue = step?.tool;
  const firstCue = main.steps[0].tool;
  if (firstCue?.kind === 'links' || firstCue?.kind === 'petals') {
    const result = compileGarden(e, firstCue);
    return typeof result === 'string' || result.starts.includes(start) ? result : undefined;
  }
  if (!cue) return practiceGrid(e, start);
  if (cue.kind === 'links' || cue.kind === 'petals') return '连线和染色教具只能放在整题开头';
  if (step.grid) return '同一问不能同时挂方格和其他教具';
  if (cue.kind === 'ride') return compileRide(e, start, cue);
  if (start && !step.hit) return '教具须放在小问起点';
  if (step.hit && main.steps.filter(s => s.hit === step.hit).length !== 1) return '教具的小问触点不能重复';
  const id = cue.kind === 'share' && cue.demo;
  const method = id ? e.methods.find(m => m.id === id) : main;
  if (!method || (id && (start || method === main || method.topic || method.startsByHit || (method.forHit && method.forHit !== step.hit))))
    return '分物备选示范须从本题第一问开始';
  const entry = method.steps[start];
  const end = start + (entry.partSteps ?? method.steps.length - start);
  const part = method.steps.slice(start, end);
  if (cue.kind === 'work') return workProblem(cue.board, part) ?? cue.board;
  // 数轴的第二跳、圈行列的第一道算式、日历的第一问可以单独点入。后一个入口必须明示结束在同一处。
  const nested = (s: Steps[number]) => cue.kind === 'jump' ||
    (cue.kind === 'mark' && cue.subject === 'week' && s.tool?.kind === 'mark' && s.tool.at === cue.at) ||
    // 总览也可有独立备课触点。只允许第一步点亮的原图包含第一道算式。
    (cue.kind === 'array' && (!step.hit || (start === 0 && step.hit === step.light?.[0])) &&
      s.tool?.kind === 'array' && s.tool.each === cue.each);
  if (end > method.steps.length || part.some((s, i) => i && s.hit &&
      (!nested(s) || !s.partSteps || start + i + s.partSteps !== end)))
    return '教具的示范不能跨到另一问，请核对 partSteps';
  if (cue.kind === 'array') return compileArray(e, part);
  if (cue.kind === 'mark') return compileMark(e, cue, part);
  if (cue.kind === 'groups') {
    const g = step.groups;
    if (!g || g.each > 10 || part.some(({ groups: p }) => p && (p.each !== g.each || p.from > 12 || p.to > 12)))
      return '分组每组至多10个，至多12组，只能整组添减';
    if (g.from === g.to) {
      // 静态起步表示从这幅图接着摆。直接添减的旧题则允许用两种起点凑到同一组数。
      let n = g.from, changed = false;
      for (const [i, { groups: p }] of part.entries()) {
        if (!p) continue;
        if (p.from !== n) return '接着摆的组数须和前一步相同';
        if (i >= (step.hintSteps ?? 0) && p.to !== n) changed = true;
        n = p.to;
      }
      if (!changed) return '分组提示后还须留一步给孩子整组添减';
    } else if (part.some(({ groups: p }) => p && Math.abs(p.to - p.from) !== 1)) {
      return '直接添减的分组每次变一整组';
    }
    return { mode: 'groups', each: g.each, from: g.from };
  }
  if (cue.kind === 'jump') {
    const jumps = part.flatMap(s => s.jump ?? []);
    const stride = Number(jumps[0]?.label.replace('−', '-'));
    if (!stride || jumps.length > 20 || jumps.some(({ label, from }, i) =>
      !/^[+−-]\d+$/.test(label) || Number(label.replace('−', '-')) !== stride ||
      (i && from !== jumps[i - 1].to) || !position.safeParse(cue.start + (i + 1) * stride).success))
      return '数轴须在0至100内连续同向等距跳，标明每跳的正负和步长';
    return { mode: 'jump', start: cue.start, stride: Math.abs(stride) };
  }
  const first = part[0].share, last = part.at(-1)?.share;
  if (!first || !last) return '分物须演示开始和分完时的盘面';
  const { kind, ...settings } = cue;
  const parsed = tools.safeParse({ mode: kind, total: first.total, item: first.item, ...settings });
  if (!parsed.success) return '实物须能平均分，且不超过10盘';
  const n = 'parts' in cue ? cue.parts : first.total / cue.each;
  if (part.some(({ share: f }, i) => {
    const prev = part[i - 1]?.share;
    return !f || f.item !== first.item || f.total !== first.total || f.piles.length > n ||
      ('parts' in cue && f.piles.length !== n) || prev?.piles.some((p, j) => j >= f.piles.length || p > f.piles[j]);
  })) return '分物示范须用相同的实物逐个分，盘数与题设一致';
  if (entry.hintSteps) {
    const hint = part[entry.hintSteps - 1]?.share;
    if (hint && (hint.piles.reduce((a, b) => a + b, 0) === hint.total || ('each' in cue && hint.piles.length === n)))
      return '分物提示须留给孩子接着分，不能提前摆出全部份数';
  }
  if (last.piles.length !== n || last.piles.some(p => p * n !== first.total)) return '分物示范结束时须分完且每盘一样多';
  return parsed.data;
}

export function mathToolProblem(e: BookExplanation, start: number, area?: readonly number[]) {
  const result = compile(e, start);
  if (typeof result === 'string') return result;
  if (area && result?.mode === 'mark') {
    const [l, t, r, b] = result.box;
    if (l < area[0] || t < area[1] || r > area[2] || b > area[3]) return '圈数原图须在交给老师看的题区内';
  }
  // 动手面板能放大到框外，但交图按原题裁切，整幅图必须装得下。
  if (area && (result?.mode === 'links' || result?.mode === 'petals')) {
    const boxes = result.mode === 'links' ? [...result.leaves, ...result.flowers].map(p => p.box) : result.flowers.flat();
    if (boxes.some(([l, t, r, b]) => l < area[0] || t < area[1] || r > area[2] || b > area[3]))
      return '连线端点和梅花花瓣须在交给老师看的题区内';
  }
}

export function practiceTool(e: BookExplanation | undefined, start: number): BookMathTool | undefined {
  if (!e) return;
  const result = compile(e, start);
  if (typeof result !== 'string') return result;
}
