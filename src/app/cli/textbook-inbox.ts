/**
 * 家长页和编程助手共用待整理的 PDF 和入册步骤。收到时只翻前几页，
 * 放好前用目标册名建索引；旧 PDF 和已改的分块在确认替换前都要留着。
 * 册名里的版本照 src/schema/editions.ts 认：一个简称对着几套书（英语人教版、外研社版）的不放，表里没有的放好后提醒核对。
 */
import { link, lstat, readdir, rename, unlink } from 'node:fs/promises';
import { join } from 'node:path';
import { SAFE, bookFingerprint, indexBookFile, pdfIdentity, sampleBook, sourceName } from '../../memory/textbook-pdf.ts';
import { vaultZonesDir, writeZonePages, zonePageFiles } from '../../memory/textbook-zones.ts';
import { bookNeeds, bookTeachers } from '../textbook-shelf.ts';
export { bookNeeds };
import { canonicalSubject, englishSeriesTitle, matchEdition, type BookIndex, type Workspace } from '../../schema/index.ts';
import { syncBookAudio } from '../member/grade-audio.ts';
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

const samples = new Map<string, { stamp: string; sample: ReturnType<typeof sampleBook> }>();

/** 首页只数待整理的文件，不打开 PDF。 */
export async function inboxNames(ws: Workspace) {
  return names(await inboxDir(ws));
}

async function names(dir: string) {
  const entries = await readdir(dir, { withFileTypes: true }).catch((e: unknown) => { if (missing(e)) return []; throw e; });
  return entries.filter((e) => e.isFile() && sourceName(e.name)).map((e) => e.name).sort();
}

export async function inboxFiles(ws: Workspace) {
  const dir = await inboxDir(ws);
  const files = [];
  for (const file of await names(dir)) {
    const path = join(dir, file);
    const st = await statIfExists(path);
    if (!st?.isFile()) continue;
    const size = st.size;
    const at = st.mtime.toISOString();
    try {
      const stamp = [size, st.mtimeMs, st.ctimeMs, st.ino].join('|');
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

export async function inboxCommand(ws: Workspace, now = new Date()) {
  const [files, teachers] = await Promise.all([inboxFiles(ws), bookNeeds(ws, now)]);
  return { files, teachers: teachers.map(({ tutor, display, subject, grade, half, books, series }) => ({ tutor, display, subject, grade, half, books, series })) };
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

type Adoption = { ocr?: boolean; replace?: boolean; expectedSha256?: never }
  | { expectedSha256: string; ocr?: never; replace?: never };

export async function adoptCommand(ws: Workspace, file: string, title: string, opts: Adoption = {}, now = new Date()) {
  if (!sourceName(file)) throw new UsageError('请给待整理里 PDF 的原文件名');
  const name = /\.pdf$/i.test(title) ? title : `${title}.pdf`;
  const parts = /^(.+?)(十一|十二|[一二三四五六七八九十])年级([上下])册-(\S(?:.*\S)?)$/u.exec(name.slice(0, -4));
  const subject = parts?.[1] ?? (englishSeriesTitle(name) ? '英语' : null);
  if (!subject || !SAFE.test(name) || /\p{Cc}/u.test(name)) throw new UsageError("校内册名写成「学科＋几年级＋上册或下册-版本」，如 数学二年级上册-人教版。校外英语写成「英语-系列名和级别」，如 英语-Kid's Box 2");
  const edition = parts && matchEdition(canonicalSubject(subject) ?? subject, parts[4]);
  if (parts && edition?.kind === 'ambiguous') {
    throw new UsageError(`${parts[1]}的「${parts[4]}」有 ${edition.choices.length} 套：${edition.choices.map((e) => e.name).join('、')}。看封面或版权页上的主编，把版本写全`);
  }
  if (!(await bookTeachers(ws)).some((t) => t.subject === subject)) throw new UsageError(`没有铺课本的「${subject}」老师；用 cotutor textbook inbox 看学科`);

  const root = ws.paths.textbooks;
  const source = join(await inboxDir(ws), file);
  const incoming = await statIfExists(source);
  if (!incoming?.isFile()) throw new UsageError(`待整理里没有这个普通文件：${file}`);
  const dest = join(root, name);
  const old = await statIfExists(dest);
  if (old && !old.isFile()) throw new UsageError(`教材里的 ${name} 不是普通文件`);
  if (old && !opts.replace) throw await collision(root, name);

  // 家长只确认了看到的那一份。入册时重读原件，不能沿用列表的指纹缓存。
  const confirmed = opts.expectedSha256 !== undefined ? await pdfIdentity(source) : undefined;
  if (confirmed && confirmed.sha256 !== opts.expectedSha256) throw new UsageError('待整理的文件刚变了，请刷新课本页后重新确认');
  const index = await indexBookFile(source, join(ws.root, '.cotutor', 'textbooks'), name, false, confirmed?.sha)
    .catch((e: Error) => { throw new UsageError(`读不了《${file}》，已留在待整理：${e.message}`); });
  const latest = await statIfExists(source);
  if (!latest?.isFile() || latest.ino !== incoming.ino || latest.size !== incoming.size || latest.mtimeMs !== incoming.mtimeMs || latest.ctimeMs !== incoming.ctimeMs) {
    throw new UsageError('待整理的文件刚变了，请重新核对');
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
    // 写来历可能等工作台放锁。这期间有人移走文件又上传了同名书，只清理本次入册的原件。
    const removeOwnLink = async (path: string) => {
      const current = await statIfExists(path);
      if (current?.dev === incoming.dev && current.ino === incoming.ino) await unlink(path);
    };
    try { await record(); }
    catch (e) { await removeOwnLink(dest); throw e; }
    await removeOwnLink(source);
  }
  // 表里没有的版本照样放(旧书、地方版),只请助手和家长核对一下写法。
  const editionNote = parts && edition?.kind === 'unknown'
    ? `版本「${parts[4]}」不在${canonicalSubject(subject)}的版本表里，照国家中小学智慧教育平台的写法核对：${edition.editions.map((e) => e.name).join('、')}`
    : null;
  // 家长页入册只用本地文件，配音等家长另点同步。
  const gradeAudio = !confirmed && index.sha256 && await syncBookAudio(ws, index.sha256);
  return { file: name, sha: index.sha, from, health: bookHealth(index), editionNote, ...(gradeAudio ? { gradeAudio } : {}) };
}
