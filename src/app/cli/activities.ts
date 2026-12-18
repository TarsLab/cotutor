/**
 * activity 文件的安装、升级与检查。和技能、主题同一套:**拷贝,不链**。
 * 包里的 grades/grade-<n>/agents/<老师>/activities/<名>.md 是出厂件;init 拷进 workspace 同一个位置(老师的家里,会话 cwd 下),这份是家长的;
 * 出厂 hash 记 .cotutor/shipped.json 的 activities(键「老师/名」),据此分 latest / upgradable / custom / untracked / missing,意思见 tutors.ts 的 TutorState。
 */
import { randomUUID } from 'node:crypto';
import { readFile, mkdir, writeFile, lstat, unlink, rename } from 'node:fs/promises';
import { dirname, join, relative } from 'node:path';
import { lintActivity, type ActivityIssue } from '../../runtime/activity.ts';
import type { Activity } from '../../schema/index.ts';
import { PACKAGE_AGENTS_DIR, PACKAGE_VERSION } from './skeleton.ts';
import { lineDiff, readManifest, sha256, writeManifest, type ShippedManifest, type TutorState } from './tutors.ts';
import { UsageError } from '../workspace.ts';
import { workspaceGradePack } from './grades.ts';
import { ACTIVITIES_DIR, EXAMPLES_SUFFIX, activityFile, activityRunFor, dictationFile, listActivities, listDictations, type ActivityRef } from '../../runtime/activities.ts';

// 读的那一半在 src/runtime/activities.ts;照旧从这里转出
export { ACTIVITIES_DIR, EXAMPLES_SUFFIX, activityFile, activityRunFor, listActivities, type ActivityRef };

/** 出厂的 activity 与它们的例子文件,还有老师家里的听写.md(不是 activity,同一套出厂、升级) */
export const shippedActivities = async (root?: string): Promise<ActivityRef[]> => {
  const dir = root ? (await workspaceGradePack(root)).agentsDir : PACKAGE_AGENTS_DIR;
  return [...(await listActivities(dir, undefined, { examples: true })), ...(await listDictations(dir))];
};

/** 出厂件在 workspace 里的那份 */
const refFile = (root: string, a: ActivityRef): string => (a.home ? dictationFile(root, a.tutor) : activityFile(root, a.tutor, a.name));

const keyOf = (a: { tutor: string; name: string }): string => `${a.tutor}/${a.name}`;

export interface ActivityStatus {
  key: string;
  state: TutorState;
  file: string;
  basedOn?: string;
}

async function readState(root: string, a: ActivityRef, manifest: ShippedManifest): Promise<ActivityStatus> {
  const key = keyOf(a);
  const file = refFile(root, a);
  if (!(await lstat(file).catch(() => null))) return { key, state: 'missing', file };
  let text: string;
  try {
    text = await readFile(file, 'utf8');
  } catch {
    return { key, state: 'broken', file };
  }
  const h = sha256(text);
  const rec = manifest.activities?.[key];
  if (h === sha256(await readFile(a.file, 'utf8'))) return { key, state: 'latest', file, basedOn: rec?.version };
  if (rec && rec.hash === h) return { key, state: 'upgradable', file, basedOn: rec.version };
  return { key, state: rec ? 'custom' : 'untracked', file, basedOn: rec?.version };
}

export async function activityStatuses(root: string): Promise<ActivityStatus[]> {
  const manifest = await readManifest(root);
  return Promise.all((await shippedActivities(root)).map((a) => readState(root, a, manifest)));
}

async function installOne(root: string, a: ActivityRef, manifest: ShippedManifest, source?: string): Promise<void> {
  const file = refFile(root, a);
  await mkdir(dirname(file), { recursive: true });
  const text = source ?? await readFile(a.file, 'utf8');
  const tmp = `${file}.${randomUUID()}.tmp`;
  try {
    await writeFile(tmp, text);
    await rename(tmp, file);
  } catch (err) {
    await unlink(tmp).catch(() => {});
    throw err;
  }
  manifest.activities ??= {};
  manifest.activities[keyOf(a)] = { hash: sha256(text), version: PACKAGE_VERSION };
}

/** 启动时只补缺和换新，保留自改、读不到的和已停发的教案。备份可能耗时，动笔前再对一次家里的文件。 */
export async function syncShippedActivities(root: string, backup: () => Promise<void>) {
  const initial = await readManifest(root);
  const updated: string[] = [], kept: string[] = [];
  const sources = [];
  for (const a of await shippedActivities(root)) {
    const s = await readState(root, a, initial);
    if (s.state === 'latest') continue;
    if (s.state !== 'missing' && s.state !== 'upgradable') {
      kept.push(s.key);
      continue;
    }
    const text = await readFile(a.file, 'utf8');
    if (!a.home && !a.name.endsWith(EXAMPLES_SUFFIX)) {
      const issue = lintActivity(text, { fileName: a.name }).issues.find(i => i.level === 'fix');
      if (issue) throw new Error(`${keyOf(a)} 的出厂教案有误，${issue.text}`);
    }
    sources.push({ a, text });
  }
  if (!sources.length) return { updated, kept };
  await backup();
  const manifest = await readManifest(root);
  if (initial.teachingPack.grade !== manifest.teachingPack.grade) throw new Error('备份期间更换了年级教学包');
  try {
    for (const { a, text } of sources) {
      const s = await readState(root, a, manifest);
      if (s.state !== 'missing' && s.state !== 'upgradable') continue;
      await installOne(root, a, manifest, text);
      updated.push(s.key);
    }
  } finally {
    // 某个文件写不进去时，前面已换好的文件仍要有正确的出厂记录。
    if (updated.length) await writeManifest(root, { ...manifest, version: PACKAGE_VERSION });
  }
  return { updated, kept };
}

/**
 * 不再出厂的 activity(连同例子):refresh 时 workspace 里没改过的(和出厂记录的 hash 一样)删掉、出厂记录跟着删;
 * 改过的、没有出厂记录的留着,报一句为什么不再出厂。
 */
export const RETIRED_ACTIVITIES: readonly { tutor: string; name: string; why: string }[] = (['chinese-tutor', 'math-tutor', 'english-tutor'] as const).flatMap((tutor) =>
  ['预习', '复习'].map((name) => ({ tutor, name, why: '出厂已经合成「课本」' })),
);

async function retireActivities(root: string, manifest: ShippedManifest): Promise<ActivityUpgradeStep[]> {
  const out: ActivityUpgradeStep[] = [];
  for (const r of RETIRED_ACTIVITIES) {
    let kept = false;
    // 先主文件再例子:主文件留着,例子也留着(家长还能拿它跑 eval)
    for (const name of [r.name, r.name + EXAMPLES_SUFFIX]) {
      const key = `${r.tutor}/${name}`;
      const file = activityFile(root, r.tutor, name);
      const text = await readFile(file, 'utf8').catch(() => null);
      if (text === null) continue;
      const rec = manifest.activities?.[key];
      if (!kept && rec && rec.hash === sha256(text)) {
        await unlink(file);
        delete manifest.activities![key];
        out.push({ key, action: 'retired', note: r.why });
      } else {
        if (name === r.name) kept = true;
        out.push({ key, action: 'kept-retired', note: r.why, basedOn: rec?.version });
      }
    }
  }
  return out;
}

export interface ActivityInstallStep {
  item: string;
  action: 'created' | 'exists' | 'kept' | 'replaced';
  note?: string;
}

/** init 用:缺的拷,有的不动(家长的) */
export async function installActivities(root: string): Promise<ActivityInstallStep[]> {
  const steps: ActivityInstallStep[] = [];
  const manifest = await readManifest(root);
  let touched = false;
  for (const a of await shippedActivities(root)) {
    const s = await readState(root, a, manifest);
    const item = relative(root, refFile(root, a));
    if (s.state === 'missing' || s.state === 'broken') {
      await installOne(root, a, manifest);
      touched = true;
      steps.push({ item, action: s.state === 'missing' ? 'created' : 'replaced', note: s.state === 'broken' ? '读不到,重新拷贝' : `拷自本包 ${PACKAGE_VERSION}` });
    } else steps.push({ item, action: s.state === 'untracked' ? 'kept' : 'exists', note: s.state === 'custom' ? `自定义(基于 ${s.basedOn})` : s.state === 'upgradable' ? '可升级(cotutor refresh)' : s.state === 'untracked' ? '已有(没有出厂记录);升级时当自定义对待' : undefined });
  }
  if (touched) await writeManifest(root, { ...manifest, version: PACKAGE_VERSION });
  return steps;
}

export interface ActivityUpgradeStep {
  key: string;
  /** retired = 不再出厂、没改过,删了;kept-retired = 不再出厂、改过,留着 */
  action: 'upgraded' | 'latest' | 'kept-custom' | 'forced' | 'installed' | 'retired' | 'kept-retired';
  basedOn?: string;
  /** retired / kept-retired:为什么不再出厂 */
  note?: string;
  diff?: string[];
}

/** refresh 按出厂 hash 换新。force 里点名的自定义文件先备份为 .bak 再覆盖 */
export async function upgradeActivities(root: string, opts: { force?: string[] } = {}): Promise<ActivityUpgradeStep[]> {
  const manifest = await readManifest(root);
  const activities = await shippedActivities(root);
  const steps = await retireActivities(root, manifest);
  for (const a of activities) {
    const s = await readState(root, a, manifest);
    if (s.state === 'latest') steps.push({ key: s.key, action: 'latest', basedOn: s.basedOn });
    else if (s.state === 'missing' || s.state === 'broken') {
      await installOne(root, a, manifest);
      steps.push({ key: s.key, action: 'installed' });
    } else if (s.state === 'upgradable') {
      await installOne(root, a, manifest);
      steps.push({ key: s.key, action: 'upgraded', basedOn: s.basedOn });
    } else if (opts.force?.includes(s.key)) {
      await writeFile(`${s.file}.bak`, await readFile(s.file, 'utf8'));
      await installOne(root, a, manifest);
      steps.push({ key: s.key, action: 'forced', basedOn: s.basedOn });
    } else steps.push({ key: s.key, action: 'kept-custom', basedOn: s.basedOn, diff: lineDiff(await readFile(s.file, 'utf8'), await readFile(a.file, 'utf8')) });
  }
  await writeManifest(root, { ...manifest, version: PACKAGE_VERSION });
  return steps;
}

/**
 * 只把一个出厂 activity 换回出厂那份(工作台「恢复出厂」,与 cotutor reset 老师/名 同一条路,但不碰别的):
 * 现在那份和出厂不一样就先存 .bak。不是出厂的 → UsageError。返回 .bak 的路径(没存就是 null)
 */
export async function restoreActivity(root: string, tutor: string, name: string): Promise<{ bak: string | null }> {
  const ref = (await shippedActivities(root)).find((a) => a.tutor === tutor && a.name === name);
  if (!ref) throw new UsageError(`${tutor}/${name} 不是出厂的 activity,没有出厂那份可换`);
  const manifest = await readManifest(root);
  const file = refFile(root, ref);
  const cur = await readFile(file, 'utf8').catch(() => null);
  let bak: string | null = null;
  if (cur !== null && cur !== (await readFile(ref.file, 'utf8'))) {
    bak = `${file}.bak`;
    await writeFile(bak, cur);
  }
  await installOne(root, ref, manifest);
  await writeManifest(root, manifest);
  return { bak };
}

/** 出厂那份的原文;不是出厂的 → null */
export async function shippedActivityText(tutor: string, name: string, root?: string): Promise<string | null> {
  const ref = (await shippedActivities(root)).find((a) => a.tutor === tutor && a.name === name);
  return ref ? readFile(ref.file, 'utf8') : null;
}

/** workspace 里一个 activity 现在的状态(出厂的看新旧;自家加的是 untracked) */
export async function activityStatusOf(root: string, tutor: string, name: string): Promise<ActivityStatus> {
  const ref = (await shippedActivities(root)).find((a) => a.tutor === tutor && a.name === name);
  if (ref) return readState(root, ref, await readManifest(root));
  const file = activityFile(root, tutor, name);
  return { key: `${tutor}/${name}`, state: (await lstat(file).catch(() => null)) ? 'untracked' : 'missing', file };
}

export interface ActivityCheck {
  tutor: string;
  name: string;
  file: string;
  activity: Activity | null;
  issues: ActivityIssue[];
}

/**
 * cotutor activity check:workspace 里每个(或某位老师的、某一个)activity 文件解析 + 检查。
 * tutors 是 cotutor.json 的老师表(只看有没有这位);老师不在表里也报一条。
 */
export async function checkActivities(root: string, tutors: Readonly<Record<string, unknown>>, opts: { tutor?: string; name?: string } = {}): Promise<ActivityCheck[]> {
  const refs = (await listActivities(join(root, 'agents'), opts.tutor)).filter((r) => !opts.name || r.name === opts.name);
  const out: ActivityCheck[] = [];
  for (const r of refs) {
    const text = await readFile(r.file, 'utf8').catch(() => null);
    if (text === null) {
      out.push({ ...r, activity: null, issues: [{ level: 'fix', text: '读不到' }] });
      continue;
    }
    const t = tutors[r.tutor];
    const { activity, issues } = lintActivity(text, { fileName: r.name });
    if (!t) issues.unshift({ level: 'fix', text: `cotutor.json 里没有 ${r.tutor} 这位老师,这个 activity 没人带` });
    out.push({ ...r, activity, issues });
  }
  return out;
}

/**
 * 终端里起一个 activity 话题(cotutor send / pack --activity):读 workspace 里那份,参数照首页按钮的写法给(`名=值`,几个用 ; 隔开),
 * 和孩子点按钮同一条解析(补缺省、按类型转)。不在、参数不对 → UsageError。
 */
