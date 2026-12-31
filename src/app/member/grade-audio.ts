/**
 * 课本整理、会员获取、refresh 和家长端共用的已审配音安装。先在本机匹配年级依赖和老师音色，
 * 只向登录的服务发两个摘要和年级。用清单原始字节作版本目录，保留家庭原有安装记录和录音。
 */
import { mkdir, mkdtemp, rename, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { cardVoice, gradeAudioClipFits, GradeAudioReleaseSchema, type GradeAudioManifest, type GradeAudioDependency, type GradeAudioRelease, type Workspace } from '../../schema/index.ts';
import { GRADE_AUDIO_DIR } from '../../schema/workspace.ts';
import { bookSelection, enabledBooks } from '../textbook-shelf.ts';
import { bookFile, pdfIdentity } from '../../memory/textbook-pdf.ts';
import { audioDigest, audioManifest, audioNeedsRepair, audioRepaired, readAudioPack, verifiedClip } from '../grade-audio.ts';
import { gradeAudioCatalog } from '../cli/grade-audio.ts';
import { workspaceGradePack } from '../cli/grades.ts';
import { readManifest, writeManifest, type GradeAudioRecord } from '../cli/shipped.ts';
import { memberCacheScope, memberRequest, MemberRequestError } from './auth.ts';
import { download } from './download.ts';
import { fileStat } from './files.ts';
import { withMemberInstallLock } from './install.ts';

async function dependencies(ws: Workspace) {
  const pack = await workspaceGradePack(ws.root);
  const voices = Object.keys(ws.config.tutors).filter(k => ws.config.tutors[k].subject === '语文' && ws.config.tutors[k].enabled && !ws.config.tutors[k].hidden)
    .map(k => cardVoice(ws.config.tutors, k));
  return { grade: pack.grade, voices, entries: (await gradeAudioCatalog(pack)).filter(d => voices.includes(d.voice)) };
}
const matches = (d: GradeAudioDependency, a: GradeAudioRecord) => d.bookSha256 === a.bookSha256 && d.voice === a.voice;

/** 无关的教材不显示按钮。即使退出登录或断网，也可查看本机记录。 */
export async function gradeAudioState(ws: Workspace, bookSha256: string) {
  const { entries, voices } = await dependencies(ws);
  const d = entries.find(e => e.bookSha256 === bookSha256);
  const installed = (await readManifest(ws.root)).gradeAudio?.filter(r => r.bookSha256 === bookSha256) ?? [];
  const old = installed.find(r => d ? matches(d, r) : voices.includes(r.voice));
  if (!d && !installed.length) return null;
  return {
    revision: old?.revision ?? 0, count: old?.count ?? 0,
    ...(!d ? { unavailable: true } : {}),
    ...(!old && installed.length ? { otherVoice: true } : {}),
    ...(old && audioNeedsRepair(ws.root, old.hash) ? { damaged: true } : {}),
  };
}

type Result = { revision: number; count: number; downloaded: number };
type Entry = GradeAudioRelease['manifest'];
class AudioSyncError extends Error {}

/** 文件下载和存储错误可能含签名地址、文件路径，只向家长报告可操作的原因。 */
async function receive(file: Entry) {
  try { return await download(file); }
  catch { throw new AudioSyncError('已审配音下载或校验失败，请重试。'); }
}

type Recording = GradeAudioManifest['items'][number];
type Batch = { file: Entry; segments: { item: Recording; size: number }[] };

/** v1 的顺序由发布端决定。v2 用已校验过的清单恢复块边界，只按清单里的摘要落盘。 */
function downloadPlan(release: GradeAudioRelease, items: Recording[]): Batch[] {
  const bad = new AudioSyncError('已审配音清单与发布记录不匹配。');
  const wanted = new Map(items.map(r => [r.sha256, r]));
  const ordered = [...wanted.values()];
  let at = 0;
  const batches: Batch[] = [];
  if (release.version === 1) {
    for (const file of release.clips) {
      const item = wanted.get(file.sha256);
      if (!item) throw bad;
      batches.push({ file, segments: [{ item, size: file.bytes }] });
    }
  } else {
    for (const file of release.clips) {
      const segments = file.sizes.map(size => {
        const item = ordered[at++];
        if (!item) throw bad;
        return { item, size };
      });
      batches.push({ file, segments });
    }
  }
  const sizes = new Map(batches.flatMap(b => b.segments.map(s => [s.item.sha256, s.size] as const)));
  if (sizes.size !== wanted.size || items.some(r => !gradeAudioClipFits(r, sizes.get(r.sha256) ?? 0))) throw bad;
  return batches;
}

async function receiveBatch({ file, segments }: Batch, previous: string | null, stage: string) {
  let data: Buffer | undefined;
  if (previous) {
    const old: Buffer[] = [];
    for (const { item, size } of segments) {
      const clip = await verifiedClip(previous, item).catch(() => null);
      if (!clip || clip.length !== size) break;
      old.push(clip);
    }
    if (old.length === segments.length) {
      data = Buffer.concat(old);
      if (audioDigest(data) !== file.sha256) throw new AudioSyncError('已审配音块的摘要不符。');
    }
  }
  const downloaded = data ? 0 : segments.length;
  data ??= await receive(file);
  let offset = 0;
  for (const { item, size } of segments) {
    const clip = data.subarray(offset, offset + size);
    if (clip.length !== size || audioDigest(clip) !== item.sha256) throw new AudioSyncError('已审配音文件校验失败。');
    await writeFile(join(stage, item.sha256 + '.mp3'), clip, { flag: 'wx' });
    offset += size;
  }
  return downloaded;
}

type Current = () => Promise<boolean>;
async function requireBook(current: Current) {
  if (!await current()) throw new AudioSyncError('请先把这册课本设为在学或摆到孩子首页。');
}

async function install(ws: Workspace, d: GradeAudioDependency, release: GradeAudioRelease, selected: Current, proceed?: () => boolean): Promise<Result> {
  const { grade, bookSha256, voice, revision, count, name, manifest } = release;
  const hash = manifest.sha256, base = join(ws.root, GRADE_AUDIO_DIR);
  const shipped = await readManifest(ws.root);
  if (grade !== (d.grade ?? shipped.teachingPack.grade) || name !== d.name || bookSha256 !== d.bookSha256 || voice !== d.voice)
    throw new AudioSyncError('配音与年级、教材或音色不符。');
  const old = shipped.gradeAudio?.find(r => matches(d, r));
  if (revision < d.minRevision || (old && old.revision > revision)) throw new AudioSyncError('会员配音版本较旧，保留本机版本。');
  if (old?.revision === revision && old.hash !== hash) throw new AudioSyncError('同一版配音的清单不同，保留本机版本。');
  await mkdir(base, { recursive: true });
  if (!(await fileStat(base))?.isDirectory()) throw new AudioSyncError('配音的安装目录无效。');
  const dest = join(base, hash), existing = await fileStat(dest);
  if (existing && !existing.isDirectory()) throw new AudioSyncError('配音版本目录无效。');
  const previous = old && join(base, old.hash);
  const reuse = previous && (await fileStat(previous))?.isDirectory() ? previous : null;
  const stage = await mkdtemp(join(base, '.stage-'));
  let downloaded = 0;
  try {
    await requireBook(selected);
    const current = existing && await readAudioPack(dest, grade).catch(() => null);
    const ready = current?.hash === hash;
    if (!ready) await writeFile(join(stage, 'manifest.json'), await receive(manifest));
    const { manifest: m, hash: actual } = ready ? current : await audioManifest(stage, grade);
    if (actual !== hash || m.bookSha256 !== bookSha256 || m.voice !== voice || m.revision !== revision || m.items.length !== count)
      throw new AudioSyncError('已审配音清单与发布记录不匹配。');
    const batches = downloadPlan(release, m.items);
    if (!ready) {
      // 短录音至多四路，长录音独占一路，避免多份大文件同时驻留。写完本批后再收下一批。
      for (let i = 0; i < batches.length;) {
        if (proceed && !proceed()) throw new AudioSyncError('家庭配置或课堂状态已改变，暂停同步配音。');
        let end = i + 1, bytes = batches[i].file.bytes;
        while (end < batches.length && end - i < 4 && bytes + batches[end].file.bytes <= 8 * 1024 * 1024) {
          bytes += batches[end++].file.bytes;
        }
        const batch = await Promise.allSettled(batches.slice(i, end).map(b => receiveBatch(b, reuse, stage)));
        for (const result of batch) {
          if (result.status === 'rejected') throw result.reason;
          downloaded += result.value;
        }
        i = end;
      }
      if ((await readAudioPack(stage, grade)).hash !== hash) throw new AudioSyncError('配音写入后校验失败。');
    }
    await requireBook(selected);
    const latest = await readManifest(ws.root);
    if (latest.teachingPack.grade !== shipped.teachingPack.grade || JSON.stringify(latest.gradeAudio) !== JSON.stringify(shipped.gradeAudio))
      throw new AudioSyncError('安装期间年级或配音发生了变化，请重试。');
    if (!ready) {
      const backup = stage + '.damaged';
      if (existing) await rename(dest, backup);
      try { await rename(stage, dest); }
      catch (e) {
        if (existing) await rename(backup, dest);
        throw e;
      }
    }
    const record = { name, hash, bookSha256, voice, revision, count, grade };
    if (!old || old.hash !== hash || old.name !== name || old.count !== count || old.revision !== revision || (old.grade ?? shipped.teachingPack.grade) !== grade) {
      const gradeAudio = [...(latest.gradeAudio ?? []).filter(r => !matches(d, r)), record];
      await writeManifest(ws.root, { ...latest, gradeAudio });
    }
    audioRepaired(ws.root, hash);
    return { revision, count, downloaded };
  } finally { await rm(stage, { recursive: true, force: true }); }
}

async function sync(ws: Workspace, grade: number, d: GradeAudioDependency, current: Current, proceed?: () => boolean): Promise<Result> {
  try {
    await requireBook(current);
    const request = await memberRequest();
    const data = await request('/v1/grade-audio/v1/' + (d.grade ?? grade) + '/' + d.bookSha256 + '/' + audioDigest(d.voice) + '.json');
    const release = GradeAudioReleaseSchema.parse(data);
    return await withMemberInstallLock(ws, () => install(ws, d, release, current, proceed));
  } catch (e) {
    if (e instanceof MemberRequestError) {
      if (e.status === 401) throw Error('请先在家长端登录会员。');
      if (e.status === 403) throw Error('当前会员不能下载这册配音，已安装的仍可使用。');
      if (e.status === 404) throw Error('会员服务暂未提供此版本的已审配音。');
    }
    if (e instanceof AudioSyncError) throw e;
    throw Error('已审配音同步失败，请检查网络、清单和本机存储后重试。');
  }
}

export async function fetchGradeAudio(ws: Workspace, file: string, workspace = () => ws) {
  const pdf = await bookFile(ws.paths.textbooks, file).catch(() => null);
  if (!pdf) throw Error('请先放好这份课本 PDF。');
  const [{ sha256 }, { grade, entries }] = await Promise.all([pdfIdentity(pdf), dependencies(ws)]).catch(() => {
    throw Error('无法核对教材原件或年级包，请检查本机文件。');
  });
  const d = entries.find(e => e.bookSha256 === sha256);
  if (!d) throw Error('当前年级、教材或语文老师音色没有匹配的已审配音。');
  const { current, proceed } = bookSelection(ws, file, sha256, workspace);
  return sync(ws, grade, d, current, proceed);
}

type Step = { name: string; ok: boolean; note: string };
/** 自动同步为附加操作。没有登录时不联网，失败不阻塞课本安装，也不替换任何已装版本。 */
export async function syncBookAudio(ws: Workspace, bookSha256: string,
  current: Current = async () => (await enabledBooks(ws)).has(bookSha256), proceed?: () => boolean): Promise<Step | undefined> {
  try {
    const { grade, entries } = await dependencies(ws);
    const d = entries.find(e => e.bookSha256 === bookSha256);
    if (!d || ws.sandbox || !await memberCacheScope() || !await current()) return;
    try {
      const r = await sync(ws, grade, d, current, proceed);
      return { name: d.name, ok: true, note: `第 ${r.revision} 版，${r.count} 处，本次下载 ${r.downloaded} 段` };
    } catch (e) { return { name: d.name, ok: false, note: (e as Error).message }; }
  } catch { return; }
}

export async function refreshGradeAudio(ws: Workspace) {
  const steps: Step[] = [];
  if (!await memberCacheScope()) return steps;
  const wanted = new Set((await dependencies(ws)).entries.map(d => d.bookSha256));
  for (const source of (await enabledBooks(ws)).keys()) {
    if (!wanted.has(source)) continue;
    const step = await syncBookAudio(ws, source);
    if (step) steps.push(step);
  }
  return steps;
}
