/**
 * 家长的编程助手用 inbox 认待整理的 PDF，用 adopt 放好一本。收到时只翻前几页，
 * 放好前用目标册名建索引；旧 PDF 和已改的分块在确认替换前都要留着。
 * 册名里的版本照 src/schema/editions.ts 认：一个简称对着几套书（英语人教版、外研社版）的不放，表里没有的放好后提醒核对。
 */
import { link, lstat, readdir, rename, unlink } from 'node:fs/promises';
import { join } from 'node:path';
import { SAFE, bookFingerprint, bookHalf, pickBook, indexBookFile, listBooks, sampleBook, sourceName } from '../../memory/textbook-pdf.ts';
import { vaultZonesDir, writeZonePages, zonePageFiles } from '../../memory/textbook-zones.ts';
import { scanVault } from '../../memory/vault.ts';
import { pickNotes } from '../../memory/vault-notes.ts';
import { listActivities } from '../../runtime/activities.ts';
import { tutorOrder, usableActivity } from '../../runtime/home/store.ts';
import { HOME_TILES, tutorTiles, canonicalSubject, matchEdition, type BookIndex, type Workspace } from '../../schema/index.ts';
import { localDate } from '../../shared/time.ts';
import { UsageError } from '../workspace.ts';

const INBOX = '待整理';
const missing = (e: unknown): boolean => (e as NodeJS.ErrnoException).code === 'ENOENT';
async function statIfExists(file: string) {
  try { return await lstat(file); }
  catch (e) { if (missing(e)) return null; throw e; }
}

export async function inboxDir(ws: Workspace): Promise<string> {
  const dir = join(ws.paths.textbooks, INBOX);
  const st = await statIfExists(dir);
  if (st && !st.isDirectory()) throw new UsageError('教材/待整理 要是教材目录里的文件夹');
  return dir;
}

async function bookTeachers(ws: Workspace) {
  const tutors = [];
  for (const [tutor, config] of Object.entries(ws.config.tutors)) {
    const activities: string[] = [];
    for (const ref of await listActivities(join(ws.root, 'agents'), tutor)) {
      if ((await usableActivity(ws, tutor, ref.name))?.base !== 'textbook') continue;
      activities.push(ref.name);
    }
    if (!activities.length) continue;
    const onHome = config.enabled && !config.hidden && HOME_TILES.some((t) => activities.includes(t.activity) && tutorTiles(config).includes(t.id));
    const order = tutorOrder(ws).indexOf(tutor);
    tutors.push({ tutor, display: config.display, subject: canonicalSubject(config.subject), activities, onHome, order });
  }
  return tutors.sort((a, b) => (a.order < 0 ? Infinity : a.order) - (b.order < 0 ? Infinity : b.order));
}

const samples = new Map<string, { stamp: string; sample: ReturnType<typeof sampleBook> }>();

export async function inboxFiles(ws: Workspace) {
  const dir = await inboxDir(ws);
  const entries = await readdir(dir, { withFileTypes: true }).catch((e: unknown) => { if (missing(e)) return []; throw e; });
  const files = [];
  for (const file of entries.filter((e) => e.isFile() && sourceName(e.name)).map((e) => e.name).sort()) {
    const path = join(dir, file);
    const st = await statIfExists(path);
    if (!st?.isFile()) continue;
    const size = st.size;
    const at = st.mtime.toISOString();
    try {
      const stamp = [size, st.mtimeMs, st.ino].join('|');
      let hit = samples.get(path);
      if (hit?.stamp !== stamp) {
        hit = { stamp, sample: sampleBook(path) };
        samples.set(path, hit);
      }
      files.push({ file, size, at, ...await hit.sample, problem: null });
    } catch (e) {
      if (missing(e)) continue;
      files.push({ file, size, at, pages: null, hasText: null, coverLines: [], problem: `PDF 读不出来：${(e as Error).message}` });
    }
  }
  return files;
}

export async function bookNeeds(ws: Workspace, now = new Date()) {
  const vault = await scanVault(ws);
  const semester = pickNotes(vault.notes, vault.files, { date: localDate(now) }).semester;
  const grade = semester?.match(/^(.+年级)/)?.[1] ?? null;
  const half = semester?.endsWith('下') ? '下册' : semester?.endsWith('上') ? '上册' : bookHalf(now);
  const installed = await listBooks(ws.paths.textbooks, null);
  return (await bookTeachers(ws)).map((t) => ({
    ...t, grade, half, active: pickBook(installed.filter((f) => !t.subject || f.includes(t.subject)), now, ws.config.tutors[t.tutor]?.book),
    books: installed.filter((f) => t.subject && f.includes(t.subject) && (grade ? f.match(/[一二三四五六七八九十]+年级[上下]册/)?.[0] === grade + half : f.includes(half))),
  }));
}

export async function inboxCommand(ws: Workspace, now = new Date()) {
  const [files, teachers] = await Promise.all([inboxFiles(ws), bookNeeds(ws, now)]);
  return { files, teachers: teachers.map(({ tutor, display, subject, grade, half, books }) => ({ tutor, display, subject, grade, half, books })) };
}

export function bookHealth(index: BookIndex) {
  const pages = index.pages;
  return {
    pages: pages.length, textPages: pages.filter((p) => p.lines.length).length,
    lessons: index.lessons.length,
    numberedPages: pages.filter((p) => p.printed !== null).length,
    pinyin: pages.reduce((n, p) => n + p.lines.reduce((sum, l) => sum + l.chars.filter((ch) => ch.py).length, 0), 0),
    writableCells: pages.reduce((n, p) => n + (p.cells?.filter((c) => c.kind !== 'model').length ?? 0), 0),
    problems: index.problems,
  };
}

/** 同名时只读已有 PDF 的指纹和对应分块，不给旧书重建索引。 */
async function collision(root: string, name: string) {
  const sha = await bookFingerprint(join(root, name));
  const pages = (await zonePageFiles(vaultZonesDir(root, sha))).length;
  return new UsageError(`已有《${name}》，${pages ? `有 ${pages} 页改过的分块` : '没有改过的分块'}。要换这本，先问家长，确认后再加 --replace；旧分块会保留`);
}

export async function adoptCommand(ws: Workspace, file: string, title: string, opts: { ocr?: boolean; replace?: boolean } = {}, now = new Date()) {
  if (!sourceName(file)) throw new UsageError('请给待整理里 PDF 的原文件名');
  const name = /\.pdf$/i.test(title) ? title : `${title}.pdf`;
  const parts = /^(.+?)(十一|十二|[一二三四五六七八九十])年级([上下])册-(\S(?:.*\S)?)$/u.exec(name.slice(0, -4));
  if (!parts || !SAFE.test(name) || /\p{Cc}/u.test(name)) throw new UsageError('册名写成「学科＋几年级＋上册或下册-版本」，如 数学二年级上册-人教版');
  const edition = matchEdition(canonicalSubject(parts[1]) ?? parts[1], parts[4]);
  if (edition.kind === 'ambiguous') {
    throw new UsageError(`${parts[1]}的「${parts[4]}」有 ${edition.choices.length} 套：${edition.choices.map((e) => e.name).join('、')}。看封面或版权页上的主编，把版本写全`);
  }
  if (!(await bookTeachers(ws)).some((t) => t.subject === parts[1])) throw new UsageError(`没有铺课本的「${parts[1]}」老师；用 cotutor textbook inbox 看学科`);

  const root = ws.paths.textbooks;
  const source = join(await inboxDir(ws), file);
  const incoming = await statIfExists(source);
  if (!incoming?.isFile()) throw new UsageError(`待整理里没有这个普通文件：${file}`);
  const dest = join(root, name);
  const old = await statIfExists(dest);
  if (old && !old.isFile()) throw new UsageError(`教材里的 ${name} 不是普通文件`);
  if (old && !opts.replace) throw await collision(root, name);

  const index = await indexBookFile(source, join(ws.root, '.cotutor', 'textbooks'), name)
    .catch((e: Error) => { throw new UsageError(`读不了《${file}》，已留在待整理：${e.message}`); });
  const latest = await statIfExists(source);
  if (!latest || latest.ino !== incoming.ino || latest.size !== incoming.size || latest.mtimeMs !== incoming.mtimeMs) {
    throw new UsageError('待整理的文件刚变了，请重新运行 inbox 核对');
  }
  const from = { file, ocr: !!opts.ocr, at: now.toISOString() };
  const dir = vaultZonesDir(root, index.sha);
  for (const path of [join(root, '.zones'), dir]) {
    const st = await statIfExists(path);
    if (st && !st.isDirectory()) throw new UsageError('教材/.zones 的分块目录必须是普通文件夹，原件仍在待整理');
  }
  const record = () => writeZonePages(dir, { sha: index.sha, title: index.title, from }, [], 'agent', now);
  if (old) {
    // 来历写得进才换旧书。rename 在同一个文件系统中一次换好。
    await record();
    await rename(source, dest);
  } else {
    // link 保证同时放同一本也不覆盖。来历写失败，原件仍在待整理。
    try { await link(source, dest); }
    catch (e) { if ((e as NodeJS.ErrnoException).code === 'EEXIST') throw await collision(root, name); throw e; }
    try { await record(); }
    catch (e) { await unlink(dest); throw e; }
    await unlink(source);
  }
  // 表里没有的版本照样放(旧书、地方版),只请助手和家长核对一下写法。
  const editionNote = edition.kind === 'unknown'
    ? `版本「${parts[4]}」不在${canonicalSubject(parts[1])}的版本表里，照国家中小学智慧教育平台的写法核对：${edition.editions.map((e) => e.name).join('、')}`
    : null;
  return { file: name, sha: index.sha, from, health: bookHealth(index), editionNote };
}
