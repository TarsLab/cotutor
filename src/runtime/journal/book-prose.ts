/**
 * 语文跟学的进度、答卷和印，按原件指纹与 PDF 页存入 book-prose/<原件指纹>/<页>.json，换话题、换设备都接着用。
 * 语文和数学有同名的题，原件指纹一起进路径，两边不会串。
 * 写字只看是哪个字，标点只看是哪一个，填词只看有没有错字，连线和排序只看两头。每一处的凭据由答案和当时的笔迹算出，孩子改过或讲稿换了答案就不再算数。
 */
import { createHash } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { z } from 'zod';
import { CELL_UNIT, LESSON_CELL_STROKES, LESSON_INK_POINTS, PROSE_MARKS, blankSize, proseParts, proseSteps, walkZones, type BookProse, type ProseBlank, type ProseProgress, type ProseTask, type ProseVerdict, type ZonePage } from '../../schema/index.ts';
import type { Look } from '../../scenes/look.ts';
import { inkBounds } from './book-work-image.ts';

const coord = z.number().min(0).max(CELL_UNIT);
const Strokes = z.array(z.array(z.tuple([coord, coord])).min(1).max(LESSON_INK_POINTS)).max(LESSON_CELL_STROKES);
const key = z.string().min(1).max(40);
const Links = z.array(z.tuple([key, key])).max(32);
/** 孩子端每次只报一件事。自报口述只记练过，不能代替老师听到后的盖印。 */
export const ProseChangeSchema = z.union([
  z.strictObject({ step: z.string().max(40) }),
  z.strictObject({ cell: key, strokes: Strokes }),
  z.strictObject({ links: Links }),
  z.strictObject({ told: z.literal(true) }),
]);
export type ProseChange = z.infer<typeof ProseChangeSchema>;
const RecordSchema = z.object({
  step: z.string().optional(), cells: z.record(key, Strokes).default({}), links: Links.default([]),
  passed: z.record(key, z.string()).default({}), sealed: z.string().optional(),
  told: z.literal(true).optional(),
  // 只给家长统计核对状态。孩子只能知道哪些手写格已经交过。
  review: z.record(z.string(), z.enum(['checked', 'pending'])).optional(),
});
const SheetSchema = z.object({ v: z.literal(1), zones: z.record(z.string(), RecordSchema) });
type Entry = z.infer<typeof RecordSchema>;
type Sheet = z.infer<typeof SheetSchema>;

const pending = new Map<string, Promise<unknown>>();
function pathOf(root: string, source: string, page: number) {
  if (!/^[a-f0-9]{16,64}$/.test(source) || !Number.isSafeInteger(page) || page < 1) throw new Error('课本页无效');
  return join(root, 'book-prose', source, page + '.json');
}
async function read(file: string): Promise<Sheet> {
  const raw = await readFile(file, 'utf8').catch(e => { if (e.code === 'ENOENT') return ''; throw e; });
  return raw ? SheetSchema.parse(JSON.parse(raw)) : { v: 1, zones: {} };
}
const blank = (): Entry => ({ cells: {}, links: [], passed: {} });

export async function readProse(root: string, source: string, page: number): Promise<Sheet['zones']> {
  const file = pathOf(root, source, page);
  await pending.get(file)?.catch(() => {});
  return (await read(file)).zones;
}
function update(root: string, source: string, page: number, zone: string, change: (entry: Entry) => void): Promise<Entry> {
  const file = pathOf(root, source, page);
  const run = async () => {
    const sheet = await read(file), entry = sheet.zones[zone] ??= blank();
    change(entry);
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file + '.tmp', JSON.stringify(sheet));
    await rename(file + '.tmp', file);
    return entry;
  };
  const task = (pending.get(file) ?? Promise.resolve()).then(run, run);
  pending.set(file, task);
  return task.finally(() => { if (pending.get(file) === task) pending.delete(file); });
}

const hash = (data: unknown) => createHash('sha256').update(JSON.stringify(data)).digest('hex');
type Answered = Exclude<ProseTask, { kind: 'oral' }>;
/** 这一处现在写的是什么。空着就没有 */
function content(task: Answered, entry: Entry, part: string) {
  if (task.kind === 'link') return entry.links.find(l => l[0] === part)?.[1];
  // 排序的线不分方向。连对了后面那一样就算，没有时看它是不是连到了别处
  if (task.kind === 'order') {
    const order = task.answers ?? [], i = order.indexOf(part), mates = entry.links.filter(l => l.includes(part)).map(([a, b]) => a === part ? b : a);
    return mates.includes(order[i + 1]) ? order[i + 1] : mates.find(m => m !== order[i - 1]);
  }
  return entry.cells[part]?.length ? entry.cells[part] : undefined;
}
function receipt(task: Answered, entry: Entry, part: string) {
  const now = content(task, entry, part);
  const want = task.kind === 'link' ? task.answers?.find(l => l[0] === part)?.[1]
    : task.kind === 'order' ? task.answers?.[task.answers.indexOf(part) + 1]
    : task.answers?.[part] ?? task.blanks.find(b => b.id === part)?.fit;
  return now && want ? hash([want, now]) : undefined;
}

/** 孩子端能看到的进度，不带凭据和答案 */
export function proseProgress(f: BookProse, entry: Entry = blank()): ProseProgress {
  const t = f.task, parts = proseParts(f);
  const passed = t.kind === 'oral' ? [] : parts.filter(p => entry.passed[p] && entry.passed[p] === receipt(t, entry, p));
  const saved = t.kind === 'write' && entry.review
    ? practice(t, entry).filter(p => entry.review?.[p.proof]).map(p => p.id) : [];
  return {
    // 讲稿换版后停点可能已经不在，从头讲
    ...(entry.step === 'do' || proseSteps(f).some(s => s.id === entry.step) ? { step: entry.step } : {}),
    cells: entry.cells, links: entry.links, passed,
    ...(saved.length ? { saved } : {}),
    done: t.kind === 'oral' ? !!entry.sealed : passed.length === parts.length,
    ...(t.kind === 'oral' && entry.told ? { told: true } : {}),
  };
}

/** 一格或一条连线只算一次。排序的线不分方向，不能按答案里两端的先后重复计数。 */
function practice(task: Answered, entry: Entry) {
  if (task.kind === 'write') return task.blanks.flatMap(({ id }) => {
    const proof = receipt(task, entry, id);
    return proof ? [{ id, proof: hash([id, proof]), passed: entry.passed[id] === proof }] : [];
  });
  return entry.links.map(([a, b]) => {
    const pair = task.kind === 'order' ? [a, b].sort() : [a, b];
    const passed = [[a, b], [b, a]].some(([id, mate]) => entry.passed[id] && content(task, entry, id) === mate && entry.passed[id] === receipt(task, entry, id));
    return { id: a, proof: hash([pair, task.answers]), passed };
  });
}

/** 家长按当前讲稿回看。只落笔未交卷算练过，交卷后未能核对才算待一起看。 */
export async function proseReviews(root: string, source: string, page: ZonePage) {
  const saved = await readProse(root, source, page.page);
  const out: { zone: string; practiced: number; checked: number; pending: number }[] = [];
  walkZones(page.zones, ({ id: zone, prose }) => {
    const e = saved[zone];
    if (!prose || !e) return;
    if (prose.task.kind === 'oral') {
      if (e.told || e.sealed) out.push({ zone, practiced: 1, checked: e.sealed ? 1 : 0, pending: e.sealed ? 0 : 1 });
      return;
    }
    const work = practice(prose.task, e);
    if (!work.length) return;
    const checked = work.filter(p => p.passed || e.review?.[p.proof] === 'checked').length;
    const pending = work.filter(p => !p.passed && e.review?.[p.proof] === 'pending').length;
    out.push({ zone, practiced: work.length, checked, pending });
  });
  return out;
}

/** 位置须是这一题里有的。印好的线不能改，同一头只留一条。 */
export function proseChangeOk(f: BookProse, change: ProseChange): boolean {
  const t = f.task;
  if ('told' in change) return t.kind === 'oral';
  if ('step' in change) return change.step === '' || change.step === 'do' || proseSteps(f).some(s => s.id === change.step);
  if ('cell' in change) return t.kind === 'write' && t.blanks.some(b => b.id === change.cell);
  if (t.kind === 'order') {
    // 连成一串：每样最多两条线，不绕成圈
    const ends = Object.keys(t.ends), group = new Map(ends.map(e => [e, e]));
    return change.links.every(([a, b]) => {
      if (a === b || !group.has(a) || !group.has(b) || change.links.filter(l => l.includes(a)).length > 2 || change.links.filter(l => l.includes(b)).length > 2) return false;
      const [from, to] = [group.get(a)!, group.get(b)!];
      if (from === to) return false;
      for (const [e, g] of group) if (g === from) group.set(e, to);
      return true;
    });
  }
  if (t.kind !== 'link') return false;
  const printed = new Set(t.given?.flat());
  return new Set(change.links.map(l => l[0])).size === change.links.length && new Set(change.links.map(l => l[1])).size === change.links.length &&
    change.links.every(([a, b]) => !printed.has(a) && !printed.has(b) && t.columns.some(c => c.left.includes(a) && c.right.includes(b)));
}

export async function saveProse(root: string, source: string, page: number, zone: string, f: BookProse, change: ProseChange) {
  const entry = await update(root, source, page, zone, e => {
    if ('step' in change) { if (change.step) e.step = change.step; else delete e.step; }
    else if ('told' in change) { e.told = true; delete e.step; }
    else if ('links' in change) e.links = change.links;
    else if (change.strokes.length) e.cells[change.cell] = change.strokes;
    else delete e.cells[change.cell];
  });
  return proseProgress(f, entry);
}

/** 孩子说过以后盖印。重复说不改第一次的日期。 */
export async function sealProse(root: string, source: string, page: number, zone: string, f: BookProse, now: Date) {
  if (f.task.kind !== 'oral') return;
  await update(root, source, page, zone, e => { e.sealed ??= now.toISOString(); });
}

type Stroke = [number, number][];
/** 把几格字排成一行交给认图模型。每格单独留白，互不相连。填的词比字宽，格子跟着放宽。 */
export async function wordImage(cells: Stroke[][], mime: 'image/png' | 'image/jpeg' = 'image/png', as?: ProseBlank['as']) {
  const { createCanvas } = await import('@napi-rs/canvas');
  const [wide, high] = blankSize({ as }), s = 320, w = Math.round(s * Math.min(2, wide / high)), canvas = createCanvas(w * cells.length, s), ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, s);
  cells.forEach((ink, i) => {
    const { l, r, t, b } = inkBounds(ink);
    // 写得小的字放大些，原来的比例不变
    const k = as === 'words' ? Math.min(.9 * w / Math.max(r - l, 260), .8 * s / Math.max(b - t, 160)) : Math.min(.8 * s / Math.max(r - l, b - t, 260), .62);
    ctx.save();
    ctx.translate((i + .5) * w, s / 2);
    ctx.scale(k, k);
    ctx.translate(-(l + r) / 2, -(t + b) / 2);
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.lineWidth = (as === 'words' ? 9 : 13) / k;
    for (const line of ink) {
      ctx.beginPath();
      ctx.moveTo(...line[0]);
      for (const p of line) ctx.lineTo(...p);
      ctx.stroke();
    }
    ctx.restore();
    if (i) { ctx.fillStyle = '#c9d3d6'; ctx.fillRect(i * w - 1, 0, 2, s); }
  });
  return mime === 'image/png' ? canvas.toBuffer(mime) : canvas.toBuffer(mime, 90);
}
/** 同一种空一起认。填词要把那半句一起给模型，它才看得出错别字 */
function prompt(blanks: ProseBlank[]) {
  const head = (what: string) => '白底图从左到右有 ' + blanks.length + ' 格，每格是孩子手写的一个' + what + '，格子之间有浅灰竖线。';
  if (blanks[0].as === 'mark') return head('标点符号') + '只会是' + [...PROSE_MARKS].join(' ') + ' 里的一个。逗号带小尾巴，句号是小圆圈，顿号是一小点斜线。' +
    '按顺序每格抄一行，只写那一个标点。照笔画写的样子抄，不按句子猜。看不清写 X。不编号，不解释。';
  if (blanks[0].as === 'words') return head('词') + '每个词填在半句话的（）里，依次是：' + blanks.map(b => b.fit).join('；') + '。' +
    '按顺序每格写一行：先照笔画抄下孩子写的词，不改错字，空一格，再写 对 或 错。放进那半句里读，用错了字，或者多了少了笔画、不成字，写 错，没有就写 对。孩子的字歪一点、点写得像短横，都不算错，照他要写的那个字抄。通不通顺、好不好都不管。看不清写 ?。不编号，不解释。';
  return head('汉字') + '按顺序每格抄一行，只写那一个字。照笔画写的样子抄，不按词语猜，不改错字。缺了笔画成了另一个字，就抄那另一个字。看不清写 ?。不编号，不解释。';
}
/** 认图回的一行算做好、写错还是没看清 */
function judged(b: ProseBlank, want: readonly string[] | undefined, line: string): 'good' | 'wrong' | 'unclear' {
  if (b.as === 'words') {
    const said = line.match(/^(\p{Script=Han}{1,10})\s*(对|错)$/u);
    return !said ? 'unclear' : said[2] === '对' ? 'good' : 'wrong';
  }
  if (b.as === 'mark') {
    const read = ({ ',': '，', '.': '。', '?': '？', '!': '！', ':': '：', ';': '；', 'o': '。', 'O': '。', '0': '。', '○': '。', '〇': '。' } as Record<string, string>)[line] ?? line;
    if (read.length !== 1 || !PROSE_MARKS.includes(read)) return 'unclear';
    // 孩子的逗号常写得像顿号，不说他写错
    return want?.includes(read) ? 'good' : read === '、' && want?.includes('，') ? 'unclear' : 'wrong';
  }
  return !/^\p{Script=Han}$/u.test(line) ? 'unclear' : want?.includes(line) ? 'good' : 'wrong';
}

export type ProseGrade = { progress: ProseProgress; verdict: ProseVerdict; text?: string };
/** 没写的不催，写了的才看。老师先说做好的，再说看哪里。 */
function comment(task: Answered, parts: string[], passed: string[], tried: string[]) {
  if (passed.length === parts.length) return task.complete;
  const groups = task.groups ?? [];
  const ok = groups.filter(g => g.of.every(p => passed.includes(p))).map(g => g.ok).join('');
  const look = groups.find(g => g.of.some(p => tried.includes(p) && !passed.includes(p)));
  if (look) return ok + look.look;
  const more = task.kind === 'write' ? '还有空着的，想好了接着写。' : '还有没连的，想好了接着连。';
  return (ok || (task.kind === 'write' ? '写好的这几处没问题。' : '连好的这几条没问题。')) + more;
}

export async function gradeProse(root: string, source: string, page: number, zone: string, f: BookProse, model: string, look?: Look): Promise<ProseGrade> {
  const t = f.task, before = (await readProse(root, source, page))[zone] ?? blank();
  if (t.kind === 'oral') return { progress: proseProgress(f, before), verdict: 'unavailable' };
  const parts = proseParts(f), tried = parts.filter(p => content(t, before, p));
  if (!tried.length) return { progress: proseProgress(f, before), verdict: 'unavailable' };
  const already = proseProgress(f, before).passed;
  // 写好的不重看，省一次认图，也不会这回认成、下回认错
  const todo = tried.filter(p => !already.includes(p)), good: string[] = [], unclear: string[] = [], pending: string[] = [];
  if (t.kind === 'link') {
    good.push(...todo.filter(p => t.answers!.some(([a, b]) => a === p && b === content(t, before, p))));
  } else if (t.kind === 'order') {
    good.push(...todo.filter(p => content(t, before, p) === t.answers![t.answers!.indexOf(p) + 1]));
  } else for (const as of new Set(t.blanks.map(b => b.as))) {
    const blanks = t.blanks.filter(b => b.as === as && todo.includes(b.id));
    if (!blanks.length) continue;
    const seen = look && !pending.length && await look({ image: { data: await wordImage(blanks.map(b => before.cells[b.id]), 'image/png', as), mime: 'image/png' }, prompt: prompt(blanks), model, timeoutMs: 25000,
      params: { enable_thinking: false, temperature: 0 } }).catch(() => undefined);
    if (!seen || !seen.ok) { pending.push(...blanks.map(b => b.id)); continue; }
    const lines = seen.text.trim().split('\n').map(s => s.trim()).filter(Boolean);
    blanks.forEach((b, i) => {
      const how = lines.length === blanks.length ? judged(b, t.answers![b.id], lines[i]) : 'unclear';
      if (how !== 'wrong') (how === 'good' ? good : unclear).push(b.id);
    });
  }
  // 只把核对结果写回仍与交卷时相同的笔迹，保留另一台设备已改过的答案和凭据。
  const submitted = new Map(practice(t, before).map(p => [p.proof,
    pending.includes(p.id) || unclear.includes(p.id) ? 'pending' as const : 'checked' as const]));
  const entry = await update(root, source, page, zone, e => {
    for (const p of good) {
      const proof = receipt(t, before, p);
      if (proof && proof === receipt(t, e, p)) e.passed[p] = proof;
    }
    const review: NonNullable<Entry['review']> = {};
    for (const { proof } of practice(t, e)) {
      const state = e.review?.[proof] ?? submitted.get(proof);
      if (state) review[proof] = submitted.get(proof) === 'checked' ? 'checked' : state;
    }
    e.review = review;
  });
  const progress = proseProgress(f, entry), passed = progress.passed;
  if (pending.length || tried.some(p => receipt(t, before, p) !== receipt(t, entry, p))) return { progress, verdict: 'saved' };
  const wrong = todo.some(p => !good.includes(p) && !unclear.includes(p));
  const verdict: ProseVerdict = unclear.length && !wrong ? 'unclear' : wrong ? 'retry' : 'correct';
  return { progress, verdict, text: verdict === 'unclear' ? '有一' + (t.kind === 'write' && t.blanks[0].as === 'mark' ? '个标点' : '个字') + '要写大一点，再给我看看。' : comment(t, parts, passed, tried) };
}
