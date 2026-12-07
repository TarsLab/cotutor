/**
 * vault 的 课件/<学科>/<名字>/ 由原件和课件.md 组成。只读取完整且有明确选页的笔记。
 * 新上传先放私有草稿。存好后同盘改名发布，管理操作按顺序执行，避免同名覆盖和重试多放一份。
 */
import { createHash, randomUUID } from 'node:crypto';
import { basename, join, resolve, sep } from 'node:path';
import { copyFile, lstat, mkdir, mkdtemp, readFile, readdir, realpath, rename, rm, stat, writeFile } from 'node:fs/promises';
import { CourseMeta, type CourseRecord } from '../schema/courseware.ts';
import { canonicalSubject, type Workspace } from '../schema/index.ts';
import { courseNumbers, courseRange } from '../shared/courseware.ts';
import { parseFrontmatter } from '../shared/frontmatter.ts';
import { localDate } from '../shared/time.ts';
import { UsageError } from '../shared/errors.ts';
import { courseSizes, type CourseSource } from './course-pages.ts';

const NOTE = '课件.md';
const cacheDir = (ws: Workspace) => join(ws.root, '.cotutor', 'courseware');
const valid = (v: string) => /^[^./\\:*?"<>|\p{Cc}][^/\\:*?"<>|\p{Cc}]*$/u.test(v) && !/[. ]$/.test(v) && Buffer.byteLength(v) <= 235;
const hash = (v: string) => createHash('sha256').update(v).digest('hex').slice(0, 24);
const dirs = async (dir: string) => (await readdir(dir, { withFileTypes: true }).catch(() => []))
  .filter(e => e.isDirectory() && !e.name.startsWith('.')).map(e => join(dir, e.name));

export interface Course {
  dir: string;
  record: CourseRecord;
  markdown: string;
}

async function readCourse(dir: string): Promise<Course | null> {
  const path = join(dir, NOTE);
  if (!(await lstat(path).catch(() => null))?.isFile()) return null;
  const markdown = await readFile(path, 'utf8').catch(() => '');
  const parsed = CourseMeta.safeParse(parseFrontmatter(markdown).frontmatter);
  if (!parsed.success) return null;
  const meta = parsed.data;
  const pages = courseNumbers(meta.pages, meta.total);
  if (!pages?.length) return null;
  const name = basename(dir);
  return { dir, markdown, record: { ...meta, name, pages, revision: hash(JSON.stringify([name, meta])) } };
}

export async function listCourses(ws: Workspace): Promise<Course[]> {
  const subjects = await dirs(ws.paths.courseware);
  const folders = (await Promise.all(subjects.map(dirs))).flat();
  const found = (await Promise.all(folders.map(readCourse))).filter((c): c is Course => Boolean(c));
  const ids = new Set<string>(), repeated = new Set<string>();
  for (const { record } of found) {
    if (ids.has(record.id)) repeated.add(record.id);
    ids.add(record.id);
  }
  return found.filter(c => !repeated.has(c.record.id)).sort((a, b) => b.record.added.localeCompare(a.record.added));
}

export async function recentCourses(ws: Workspace, tutor: string) {
  const items = (await listCourses(ws)).map(c => c.record).filter(c => c.tutor === tutor);
  const sorted = await Promise.all(items.map(async c => {
    const last = await readFile(join(cacheDir(ws), c.id, 'opened'), 'utf8').catch(() => '');
    return { c, at: last > c.added ? last : c.added };
  }));
  return sorted.sort((a, b) => b.at.localeCompare(a.at)).map(x => x.c);
}

export async function openedCourse(ws: Workspace, id: string, now: Date) {
  const dir = join(cacheDir(ws), id);
  await mkdir(dir, { recursive: true });
  await writeFile(join(dir, 'opened'), now.toISOString());
}

export async function findCourse(ws: Workspace, id: string, tutor?: string) {
  return (await listCourses(ws)).find(c => c.record.id === id && (!tutor || c.record.tutor === tutor)) ?? null;
}

export async function courseSource(ws: Workspace, course: Course): Promise<CourseSource> {
  const { id, kind, total } = course.record;
  const names = (await readdir(course.dir, { withFileTypes: true })).filter(e => e.isFile()).map(e => e.name);
  const originals = kind === 'pdf' ? names.filter(n => !n.startsWith('.') && /\.pdf$/i.test(n))
    : names.filter(n => /^\d+\.(jpg|png|webp|gif|avif)$/i.test(n)).sort((a, b) => parseInt(a) - parseInt(b));
  if (originals.length !== (kind === 'pdf' ? 1 : total) || (kind === 'images' && originals.some((f, i) => parseInt(f) !== i + 1))) throw new UsageError('找不到完整的课件原件');
  const files = originals.map(n => join(course.dir, n));
  const stamps = await Promise.all(files.map(async file => {
    const s = await stat(file);
    return [basename(file), s.size, s.mtimeMs];
  }));
  return { kind, files, cache: join(cacheDir(ws), id, hash(JSON.stringify(stamps))) };
}

function note(meta: CourseMeta, existing = '') {
  if (!existing) return '---\n' + Object.entries(meta).map(([key, value]) => key + ': ' + value).join('\n') + '\n---\n\n';
  // 只改应用维护的两个字段，保留 Obsidian 里的其他属性、空行和正文。
  return existing.replace(/^---\r?\n[\s\S]*?\n---(?=\r?\n|$)/, head =>
    head.replace(/^(pages|tutor):[^\r\n]*/gm, (_, key: 'pages' | 'tutor') => key + ': ' + meta[key]));
}

export function draftDir(ws: Workspace, id: string) {
  if (!/^[a-f0-9-]{36}$/.test(id)) throw new UsageError('课件编号无效');
  return join(cacheDir(ws), 'drafts', id);
}

export async function readDraft(ws: Workspace, id: string) {
  return readCourse(draftDir(ws, id));
}

function imageExt(b: Buffer): string {
  if (b[0] === 255 && b[1] === 216) return 'jpg';
  if (b.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return 'png';
  if (b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP') return 'webp';
  if (b.toString('ascii', 0, 3) === 'GIF') return 'gif';
  if (b.toString('ascii', 4, 12) === 'ftypavif') return 'avif';
  throw new UsageError('请选择 PDF 或图片');
}

export async function receiveCourse(ws: Workspace, files: File[], tutor: string, by: 'kid' | 'parent', now: Date, id: string = randomUUID()) {
  if (!files.length) throw new UsageError('请选择文件');
  const pdf = by === 'parent' && files.length === 1 && /\.pdf$/i.test(files[0].name);
  const dir = draftDir(ws, id);
  const kind = pdf ? 'pdf' : 'images';
  await mkdir(join(cacheDir(ws), 'drafts'), { recursive: true });
  await mkdir(dir);
  try {
    const paths = [];
    for (const [i, file] of files.entries()) {
      const data = Buffer.from(await file.arrayBuffer());
      if (pdf && data.toString('ascii', 0, 5) !== '%PDF-') throw new UsageError('这个文件读不出 PDF 文件头');
      const filename = pdf ? valid(file.name) ? file.name : '原件.pdf' : (i + 1) + '.' + imageExt(data);
      const path = join(dir, filename);
      if (by === 'kid') {
        const folder = join(ws.paths.captures, localDate(now), 'courseware');
        await mkdir(folder, { recursive: true });
        const capture = join(folder, id + '-' + filename);
        await writeFile(capture, data, { flag: 'wx' });
        await copyFile(capture, path);
      } else await writeFile(path, data);
      paths.push(path);
    }
    const sheets = await courseSizes({ kind, files: paths, cache: dir }).catch(() => { throw new UsageError('课件打不开，请检查文件是否完整或需要密码'); });
    const meta = { id, tutor, by, added: now.toISOString(), kind, total: sheets.length, pages: courseRange(sheets.map(s => s.n)) } satisfies CourseMeta;
    await writeFile(join(dir, NOTE), note(meta));
    const draft = await readCourse(dir);
    if (!draft) throw new UsageError('课件信息不完整');
    const source = await courseSource(ws, draft);
    await mkdir(source.cache, { recursive: true });
    await rename(join(dir, 'sizes.json'), join(source.cache, 'sizes.json'));
    const name = by === 'kid' ? `${now.getMonth() + 1}月${now.getDate()}日 · ${files.length} 张` : files[0].name.replace(/\.[^.]+$/, '');
    return { ...draft.record, name };
  } catch (e) {
    await rm(dir, { recursive: true, force: true });
    if (by === 'kid') await removeCaptures(ws, id, now);
    throw e;
  }
}

async function removeCaptures(ws: Workspace, id: string, now: Date) {
  const folder = join(ws.paths.captures, localDate(now), 'courseware');
  for (const name of await readdir(folder).catch(() => [])) {
    if (name.startsWith(id + '-')) await rm(join(folder, name), { force: true });
  }
}

let writes = Promise.resolve();
export function courseWrite<T>(change: () => Promise<T>) {
  const job = writes.then(change);
  writes = job.then(() => {}, () => {});
  return job;
}

async function destination(ws: Workspace, name: string, tutor: string, current?: string) {
  const subject = canonicalSubject(ws.config.tutors[tutor]?.subject) ?? tutor;
  if (!valid(name) || !valid(subject)) throw new UsageError('请换一个较短的名字，去掉路径符号');
  const dir = join(ws.paths.courseware, subject);
  await mkdir(dir, { recursive: true });
  if (!(await lstat(dir)).isDirectory()) throw new UsageError('课件目录不可用');
  for (let i = 1; ; i++) {
    const path = join(dir, i === 1 ? name : `${name} (${i})`);
    if (path === current || !(await lstat(path).catch(() => null))) return path;
  }
}

export async function saveCourse(ws: Workspace, item: Course, name: string, tutor: string, pages: number[], draft: boolean) {
  const { record: r, dir, markdown } = item;
  const selected = [...new Set(pages)].sort((a, b) => a - b);
  if (!selected.length || selected.some(n => !Number.isInteger(n) || n < 1 || n > r.total)) throw new UsageError('请选择有效的页码');
  const target = await destination(ws, name.trim(), tutor, draft ? undefined : dir);
  const meta = CourseMeta.parse({ ...r, tutor, pages: courseRange(selected) });
  const updated = note(meta, markdown);
  if (draft) {
    const tmp = await mkdtemp(join(target, '..', '.put-'));
    try {
      for (const path of (await courseSource(ws, item)).files) await copyFile(path, join(tmp, basename(path)));
      await writeFile(join(tmp, NOTE), updated);
      await rename(tmp, target);
    } finally { await rm(tmp, { force: true, recursive: true }); }
    await rm(dir, { recursive: true, force: true }).catch(() => {});
  } else {
    const tmp = join(dir, '.' + randomUUID() + '.tmp');
    await writeFile(tmp, updated);
    try {
      if (target !== dir) await rename(dir, target);
      try { await rename(join(target, basename(tmp)), join(target, NOTE)); }
      catch (e) { if (target !== dir) await rename(target, dir); throw e; }
    } finally { await rm(tmp, { force: true }); }
  }
  return (await readCourse(target))!.record;
}

export async function deleteCourse(ws: Workspace, item: Course) {
  const { dir, record } = item;
  const source = await courseSource(ws, item);
  // 家长在同一目录里另放的文件保留。
  const trash = join(dir, '..', '.remove-' + randomUUID());
  await rename(dir, trash);
  for (const file of [...source.files.map(f => basename(f)), NOTE]) await rm(join(trash, file), { force: true });
  if ((await readdir(trash)).length) await rename(trash, dir);
  else await rm(trash, { recursive: true });
  await rm(join(cacheDir(ws), record.id), { recursive: true, force: true });
}

/** 通用图片接口和交作业的路径验证都不能绕过课件选页，含旧版内置 vault 和符号链接。 */
export async function privateCoursePath(ws: Workspace, file: string) {
  const absolute = resolve(file);
  const real = await realpath(absolute).catch(() => absolute);
  const inside = (path: string, dir: string) => path === dir || path.startsWith(dir + sep);
  const roots = [cacheDir(ws), ws.paths.courseware, ws.paths.captures, ws.dirs.conversations];
  const blocked = (path: string, [cache, courses, captures, conversations]: string[]) =>
    inside(path, cache) || inside(path, courses) ||
    (inside(path, captures) && path.slice(captures.length).split(sep).includes('courseware')) ||
    (inside(path, conversations) && /\.(?:shot|preview|paper-[^.]+)\.jpg$/i.test(basename(path)));
  if (blocked(absolute, roots) || blocked(real, roots)) return true;
  return blocked(real, await Promise.all(roots.map(dir => realpath(dir).catch(() => dir))));
}
