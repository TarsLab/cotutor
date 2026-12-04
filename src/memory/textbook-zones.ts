/**
 * 课本的分块文件(形状在 src/schema/zones.ts):读、写、一课挑哪份。
 *   规则出的  `<workspace>/.cotutor/textbooks/zones/<指纹>/`:建索引后接着出(./textbook-zones-rules.ts),规则或索引的版本变了重出;能重做,不进备份
 *   改好的    `<vault>/教材/.zones/<指纹>/`:编程助手(cotutor textbook push)、工作台写的;点开头,Obsidian 里不显示,备份照样带上
 * 一页一份,文件名照页名(`004.json`、`封面.json`)外加 `book.json`(每页是 PDF 第几页、最后是谁写的);写的时候先写临时文件再改名,写坏了只坏一页。
 * 读不过形状的那一页当没有(给家长端报一行);旧版的(`p078.json`,没写协议版本)读进来就丢,也报一行。
 * 运行时一课挑一份(schema 的 pickZones):这一课的页在 vault 里都有就用 vault 的,不然用规则出的。工作台「还原成规则出的」删掉 vault 里那一课的页(removeZonePages)。
 * 规则出一整册约几十毫秒(人教数学二上 126 页),第一次用到这一册时出完,不分先后。
 * 家长换了课本 PDF(指纹变了),vault 里旧指纹的分块用不上了:staleZoneDirs 列出来,家长端课本页能删、doctor 说一句。
 */
import { randomUUID } from 'node:crypto';
import { mkdir, readFile, readdir, rename, rm, stat, unlink, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { BOOK_INDEX_VERSION, ZONES_RULES_VERSION, ZONE_FORMAT, ZoneBookSchema, ZoneFileSchema, isTongbianChinese, zoneFile, type BookIndex, type BookZones, type ZoneBook, type ZonePage, type ZoneWriter } from '../schema/index.ts';
import { layoutOf } from './textbook-index.ts';
import { bookFingerprint, textbookFiles } from './textbook-pdf.ts';
import { ruleZones } from './textbook-zones-rules.ts';

/** 规则出的放哪:cacheDir = `<workspace>/.cotutor/textbooks` */
export const ruleZonesDir = (cacheDir: string, sha: string): string => join(cacheDir, 'zones', sha);
/** 改好的放哪:textbooksDir = vault 的 `教材/` */
export const vaultZonesDir = (textbooksDir: string, sha: string): string => join(textbooksDir, '.zones', sha);

const BOOK = 'book.json';

async function writeAtomic(file: string, text: string): Promise<void> {
  const tmp = `${file}.${randomUUID()}.tmp`;
  try {
    await writeFile(tmp, text);
    await rename(tmp, file);
  } catch (e) {
    await rm(tmp, { force: true });
    throw e;
  }
}

export async function readZoneBook(dir: string): Promise<ZoneBook | null> {
  const raw = await readFile(join(dir, BOOK), 'utf8').then((s) => JSON.parse(s) as unknown).catch(() => null);
  const r = ZoneBookSchema.safeParse(raw);
  return r.success ? r.data : null;
}

/** 目录里一页一份的那些文件(book.json、临时文件不算) */
export const zonePageFiles = async (dir: string): Promise<string[]> => (await readdir(dir).catch(() => [] as string[])).filter((x) => x.endsWith('.json') && x !== BOOK && !x.startsWith('.')).sort();

/** 一个目录里的分块:PDF 页号 → 那一页;bad = 读不过形状的文件名;old = 旧版的(没写协议版本,读进来就丢) */
export async function readZoneDir(dir: string): Promise<{ pages: Record<number, ZonePage>; bad: string[]; old: string[] }> {
  const pages: Record<number, ZonePage> = {};
  const bad: string[] = [], old: string[] = [];
  for (const f of await zonePageFiles(dir)) {
    const raw = await readFile(join(dir, f), 'utf8').then((s) => JSON.parse(s) as unknown).catch(() => undefined);
    if (raw && typeof raw === 'object' && !('v' in raw)) { old.push(f); continue; }
    const r = ZoneFileSchema.safeParse(raw);
    if (r.success && zoneFile(r.data.name) === f) pages[r.data.page] = r.data;
    else bad.push(f);
  }
  return { pages, bad, old };
}

/**
 * 写几页分块进一个目录(每页要带页名:文件名照它起),book.json 记每页是 PDF 第几页、谁写的、什么时候(别的页的记录不动)。
 * rules 给了就是规则出的那份(记规则与索引的版本);styles 给了记进 book.json 的样式表
 */
export async function writeZonePages(dir: string, book: Pick<ZoneBook, 'title' | 'sha' | 'from'>, pages: readonly ZonePage[], by: ZoneWriter, now = new Date(), styles?: Record<string, string>): Promise<void> {
  await mkdir(dir, { recursive: true });
  const old = await readZoneBook(dir);
  const at = now.toISOString();
  const same = old?.sha === book.sha;
  const meta: ZoneBook = {
    v: ZONE_FORMAT,
    title: book.title,
    sha: book.sha,
    ...(by === 'rules' ? { rules: { v: ZONES_RULES_VERSION, index: BOOK_INDEX_VERSION } } : old?.rules ? { rules: old.rules } : {}),
    from: book.from ?? (same ? old.from : undefined),
    pages: { ...(same ? old.pages : {}) },
    ...(styles ? { styles } : same && old.styles ? { styles: old.styles } : {}),
  };
  for (const p of pages) {
    if (!p.name) throw new Error(`第 ${p.page} 页没有页名,写不了`);
    await writeAtomic(join(dir, zoneFile(p.name)), `${JSON.stringify({ ...p, v: ZONE_FORMAT }, null, 1)}\n`);
    meta.pages[p.name] = { pdf: p.page, by, at };
  }
  await writeAtomic(join(dir, BOOK), `${JSON.stringify(meta, null, 1)}\n`);
}

/** 删掉几页(PDF 页号;工作台「还原成规则出的」):页的文件和 book.json 里那几页的记录;一页都不剩且没有入库来历就删掉整个目录。回删了几页 */
export async function removeZonePages(dir: string, pages: readonly number[]): Promise<number> {
  const meta = await readZoneBook(dir);
  const got = await readZoneDir(dir);
  let gone = 0;
  for (const n of pages) {
    const name = got.pages[n]?.name;
    if (name && (await unlink(join(dir, zoneFile(name))).then(() => true, () => false))) { gone++; if (meta) delete meta.pages[name]; }
  }
  if (!meta?.from && !(await zonePageFiles(dir)).length) { await rm(dir, { recursive: true, force: true }); return gone; }
  if (meta) await writeAtomic(join(dir, BOOK), `${JSON.stringify(meta, null, 1)}\n`);
  return gone;
}

/** vault 的 教材/.zones/ 下每个指纹的目录:册名(book.json 记的)、几页;家长换了课本 PDF,旧指纹的就用不上了(家长课本页列出) */
export async function vaultZoneDirs(textbooksDir: string): Promise<{ sha: string; title: string | null; pages: number }[]> {
  const root = join(textbooksDir, '.zones');
  const out: { sha: string; title: string | null; pages: number }[] = [];
  for (const sha of (await readdir(root).catch(() => [] as string[])).filter((x) => /^[0-9a-f]{16}$/.test(x)).sort()) {
    const dir = join(root, sha);
    const pages = (await zonePageFiles(dir)).length;
    // 册名只为给家长认:旧版的 book.json 过不了形状,也照它的 title 说
    const raw = await readFile(join(dir, BOOK), 'utf8').then((x) => JSON.parse(x) as { title?: unknown }).catch(() => null);
    out.push({ sha, title: typeof raw?.title === 'string' ? raw.title : null, pages });
  }
  return out;
}

/**
 * vault 里指纹不是哪本现在课本的分块(家长换了课本 PDF,以前改的用不上了):有页的才算。
 * vault 里没有分块目录就不读 PDF;有才把 教材/ 下每本 PDF 的指纹现算一遍(sha1 前 16 位,同索引)
 */
const fingerprints = new Map<string, { stamp: string; sha: Promise<string> }>();
export async function staleZoneDirs(textbooksDir: string): Promise<{ sha: string; title: string | null; pages: number }[]> {
  const dirs = (await vaultZoneDirs(textbooksDir)).filter((d) => d.pages > 0);
  if (!dirs.length) return [];
  const now = new Set<string>();
  for (const f of await textbookFiles(textbooksDir)) {
    const path = join(textbooksDir, f);
    const st = await stat(path);
    const stamp = [st.ino, st.size, st.ctimeMs].join('|');
    let hit = fingerprints.get(path);
    if (hit?.stamp !== stamp) {
      hit = { stamp, sha: bookFingerprint(path) };
      fingerprints.set(path, hit);
    }
    try { now.add(await hit.sha); }
    catch (e) { fingerprints.delete(path); throw e; }
  }
  return dirs.filter((d) => !now.has(d.sha));
}

const ruled = new Map<string, { profile: string; job: Promise<Record<number, ZonePage>> }>();
const rulesProfile = (title: string): string => isTongbianChinese(title) ? '统编语文' : layoutOf(title);

/** 规则出的这一册:目录里有、版本对就读;不然现出、写进去 */
export function ruleZonesOf(cacheDir: string, index: BookIndex): Promise<Record<number, ZonePage>> {
  const key = `${cacheDir}|${index.sha}`;
  const prev = ruled.get(key), profile = rulesProfile(index.title);
  if (prev?.profile === profile) return prev.job;
  const job = (async () => {
    // 两个名字指向同一份 PDF 时，按用到的版式依次写同一个规则缓存。
    if (prev) await prev.job.catch(() => undefined);
    const dir = ruleZonesDir(cacheDir, index.sha);
    const meta = await readZoneBook(dir);
    if (meta?.rules?.v === ZONES_RULES_VERSION && meta.rules.index === index.v && meta.sha === index.sha && rulesProfile(meta.title) === profile) {
      const got = await readZoneDir(dir);
      if (!got.bad.length && index.pages.every((p) => got.pages[p.n])) return got.pages;
    }
    const pages = ruleZones(index);
    await rm(dir, { recursive: true, force: true });
    await writeZonePages(dir, index, pages, 'rules');
    return Object.fromEntries(pages.map((p) => [p.page, p]));
  })();
  ruled.set(key, { profile, job });
  job.catch(() => { if (ruled.get(key)?.job === job) ruled.delete(key); });
  return job;
}

/**
 * 这一册的分块:规则出的(没有就现出)和 vault 里改好的。vault 的每次现读(编程助手、工作台随时会写;一册最多百来个小文件);
 * problems = vault 里读不过形状的页(给家长端报一行)
 */
export async function bookZones(textbooksDir: string, cacheDir: string, index: BookIndex): Promise<BookZones & { problems: string[] }> {
  const rules = await ruleZonesOf(cacheDir, index);
  const v = await readZoneDir(vaultZonesDir(textbooksDir, index.sha));
  return { rules, vault: v.pages, problems: [...v.bad.map((f) => `教材/.zones/${index.sha}/${f} 读不出来,这一页的分块照规则出的`), ...(v.old.length ? [`教材/.zones/${index.sha}/ 里有 ${v.old.length} 页是旧版的分块(${v.old.slice(0, 3).join('、')}${v.old.length > 3 ? '…' : ''}),用不上了,照规则出的;要重新分块`] : [])] };
}

/** 测试用:清掉进程里记着的 */
export function forgetZones(): void {
  ruled.clear();
}
