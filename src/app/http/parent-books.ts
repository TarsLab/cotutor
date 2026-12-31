/**
 * 家长端课本。列表和结果从教材、分块与助手的工作目录现读，孩子端和家长端用同一条选书规则。
 * GET /api/parent/books、/api/parent/books/result?file：书架、一本的初始化结果。只在单册详情读语文第一单元学习小结。
 * GET /api/parent/books/guide-status?file&generation：课本详情单独核对本代数学题稿和随稿录音，不随书架轮询。
 * GET /api/parent/books/practice?file：按题查看已动笔、已核对和待一起看的数量。只在家长点开时读。
 * GET /api/parent/books/lesson 和 POST /api/parent/books/say 见 book-preview.ts。
 * POST /api/parent/books/fetch?file&source：从社区或会员清单取回这份原件的分块包。
 * POST /api/parent/books/grade-audio?file：只从会员同步已审字词录音，独立于分块与讲稿。
 * POST /api/parent/books/import：家长选择的分块包，按 PDF 指纹安装。
 * POST /api/parent/books/upload?file：原始 PDF 流，每次一本；同名保留两份
 * PUT /api/parent/books/adopt?file&sha256：确认待整理里匹配的原件。只用服务端认出的册名，不替换已有文件。
 * PUT /api/parent/books/move?file、/api/parent/books/use?file&tutor：挪进待整理、设为在学
 * PUT /api/parent/books/auto?tutor、/api/parent/books/shelf?file&tutor&on=1|0：改回这学期、首页开关
 * DELETE /api/parent/books/inbox?file、/api/parent/books/file?file、/api/parent/books/stale?sha
 */
import { activeZoneDir, generationId, guideObjectsDir, indexGeneration } from '../../memory/textbook-disk.ts';
import { guideGenerationStats } from '../../memory/textbook-guide-safety.ts';
import { fetchZonePack } from '../textbook-download.ts';
import { fetchGradeAudio, gradeAudioState } from '../member/grade-audio.ts';
import { installZonePack, ZoneInstallConflict } from '../../memory/textbook-install.ts';
import { rollbackStatus } from '../../memory/textbook-update.ts';
import { bookPreview, guidePreview, guideReadPreview } from './book-preview.ts';
import { parentPractice } from './parent-practice.ts';
import { firstUnitAvailable, firstUnitSummary } from '../../runtime/journal/first-unit.ts';
import { renderMarkdown } from '../../ui/shared/markdown.ts';
import { randomUUID } from 'node:crypto';
import type { IncomingMessage } from 'node:http';
import { copyFile, link, lstat, mkdir, open, readFile, readdir, rm, unlink } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';
import { bookIndex, bookFingerprint, SAFE, sourceName, textbookFiles } from '../../memory/textbook-pdf.ts';
import { bookTitle as titleOf } from '../../memory/textbook-shelf.ts';
import { readCover } from '../../memory/textbook-cover.ts';
import { bookPageNames } from '../../memory/textbook-page-names.ts';
import { readZoneBook, readZoneDir, staleZoneDirs, vaultZonesDir } from '../../memory/textbook-zones.ts';
import { canLearn, learnedView, learnedWhy, type BookIndex, type Workspace } from '../../schema/index.ts';
import { readLearned } from '../../memory/learned.ts';
import { tutorColors } from '../../ui/shared/tutor-color.ts';
import { adoptCommand, bookHealth, bookNeeds, inboxDir, inboxFiles } from '../cli/textbook-inbox.ts';
import { knownBook, matchInboxBook } from '../textbook-known.ts';
import { previewLessons } from '../textbook-editor.ts';
import { isInside, patchConfig, redactHome, UsageError } from '../workspace.ts';
import type { AppContext, RouteResult } from './app.ts';

const ok = (json: unknown): RouteResult => ({ status: 200, json });
const error = (status: number, message: string): RouteResult => ({ status, json: { error: 'books', message } });
function installError(e: unknown, fallback: string) {
  if (e instanceof ZoneInstallConflict) return error(409, e.message.includes('课本中心') ? e.message : e.message + ' 请在课本中心查看。');
  return error(400, e instanceof Error ? e.message : fallback);
}
const missing = () => error(404, '文件已经移走了，请刷新课本页');
const fileStat = (path: string) =>
  lstat(path).catch((e: NodeJS.ErrnoException) => {
    if (e.code === 'ENOENT') return null;
    throw e;
  });
function locations(ws: Workspace) {
  const display = (p: string) =>
    redactHome(p)
      .split(sep)
      .join('/')
      .replace(/^\$HOME(?=\/|$)/, '~');
  const folder = isInside(ws.paths.textbooks, ws.paths.vault) ? relative(ws.paths.vault, ws.paths.textbooks) : ws.paths.textbooks;
  return { family: ws.config.title, workspace: display(ws.root), inboxPath: display(join(folder, '待整理')) + '/' };
}
const cacheOf = (ws: Workspace) => join(ws.root, '.cotutor', 'textbooks');
const coverOf = (ws: Workspace, file: string) => readCover(ws.paths.textbooks, join(ws.root, '.cotutor', 'covers'), file);

async function publish(source: string, dir: string, file: string) {
  for (let i = 1; ; i++) {
    const name = i === 1 ? file : titleOf(file) + ' (' + i + ')' + file.slice(-4);
    try {
      await link(source, join(dir, name));
      return name;
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== 'EEXIST') throw e;
    }
  }
}

export async function receiveBook(ws: Workspace, file: string, req: IncomingMessage, limit = 500 * 1024 * 1024): Promise<RouteResult> {
  if (!sourceName(file)) return error(400, '请选择带 .pdf 扩展名的文件，文件名里不能有路径');
  const tooBig = () => error(413, '每本 PDF 最大 500 MB');
  if (Number(req.headers['content-length']) > limit) return tooBig();
  const dir = await inboxDir(ws);
  await mkdir(dir, { recursive: true });
  const tmp = join(dir, '.upload-' + randomUUID());
  const dest = await open(tmp, 'wx');
  try {
    const header = Buffer.alloc(4);
    let size = 0;
    for await (const chunk of req.iterator({ destroyOnReturn: false })) {
      const bytes = Buffer.from(chunk);
      if (size + bytes.length > limit) return tooBig();
      if (size < 4) bytes.copy(header, size, 0, Math.min(bytes.length, 4 - size));
      size += bytes.length;
      await dest.writeFile(bytes);
    }
    if (!req.complete) return error(400, '上传中断，请重新选择文件');
    if (!header.equals(Buffer.from('%PDF'))) return error(400, '文件头读不到 PDF 标记，请选择 PDF 文件');
    return ok({ file: await publish(tmp, dir, file) });
  } catch (e) {
    if (req.aborted) return error(400, '上传已停下');
    throw e;
  } finally {
    try {
      await dest.close();
    } finally {
      await rm(tmp, { force: true });
    }
  }
}

async function readJson<T>(path: string): Promise<T | null> {
  const text = await readFile(path, 'utf8').catch(() => '');
  try {
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

function familyProblem(s: string) {
  if (s.includes('扫描')) return '文字太少，老师可能读不到这一页的字。';
  if (s.includes('页码')) return '没认出书上的页码，翻页时要照 PDF 页数找。';
  if (s.includes('目录')) return '没认出目录，还不能按课名翻页。';
  if (s.includes('拼音')) return s.replace('解不出', '没认出来') + '，点读前请核对。';
  return s;
}

/** 这一册学到哪，家长只看:「学到〈称赞〉课后第 2 题，第 97 页 · 看12月18日的作业」。还没有线、读不到 = null */
async function learnedNote(ws: Workspace, index: BookIndex): Promise<string | null> {
  const at = canLearn(index) ? learnedView(index, await readLearned(ws.root, index.sha256!).catch(() => ({ line: null }))) : null;
  if (!at) return null;
  return `学到${at.title ? `〈${at.title}〉` : ''}${at.what ?? ''}，${at.printed ? '第 ' + at.printed : 'PDF 第 ' + at.page} 页 · ${learnedWhy(at, '孩子')}`;
}

async function result(ws: Workspace, file: string, now: Date, withReport = true) {
  const index = await bookIndex(ws.paths.textbooks, cacheOf(ws), file);
  if (!index) return null;
  const dir = indexGeneration.get(index) ?? vaultZonesDir(ws.paths.textbooks, index.sha);
  const work = join(ws.root, '.cotutor', 'zones-work', titleOf(file));
  const prepFile = join(work, 'prep.json');
  const [meta, prep, cover, learned] = await Promise.all([
    readZoneBook(dir),
    readJson<{ sha: string }>(prepFile),
    coverOf(ws, file),
    learnedNote(ws, index)
  ]);
  const zones = meta?.pack ? null : await readZoneDir(dir);
  const working = prep?.sha === index.sha;
  const progress = working ? await readJson<{ done?: Record<string, { at: string }> }>(join(work, 'progress.json')) : null;
  const report = working && withReport ? await readFile(join(work, '报告.md'), 'utf8').catch(() => null) : null;
  const names = new Map(bookPageNames(index).pages.map((p) => [p.n, p]));
  const lessons = previewLessons({ index, names })
    .map((g) => {
      const l = g.entry;
      const printed = g.pages.map(n => index.pages.find(p => p.n === n)?.printed).filter((n): n is number => n != null);
      const done = g.pages.every(p => zones ? zones.pages[p]?.name === names.get(p)!.name : meta?.pages[names.get(p)!.name]?.pdf === p);
      const writers = g.pages
        .map((p) => meta?.pages[names.get(p)!.name])
        .filter((v) => !!v)
        .sort((a, b) => b.at.localeCompare(a.at));
      const saved =
        done &&
        [writers[0]?.at, progress?.done?.[g.key]?.at]
          .filter((v): v is string => typeof v === 'string')
          .sort()
          .at(-1);
      return {
        key: g.key,
        title: g.title,
        unit: l.unit ?? l.parent,
        from: printed[0] ?? l.from,
        to: printed.at(-1) ?? l.to,
        done,
        by: done ? writers[0]?.by : null,
        at: saved || null
      };
    });
  const done = lessons.filter((l) => l.done).length;
  const last =
    lessons
      .flatMap((l) => (l.at ? [l.at] : []))
      .sort()
      .at(-1) ?? null;
  const activityAt = last ?? (working ? (await fileStat(prepFile))?.mtime.toISOString() : null);
  const legacy = await activeZoneDir(vaultZonesDir(ws.paths.textbooks, index.sha));
  const hasLegacy = (await readdir(legacy, { withFileTypes: true }).catch(() => [])).some(f => f.isFile() && !f.name.startsWith('.') && f.name !== 'book.json' && f.name.endsWith('.json'));
  const complete = lessons.length > 0 && done === lessons.length;
  let state = 'rules';
  if (complete) state = 'complete';
  else if (working && lessons.length) state = activityAt && now.getTime() - Date.parse(activityAt) > 3600_000 ? 'stalled' : 'working';
  const health = bookHealth(index);
  const source = index.sha256;
  // 小结读不到时单独提示，不能误报为没有学习记录，也不影响家长管理这本书。
  const firstUnit = withReport && source && firstUnitAvailable(source)
    ? await firstUnitSummary(ws.root, source).catch(() => null) : undefined;
  const gradeAudio = withReport && source ? await gradeAudioState(ws, source).catch(() => null) : null;
  const rollback = withReport && source && indexGeneration.has(index) && meta?.pack?.sha256 === source
    ? await rollbackStatus(dir, source).catch(() => undefined) : undefined;
  return { hasLegacy, guideUnits: meta?.pack?.units, gradeAudio, firstUnit,
    knownTitle: knownBook(source),
    layout: index.layout, generation: generationId(index),
    practice: index.layout === 'math' || index.layout === 'prose',
    ...(rollback ? { rollback:{...rollback,source} } : {}),
    file,
    title: titleOf(file),
    sha: index.sha,
    from: meta?.from ?? null,
    communityZones: !!process.env.COTUTOR_ZONES_URL,
    health: { ...health, problems: health.problems.map(familyProblem) },
    lessons,
    done,
    total: lessons.length,
    state,
    last,
    report,
    reportHtml: report ? renderMarkdown(report) : null,
    learned,
    cover: cover ? '/api/kid/textbook/cover?b=' + encodeURIComponent(file) + '&v=' + cover.key : null
  };
}

const claimed = (file: string, needs: Awaited<ReturnType<typeof bookNeeds>>) =>
  SAFE.test(file) && needs.some((n) => n.subject && file.includes(n.subject));

async function shelf(ws: Workspace, now: Date) {
  const [teachers, incoming, files, old] = await Promise.all([
    bookNeeds(ws, now),
    inboxFiles(ws),
    textbookFiles(ws.paths.textbooks),
    staleZoneDirs(ws.paths.textbooks)
  ]);
  const inbox = [];
  const dir = await inboxDir(ws);
  for (const item of incoming) {
    const match = item.problem ? undefined : await matchInboxBook(ws.paths.textbooks, join(dir, item.file), item.size, files).catch(() => undefined);
    inbox.push({ ...item, match });
  }
  const books = [];
  for (const file of files.filter((f) => claimed(f, teachers) || teachers.some((t) => t.active === f))) {
    try {
      const b = await result(ws, file, now, false);
      if (b)
        books.push({
          file,
          cover: b.cover,
          pages: b.health.pages,
          textPages: b.health.textPages,
          problems: b.health.problems.length,
          total: b.total,
          done: b.done,
          state: b.state,
          learned: b.learned
        });
    } catch {
      books.push({ file, problem: '这份 PDF 读不出来，请核对原件或交给助手。' });
    }
  }
  const stale = await Promise.all(
    old.map(async (s) => {
      const dir = vaultZonesDir(ws.paths.textbooks, s.sha);
      const meta = await readZoneBook(dir);
      const at =
        Object.values(meta?.pages ?? {})
          .map((p) => p.at)
          .sort()
          .at(-1) ?? (await fileStat(dir))?.mtime.toISOString();
      return { ...s, at };
    })
  );
  const colors = tutorColors(ws.config.tutors);
  return {
    ...locations(ws),
    teachers: teachers.map((n) => ({ ...n, color: colors[n.tutor] })),
    inbox,
    books,
    stale,
    extra: files.filter((f) => !claimed(f, teachers))
  };
}

// 连点不同册的开关会同时改同一份 shelf。等前一次写入并重读配置，再取下一次的清单。
const pendingChoices = new WeakMap<AppContext, Promise<void>>();
async function chooseBook(ctx: AppContext, path: string, url: URL, file: string) {
  const ws = ctx.ws;
  const t = (await bookNeeds(ws, ctx.now())).find(n => n.tutor === url.searchParams.get('tutor'));
  if (!t || !t.subject || (path !== '/auto' && !t.all.includes(file))) throw new UsageError('请选择这位老师学科里的课本');
  let patch;
  if (path === '/shelf') {
    const on = url.searchParams.get('on');
    if (on !== '1' && on !== '0') throw new UsageError('请选择是否在首页摆出来');
    if (file === t.active) throw new UsageError('在学这本已经摆在首页了');
    const shelf = new Set(ctx.ws.config.tutors[t.tutor].shelf?.map(titleOf));
    if (on === '1') shelf.add(titleOf(file));
    else shelf.delete(titleOf(file));
    patch = { shelf: shelf.size ? [...shelf] : null };
  } else patch = path === '/auto' ? { book: null, bookTerm: null } : { book: titleOf(file), bookTerm: t.series.includes(file) ? null : t.season };
  await patchConfig(ws, { tutors: { [t.tutor]: patch } });
  await ctx.reload();
}

export async function parentBooksRoute(method: string, url: URL, ctx: AppContext, req?: IncomingMessage): Promise<RouteResult> {
  const ws = ctx.ws;
  const path = url.pathname.slice('/api/parent/books'.length);
  const file = url.searchParams.get('file') ?? '';
  if (path === '/guides' && method === 'GET') return guidePreview(ws, file, url.searchParams.get('lesson'));
  if (path === '/guide-read' && method === 'GET') return guideReadPreview(ctx, file, url.searchParams);
  if (path === '/legacy' && method === 'GET') {
    const index = await bookIndex(ws.paths.textbooks, cacheOf(ws), file);
    if (!index) return missing();
    const legacy = vaultZonesDir(ws.paths.textbooks, index.sha);
    const dir = await activeZoneDir(legacy);
    const files: Record<string, string> = {};
    for (const entry of await readdir(dir, { withFileTypes: true }).catch(() => [])) {
      if (entry.isFile() && entry.name.endsWith('.json') && !entry.name.startsWith('.')) {
        files[entry.name] = await readFile(join(dir, entry.name), 'utf8');
      }
    }
    if (!Object.keys(files).length) return error(404, '没有旧分块');
    return { status: 200, body: Buffer.from(JSON.stringify({ source: index.sha256, files })), contentType: 'application/json', download: 'textbook-zones.json' };
  }
  if (path === '' && method === 'GET') return ok(await shelf(ws, ctx.now()));
  if (method === 'PUT' && (path === '/auto' || path === '/use' || path === '/shelf')) {
    const save = (pendingChoices.get(ctx) ?? Promise.resolve()).catch(() => {}).then(() => chooseBook(ctx, path, url, file));
    pendingChoices.set(ctx, save);
    try { await save; } finally { if (pendingChoices.get(ctx) === save) pendingChoices.delete(ctx); }
    return ok({ ok: true });
  }
  if (path === '/import' && method === 'POST') {
    if (!req || req.headers['content-type']?.split(';')[0] !== 'application/json') return error(415, '请选择分块包文件');
    let bytes = 0;
    const chunks: Buffer[] = [];
    try {
      for await (const chunk of req.iterator({destroyOnReturn: false})) {
        bytes += chunk.length;
        if (bytes > 64 * 1024 * 1024) return error(413, '分块包超过 64 MiB');
        chunks.push(Buffer.from(chunk));
      }
      if (!req.complete) return error(400, '上传中断');
      return ok(await installZonePack(ws, Buffer.concat(chunks).toString('utf8')));
    } catch (e) { return installError(e, '分块包读不出来'); }
  }
  if (path === '/upload' && method === 'POST') {
    if (!req || req.headers['content-type']?.split(';')[0] !== 'application/pdf') return error(415, '请用 PDF 文件上传');
    return receiveBook(ws, file, req);
  }
  if (path === '/stale' && method === 'DELETE') {
    const sha = url.searchParams.get('sha') ?? '';
    if (!/^[0-9a-f]{16}$/.test(sha) || !(await staleZoneDirs(ws.paths.textbooks)).some((s) => s.sha === sha)) return missing();
    const dir = vaultZonesDir(ws.paths.textbooks, sha);
    if (!(await fileStat(join(ws.paths.textbooks, '.zones')))?.isDirectory() || !(await fileStat(dir))?.isDirectory())
      return missing();
    await rm(dir, { recursive: true });
    return ok({ ok: true });
  }
  if (!sourceName(file)) return error(400, '请给一个 PDF 原文件名');
  if (path === '/adopt' && method === 'PUT') {
    const sha256 = url.searchParams.get('sha256') ?? '';
    if (url.searchParams.size !== 2 || !knownBook(sha256)) return error(400, '请选择待整理里已认出版本的课本');
    const incoming = join(await inboxDir(ws), file);
    const st = await fileStat(incoming);
    if (!st?.isFile()) return missing();
    const root = ws.paths.textbooks;
    try {
      const match = await matchInboxBook(root, incoming, st.size, await textbookFiles(root));
      if (match?.sha256 !== sha256) return error(409, '待整理的文件刚变了，请刷新课本页后重新确认');
      if (match.existing) return error(409, '书架上已经有这份原件，请打开在架的课本。');
      if (match.conflict) return error(409, match.conflict);
      const book = await adoptCommand(ws, file, match.title, { expectedSha256: sha256 }, ctx.now());
      return ok({ file: book.file });
    } catch (e) {
      if (e instanceof UsageError) return error(409, e.message);
      if ((e as NodeJS.ErrnoException).code === 'ENOENT') return missing();
      throw e;
    }
  }
  if (path === '/inbox' && method === 'DELETE') {
    const dest = join(await inboxDir(ws), file);
    if (!(await fileStat(dest))?.isFile()) return missing();
    await unlink(dest);
    return ok({ ok: true });
  }
  const source = join(ws.paths.textbooks, file);
  const saved = await fileStat(source);
  if (!saved?.isFile() && !saved?.isSymbolicLink()) return missing();
  if (path === '/grade-audio' && method === 'POST') {
    try {
      const { revision, count, downloaded } = await fetchGradeAudio(ws, file, () => ctx.ws);
      return ok({ revision, count, downloaded });
    } catch (e) { return installError(e, '已审配音未同步'); }
  }
  if (path === '/fetch' && method === 'POST') {
    const source = url.searchParams.get('source');
    if (source !== 'community' && source !== 'member') return error(400, '请选择一个分块包来源');
    try { return ok(await fetchZonePack(ws, file, source, () => ctx.ws)); }
    catch (e) { return installError(e, '分块包未下载'); }
  }
  if (path === '/lesson' && method === 'GET') return bookPreview(ws, file, url.searchParams);
  if (path === '/guide-status' && method === 'GET') {
    const index = await bookIndex(ws.paths.textbooks, cacheOf(ws), file, 'installed');
    if (!index?.sha256 || index.layout !== 'math' || !generationId(index) ||
      generationId(index) !== url.searchParams.get('generation')) return error(409, '课本已变化，请刷新后再核对。');
    const stats = await guideGenerationStats(guideObjectsDir(ws.root, index.sha256), indexGeneration.get(index)!).catch(() => null);
    return { ...ok({ stats }), cacheControl: 'no-store' };
  }
  if (path === '/practice' && method === 'GET') {
    const index = await bookIndex(ws.paths.textbooks, cacheOf(ws), file);
    if (!index) return missing();
    const rows = await parentPractice(ws, cacheOf(ws), index);
    return { ...ok({ rows }), cacheControl: 'no-store' };
  }
  if (path === '/result' && method === 'GET') {
    const book = await result(ws, file, ctx.now());
    if (!book) return missing();
    const colors = tutorColors(ws.config.tutors);
    const teachers = (await bookNeeds(ws, ctx.now())).filter((t) => t.subject && file.includes(t.subject));
    return ok({
      ...book,
      ...locations(ws),
      teachers: teachers.map((t) => ({ ...t, color: colors[t.tutor] }))
    });
  }
  if (path === '/file' && method === 'DELETE') {
    const [sha, cover] = await Promise.all([bookFingerprint(source), coverOf(ws, file)]);
    await unlink(source);
    await rm(join(cacheOf(ws), sha + '.json'), { force: true });
    if (cover) await rm(cover.file, { force: true });
    return ok({ ok: true });
  }
  if (method === 'PUT' && path === '/move') {
    const needs = await bookNeeds(ws, ctx.now());
    if (claimed(file, needs)) throw new UsageError('这本已经对上老师，请在这一科里查看');
    const dir = await inboxDir(ws);
    await mkdir(dir, { recursive: true });
    // 手工加的相对链接挪一个目录就会断开，收件箱要拿到完整的 PDF。
    const tmp = saved.isSymbolicLink() ? join(dir, '.move-' + randomUUID()) : null;
    try {
      if (tmp) await copyFile(source, tmp);
      const name = await publish(tmp ?? source, dir, file);
      try {
        await unlink(source);
      } catch (e) {
        await unlink(join(dir, name));
        throw e;
      }
      return ok({ file: name });
    } finally {
      if (tmp) await rm(tmp, { force: true });
    }
  }
  return error(405, '这个操作不能用在这里');
}
