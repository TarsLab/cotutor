/**
 * serve 在装有本机备课资料的家庭启动时同步教案与随书讲稿。只读家长点名的本地文件，
 * 各册独立校验和切换，坏稿不影响其他册或开课。一次启动的所有更新共用一份更新前备份。
 * 册清单所在的制稿仓带有制包器时，连同动景和数学教具一起编出来。这些文件不签名，
 * 所以只有这里点名的册能带进家里，导入分块包和会员下载都不走这条路。
 */
import { execFile } from 'node:child_process';
import { access, mkdtemp, readFile, rm } from 'node:fs/promises';
import { homedir, tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { promisify } from 'node:util';
import { z } from 'zod';
import { BOOK_INDEX_VERSION, GuideBookSchema, LOCAL_TEACHING_FILE, LocalTeachingSchema, explainIssues, type Workspace } from '../../schema/index.ts';
import { LocalGuideSchema } from '../../schema/textbook-guides.ts';
import { parseZonePack } from '../../memory/textbook-pack.ts';
import { buildGuideUnit, combineGuideUnits } from '../../memory/textbook-guide-pack.ts';
import { installedLocalGuide, updateLocalGuide, type LocalResources } from '../../memory/textbook-install.ts';
import { expandPath, redactHome } from '../workspace.ts';
import { enabledBooks } from '../textbook-shelf.ts';
import { BUILD } from '../build.ts';
import { syncShippedActivities } from './activities.ts';
import { makeBackup } from './backup.ts';

const BUILDER = join('tools', 'guide-audio', 'home.mjs');
// 2027-01-02 本机实测，语文一册约 1 秒，数学一册约 3 秒。孩子开课要等同步结束，卡住就放弃这册。
const BUILD_LIMIT = 30_000;
const BuiltSchema = z.object({ status: z.enum(['built', 'same', 'plain']), missing: z.array(z.string()).default([]) });

async function builderOf(file: string) {
  for (let dir = dirname(resolve(file)); ; dir = dirname(dir)) {
    const tool = join(dir, BUILDER);
    if (await access(tool).then(() => true, () => false)) return tool;
    if (dirname(dir) === dir) return;
  }
}

/** 制稿仓在单独的进程里编稿，写出 guide.json 和按摘要命名的 files/。已装的正是这一版时什么也不写，没有动景和教具的册报 plain。 */
async function runBuilder(tool: string, book: string, out: string, media: string, known?: string) {
  const args = [tool, dirname(book), '--out', out, '--canvas', media, ...(known ? ['--known', known] : [])];
  try {
    const { stdout } = await promisify(execFile)(process.execPath, args, { timeout: BUILD_LIMIT, maxBuffer: 1024 * 1024 });
    return BuiltSchema.parse(JSON.parse(stdout));
  } catch (err) {
    const { stderr, killed } = err as { stderr?: string; killed?: boolean };
    throw new Error(killed ? '动景和教具制作超时' : '动景和教具没编出来，' + (stderr?.trim().split('\n').at(-1) || reason(err)));
  }
}

type Supply = { data: string; local?: LocalResources };
type Guide = Supply & { title?: string; missing?: string[] };

/** 制稿仓编好的整册。单元在这里重新核对、合包，不直接采用制包器给的整册结果。 */
async function builtGuide(out: string, source: string, revision: number): Promise<Supply> {
  const guide = LocalGuideSchema.parse(JSON.parse(await readFile(join(out, 'guide.json'), 'utf8')));
  if (guide.source !== source || guide.revision !== revision) throw new Error('制包结果与册清单不符');
  const receive = ({ sha256 }: { sha256: string }) => readFile(join(out, 'files', sha256));
  const packs = [];
  for (const unit of guide.units) packs.push(parseZonePack((await receive(unit)).toString('utf8')));
  return { data: JSON.stringify(combineGuideUnits(packs, source, BOOK_INDEX_VERSION, revision)), local: { guide, receive } };
}

/** 没启用的册返回 undefined，家里已是这一版返回 same。 */
async function guideData(ws: Workspace, file: string, enabled: ReadonlySet<string>, out: string): Promise<Guide | 'same' | undefined> {
  if (file.endsWith('.zones.json')) {
    const data = await readFile(file, 'utf8');
    return enabled.has(JSON.parse(data).content.source.sha256) ? { data } : undefined;
  }
  if (basename(file) !== 'book.json') throw new Error('请指定 book.json 或 *.zones.json');
  const { title, source, revision, units } = GuideBookSchema.parse(JSON.parse(await readFile(file, 'utf8')));
  if (!enabled.has(source)) return;
  const tool = await builderOf(file);
  if (tool) {
    const media = join(ws.root, '.cotutor', 'book-films', source);
    const { status, missing } = await runBuilder(tool, file, out, media, await installedLocalGuide(ws, source));
    if (status === 'same') return 'same';
    if (status === 'built') return { ...await builtGuide(out, source, revision), title, missing };
  }
  const packs = [];
  for (const unit of units) packs.push(await buildGuideUnit(join(dirname(file), 'units', unit.id)));
  return { data: JSON.stringify(combineGuideUnits(packs, source, BOOK_INDEX_VERSION, revision)) };
}

function reason(err: unknown) {
  return (err instanceof Error ? err.message : String(err)).replaceAll(homedir(), '$HOME').replace(/\s+/g, ' ').slice(0, 240);
}

export async function syncLocalTeaching(ws: Workspace) {
  const notes: string[] = [], warnings: string[] = [];
  const result = { notes, warnings };
  if (ws.sandbox) return result;
  let config;
  try {
    const raw = await readFile(join(ws.root, LOCAL_TEACHING_FILE), 'utf8');
    const parsed = LocalTeachingSchema.safeParse(JSON.parse(raw));
    if (!parsed.success) throw new Error(explainIssues(parsed.error.issues).join('，'));
    config = parsed.data;
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== 'ENOENT') warnings.push(`跳过本机备课更新，${LOCAL_TEACHING_FILE} 读取失败，${reason(err)}`);
    return result;
  }

  let saved: Promise<void> | undefined;
  const backup = () => saved ??= makeBackup({ root: ws.root, vault: ws.paths.vault }, { why: 'upgrade', version: BUILD.version })
    .then(b => { notes.push(`更新前备份 ${b.name}`); })
    .catch(err => { throw new Error(`更新前备份失败，${reason(err)}`); });

  if (config.activities) {
    try {
      const { updated, kept } = await syncShippedActivities(ws.root, backup);
      notes.push(updated.length ? `教案已更新 ${updated.join('、')}` : '教案检查完成，无需更新');
      if (kept.length) notes.push(`保留家里的教案 ${kept.join('、')}`);
    } catch (err) {
      warnings.push(`教案更新未完成，${reason(err)}`);
    }
  }
  if (!config.guides.length) return result;
  const enabled = new Set((await enabledBooks(ws)).keys());
  if (!enabled.size) return result;
  let current = 0;
  for (const source of new Set(config.guides)) {
    const file = expandPath(source, ws.root);
    const out = await mkdtemp(join(tmpdir(), 'cotutor-guide-'));
    try {
      const guide = await guideData(ws, file, enabled, out);
      if (!guide) continue;
      const installed = guide === 'same' ? null : await updateLocalGuide(ws, guide.data, backup, guide.local);
      if (guide === 'same' || !installed) {
        current++;
        continue;
      }
      const { resources, tools } = guide.local?.guide ?? {};
      const extra = [resources && `${resources.length} 篇动景`, tools && `${tools.scripts.length} 个教具`].filter(Boolean).join('、');
      notes.push(`已更新《${installed.file}》的讲稿至第 ${installed.revision} 版${extra && '，带 ' + extra}`);
      if (guide.missing?.length) warnings.push(`《${guide.title}》缺动景素材，${guide.missing.join('、')} 暂时没有动画`);
    } catch (err) {
      warnings.push(`跳过本机讲稿 ${redactHome(file)}，${reason(err)}`);
    } finally {
      await rm(out, { recursive: true, force: true });
    }
  }
  if (current) notes.push(`${current} 册讲稿与本机一致`);
  return result;
}
