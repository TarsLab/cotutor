/**
 * 整册里的互动题和普通题共用同一底页、逐题稿与录音库。单元不夹带脚本或 MP3。
 * 制作、发布、安装时把引用还原成完整程序核对。家庭只在点题时组装当前安装代的一道题。
 */
import { createHash, randomUUID } from 'node:crypto';
import { lstat, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { BookProgramSchema } from '../schema/book-program.ts';
import { verifyGuidePrograms } from '../schema/guide-programs.ts';
import { GuideReleaseSchema, type GuideProgram, type GuideRelease, type PackedZone, type Zone, type ZonePack, type ZonePage } from '../schema/index.ts';
import { LocalGuideSchema, type GuideContents, type LocalGuide } from '../schema/textbook-guides.ts';
import { walkZones, zoneFile } from '../schema/zones.ts';
import { checkGuideMp3 } from '../shared/guide-mp3.ts';
import { compileActivity } from './textbook-activity-index.ts';
import { guideQuestionBytes, matchesGuideQuestion } from './textbook-guide-parts.ts';
import { jsonDigest, parseZonePack } from './textbook-pack.ts';
import { cacheFiles, object } from './textbook-guide-files.ts';
import { prepareGuideResources, loadResourceFiles } from './textbook-guide-resources.ts';
import { checkToolFiles, loadTeachingTool, loadSheetJudges, prepareGuideTools, toolIds, type ToolRequest } from './textbook-guide-tools.ts';
import { readZoneBook } from './textbook-zones.ts';
import type { ReceiveGuideClip } from './textbook-guide-audio.ts';

const digest = (data: Buffer | string) => createHash('sha256').update(data).digest('hex');
type Read = (hash: string, kind: 'script' | 'audio') => Buffer;

function visit(zones: readonly PackedZone[], apply: (q: PackedZone) => void) {
  for (const q of zones) {
    apply(q);
    if (q.children) visit(q.children, apply);
  }
}

function assemble(p: GuideProgram, read: Read) {
  const raw = read(p.sha256, 'script');
  const source = raw.toString('utf8');
  if (raw.length !== p.bytes || digest(raw) !== p.sha256 || digest(source) !== p.sha256 || source.trim() !== source)
    throw new Error(p.zone + '：脚本内容与清单不符');
  const clips = p.clips.map(c => {
    const data = read(c.sha256, 'audio');
    if (data.length !== c.bytes || digest(data) !== c.sha256 || !checkGuideMp3(data, c.durationMs))
      throw new Error(p.zone + '：随题录音与清单不符');
    return { id: c.id, text: c.text, mp3: data.toString('base64') };
  });
  return BookProgramSchema.parse({ v: 1, id: p.sha256.slice(0, 16), label: p.label, bundle: { source, clips } });
}

function rejectInline(q: PackedZone) {
  const activity = q.teacher?.activity;
  if (activity?.layout === 'explore' && activity.parts.some(part => part.work?.program))
    throw new Error(q.id + '：会员单元不能夹带互动程序');
}

function target(source: string, sheet: ZonePack['content']['pages'][number], q: PackedZone, p: GuideProgram) {
  const work = workOf(q);
  if (sheet.fallback || sheet.page !== p.page || !q.explanation || q.explanation.audio || !work ||
      digest(guideQuestionBytes(source, sheet, q)) !== p.questionSha256)
    throw new Error(q.id + '：互动程序未对应本版独立探究题');
  return work;
}

export function attachGuidePrograms(pack: ZonePack, programs: GuideProgram[], read: Read): ZonePack {
  const byZone = new Map(programs.map(p => [p.zone, p]));
  if (pack.audio || pack.content.layout !== 'math' || !programs.length || programs.length !== byZone.size)
    throw new Error('互动清单须对应同册互不重复的数学题');
  const content = structuredClone(pack.content);
  for (const sheet of content.pages) visit(sheet.zones, q => {
    rejectInline(q);
    const p = byZone.get(q.id);
    if (!p) return;
    target(content.source.sha256, sheet, q, p).program = assemble(p, read);
    compileActivity(sheet.page, q, sheet.printed, content.source.sha256);
    byZone.delete(q.id);
  });
  if (byZone.size) throw new Error('互动清单中有未交付的题区');
  return { v: 4, content, sha256: jsonDigest(content) };
}

export const guideProgramReceipt = '.guide-programs.json';

async function loadProgram(objects: string, p: GuideProgram) {
  const data = new Map<string, Buffer>();
  for (const [folder, ext, refs] of [['scripts', '.js', [p]], ['audio', '.mp3', p.clips]] as const) {
    const dir = join(objects, folder);
    if (!(await lstat(dir)).isDirectory()) throw new Error('互动资源目录无效');
    for (const ref of refs) {
      const raw = await object(join(dir, ref.sha256 + ext), ref);
      if (!raw) throw new Error('本机互动资源缺失或被改动');
      data.set(ref.sha256, raw);
    }
  }
  return assemble(p, id => data.get(id)!);
}

function workOf(q: PackedZone) {
  const a = q.teacher?.activity;
  if (a?.layout === 'explore' && a.parts.length === 1) return a.parts[0].work;
}

/** 整册只收独立资源。每次校验一道题，用完整录音检查跟学动作，页文件只记公开入口。 */
export async function prepareGuidePrograms(objects: string, pack: ZonePack, pages: ZonePage[],
  release: GuideRelease, receive?: ReceiveGuideClip) {
  verifyGuidePrograms(release);
  const content = pack.content;
  const targets = new Map<string, { page: number; q: Zone }>();
  for (const page of pages) walkZones(page.zones, q => {
    rejectInline(q);
    if (q.teacher?.activity?.layout === 'explore') targets.set(q.id, { page: page.page, q });
  });
  if (!release.tools && toolIds(pack).length) throw Error('缺少随书教具的签名清单');
  if (!release.programs && !release.resources && !release.tools) return;
  if (!receive || release.delivery !== 'batch' || release.programs && content.layout !== 'math' || release.source !== content.source.sha256 ||
      release.revision !== content.revision || release.extractor !== content.extractor)
    throw new Error('互动清单与原件或修订不符');
  if (release.resources) await prepareGuideResources(objects, release, receive);
  if (release.tools) await prepareGuideTools(objects, pack, release, receive);
  if (release.programs) await cacheFiles(join(objects, 'scripts'),
    new Map(release.programs.map(({ sha256, bytes }) => [sha256 + '.js', { sha256, bytes }])), receive);
  for (const p of release.programs ?? []) {
    const sheet = content.pages.find(s => s.page === p.page);
    const slot = targets.get(p.zone);
    if (!sheet || !slot || slot.page !== p.page) throw new Error(p.zone + '：题稿与程序不匹配');
    const { q } = slot;
    // 解码后的页与签名原稿共用备课对象。只往本机页写入口，原稿仍须能还原出原摘要。
    q.teacher = structuredClone(q.teacher);
    const work = target(release.source, sheet, q, p);
    const program = await loadProgram(objects, p);
    work.program = program;
    compileActivity(p.page, q, sheet.printed, release.source);
    delete program.bundle;
  }
  // 离线核验只需要按摘要分发的清单，绝不能把临时授权地址写入安装代。
  return JSON.stringify(GuideReleaseSchema.parse(release));
}

/** 本机同步没有签名可验。单元、动景和教具仍按清单摘要逐件核对，并从原单元重建每处绑定。 */
export async function prepareLocalGuide(objects: string, pack: ZonePack, local: LocalGuide, receive: ReceiveGuideClip) {
  if (local.source !== pack.content.source.sha256 || local.revision !== pack.content.revision || local.extractor !== pack.content.extractor)
    throw new Error('本机清单与这册讲稿不符');
  if (!local.tools && toolIds(pack).length) throw new Error('本机清单缺少随书教具');
  await cacheFiles(objects, new Map(local.units.map(({ sha256, bytes }) => [sha256 + '.zones.json', { sha256, bytes }])), receive);
  if (local.resources) await prepareGuideResources(objects, local, receive);
  if (local.tools) await prepareGuideTools(objects, pack, local, receive);
  return localReceipt(local);
}

/** 制稿仓按同一份字节计算摘要，用来判断家里装的是不是这一版。 */
export const localReceipt = (local: LocalGuide) => JSON.stringify(LocalGuideSchema.parse(local));

// 只能在册锁内修复，调用处已确认安装代没有变化，签名清单也与该代登记的摘要相同。
export async function repairProgramReceipt(dir: string, receipt: string, expected: string) {
  if (digest(receipt) !== expected) throw new Error('同一修订的互动清单不一致');
  const file = join(dir, guideProgramReceipt);
  if (await object(file, { bytes: Buffer.byteLength(receipt), sha256: expected })) return;
  const tmp = join(dir, randomUUID() + '.tmp');
  try { await writeFile(tmp, receipt, { flag: 'wx' }); await rename(tmp, file); }
  finally { await rm(tmp, { force: true }); }
}

export async function installedGuidePrograms(dir: string) {
  return receiptOf(dir, await readZoneBook(dir));
}

// 工作台手校或删除页面后，册的发布记录仍然存在。只让原装且逐字未变的页继续用这一代的画面。
export async function installedResourceRefs(dir: string, pages: number[]) {
  const book = await readZoneBook(dir);
  const release = await receiptOf(dir, book);
  if (!book || !release?.resources) return;
  const original = await originalPages(dir, book, new Set(pages));
  const resources = release.resources.filter(r => r.targets.some(t => original.has(t.page)));
  return { source: release.source, revision: release.revision, resources };
}

async function originalPages(dir: string, book: NonNullable<Awaited<ReturnType<typeof readZoneBook>>>, selected: Set<number>) {
  const original = new Set<number>();
  for (const [name, page] of Object.entries(book.pages)) {
    if (!selected.has(page.pdf) || page.by !== 'pack' || !page.digest) continue;
    const path = join(dir, zoneFile(name));
    if ((await lstat(path)).isFile() && digest(await readFile(path)) === page.digest) original.add(page.pdf);
  }
  return original;
}

export async function readTeachingTool(objects: string, dir: string, source: string, request: ToolRequest) {
  const book = await readZoneBook(dir);
  const release = await receiptOf(dir, book);
  if (!book || !release?.tools || release.source !== source ||
      !(await originalPages(dir, book, new Set([request.page]))).has(request.page)) return;
  return loadTeachingTool(objects, release, request);
}

/** 一次交卷只复核一次签名与原页，逐问取本次实际提交的判据。 */
export async function readSheetJudges(objects: string, dir: string, source: string, page: number, zone: Zone, starts: number[]) {
  const book = await readZoneBook(dir);
  const release = await receiptOf(dir, book);
  if (!book || !release?.tools || release.source !== source ||
      !(await originalPages(dir, book, new Set([page]))).has(page)) throw Error('随书判据未绑定到本版原页');
  return loadSheetJudges(objects, release, page, zone, starts);
}

// 有发布提交的安装代必须验签。本机同步的代没有提交，只认与登记摘要一致的本机清单，两种清单不能互相顶替。
async function receiptOf(dir: string, book: Awaited<ReturnType<typeof readZoneBook>>): Promise<GuideContents | undefined> {
  const meta = book?.pack;
  if (!meta?.programs) return;
  const path = join(dir, guideProgramReceipt);
  if (!(await lstat(path)).isFile()) throw new Error('本机互动清单无效');
  const raw = await readFile(path);
  if (digest(raw) !== meta.programs) throw new Error('本机互动清单已改变');
  const data = JSON.parse(raw.toString('utf8'));
  if (!meta.commit) {
    const local = LocalGuideSchema.parse(data);
    if (local.source !== meta.sha256 || local.revision !== meta.revision) throw new Error('本机清单与安装代不符');
    return local;
  }
  const r = GuideReleaseSchema.parse(data);
  if ((!r.programs && !r.resources && !r.tools) || r.source !== meta.sha256 || r.commit !== meta.commit || r.revision !== meta.revision)
    throw new Error('本机互动清单与安装代不符');
  verifyGuidePrograms(r);
  return r;
}

/** 点题前重新核验该代清单、原单元及公开内容。只返回所选题，不能通过 URL 指定对象。 */
export async function readGuideProgram(objects: string, active: string, source: string, page: number, zone: Zone) {
  const release = await installedGuidePrograms(active);
  if (!release || release.source !== source) return;
  const p = release.programs?.find(p => p.page === page && p.zone === zone.id);
  if (!p) return;
  const unit = release.units.find(u => u.id === p.unit)!;
  const raw = await object(join(objects, unit.sha256 + '.zones.json'), unit);
  if (!raw) throw new Error('互动题原单元缺失或被改动');
  const sheet = parseZonePack(raw.toString('utf8')).content.pages.find(s => s.page === page);
  let original: PackedZone | undefined;
  if (sheet) visit(sheet.zones, q => { if (q.id === zone.id) original = q; });
  if (!sheet || !original || !matchesGuideQuestion(source, sheet, original, zone, p)) return;
  const program = await loadProgram(objects, p);
  return { program, revision: release.revision };
}

export async function guideProgramsComplete(objects: string, dir: string, clips?: Set<string>) {
  try {
    const release = await installedGuidePrograms(dir);
    if (!release) return true;
    const units = new Set([...(release.programs ?? []).map(p => p.unit), ...(release.tools?.indexes ?? []).map(i => i.unit),
      ...(release.resources ?? []).flatMap(r => r.targets.map(t => t.unit))]);
    for (const u of release.units) if (units.has(u.id) && !await object(join(objects, u.sha256 + '.zones.json'), u)) return false;
    for (const p of release.programs ?? []) {
      await loadProgram(objects, p);
      for (const clip of p.clips) clips?.add(clip.sha256);
    }
    if (release.resources) await loadResourceFiles(objects, release.resources);
    if (release.tools) await checkToolFiles(objects, release.tools);
    return true;
  } catch { return false; }
}
