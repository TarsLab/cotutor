/** 课本目录与本地状态匹配。样课和基础分块可由家长发起，会员资源只为首页启用的本机课本获取。 */
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createHash, randomUUID } from 'node:crypto';
import { BOOK_INDEX_VERSION, GuideReleaseSchema, memberBook, memberCompatible, MemberTextbookPreviewSchema, ZoneReleaseSchema, zoneCatalogPath, type GuideRelease, type MemberTextbook, type Workspace } from '../schema/index.ts';
import { bookSelection, enabledBookFiles } from './textbook-shelf.ts';
import { bookFile, cachedPdfIdentity, listBooks, pdfIdentity } from '../memory/textbook-pdf.ts';
import { type GuideUpdateGuard, installPage76Trial, basicZoneStatus, compareBasicZonePack, installBasicZonePack, installZonePack, updateBasicZonePack } from '../memory/textbook-install.ts';
import { SQUARES_SOURCE } from '../schema/book-squares.ts';
import { combineGuideUnits } from '../memory/textbook-guide-pack.ts';
import { checkGuideRelease } from '../runtime/journal/book-guide-check.ts';
import { parseZonePack } from '../memory/textbook-pack.ts';
import { isGuideBlocked } from '../memory/textbook-guide-safety.ts';
import { activeZoneDir, guideObjectsDir, installedZonesDir, withGuideObjects } from '../memory/textbook-disk.ts';
import { readZoneBook } from '../memory/textbook-zones.ts';
import { originalPack } from '../memory/textbook-update.ts';
import { checkGuideParts, rebuildGuideUnit } from '../memory/textbook-guide-parts.ts';
import { MemberRequestError, memberHttpUrl, memberSession } from './member/client.ts';
import { textbookCatalog } from './member/textbooks.ts';
import { verifyGuidePrograms } from '../schema/guide-programs.ts';
import { syncBookAudio } from './member/grade-audio.ts';
import { guideFiles } from './member/guide-files.ts';
import { download } from './member/download.ts';
import { PACKAGE_VERSION } from './cli/skeleton.ts';

/** 课本中心用云端目录在家庭端找原件。留在本机的文件名只用于打开课本、提示同名异版。 */
async function matchTextbooks(ws: Workspace, books: MemberTextbook[]) {
  if (!books.length) return [];
  const files = await listBooks(ws.paths.textbooks, null);
  const wanted = new Set(books.filter(b => b.extractor === BOOK_INDEX_VERSION).map(b => b.source));
  const local = new Map<string, { file: string; sha: string }>();
  for (const file of files) {
    if (!wanted.size) break;
    const { sha, sha256 } = await cachedPdfIdentity(join(ws.paths.textbooks, file));
    if (wanted.delete(sha256)) local.set(sha256, { file, sha });
  }
  const rows = [];
  for (const book of books) {
    const match = local.get(book.source);
    if (book.extractor !== BOOK_INDEX_VERSION) rows.push({ ...book, state: 'incompatible' });
    else if (match) rows.push({ ...book, file: match.file, ...await basicZoneStatus(ws, book, match.sha) });
    else {
      const sameName = files.some(f => f.replace(/\.pdf$/i, '') === book.name || memberBook(f)?.name === book.name);
      rows.push({ ...book, state: sameName ? 'mismatch' : 'missing' });
    }
  }
  return rows;
}

export async function listMemberTextbooks(ws: Workspace, now: Date, automatic: boolean) {
  const catalog = await textbookCatalog(ws, now.getTime(), automatic);
  const books = await matchTextbooks(ws, catalog.books);
  return automatic && catalog.checkedAt !== undefined ? { books, checkedAt: catalog.checkedAt } : { books };
}

type TextbookChoice = Pick<MemberTextbook, 'source' | 'sha256'>;

/** 预览不访问家庭教材、配音配置和安装目录。外部文件的签名地址和下载错误只留在本机服务。 */
export async function previewMemberTextbook(choice: TextbookChoice) {
  const session = await memberSession(PACKAGE_VERSION);
  const raw = await session.textbookPreview(choice.sha256).catch(e => {
    if (e instanceof MemberRequestError) {
      if (e.status === 401) throw new MemberRequestError(401, 'unauthorized', '请重新登录后试听。');
      if (e.status === 403 && e.reason === 'membership_expired') throw new MemberRequestError(403, 'membership_expired', '会员已到期。');
      if (e.status === 403) throw new MemberRequestError(403, 'preview_denied', '当前会员不能试听这册课本。');
      if (e.status === 404) throw new MemberRequestError(404, 'preview_missing', '这册课本暂时没有可用的样课。');
    }
    throw new MemberRequestError(502, 'preview_unavailable', '暂时无法取得样课，请稍后重试。');
  });
  const parsed = MemberTextbookPreviewSchema.safeParse(raw);
  if (!parsed.success) throw new MemberRequestError(502, 'preview_invalid', '样课的分段或配音信息有误。');
  const { audio, ...preview } = parsed.data;
  if (preview.source !== choice.source || preview.sha256 !== choice.sha256)
    throw new MemberRequestError(409, 'textbook_changed', '样课与所选课本不匹配，请刷新课本目录。');
  const bytes = await download(audio).catch(() => {
    throw new MemberRequestError(502, 'preview_audio', '试听音频下载或校验失败，请稍后重试。');
  });
  return { ...preview, audio: { base64: bytes.toString('base64'), bytes: audio.bytes, sha256: audio.sha256 } };
}

// 同一册查看差异和确认更新间，仅暂存一份已验过的字节。再用前仍须重新核对权益、目录及清单。
const candidates = new WeakMap<Workspace, { sha256: string; data: Promise<Buffer>; timer: NodeJS.Timeout }>();
function candidate(ws: Workspace, release: { url: string; bytes: number; sha256: string }) {
  const cached = candidates.get(ws);
  if (cached?.sha256 === release.sha256) return cached.data;
  clearTimeout(cached?.timer);
  const data = download(release);
  const clear = () => { if (candidates.get(ws)?.data === data) candidates.delete(ws); };
  const timer = setTimeout(clear, 5 * 60_000).unref();
  candidates.set(ws, { sha256: release.sha256, data, timer });
  data.catch(() => { clearTimeout(timer); clear(); });
  return data;
}

/** 始终由家长选择整册基础分块，不能让讲稿优先的旧获取流程改变这次选择。 */
async function memberBookPack(ws: Workspace, choice: TextbookChoice, expected: 'ready' | 'update') {
  const session = await memberSession(PACKAGE_VERSION);
  const book = (await session.textbooks()).find(b => b.source === choice.source && b.sha256 === choice.sha256);
  const changed = () => new MemberRequestError(409, 'textbook_changed', '课本目录已变化，请刷新后重新选择。');
  if (!book) throw changed();
  const [row] = await matchTextbooks(ws, [book]);
  if (row.state !== expected) throw new MemberRequestError(409, 'textbook_' + row.state, '请刷新课本目录，核对本机原件和已有分块。');
  const release = ZoneReleaseSchema.parse(await session.zoneRelease(zoneCatalogPath(book.source, book.extractor)).catch(e => {
    if (e instanceof MemberRequestError && e.status === 404) throw changed();
    throw e;
  }));
  if (release.source !== book.source || release.extractor !== book.extractor || release.revision !== book.revision ||
    release.bytes !== book.bytes || release.sha256 !== book.sha256) throw changed();
  const bytes = await (expected === 'update' ? candidate(ws, release) : download(release));
  return { data: bytes.toString('utf8'), book };
}

export async function installMemberTextbook(ws: Workspace, choice: TextbookChoice, workspace = () => ws) {
  const { data, book } = await memberBookPack(ws, choice, 'ready');
  const { file, revision, pages } = await installBasicZonePack(ws, data, book);
  return withBookAudio(workspace, book.source, { file, revision, pages });
}

export async function compareMemberTextbook(ws: Workspace, choice: TextbookChoice) {
  const { data, book } = await memberBookPack(ws, choice, 'update');
  return compareBasicZonePack(ws, data, book);
}

export async function updateMemberTextbook(ws: Workspace, choice: TextbookChoice & { token: string; take: number[] }, workspace = () => ws) {
  const { data, book } = await memberBookPack(ws, choice, 'update');
  const { file, revision, pages, kept, rollback } = await updateBasicZonePack(ws, data, book, choice.token, choice.take);
  return withBookAudio(workspace, book.source, { file, revision, pages, kept, rollback });
}

// 只有家长确认的会员安装才附带配音。预览、比较和社区分块都不触发会员下载。
async function withBookAudio<T extends { file: string }>(workspace: () => Workspace, source: string | undefined, result: T) {
  const ws = workspace();
  const selected = source && bookSelection(ws, result.file, source, workspace);
  const gradeAudio = source && selected && await syncBookAudio(ws, source, selected.current, selected.proceed);
  return { ...result, ...(gradeAudio ? { gradeAudio } : {}) };
}

export async function fetchZonePack(ws: Workspace, file: string, source: 'community' | 'member', workspace = () => ws) {
  const pdf = await bookFile(ws.paths.textbooks, file);
  if (!pdf) throw new Error('请先把这份 PDF 放进教材目录');
  const { sha256 } = await pdfIdentity(pdf);
  const key = zoneCatalogPath(sha256, BOOK_INDEX_VERSION);
  let manifest: unknown, base: URL | undefined, locked: MemberRequestError | undefined;
  if (source === 'member') {
    const session = await memberSession(PACKAGE_VERSION);
    const selected = bookSelection(ws, file, sha256, workspace);
    const enabled = await selected.current();
    const found = enabled && await session.guideRelease(key).catch(e => {
      if (e instanceof MemberRequestError && e.status === 404 && e.reason === 'guide_missing') return null;
      // 有讲稿但这家没开通这一册，仍可以装基础分块
      if (e instanceof MemberRequestError && e.status === 403 && e.reason === 'book_not_owned') { locked = e; return null; }
      throw e;
    });
    if (found) {
      const release = GuideReleaseSchema.parse(found);
      if (release.source !== sha256 || release.extractor !== BOOK_INDEX_VERSION || !memberCompatible(PACKAGE_VERSION, release.minCotutor))
        throw new Error('讲稿与选定的原件或播放器版本不符');
      if (!await selected.current()) throw new Error('课本已更换或撤下，请重新选择。');
      const active = await activeZoneDir(installedZonesDir(ws.root, sha256));
      const installed = await downloadGuideUnits(ws, release, { active, ...selected }, session.guideFiles);
      return withBookAudio(workspace, sha256, installed);
    }
    manifest = await session.zoneRelease(key).catch(e => {
      throw locked && e instanceof MemberRequestError && e.status === 404 ? locked : e;
    });
  } else {
    const catalog = process.env.COTUTOR_ZONES_URL;
    if (!catalog) throw new Error('还没有配置社区分块目录');
    base = new URL(key, memberHttpUrl(catalog.replace(/\/?$/, '/')));
    const res = await fetch(base, { redirect: 'error', signal: AbortSignal.timeout(30_000) });
    if (!res.ok) throw new Error(res.status === 404 ? '这份原件还没有分块包' : '社区分块目录暂时无法读取');
    manifest = await res.json();
  }
  const release = ZoneReleaseSchema.parse(manifest);
  if (release.source !== sha256 || release.extractor !== BOOK_INDEX_VERSION) throw new Error('下载清单与选定的原件或提取版本不符');
  const data = await download(release, base);
  const installed = await installZonePack(ws, data.toString('utf8'), release);
  return withBookAudio(workspace, source === 'member' && !locked ? sha256 : undefined, { ...installed, ...(locked ? { guide: 'locked' as const } : {}) });
}

const digest = (data: Buffer) => createHash('sha256').update(data).digest('hex');

// 只用生效记录指向的原包。家庭改过的活动页和孩子端的逐题对象都不是发布底稿。
async function previousGuideUnit(root: string, source: string, unit: string) {
  const meta = await readZoneBook(installedZonesDir(root, source));
  if (meta?.pack?.sha256 !== source) return;
  if (!meta.pack.commit) return originalPack(root, meta).then(r => r.pack).catch(() => undefined);
  const ref = meta.pack.units?.find(item => item.id === unit);
  if (!ref) return;
  const file = join(guideObjectsDir(root, source), ref.sha256 + '.zones.json');
  const bytes = await readFile(file).catch(() => null);
  if (bytes && digest(bytes) === ref.sha256) return parseZonePack(bytes.toString('utf8'));
}

/** 会员目录核对原件和播放器后，依次复用完整单元、未改题稿、逐句录音。最后统一切代。 */
async function downloadUnits(ws: Workspace, release: GuideRelease, receive = guideFiles(release)) {
  const sha256 = release.source;
  const dir = guideObjectsDir(ws.root, sha256);
  await mkdir(dir, { recursive: true });
  const packs = [];
  for (const unit of release.units) {
    const file = join(dir, unit.sha256 + '.zones.json');
    const cached = await readFile(file).catch(() => null);
    const hit = cached && cached.length === unit.bytes && digest(cached) === unit.sha256;
    let bytes = hit ? cached : undefined;
    if (!bytes && unit.parts) {
      const previous = await previousGuideUnit(ws.root, sha256, unit.id);
      if (previous?.content.layout === 'math' && !previous.audio) {
        bytes = await rebuildGuideUnit(previous, unit.parts, receive);
        if (bytes && (bytes.length !== unit.bytes || digest(bytes) !== unit.sha256))
          throw new Error('逐题还原的单元与发布清单不符');
      }
    }
    bytes ??= await receive(unit);
    const pack = parseZonePack(bytes.toString('utf8'));
    if (pack.audio) throw new Error('会员讲稿单元须单独交付录音');
    if (unit.parts) {
      if (!bytes.equals(Buffer.from(JSON.stringify(pack)))) throw new Error('逐题单元须使用规范的字段顺序和编码');
      checkGuideParts(pack, unit.parts);
    }
    if (!hit) {
      const tmp = file + '.' + randomUUID() + '.tmp';
      try { await writeFile(tmp, bytes); await rename(tmp, file); }
      finally { await rm(tmp, { force: true }); }
    }
    packs.push(pack);
  }
  return combineGuideUnits(packs, sha256, release.extractor, release.revision);
}

export async function downloadGuideUnits(ws: Workspace, release: GuideRelease, guard?: GuideUpdateGuard,
  sign?: Parameters<typeof guideFiles>[1]) {
  return withGuideObjects(ws.root, release.source, async () => {
    if (await isGuideBlocked(installedZonesDir(ws.root, release.source), release.revision, 'book')) throw new Error('这版讲稿已停用。');
    verifyGuidePrograms(release);
    const receive = guideFiles(release, sign, guard?.proceed);
    const combined = await downloadUnits(ws, release, receive);
    checkGuideRelease(combined, release.minCotutor);
    return installZonePack(ws, JSON.stringify(combined), undefined, release, receive, guard);
  });
}

// 未发版的逐题播放器只在验收入口声明此能力。正常会员目录和整册下载仍用 PACKAGE_VERSION。
export const page76Version = '0.6.7';

/** 只从会员会话取得签名清单。默认取最新，验收时可在空白家庭指定起始修订。 */
export async function requestPage76Trial(ws: Workspace, file: string, revision?: number) {
  const pdf = await bookFile(ws.paths.textbooks, file);
  if (!pdf || (await pdfIdentity(pdf)).sha256 !== SQUARES_SOURCE)
    throw new Error('请先匹配第 76 页试点使用的人教数学二上原件');
  if (revision !== undefined && (!Number.isSafeInteger(revision) || revision < 1))
    throw new Error('第 76 页试点修订号不符');
  if (!(await enabledBookFiles(ws)).has(file)) throw new Error('请先把这册课本设为在学或摆到孩子首页。');
  const session = await memberSession(page76Version);
  const key = zoneCatalogPath(SQUARES_SOURCE, BOOK_INDEX_VERSION);
  const result = GuideReleaseSchema.safeParse(await session.pageGuideRelease(key, revision));
  if (!result.success || revision !== undefined && result.data.revision !== revision)
    throw new Error('第 76 页试点清单或修订号不符');
  return result.data;
}

/** 仅供二上第 76 页会员试点，独立授权。与整册共用下载、原包还原和逐句录音校验。 */
export async function downloadPage76Trial(ws: Workspace, release: GuideRelease, guard?: GuideUpdateGuard) {
  const [unit] = release.units;
  if (release.delivery || release.title !== '数学二上第76页试点' || release.source !== SQUARES_SOURCE || release.extractor !== BOOK_INDEX_VERSION ||
      release.minCotutor !== page76Version || release.units.length !== 1 || unit.id !== 'math-2a-p76' ||
      unit.title !== '第76页三图' || unit.parts?.revision !== release.revision || unit.parts.questions.length !== 5 ||
      unit.parts.questions.some(q => q.page !== 81 || !/^76-1\.[1-5]$/.test(q.zone)) || !release.audio)
    throw new Error('第 76 页试点清单与原件或播放器不符');
  return withGuideObjects(ws.root, release.source, async () => {
    if (await isGuideBlocked(installedZonesDir(ws.root, release.source), release.revision, 'page')) throw new Error('这版讲稿已停用。');
    const receive = guideFiles(release, undefined, guard?.proceed);
    const pack = await downloadUnits(ws, release, receive);
    return installPage76Trial(ws, pack, release, receive, guard);
  });
}
