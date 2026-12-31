/**
 * 家长「看一课」按课堂实际挑中的页和分块给预览，点的位置换成课堂坐标后判断。
 * GET /api/parent/books/lesson?file&lesson[&tutor]。加 page、x、y（页上千分比）取这一下的结果。
 * POST /api/parent/books/say。家长按 {b,lesson,zone,tutor,version} 念已存的块，工作台用 {b|w,text} 试听草稿。
 * GET /api/parent/books/guide-read?file&lesson&zone&method[&version][&tutor][&audio=1]。家长按讲法试听，version 对应打开的预览。
 */
import { createHash } from 'node:crypto';
import { bookGuideAreas, guideHit } from '../../chalk/kit/book-guide.ts';
import { basename } from 'node:path';
import { bookCellsOf, bookPick, bookReadParts, bookRegions, bookSayZones, tapSayZones, bookSheets, readClauseAt, readLessonText, readTimes, sayZoneAt, zoneBlocks } from '../../chalk/index.ts';
import { readWorkbook } from '../../memory/workbook.ts';
import { generationId, indexGeneration } from '../../memory/textbook-disk.ts';
import { readZoneBook } from '../../memory/textbook-zones.ts';
import { synthesize, synthesizeTimed } from '../../media/tts.ts';
import { bookSlateParts, clipNote } from '../../runtime/context/board-pack.ts';
import {
  zonesKidPage,
  canonicalSubject,
  bookPartPage,
  cardVoice,
  pickBookZones,
  walkZones,
  type BookLayout,
  type BookPage,
  type PermilleBox,
  type Workspace,
  type Zone,
  type ZonePage
} from '../../schema/index.ts';
import { loadBook, previewLessons } from '../textbook-editor.ts';
import type { AppContext, RouteResult } from './app.ts';
import { speechOptions } from '../machine/model-capabilities.ts';
import { guideTrack } from './guide-track.ts';

const error = (status: number, message: string): RouteResult => ({ status, json: { error: 'book_preview', message } });
const ok = (json: unknown): RouteResult => ({ status: 200, json });

function matchingTutor(ws: Workspace, file: string, requested?: string | null) {
  const matches = Object.keys(ws.config.tutors).filter((t) => {
    const subject = canonicalSubject(ws.config.tutors[t].subject);
    return subject && file.includes(subject);
  });
  return requested ? matches.find((t) => t === requested) : (matches.find((t) => ws.config.tutors[t].enabled) ?? matches[0]);
}

async function pickedLesson(ws: Workspace, file: string, key: string | null) {
  const book = await loadBook(ws, file);
  const group = book && previewLessons(book).find((g) => g.key === key);
  if (!book || !group?.title) return null;
  const pages = book.index.pages.filter((p) => group.pages.includes(p.n)).map((p) => bookPartPage(p, group.entry));
  const picked = pickBookZones(book.index, book.zones, group.pages, group.entry);
  const version = createHash('sha256')
    .update(book.index.sha + JSON.stringify(picked))
    .digest('hex')
    .slice(0, 16);
  return { book, title: group.title, pages, picked, version, start: group.entry.part?.top };
}

export async function sayBookPreview(ctx: AppContext, body: Record<string, unknown> | null): Promise<RouteResult> {
  const { ws } = ctx;
  if (!body) return error(400, '请给要念的块或文字');
  let text = '';
  let file = body.b;
  if (typeof body.w === 'string') {
    const wb = await readWorkbook(ws.paths.workbooks, body.w);
    if (!('wb' in wb)) return error(404, '没有这本练习册');
    file = wb.wb.subject;
  }
  if (typeof file !== 'string') return error(400, '请给册名');
  if (typeof body.zone === 'string') {
    if (typeof body.lesson !== 'string' || typeof body.tutor !== 'string') return error(400, '请给课名和老师');
    const got = await pickedLesson(ws, file, body.lesson);
    if (!got) return error(404, '找不到这一课');
    if (body.version && body.version !== got.version) return error(409, '这一课的分块已更新，请重新打开再试听');
    for (const zp of got.picked.pages)
      walkZones(zp.zones, (z) => {
        if (z.id === body.zone && z.say) text = z.say;
      });
    if (!text) return error(404, '这个块没有念法');
  } else {
    if (typeof body.text !== 'string' || !body.text.trim() || body.text.length > 400) return error(400, '请给要念的文字（最多 400 字）');
    text = body.text.trim();
  }
  const tutors = ws.config.tutors;
  let voice: string | undefined;
  if (typeof body.tutor === 'string') {
    const tutor = matchingTutor(ws, file, body.tutor);
    if (tutor) voice = cardVoice(tutors, tutor);
  } else {
    // 工作台编辑草稿时没有指定老师，沿用同科优先、再用其他已有声音的试听方式。
    const names = Object.keys(tutors);
    const voices = names
      .filter((t) => {
        const s = canonicalSubject(tutors[t].subject);
        return s && file.includes(s);
      })
      .concat(names);
    voice = voices.map((t) => cardVoice(tutors, t)).find(Boolean);
  }
  if (!voice) return error(404, '没有配点读的声音');
  const r = await synthesize({ text, voice }, speechOptions(ctx, voice));
  return r.file ? { status: 200, file: r.file, contentType: 'audio/mpeg' } : error(404, r.error ?? '没合成出来');
}

interface Frame {
  id: string;
  parent?: string;
  lineId: string;
  label: string;
  box: PermilleBox;
}
function frames(zones: Zone[], continuations: Map<string, string>): Frame[] {
  const out: Frame[] = [];
  function visit(z: Zone, parent?: string) {
    const lineId = (z.cont && continuations.get(z.cont)) || z.cont || z.id;
    continuations.set(z.id, lineId);
    out.push({ id: z.id, parent, lineId, label: z.label, box: z.box });
    for (const child of z.children ?? []) visit(child, z.id);
  }
  for (const z of zones) visit(z);
  return out;
}

const contains = (b: PermilleBox, x: number, y: number) => x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3];
const area = (b: PermilleBox) => (b[2] - b[0]) * (b[3] - b[1]);

/**
 * 点击只看未落笔的课本底页,照孩子端轻点的先后:能写的格开白板、点读的一截(有点读的声音才读)、写了念法的最小的块。
 * 点字要按住(长按),点中字的一并说一句。格、截、字、能念的块均调舞台使用的同一组函数(截只照这一页切,跨页的段从这一页起算)
 */
export function previewTap(p: BookPage, zp: ZonePage, x: number, y: number, layout: BookLayout, hear: boolean) {
  const pages = [p],
    sheets = bookSheets(pages),
    zones = [zp];
  const sx = (x * p.w * sheets[0].s) / 1000,
    sy = (y * p.h * sheets[0].s) / 1000;
  const blocks = frames(zp.zones, new Map());
  const under = blocks.filter((z) => contains(z.box, x, y)).sort((a, b) => area(a.box) - area(b.box));
  const writable = bookCellsOf(pages, sheets, zones).find((c) => c.kind !== 'model' && contains(c.box, sx, sy));
  const hit = !writable && guideHit(bookGuideAreas(zp), x, y);
  if (hit && layout === 'math') {
    let follow = false;
    walkZones(zp.zones, z => { if (z.id === hit.id) follow = !!z.explanation?.follow; });
    return {
      kind: 'guide', selected: hit.id, label: hit.label,
      detail: follow ? '点题号跟着学，点题旁的铅笔自己做。' : hear ? '这道题没有跟学，轻点听题。' : '这道题没有跟学，孩子轻点没有回应。',
      guide: { method: hit.method, step: hit.start + 1 },
    };
  }
  let mark: string | undefined;
  walkZones(zp.zones, z => { if (z.prose && contains(z.box, x, y)) mark = z.prose.mark === 'number' ? '题首' : '栏目名后面'; });
  const offer = mark ? '点' + mark + '的标记跟着学。' : '';
  const letter = bookPick(pages, sheets, sx, sy);
  const hold = letter ? '按住「' + letter.c + '」打开点字卡。' : '';
  const parts = hear && !writable ? bookReadParts(pages, sheets, zoneBlocks(pages, zones, layout), layout) : [];
  const clause = parts.length ? readClauseAt(parts, sx, sy) : null;
  const speak = hear && !clause ? sayZoneAt(tapSayZones(bookSayZones(pages, sheets, zones), parts, layout), sx, sy) : null;
  let reading: { id: string; label: string; text: string } | undefined;
  let owner: string | undefined;
  function visit(z: Zone) {
    if (writable && z.regions?.some((r) => p.n + '.' + r.id === writable.id)) owner = z.id;
    if (speak?.id === z.id && z.say) reading = { id: z.id, label: z.label, text: z.say };
    z.children?.forEach(visit);
  }
  zp.zones.forEach(visit);
  const selected = owner ?? (!writable && speak ? speak.id : under[0]?.id);
  if (writable) {
    const name = bookRegions(pages, sheets, zones).find((r) => r.id === writable.id)?.label;
    return {
      kind: 'write',
      selected,
      label: name,
      detail: writable.kind === 'trace' ? '开白板，孩子可以照着描。' : '开白板，孩子可以在格里写。',
      reading
    };
  }
  if (clause) {
    const part = parts[clause.k], info = part.info;
    // 语文园地和课后附文的一题照课文点一截读一截，数学一道题从头读完
    const unit = info.label && !info.list && !info.column && layout !== 'prose';
    const detail = unit ? '从头读完「' + info.label + '」。' : info.list ? '念「' + part.sents[clause.s] + '」。' : '读这一截「' + part.sents[clause.s] + '」,在读时跳到这里接着读。';
    return { kind: 'read', selected, label: info.label ?? (part.no ? '第 ' + part.no + ' 段' : '标题'), detail: detail + hold + offer };
  }
  if (reading) return { kind: 'say', selected, label: reading.label, detail: '念「' + reading.text + '」。' + hold + offer, reading };
  return { kind: 'none', selected, label: under[0]?.label, detail: '孩子轻点这里没有回应。' + hold + offer };
}

export async function bookPreview(ws: Workspace, file: string, q: URLSearchParams): Promise<RouteResult> {
  const got = await pickedLesson(ws, file, q.get('lesson'));
  if (!got) return error(404, '找不到这一课，请回目录重新选择');
  const { book, title, pages, picked, version, start } = got;
  const tutor = matchingTutor(ws, file, q.get('tutor'));
  const voice = tutor && cardVoice(ws.config.tutors, tutor);
  if (['page', 'x', 'y'].some((key) => q.has(key))) {
    const numbers = ['page', 'x', 'y'].map((k) => (q.get(k)?.trim() ? Number(q.get(k)) : NaN));
    const [n, x, y] = numbers;
    if (!numbers.every(Number.isFinite) || !Number.isInteger(n) || x < 0 || x > 1000 || y < 0 || y > 1000)
      return error(400, '请给页号和页内位置');
    const page = pages.find((p) => p.n === n),
      zp = picked.pages.find((p) => p.page === n);
    if (!page || !zp) return error(404, '这页不在这一课里');
    return ok({ version, ...previewTap(page, zp, x, y, book.index.layout, !!voice) });
  }
  const ids: string[] = [];
  const slate = bookSlateParts(book.index, { title, pages }, picked.pages, null, (line, id) => {
    ids[line] = id;
  });
  const continuations = new Map<string, string>();
  let guides = false;
  for (const p of picked.pages) walkZones(p.zones, (z) => { guides ||= !!z.explanation; });
  return ok({
    title,
    start,
    /** 这一课有没有能试听的讲解。跟学在孩子的课本里看，不算 */
    guides,
    which: picked.which,
    tutor,
    version,
    lines: clipNote(slate.text).map((text, i) => ({ text, id: text === slate.text[i] ? ids[i] : undefined })),
    pages: pages.map((p) => {
      const z = picked.pages.find((page) => page.page === p.n);
      const sheets = bookSheets([p]);
      const cells = bookCellsOf([p], sheets, z ? [z] : [])
        .filter((c) => c.kind !== 'model')
        .map((c) => ({
          id: c.id,
          box: c.box.map((v, i) => (1000 * v) / (sheets[0].s * (i % 2 ? p.h : p.w)))
        }));
      return { n: p.n, w: p.w, h: p.h, printed: p.printed, blocks: frames(z?.zones ?? [], continuations), cells };
    })
  });
}

/** 审稿器与家庭试听共用逐页数据，家庭预览显示该册已安装的修订。 */
export async function guidePreview(ws: Workspace, file: string, lesson: string | null): Promise<RouteResult> {
  const got = await pickedLesson(ws, file, lesson);
  if (!got) return error(404, '找不到这一课');
  const { book, title, pages, picked } = got;
  const generation = indexGeneration.get(book.index);
  const meta = generation && await readZoneBook(generation);
  return ok({ title, family: true, file, lesson, generation: generationId(book.index), version: got.version, source: book.index.sha256, pdf: '/api/kid/textbook/pdf?' + new URLSearchParams({ b: file }),
    revision: meta ? meta.pack?.revision : undefined, commit: meta ? meta.pack?.commit : undefined,
    pages: pages.map(p => ({ ...zonesKidPage(picked.pages.find(z => z.page === p.n) ?? { page: p.n, zones: [] }), printed: p.printed })),
  });
}

/** 整种讲法一条配音，回每一步从第几毫秒起。有随题录音时只读本地，旧题仍用老师的点读声。 */
export async function guideReadPreview(ctx: AppContext, file: string, q: URLSearchParams): Promise<RouteResult> {
  const { ws } = ctx;
  const got = await pickedLesson(ws, file, q.get('lesson'));
  if (!got) return error(404, '找不到这一课');
  if (q.has('version') && q.get('version') !== got.version) return error(409, '讲稿已更新，请重新打开再试听');
  const { pages, picked } = got;
  const id = q.get('zone');
  let at: { page: number; script: NonNullable<Zone['explanation']> } | undefined;
  for (const sheet of picked.pages) walkZones(sheet.zones, z => { if (z.id === id && z.explanation) at ??= { page: sheet.page, script: z.explanation }; });
  const preset = at?.script.methods.find(m => m.id === q.get('method'));
  if (!at || !preset) return error(404, '这道题没有这种讲法');
  if (at.script.audio) {
    const track = await guideTrack(ws, got.book.index.sha256, at.script, preset.steps, 'parent');
    if (!track) return error(404, '讲稿录音不完整，请重新安装');
    const { file, ...meta } = track;
    return q.get('audio') === '1' ? { status: 200, file, contentType: 'audio/mpeg' } : ok(meta);
  }
  const tutor = matchingTutor(ws, file, q.get('tutor'));
  const voice = tutor && cardVoice(ws.config.tutors, tutor);
  if (!voice) return error(404, '没有配点读的声音');
  const read = [{ no: 1, line: { n: at.page, i: -1 }, rows: [], sents: preset.steps.map((s) => s.say) }];
  const r = await synthesizeTimed({ text: readLessonText(read), voice }, speechOptions(ctx, voice));
  if (!r.file) return error(404, r.error ?? '没合成出来');
  if (q.get('audio') === '1') return { status: 200, file: r.file, contentType: 'audio/mpeg' };
  const { times, end } = readTimes(read, r.words, pages);
  return ok({ times: times[0], end, audio: basename(r.file, '.mp3') });
}
