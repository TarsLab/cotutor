/**
 * serve 在装有本机备课资料的家庭启动时同步教案与随书讲稿。只读家长点名的本地文件，
 * 各册独立校验和切换，坏稿不影响其他册或开课。一次启动的所有更新共用一份更新前备份。
 */
import { readFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { BOOK_INDEX_VERSION, GuideBookSchema, LOCAL_TEACHING_FILE, LocalTeachingSchema, explainIssues, type Workspace } from '../../schema/index.ts';
import { buildGuideUnit, combineGuideUnits } from '../../memory/textbook-guide-pack.ts';
import { updateLocalGuide } from '../../memory/textbook-install.ts';
import { expandPath, redactHome } from '../workspace.ts';
import { enabledBooks } from '../textbook-shelf.ts';
import { BUILD } from '../build.ts';
import { syncShippedActivities } from './activities.ts';
import { makeBackup } from './backup.ts';

async function guideData(file: string, enabled: ReadonlySet<string>) {
  if (file.endsWith('.zones.json')) {
    const data = await readFile(file, 'utf8');
    return enabled.has(JSON.parse(data).content.source.sha256) ? data : undefined;
  }
  if (basename(file) !== 'book.json') throw new Error('请指定 book.json 或 *.zones.json');
  const book = GuideBookSchema.parse(JSON.parse(await readFile(file, 'utf8')));
  if (!enabled.has(book.source)) return;
  const packs = [];
  for (const unit of book.units) packs.push(await buildGuideUnit(join(dirname(file), 'units', unit.id)));
  return JSON.stringify(combineGuideUnits(packs, book.source, BOOK_INDEX_VERSION, book.revision));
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
    try {
      const data = await guideData(file, enabled);
      if (!data) continue;
      const installed = await updateLocalGuide(ws, data, backup);
      if (installed) notes.push(`已更新《${installed.file}》的讲稿至第 ${installed.revision} 版`);
      else current++;
    } catch (err) {
      warnings.push(`跳过本机讲稿 ${redactHome(file)}，${reason(err)}`);
    }
  }
  if (current) notes.push(`${current} 册讲稿与本机一致`);
  return result;
}
