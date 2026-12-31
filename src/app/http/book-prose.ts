/**
 * 语文跟学的家庭接口。题目由课里正铺着的那一页和分块版本认定，孩子端只报题号、步骤和笔迹。
 *   GET  /api/kid/textbook/prose?tutor&date&thread&base&revision[&generation]  这一课几道题的进度，键为 <PDF 页>.<题>
 *   GET  同上&page&zone                                                   只取本题公开板书和作答任务
 *   PUT  同上&page&zone  {step} | {cell,strokes} | {links}                 跟学、原笔或连线
 *   POST 同上&page&zone[&local=1]                                         只核对已存答卷，local 禁止识图，saved 表示仍有内容要一起看
 *   GET  /api/kid/textbook/prose-voice?同上&page&zone&line               老师的一句，line 是步骤、词的编号或 ask
 *   GET  /api/kid/textbook/prose-voice?tutor&feedback                    刚才那次交卷的回应
 *   POST /api/kid/textbook/first-unit?tutor&date&thread&base[&generation]  {op:'view'|'open'} 或 {op:'save'|'check',deal,picks}
 * 孩子端不传要念的字，也不传音色。取音加 cached=1 只查已审配音和本地缓存，缺音回 204。
 */
import { lessonPage } from '../../board/lesson.ts';
import type { LessonBook } from '../../board/lesson-fit.ts';
import { numberedPinyin } from '../../chalk/kit/book.ts';
import { synthesizeTimed } from '../../media/tts.ts';
import { kidBookLines } from '../../memory/textbook-zones.ts';
import { ProseChangeSchema, proseChangeOk, proseProgress, readProse, saveProse } from '../../runtime/journal/book-prose.ts';
import { firstUnitPlay, noteFirstUnit } from '../../runtime/journal/first-unit.ts';
import { readLesson } from '../../runtime/journal/lesson-store.ts';
import { noteMedal } from '../../runtime/learned.ts';
import { DATE_RE, canonicalSubject, cardVoice, kidProse, proseSteps, walkZones, type BookProse, type BookPage, type ProseProgress, type ZonePage } from '../../schema/index.ts';
import { approvedTrack } from '../grade-audio.ts';
import type { AppContext, RouteResult } from './app.ts';
import { speechOptions } from '../machine/model-capabilities.ts';
import { proseRequest } from './grade-reading.ts';
import { feedbackLine, gridFeedback } from './grid-voice.ts';

type Material = { index: LessonBook['index']; pages: BookPage[]; zones: ZonePage[] } | null;
type Found = { page: number; zone: string; prose: BookProse };
const invalid: RouteResult = { status: 400, json: { error: 'bad_request' } };
const changed: RouteResult = { status: 409, json: { error: 'page_changed' } };
const missing: RouteResult = { status: 404, json: { error: 'not_found' } };

function prosesOf(zones: readonly ZonePage[]): Found[] {
  const out: Found[] = [];
  for (const p of zones) walkZones(p.zones, z => { if (z.prose) out.push({ page: p.page, zone: z.id, prose: z.prose }); });
  return out;
}

// 排序题的 passed 由标准次序推得，连线图本身已够画回孩子的答案。
const kidProgress = (f: BookProse, p: ProseProgress): ProseProgress =>
  f.task.kind === 'order' ? { ...p, passed: [] } : p;

function line(f: BookProse, key: string): { say: string; sounds?: [string, string][] } | undefined {
  if (key === 'ask') return f.task.kind === 'oral' ? { say: f.task.ask } : undefined;
  return proseSteps(f).find(s => s.id === key) ?? (f.task.kind === 'oral' ? f.task.words?.find(w => w.id === key) : undefined);
}

async function voice(ctx: AppContext, tutor: string, cached: boolean, text?: { say: string; sounds?: [string, string][] },
  at?: { book: string | undefined; page: number; zone: string; key: string }): Promise<RouteResult> {
  const { ws } = ctx;
  const id = cardVoice(ws.config.tutors, tutor);
  if (!text) return missing;
  const pronunciation = Object.fromEntries((text.sounds ?? []).map(([word, py]) => [word, py.split(' ').map(numberedPinyin).join(' ')]));
  // 仅固定台词有教材位置。刚交卷的即时反馈始终走本次回答。
  if (id && at) {
    const request = proseRequest(at.page, at.zone, at.key, text.say, pronunciation);
    const track = await approvedTrack(ws, at.book, id, 'prose', request);
    if (track === null) return { status: 204, body: Buffer.alloc(0), cacheControl: 'no-store' };
    if (track) return { status: 200, file: track.file, contentType: 'audio/mpeg', cacheControl: 'no-store' };
  }
  const r = id ? await synthesizeTimed({ text: text.say, voice: id, pronunciation }, speechOptions(ctx, id, cached)) : undefined;
  return r?.file ? { status: 200, file: r.file, contentType: 'audio/mpeg', cacheControl: 'no-store' }
    : { status: 204, body: Buffer.alloc(0), cacheControl: 'no-store' };
}

export async function bookProse(o: {
  ctx: AppContext; now: Date; method: string; url: URL; body: unknown;
  material(q: URLSearchParams): Promise<Material>;
}): Promise<RouteResult> {
  const { ctx: { ws }, method } = o, q = o.url.searchParams, tutor = q.get('tutor') ?? '', teacher = ws.config.tutors[tutor];
  const speaking = o.url.pathname.endsWith('-voice');
  if (!teacher?.enabled || canonicalSubject(teacher.subject) !== '语文' || (speaking && method !== 'GET')) return missing;
  if (speaking && q.has('feedback')) {
    const text = feedbackLine(ws, tutor, q.get('feedback')!);
    return voice(o.ctx, tutor, q.get('cached') === '1', text ? { say: text } : undefined);
  }
  const date = q.get('date') ?? '', thread = q.get('thread') ?? '';
  if (!DATE_RE.test(date) || !/^\d{4}-\d+$/.test(thread)) return invalid;
  const page = lessonPage(await readLesson(ws, tutor, date, thread));
  if (page?.kind !== 'book' || page.layout !== 'prose' || page.id !== q.get('base')) return changed;
  const book = await o.material(new URLSearchParams({ b: page.src, p: page.pages[0] + '-' + page.pages.at(-1),
    ...(q.has('generation') ? { generation: q.get('generation')! } : {}),
    ...(page.entry ? { e: page.entry } : { l: page.title }) }));
  if (o.url.pathname.endsWith('/first-unit')) {
    if (!book?.index.sha256 || !page.entry) return changed;
    if (method !== 'POST') return invalid;
    const source = book.index.sha256, body = o.body;
    const view = body && typeof body === 'object' && 'op' in body && body.op === 'view' && Object.keys(body).length === 1;
    const json = view ? await noteFirstUnit(ws.root, source, page.entry, 'view', o.now)
      : await firstUnitPlay(ws.root, source, page.entry, body, o.now);
    return json ? { status: 200, json, cacheControl: 'no-store' } : invalid;
  }
  if (!book || kidBookLines(book.index.sha, book.pages, book.zones).revision !== q.get('revision')) return changed;
  const source = book.index.sha256 ?? book.index.sha, all = prosesOf(book.zones);
  if (!speaking && method === 'GET' && !q.has('page') && !q.has('zone')) {
    const json: Record<string, ProseProgress> = {};
    for (const n of new Set(all.map(f => f.page))) {
      const saved = await readProse(ws.root, source, n);
      for (const f of all) if (f.page === n) json[n + '.' + f.zone] = kidProgress(f.prose, proseProgress(f.prose, saved[f.zone]));
    }
    return { status: 200, json, cacheControl: 'no-store' };
  }
  const f = all.find(x => String(x.page) === q.get('page') && x.zone === q.get('zone'));
  if (!f) return missing;
  if (speaking) {
    const key = q.get('line') ?? '';
    return voice(o.ctx, tutor, q.get('cached') === '1', line(f.prose, key), { book: book.index.sha256, page: f.page, zone: f.zone, key });
  }
  if (method === 'GET') return { status: 200, json: kidProse(f.prose), cacheControl: 'no-store' };
  if (method === 'PUT') {
    const change = ProseChangeSchema.safeParse(o.body);
    if (!change.success || !proseChangeOk(f.prose, change.data)) return invalid;
    const saved = await saveProse(ws.root, source, f.page, f.zone, f.prose, change.data);
    // 末步手势和讲词都结束才清停点，转入口述则存 do。重看同一题只更新日期。
    if (page.entry && 'step' in change.data && (change.data.step === '' || change.data.step === 'do'))
      await noteFirstUnit(ws.root, source, page.entry, { guide: f.page + '.' + f.zone }, o.now)
        .catch(() => {}); // 小结损坏不影响已经存好的课内进度
    return { status: 200, json: kidProgress(f.prose, saved), cacheControl: 'no-store' };
  }
  if (method !== 'POST' || f.prose.task.kind === 'oral') return invalid;
  const { text, progress, verdict } = await o.ctx.runner.proseGrade(source, f.page, f.zone, f.prose, q.get('local') === '1');
  if (progress.done) await noteMedal(ws, book.index, f.page, f.zone, o.now);
  return { status: 200, json: { verdict, progress: kidProgress(f.prose, progress), ...(text ? { feedback: gridFeedback(ws, tutor, text) } : {}) }, cacheControl: 'no-store' };
}
