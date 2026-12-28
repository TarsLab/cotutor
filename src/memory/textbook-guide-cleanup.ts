/**
 * 会员讲稿空闲清理。只沿当前代可核验的更新记录向前找，不按目录时间猜测孤儿。
 * 有效代、前两代、这次服务打开过的代和换下未满 30 天的代都留着。录音按册共享，
 * 必须先收集所有保留代的引用，才能删除旧代独占的对象。回退转盘与基础分块另有自己的记录。
 */
import { lstat, readFile, readdir, rmdir, unlink } from 'node:fs/promises';
import { basename, dirname, join } from 'node:path';
import { z } from 'zod';
import { walkZones, zoneFile, ZoneFileSchema, type Workspace, type ZonePage } from '../schema/index.ts';
import { MATH_2B_SOURCE, SQUARES_SOURCE } from '../schema/book-squares.ts';
import { activeZoneDir, guideObjectsDir, installedZonesDir, retireGuideGeneration, withGuideObjects, withZoneWrite } from './textbook-disk.ts';
import { guideGenerationComplete, GuideRestoreSchema, guideRestoreFile as receipt, isGuideBlocked } from './textbook-guide-safety.ts';
import { generationHash, hash } from './textbook-update.ts';
import { resourceFiles } from './textbook-guide-resources.ts';
import { toolFiles } from './textbook-guide-tools.ts';
import { guideProgramReceipt, installedGuidePrograms } from './textbook-guide-programs.ts';
import { readZoneBook } from './textbook-zones.ts';

const grace = 30 * 24 * 60 * 60_000;
const digest = z.string().regex(/^[a-f0-9]{64}$/);
const questionMap = z.record(z.string(), digest);

async function generation(dir: string, source: string) {
  const files = await readdir(dir, { withFileTypes: true });
  if (files.some(f => !f.isFile() || f.name === '.current')) return;
  const meta = await readZoneBook(dir), pack = meta?.pack;
  if (!meta || pack?.sha256 !== source || !pack.digest) return;
  const expected = new Set(['book.json', '.index.json', '.questions.json', ...Object.keys(meta.pages).map(zoneFile)]);
  const update = files.some(f => f.name === receipt);
  if (update) expected.add(receipt);
  if (pack.programs) expected.add(guideProgramReceipt);
  if (files.length !== expected.size || files.some(f => !expected.has(f.name))) return;

  const objects = new Set<string>();
  if (pack.programs) {
    const release = await installedGuidePrograms(dir);
    if (!release) return;
    for (const name of resourceFiles(release.resources ?? []).keys()) objects.add(join('resources', name));
    if (release.tools) for (const name of toolFiles(release.tools).keys()) objects.add(join('tools', name));
    for (const p of release.programs ?? []) {
      objects.add(join('scripts', p.sha256 + '.js'));
      for (const clip of p.clips) objects.add(join('audio', clip.sha256 + '.mp3'));
    }
  }
  for (const unit of pack.units ?? []) objects.add(unit.sha256 + '.zones.json');
  if (!pack.commit) objects.add(pack.digest + '.zones.json');
  const questions = questionMap.parse(JSON.parse(await readFile(join(dir, '.questions.json'), 'utf8')));
  const missing = new Set(Object.keys(questions));
  for (const [name, page] of Object.entries(meta.pages)) {
    const raw = await readFile(join(dir, zoneFile(name)), 'utf8');
    if (page.by !== 'pack' || page.digest !== hash(raw)) return;
    // 题稿对象按原稿字段顺序生成，校验后仍沿用页文件里的顺序计算摘要。
    const sheet: ZonePage = JSON.parse(raw);
    if (!ZoneFileSchema.safeParse(sheet).success || sheet.name !== name || sheet.page !== page.pdf) return;
    walkZones(sheet.zones, q => {
      if (!q.explanation) return;
      const key = JSON.stringify([sheet.page, q.id]);
      if (questions[key] !== hash(JSON.stringify(q.explanation))) throw new Error('题稿索引与页稿不一致');
      missing.delete(key);
      objects.add(join('questions', questions[key] + '.json'));
      for (const clip of q.explanation.audio?.clips ?? []) objects.add(join('audio', digest.parse(clip.sha256) + '.mp3'));
    });
  }
  if (missing.size) return;
  const proof = update ? GuideRestoreSchema.parse(JSON.parse(await readFile(join(dir, receipt), 'utf8'))) : undefined;
  const stamp = await generationHash(dir);
  if (proof) {
    if (proof.kind === 'program' || !pack.commit || !pack.units?.length || proof.source !== source ||
        proof.revision !== pack.revision || proof.applied !== stamp) return;
    const page = pack.units.some(u => u.id === 'math-2a-p76');
    if (page !== (proof.kind === 'page') || page && (source !== SQUARES_SOURCE || pack.units.length !== 1 ||
        Object.keys(meta.pages).length !== 1 || meta.pages['76']?.pdf !== 81)) return;
  }
  return { dir, objects, files, proof, stamp, revision: pack.revision };
}

type Generation = NonNullable<Awaited<ReturnType<typeof generation>>>;

// 未安装过的缓存、手工放进来的文件和中断时留下的暂存文件都不在删除范围内。
async function sweep(root: string, objects: string, source: string, now: number) {
  const packages = join(root, '.packages'), dirs = await readdir(packages, { withFileTypes: true });
  if (dirs.length <= 3 || dirs.some(d => !d.isDirectory() || !z.uuid().safeParse(d.name).success)) return;
  const active = await activeZoneDir(root);
  const history = new Map<string, Generation>();
  for (const d of dirs) {
    const entry = await generation(join(packages, d.name), source).catch(() => undefined);
    if (!entry) return;
    history.set(d.name, entry);
  }

  const expired: Generation[] = [], backups: Generation[] = [];
  let head = history.get(basename(active)), depth = 0;
  while (head?.proof) {
    const prior = history.get(head.proof.previous);
    if (!prior) break; // 上次清理过的更老一代
    if (prior.stamp !== head.proof.original || prior.revision >= head.revision) return;
    if (!prior.proof) break;
    if (prior.proof.kind !== head.proof.kind) return;
    if (++depth <= 2) backups.push(prior);
    else if ((await lstat(join(head.dir, receipt))).mtimeMs < now - grace) expired.push(prior);
    else expired.length = 0;
    head = prior;
  }
  if (!expired.length) return;
  // 连续两代都有问题时，第三代可能是仅剩的可用版本。
  let safe = false;
  for (const prior of backups) {
    if (prior.proof && !await isGuideBlocked(root, prior.revision, prior.proof.kind) &&
        await guideGenerationComplete(objects, prior.dir)) {
      safe = true;
      break;
    }
  }
  if (!safe || await activeZoneDir(root) !== active) return;
  const keep = new Set<string>(), remove = new Set<string>();
  // 从最久远的一代起，遇到在读代即止。保留通往它的记录，服务重启后才有机会再清理。
  for (const item of expired.reverse()) {
    if (!retireGuideGeneration(item.dir)) break;
    // 已核对过的旧代只逐文件删，目录中新出现的未知文件绝不递归移除。
    for (const f of item.files) await unlink(join(item.dir, f.name));
    await rmdir(item.dir);
    history.delete(basename(item.dir));
    for (const ref of item.objects) remove.add(ref);
  }
  for (const item of history.values()) for (const ref of item.objects) keep.add(ref);
  for (const ref of remove) {
    if (keep.has(ref)) continue;
    const file = join(objects, ref);
    if (!(await lstat(dirname(file)).catch(() => null))?.isDirectory()) continue;
    const st = await lstat(file).catch(() => null);
    if (st?.isFile() && st.mtimeMs < now - grace && hash(await readFile(file)) === basename(ref).slice(0, 64))
      await unlink(file);
  }
}

/** 工作区和安装目录必须都在本机。只在对象锁、册锁都就绪后判断引用关系，异常由调用方留待下轮。 */
export async function cleanupGuideHistory(ws: Workspace, source: string, now = Date.now()) {
  if (ws.sandbox || source === MATH_2B_SOURCE || !digest.safeParse(source).success) return;
  const root = installedZonesDir(ws.root, source), objects = guideObjectsDir(ws.root, source);
  const locks = join(dirname(root), '.locks');
  for (const dir of [ws.root, dirname(root), root, join(root, '.packages'), dirname(objects), objects]) {
    if (!(await lstat(dir).catch(() => null))?.isDirectory()) return;
  }
  if (!(await lstat(join(root, '.current')).catch(() => null))?.isFile()) return;
  for (const file of [locks, join(locks, source + '.sqlite'), join(locks, source + '.guides.sqlite')]) {
    const st = await lstat(file).catch((e: NodeJS.ErrnoException) => { if (e.code !== 'ENOENT') throw e; });
    if (st && (file === locks ? !st.isDirectory() : !st.isFile())) return;
  }
  await withGuideObjects(ws.root, source, () => withZoneWrite(root, () => sweep(root, objects, source, now)));
}
