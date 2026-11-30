/**
 * 只读的家长笔记，app.ts 在分派前查 PIN 或本机身份。
 * GET /api/parent/vault/tree、/version：分类导航和核对改动用的版本。
 * GET /api/parent/vault/note?path=…、/asset?path=…：一篇及来历、库内图片或 PDF 流。
 * 工作目录、Obsidian 入口仅随授权请求返回。话题索引的派生缓存位于 workspace。
 */
import { lstat, readFile, readdir, realpath, stat } from 'node:fs/promises';
import { extname, join, posix, relative, sep } from 'node:path';
import {
  CHILD_MEMORY_AGENT,
  CHILD_MEMORY_CAP,
  CHILD_MEMORY_PATH,
  memoryCount,
  noteCut,
  pickNotes,
  resolveLink,
  type VaultNote
} from '../../memory/vault-notes.ts';
import { listTutors, WorkbookSchema, type Workspace } from '../../schema/index.ts';
import { localDate } from '../../shared/time.ts';
import { listActivities } from '../../runtime/activities.ts';
import { photoBookNames } from '../../runtime/home/store.ts';
import { photoBook } from '../../runtime/homework.ts';
import { htmlText, renderMarkdown, type NoteLink } from '../../ui/shared/markdown.ts';
import { inspectVault } from '../vault-check.ts';
import { fingerprint, memoryKey, originSources, vaultOrigins, type Origin } from '../vault-origins.ts';
import { homePath, isInside } from '../workspace.ts';
import type { AppContext, RouteResult } from './app.ts';

const mime: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.svg': 'image/svg+xml',
  '.pdf': 'application/pdf'
};
const mimeOf = (path: string) => mime[extname(path).toLowerCase()];
const apiAsset = (path: string) => '/api/parent/vault/asset?' + new URLSearchParams({ path });
const noteUrl = (path: string) => '/parent/notes?' + new URLSearchParams({ path });
const ok = (json: unknown): RouteResult => ({ status: 200, json });
const missing = (): RouteResult => ({ status: 404, json: { error: 'not_found', message: '这篇已经移走了，可以从目录再选一篇。' } });
const rel = (root: string, path: string) => relative(root, path).split(sep).join('/');
const visible = (path: string) =>
  !!path && !/[\\\u0000]/.test(path) && (sep !== '\\' || !path.includes(':')) && path.split('/').every((s) => s && !s.startsWith('.'));

/** 对请求路径和解析链接后的路径都检查，点目录里的机器文件也不能通过链接取到。 */
async function insideFile(root: string, path: string) {
  if (!visible(path)) return null;
  const base = await realpath(root);
  const target = await realpath(join(base, path)).catch(() => null);
  return target && isInside(target, base) && visible(rel(base, target)) && (await stat(target).catch(() => null))?.isFile() ? target : null;
}

interface DiskEntry {
  path: string;
  stamp: string;
  mtime: number;
  directory: boolean;
}
async function inventory(ws: Workspace) {
  const root = ws.paths.vault;
  const entries: DiskEntry[] = [];
  async function walk(dir: string): Promise<void> {
    const items = await readdir(dir, { withFileTypes: true }).catch((err) => {
      if (dir === root) throw err;
      return [];
    });
    for (const d of items) {
      if (!visible(d.name)) continue;
      const abs = join(dir, d.name),
        path = rel(root, abs);
      // 目录树照运行时不递归符号链接。指向库内可见文件的链接可以打开。
      if (d.isSymbolicLink() && !(await insideFile(root, path))) continue;
      const st = await stat(abs, { bigint: true }).catch(() => null);
      if (!st || !(st.isFile() || st.isDirectory())) continue;
      entries.push({
        path,
        stamp: [st.ino, st.size, st.mtimeNs, st.ctimeNs].join(':'),
        mtime: Number(st.mtimeMs),
        directory: st.isDirectory()
      });
      if (d.isDirectory()) await walk(abs);
    }
  }
  await walk(root);
  return entries.sort((a, b) => a.path.localeCompare(b.path));
}

interface Row {
  path: string;
  title: string;
  group: string;
  sub?: string;
  count?: string;
  issue?: boolean;
  href?: string;
}
interface NoteInfo {
  title: string;
  use: string;
  owner?: string;
  diary?: string;
  limit?: number;
  tail?: boolean;
  selected?: boolean;
}
async function catalog(ws: Workspace, now: Date, disk: DiskEntry[], sources: Awaited<ReturnType<typeof originSources>>) {
  const docs = new Map<string, VaultNote>(),
    indexed: VaultNote[] = [];
  const checks = await inspectVault(ws, now, (note, index) => {
    docs.set(note.path, note);
    if (index && note.props.cotutor) indexed.push(note);
  });
  const issues = new Map(checks.files.map((r) => [r.path, r.issues]));
  const files = disk.filter((d) => !d.directory).map((d) => d.path);
  const date = localDate(now);
  const base = pickNotes(indexed, files, { date });
  const tutors = listTutors(ws.config);
  const enabled = tutors.filter((t) => t.enabled);
  const rows: Row[] = [],
    info = new Map<string, NoteInfo>();
  const refs = new Set(base.refs);
  function add(path: string, title: string, group: string, use: string, options: Partial<NoteInfo> = {}, sub?: string, count?: string) {
    rows.push({ path, title, group, sub, count, issue: !!issues.get(path)?.length });
    info.set(path, { title, use, ...options });
  }
  function limitFor(readers: typeof tutors) {
    const limits = readers.map((t) => t.policy.contextPack.entryChars);
    return limits.length ? Math.min(...limits) : undefined;
  }
  function usage(n: VaultNote, who: string, readers: typeof tutors, tail = false) {
    const limit = limitFor(readers);
    if (!limit) return '目前没有启用的老师读这篇。';
    let msg = who + '每个话题开头都读它，读' + (tail ? '末尾' : '开头') + ' ' + limit + ' 字。';
    if (n.text.length > limit) msg += '全文 ' + n.text.length + ' 字。';
    const others = readers.filter((t) => t.policy.contextPack.entryChars !== limit);
    if (others.length)
      msg += '图中标的是最短范围。' + others.map((t) => t.display + '读 ' + t.policy.contextPack.entryChars + ' 字').join('，') + '。';
    return msg;
  }
  if (base.profile) add(base.profile.path, '档案', '孩子', usage(base.profile, '老师们', enabled), { limit: limitFor(enabled) });
  const child = base.child ?? docs.get(CHILD_MEMORY_PATH);
  if (child && (child === base.child || (child.props.cotutor === 'memory' && issues.get(child.path)?.some((i) => i.kind === 'owner')))) {
    const n = memoryCount(child.text);
    const summary = '最多 ' + CHILD_MEMORY_CAP + ' 条，现在 ' + n + ' 条。' + (n >= CHILD_MEMORY_CAP ? '满了，删掉旧的才能记新的。' : '');
    add(
      child.path,
      '孩子的记忆',
      '孩子',
      (base.child ? usage(child, '老师们', enabled, true) : '改对归属以后，各位老师才读得到。') + summary,
      { owner: CHILD_MEMORY_AGENT, tail: true, limit: base.child ? limitFor(enabled) : undefined, selected: true },
      undefined,
      n + ' 条'
    );
  }
  for (const t of tutors) {
    const pick = pickNotes(indexed, files, { date, subject: t.subject, agent: t.name });
    for (const r of pick.refs) if (t.enabled) refs.add(r);
    if (pick.entry) {
      const readers = enabled.filter((other) => other.subject === t.subject);
      add(
        pick.entry.path,
        pick.semester + ' · ' + t.subject,
        '老师们',
        usage(pick.entry, readers.map((r) => r.display).join('、'), readers),
        { limit: limitFor(readers) },
        t.display
      );
    }
    const own = indexed
      .filter((n) => n.props.cotutor === 'memory')
      .map((n) => n.props.agent?.trim())
      .filter((a) => a === t.name || a?.startsWith(t.name + '/'));
    for (const agent of [...new Set(own)].sort()) {
      const n = pickNotes(indexed, files, { date, agent }).memory!;
      const activity = agent.slice(t.name.length + 1);
      const reads = t.enabled && !issues.get(n.path)?.some((i) => i.kind === 'owner');
      add(
        n.path,
        activity ? '记忆 · ' + activity : '记忆',
        '老师们',
        reads ? usage(n, t.display + (activity ? '在「' + activity + '」中' : ''), [t], true) : '目前没有启用的活动读这篇记忆。',
        { owner: agent, tail: true, limit: reads ? t.policy.contextPack.entryChars : undefined, selected: reads },
        t.display,
        memoryCount(n.text) + ' 条'
      );
    }
  }
  const diaryDir = rel(ws.paths.vault, ws.paths.diary),
    plansDir = rel(ws.paths.vault, ws.paths.plans);
  for (const [path, n] of docs) {
    if (info.has(path)) continue;
    const name = posix.basename(path, '.md'),
      dir = posix.dirname(path);
    if (dir === diaryDir && /^\d{4}-\d\d-\d\d$/.test(name)) {
      const topics = n.text.match(/^##\s+\S.* · .+$/gm)?.length ?? 0;
      const weekday = new Date(name + 'T12:00:00');
      const title = Number.isNaN(weekday.getTime())
        ? name
        : name.slice(5) + ' ' + weekday.toLocaleDateString('zh-CN', { weekday: 'long' }) + ' · 日记';
      add(path, name, '日记', '老师们每个话题都带上最近与本学科相关的「观察」行。', { diary: name, title }, undefined, topics + ' 个话题');
    } else if (dir === plansDir && /^\d{4}-W\d{2}$/.test(name)) add(path, name, '计划', '这一周，每位老师带上自己显示名下的小节。');
    else {
      const duplicate = issues.get(path)?.find((i) => i.kind === 'duplicate');
      const use = duplicate?.detail ?? (refs.has(path) ? '老师拿得到这篇的路径，要用时会翻。' : '老师不读这篇。');
      add(path, path, '别的笔记', use, { owner: n.props.cotutor === 'memory' ? n.props.agent : undefined });
    }
  }
  for (const path of files) {
    if (path.endsWith('.md') && !docs.has(path)) add(path, path, '别的笔记', '老师不读这篇。');
  }
  rows.push({ path: '', title: '课本', group: '书和本子', href: '/parent/books', count: '去课本页 ›' });
  const bookDir = rel(ws.paths.vault, ws.paths.workbooks);
  const workbooks = new Set(files.filter((p) => posix.basename(p) === 'workbook.json' && posix.dirname(posix.dirname(p)) === bookDir));
  for (const p of workbooks) add(p, posix.basename(posix.dirname(p)), '书和本子', '孩子做练习册时在这些页上写。', {}, '练习册');
  const albums = new Map<string, string>();
  for (const t of tutors) {
    for (const title of await photoBookNames(ws, t.name)) {
      const book = photoBook(ws, t.name, title);
      albums.set(rel(ws.paths.vault, join(book.dir, book.subject)), title);
    }
  }
  for (const [dir, title] of albums) {
    for (const p of files)
      if (p.startsWith(dir + '/') && mimeOf(p)?.startsWith('image/')) {
        const day = posix.basename(posix.dirname(p));
        rows.push({ path: p, title: day + ' · ' + posix.basename(p), group: '书和本子', sub: title });
      }
  }
  return {
    docs,
    info,
    issues,
    files,
    workbooks,
    rows,
    origins: await vaultOrigins(ws, sources),
    defaultPath: base.profile?.path ?? rows.find((r) => r.path)?.path
  };
}

type Catalog = Awaited<ReturnType<typeof catalog>>;
const cached = new WeakMap<AppContext, { version: string; result: Promise<Catalog> }>();
function sourceLink(ws: Workspace, origin: Origin, label?: string): NoteLink {
  return {
    label: label ?? origin.date.slice(5) + ' ' + (ws.config.tutors[origin.tutor]?.display ?? origin.tutor) + ' · ' + origin.title + ' ›',
    href: '/parent?' + new URLSearchParams({ tutor: origin.tutor, date: origin.date, thread: origin.thread })
  };
}
function noteHtml(ws: Workspace, c: Catalog, path: string, text: string, info: NoteInfo) {
  const lines = text.split(/\r?\n/);
  const diary = info.diary ? c.origins.diaries.filter((d) => d.origin.date === info.diary) : [];
  const headings = new Map<string, Set<string>>();
  function hasHeading(target: string, anchor: string) {
    let ids = headings.get(target);
    if (!ids) {
      const found = new Set<string>();
      renderMarkdown(target === path ? text : (c.docs.get(target)?.text ?? ''), { heading: (id) => found.add(id) });
      headings.set(target, found);
      ids = found;
    }
    return ids.has(anchor);
  }
  return renderMarkdown(text, {
    cut:
      info.limit && text.length > info.limit
        ? { at: noteCut(text, info.limit, info.tail ? 'tail' : 'head'), tail: !!info.tail }
        : undefined,
    observations: !!info.diary,
    link(target, wiki, image) {
      if (!wiki && /^(?:https?:\/\/|mailto:)/i.test(target)) return target;
      const [file, anchor] = target.split('#', 2);
      const p = !file && anchor ? path : (resolveLink(file, c.files) ?? resolveLink(posix.join(posix.dirname(path), file), c.files));
      if (!p) return;
      if (image) return mimeOf(p)?.startsWith('image/') ? apiAsset(p) : undefined;
      if (mimeOf(p) === 'application/pdf' && posix.dirname(p) === rel(ws.paths.vault, ws.paths.textbooks))
        return '/parent/books?' + new URLSearchParams({ file: posix.basename(p) });
      if (anchor && !hasHeading(p, anchor)) return;
      return noteUrl(p) + (anchor ? '#note-' + encodeURIComponent(anchor) : '');
    },
    annotation(line, i, kind) {
      if (kind === 'item' && info.owner) {
        const o = info.selected && c.origins.memory.get(memoryKey(info.owner, line));
        return o ? sourceLink(ws, o) : { label: '你或助手写的' };
      }
      if (kind === 'heading' && info.diary && line.startsWith('## ')) {
        const hits = diary.filter((d) => d.heading === line.trim());
        let end = i + 1;
        while (end < lines.length && !lines[end].startsWith('## ')) end++;
        const exact = hits.filter((d) => d.block === fingerprint(lines.slice(i, end).join('\n').trim()));
        const match =
          exact.length === 1
            ? exact[0]
            : hits.length === 1 && lines.filter((l) => l.trim() === line.trim()).length === 1
              ? hits[0]
              : undefined;
        if (match) return sourceLink(ws, match.origin, '看录像 ›');
      }
    }
  });
}
export async function parentVaultRoute(method: string, url: URL, ctx: AppContext, local: boolean): Promise<RouteResult> {
  const p = url.pathname,
    ws = ctx.ws,
    path = url.searchParams.get('path') ?? '';
  const asset = p === '/api/parent/vault/asset';
  if (method !== 'GET' && !(asset && method === 'HEAD')) return { status: 405, json: { error: 'method_not_allowed' } };
  if (asset) {
    const type = mimeOf(path);
    const file = type && (await insideFile(ws.paths.vault, path));
    if (!file || mimeOf(file) !== type) return missing();
    return { status: 200, file, contentType: type, cacheControl: 'private, no-store', sandboxFile: true };
  }
  if (!['/api/parent/vault/tree', '/api/parent/vault/note', '/api/parent/vault/version'].includes(p)) return missing();
  const single = p.endsWith('/note');
  const file = single ? await insideFile(ws.paths.vault, path) : null;
  if (single && !file) return missing();
  const now = ctx.now();
  const [disk, sources, activities, obsidian, daily] = await Promise.all([
    inventory(ws),
    originSources(ws),
    listActivities(ws.dirs.agents),
    lstat(join(ws.paths.vault, '.obsidian')).then(
      (s) => s.isDirectory(),
      () => false
    ),
    lstat(join(ws.paths.vault, '.obsidian', 'daily-notes.json')).then(
      (s) => s.mtimeMs,
      () => 0
    )
  ]);
  const activityVersions = await Promise.all(
    activities.map(async (a) => [
      a.tutor,
      a.name,
      await stat(a.file, { bigint: true }).then(
        (s) => String(s.ctimeNs),
        () => ''
      )
    ])
  );
  const version = fingerprint(JSON.stringify([ws.root, ws.config, localDate(now), disk, sources, activityVersions, obsidian, daily]));
  if (p.endsWith('/version')) return ok({ version });
  let entry = cached.get(ctx);
  if (entry?.version !== version) {
    entry = { version, result: catalog(ws, now, disk, sources) };
    cached.set(ctx, entry);
  }
  let c: Catalog;
  try {
    c = await entry.result;
  } catch (err) {
    if (cached.get(ctx) === entry) cached.delete(ctx);
    throw err;
  }
  if (!single)
    return ok({
      version,
      rows: c.rows,
      files: disk.map((d) => ({ path: d.path, directory: d.directory })),
      defaultPath: c.defaultPath,
      family: ws.config.title,
      workspace: homePath(ws.root),
      vault: homePath(ws.paths.vault)
    });
  const item = disk.find((d) => d.path === path && !d.directory);
  if (!item || !file) return missing();
  const info = c.info.get(path) ?? { title: posix.basename(path), use: '老师不读这篇。' };
  const common = {
    version,
    path,
    title: info.title,
    use: info.use,
    issues: c.issues.get(path) ?? [],
    mtime: item.mtime,
    obsidian: local && obsidian ? 'obsidian://open?' + new URLSearchParams({ path: file }).toString().replaceAll('+', '%20') : null
  };
  if (path.endsWith('.md') && file.endsWith('.md')) {
    const text = c.docs.get(path)?.text ?? (await readFile(file, 'utf8').catch(() => null));
    if (text === null) return ok({ ...common, html: '<p>暂时读不到正文。请确认文件已经下载，且这台电脑可以读取。</p>', editableWithAssistant: true });
    return ok({ ...common, memory: !!info.owner, html: noteHtml(ws, c, path, text, info), editableWithAssistant: true });
  }
  if (c.workbooks.has(path)) {
    let wb;
    try {
      wb = WorkbookSchema.safeParse(JSON.parse(await readFile(file, 'utf8')));
    } catch {
      /* 下方给文件的检查提示 */
    }
    if (!wb?.success) return ok({ ...common, html: '<p>这册的 workbook.json 读不进来，请在电脑上用 cotutor workbook check 核对。</p>' });
    const pages = wb.data.pages.map((pg, i) => {
      const pic = posix.join(posix.dirname(path), pg.image.file);
      return (
        '<figure><figcaption>第 ' +
        (i + 1) +
        ' 页</figcaption>' +
        (c.files.includes(pic) && mimeOf(pic)?.startsWith('image/')
          ? '<img loading="lazy" src="' + htmlText(apiAsset(pic)) + '" alt="第 ' + (i + 1) + ' 页">'
          : '页图不在库里') +
        '</figure>'
      );
    });
    return ok({ ...common, title: wb.data.title, html: pages.join('') });
  }
  if (mimeOf(path)) return ok({ ...common, asset: apiAsset(path), type: mimeOf(path) });
  return ok({ ...common, html: '<p>这种文件请在电脑上打开。</p>' });
}
