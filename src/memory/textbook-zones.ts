/**
 * 课堂按整课选用家庭的逐页分块，完整性由 schema 的 pickZones 判断。
 * 已安装的页按 workspace 里的生效版本读取。未安装的家庭仍可使用 vault 旧目录和规则分块。
 */
import { createHash, randomUUID } from 'node:crypto';
import { mkdir, readFile, readdir, rename, rm, stat, unlink, writeFile } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { BOOK_INDEX_VERSION, ZONES_RULES_VERSION, ZONE_FORMAT, ZoneBookSchema, ZoneFileSchema, zoneFile, zonesKidPage, walkZones, type BookIndex, type BookPage, type BookZones, type ZoneBook, type ZonePage, type ZoneWriter } from '../schema/index.ts';
import { MATH_2B_SOURCE } from '../schema/book-squares.ts';
import { activeZoneDir, generationId, indexGeneration, vaultZonesDir, withZoneWrite } from './textbook-disk.ts';
export { vaultZonesDir } from './textbook-disk.ts';
import { layoutOf } from './textbook-index.ts';
import { bookFingerprint, textbookFiles } from './textbook-pdf.ts';
import { ruleZones } from './textbook-zones-rules.ts';

/** 舞台与追问共用孩子拿到的这一版。相同 PDF 上改过题区或讲法也会换版本。 */
export function kidBookLines(sha: string, source: readonly BookPage[], picked: readonly ZonePage[]) {
  const pages = source.map(({ cells: _cells, ...page }) => page);
  const zones = picked.map(zonesKidPage);
  // 录音只在服务端按题取。重录同一句不改变作答对应的题面版本。
  for (const sheet of zones) walkZones(sheet.zones, q => {
    if (q.explanation?.audio) {
      const { audio: _audio, ...script } = q.explanation;
      q.explanation = script;
    }
  });
  const hash = createHash('sha256').update(sha).update(JSON.stringify([pages, zones]));
  // 题面放在 teacher 下，公开题区里看不到。只换参数也要拒绝旧页交卷，单改备课不打断孩子。
  for (const sheet of picked) walkZones(sheet.zones, q => {
    if (q.teacher?.activity) hash.update(JSON.stringify([sheet.page, q.id, q.teacher.activity]));
  });
  const revision = hash.digest('hex').slice(0, 16);
  return { pages, zones, revision };
}

/** 规则出的放哪:cacheDir = `<workspace>/.cotutor/textbooks` */
export const ruleZonesDir = (cacheDir: string, sha: string): string => join(cacheDir, 'zones', sha);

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
  const raw = await readFile(join(await activeZoneDir(dir), BOOK), 'utf8').then((s) => JSON.parse(s) as unknown).catch(() => null);
  const r = ZoneBookSchema.safeParse(raw);
  return r.success ? r.data : null;
}

/** 目录里一页一份的那些文件(book.json、临时文件不算) */
const pageFiles = async (dir: string): Promise<string[]> => (await readdir(dir).catch(() => [] as string[])).filter((x) => x.endsWith('.json') && x !== BOOK && !x.startsWith('.')).sort();

export async function zonePageFiles(dir: string): Promise<string[]> {
  return pageFiles(await activeZoneDir(dir));
}

// 收笔只带 PDF 页号，先锁定这一代的目录，再按册记录取该页，避免换包时混读两代文件。
export async function installedZonePage(root: string, page: number) {
  const dir = await activeZoneDir(root);
  if (dir === root) return;
  const meta = await readZoneBook(dir);
  const files = Object.entries(meta?.pages ?? {}).filter(([, p]) => p.pdf === page).map(([name]) => zoneFile(name));
  return (await readPages(dir, files)).pages[page];
}

// 一次打开整课只读一次册记录，页文件和安装代出自同一目录。无声明的旧页无需展开讲稿。
export async function installedAnswerPages(root: string, pages: number[]) {
  const dir = await activeZoneDir(root);
  if (dir === root) return;
  const meta = await readZoneBook(dir);
  const files = Object.entries(meta?.pages ?? {}).filter(([, p]) => pages.includes(p.pdf)).map(([name]) => zoneFile(name));
  const rows = await readPages(dir, files, true);
  return { generation: basename(dir), pages: Object.values(rows.pages) };
}

/** 一个目录里的分块:PDF 页号 → 那一页;bad = 读不过形状的文件名;old = 旧版的(没写协议版本,读进来就丢) */
export async function readZoneDir(dir: string): Promise<{ pages: Record<number, ZonePage>; bad: string[]; old: string[] }> {
  return readPages(await activeZoneDir(dir));
}

async function readPages(dir: string, files?: readonly string[], answersOnly = false) {
  const pages: Record<number, ZonePage> = {};
  const bad: string[] = [], old: string[] = [];
  for (const f of files ?? await pageFiles(dir)) {
    const text = await readFile(join(dir, f), 'utf8').catch(() => '');
    if (answersOnly && !text.includes('"answerChecks"') && !text.includes('"judges"')) continue;
    let raw: unknown;
    try { raw = JSON.parse(text); } catch { bad.push(f); continue; }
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
export async function writeZonePages(dir: string, book: Pick<ZoneBook, 'title' | 'sha' | 'from'>, pages: readonly ZonePage[], by: ZoneWriter, now = new Date(), styles?: Record<string, string>, beforeWrite?: () => Promise<void>): Promise<void> {
  await withZoneWrite(dir, async () => {
    await beforeWrite?.();
    await writePages(await activeZoneDir(dir), book, pages, by, now, styles);
  });
}

async function writePages(dir: string, book: Pick<ZoneBook, 'title' | 'sha' | 'from'>, pages: readonly ZonePage[], by: ZoneWriter, now: Date, styles?: Record<string, string>): Promise<void> {
  await mkdir(dir, { recursive: true });
  const old = await readZoneBook(dir);
  const at = now.toISOString();
  const same = old?.sha === book.sha;
  const meta: ZoneBook = {
    v: ZONE_FORMAT,
    title: book.title,
    sha: book.sha,
    ...(by === 'rules' ? { rules: { v: ZONES_RULES_VERSION, index: BOOK_INDEX_VERSION } } : old?.rules ? { rules: old.rules } : {}),
    ...(same && old.pack ? { pack: old.pack } : {}),
    from: book.from ?? (same ? old.from : undefined),
    pages: { ...(same ? old.pages : {}) },
    ...(styles ? { styles } : same && old.styles ? { styles: old.styles } : {}),
  };
  for (const p of pages) {
    if (!p.name) throw new Error(`第 ${p.page} 页没有页名,写不了`);
    const text = JSON.stringify({ ...p, v: ZONE_FORMAT }, null, 1) + '\n';
    await writeAtomic(join(dir, zoneFile(p.name)), text);
    // 部分交付的包可能没有整册底稿，旧导入入口也要能发现绕开工作台的文件修改。
    meta.pages[p.name] = { pdf: p.page, by, at, ...(by === 'pack' ? {digest:createHash('sha256').update(text).digest('hex')} : {}) };
  }
  await writeAtomic(join(dir, BOOK), `${JSON.stringify(meta, null, 1)}\n`);
}

/** 删掉几页(PDF 页号;工作台「还原成规则出的」):页的文件和 book.json 里那几页的记录;一页都不剩且没有入库来历就删掉整个目录。回删了几页 */
export async function removeZonePages(dir: string, pages: readonly number[]): Promise<number> {
  return withZoneWrite(dir, async () => removePages(await activeZoneDir(dir), pages));
}

async function removePages(dir: string, pages: readonly number[]): Promise<number> {
  const meta = await readZoneBook(dir);
  const got = await readZoneDir(dir);
  let gone = 0;
  for (const n of pages) {
    const name = got.pages[n]?.name;
    if (name && (await unlink(join(dir, zoneFile(name))).then(() => true, () => false))) { gone++; if (meta) delete meta.pages[name]; }
  }
  if (!meta?.from && !meta?.pack && !(await zonePageFiles(dir)).length) { await rm(dir, { recursive: true, force: true }); return gone; }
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
    const raw = await readFile(join(await activeZoneDir(dir), BOOK), 'utf8').then((x) => JSON.parse(x) as { title?: unknown }).catch(() => null);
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

const partialRules = new WeakMap<BookIndex, Record<number, ZonePage>>();
const ruled = new Map<string, { profile: string; job: Promise<Record<number, ZonePage>> }>();
const rulesProfile = (title: string): string => layoutOf(title);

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
 * 已安装的册按请求页号读。旧 vault 的逐页文件允许外部改动，兼容读取时重新核对。
 * problems = vault 里读不过形状的页(给家长端报一行)
 */
export async function bookZones(textbooksDir: string, cacheDir: string, index: BookIndex, wanted?: readonly number[], readOnly = false): Promise<BookZones & { problems: string[] }> {
  const root = vaultZonesDir(textbooksDir, index.sha);
  const dir = indexGeneration.get(index) ?? await activeZoneDir(root);
  const immutable = generationId(index);
  const meta = immutable && wanted ? await readZoneBook(dir) : null;
  const files = meta && wanted ? Object.keys(meta.pages).filter(name => wanted.includes(meta.pages[name].pdf)).map(zoneFile) : undefined;
  const v = await readPages(dir, files);
  const problems = [...v.bad.map((f) => `教材/.zones/${index.sha}/${f} 读不出来,这一页的分块照规则出的`), ...(v.old.length ? [`教材/.zones/${index.sha}/ 里有 ${v.old.length} 页是旧版的分块(${v.old.slice(0, 3).join('、')}${v.old.length > 3 ? '…' : ''}),用不上了,照规则出的;要重新分块`] : [])];
  if (wanted ? wanted.every(n => v.pages[n]) : index.pages.every(p => v.pages[p.n])) return { rules: {}, vault: v.pages, problems };
  if (dir === root && !readOnly) return { rules: await ruleZonesOf(cacheDir, index), vault: v.pages, problems };
  // 局部交付的包也先读已有的课。pickZones 首次选到缺页的一课才需要这份默认分块。
  // 单题试点沿用整册目录。其余页尚未装齐时，只把本地合成的第 61 页叠在这一课的规则底页上。
  const patched = immutable && index.sha256 === MATH_2B_SOURCE && v.pages[66] &&
    await stat(join(dir, '.program.json')).then(s => s.isFile(), () => false);
  return {
    vault: v.pages, problems,
    get rules() {
      let rules = partialRules.get(index);
      if (!rules) {
        rules = Object.fromEntries(ruleZones(index).map(p => [p.page, p]));
        partialRules.set(index, rules);
      }
      return patched ? { ...rules, 66: v.pages[66] } : rules;
    },
  };
}

/** 测试用:清掉进程里记着的 */
export function forgetZones(): void {
  ruled.clear();
}
