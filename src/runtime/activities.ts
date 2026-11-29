/**
 * 读 activity 文件:在哪、每位老师有哪几个、按「名=值」的参数拼成一次跑。
 * 运行层每轮都要读,所以不放在命令行那一层;装、升级、还原、检查仍在 app/cli/activities.ts。
 */
import { existsSync } from 'node:fs';
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { parseActivity, resolveParams } from './activity.ts';
import type { ActivityRun } from '../schema/index.ts';
import { UsageError } from '../shared/errors.ts';

export const ACTIVITIES_DIR = 'activities';

export interface ActivityRef {
  tutor: string;
  name: string;
  /** 文件的绝对路径 */
  file: string;
  /** 在老师的家里(agents/<老师>/<名>.md),不在 activities/ 下:听写(不是 activity,只跟着出厂、升级) */
  home?: true;
}

/**
 * 听写:小测验,不经老师,不是 activity。
 * 老师的家里一份 `听写.md`,应用只读它的「认字收到什么」(拍照认词;头上 `lang: en` 是英文单词听写)
 */
export const DICTATION_NAME = '听写';
export const dictationFile = (root: string, tutor: string): string => join(root, 'agents', tutor, `${DICTATION_NAME}.md`);

/** 某个根下(包的 agents/,或 workspace 的 agents/)每位老师家里的听写.md */
export async function listDictations(agentsDir: string): Promise<ActivityRef[]> {
  const tutors = (await readdir(agentsDir, { withFileTypes: true }).catch(() => [])).filter((d) => d.isDirectory()).map((d) => d.name).sort();
  return tutors.filter((t) => existsSync(join(agentsDir, t, `${DICTATION_NAME}.md`))).map((t) => ({ tutor: t, name: DICTATION_NAME, file: join(agentsDir, t, `${DICTATION_NAME}.md`), home: true as const }));
}

/** 例子文件(cotutor activity eval 用):和 activity 放在一起,`<名>.例子.md`;跟着 activity 一起出厂,检查时不当 activity */
export const EXAMPLES_SUFFIX = '.例子';

/** 某个根下(包的 agents/,或 workspace 的 agents/)每位老师的 activities/*.md;examples = 连例子文件一起(出厂、升级用) */
export async function listActivities(agentsDir: string, tutor?: string, opts: { examples?: boolean } = {}): Promise<ActivityRef[]> {
  const out: ActivityRef[] = [];
  const tutors = tutor ? [tutor] : (await readdir(agentsDir, { withFileTypes: true }).catch(() => [])).filter((d) => d.isDirectory()).map((d) => d.name).sort();
  for (const t of tutors) {
    const dir = join(agentsDir, t, ACTIVITIES_DIR);
    const files = (await readdir(dir).catch(() => [] as string[])).filter((f) => f.endsWith('.md')).sort();
    for (const f of files) if (opts.examples || !f.slice(0, -3).endsWith(EXAMPLES_SUFFIX)) out.push({ tutor: t, name: f.slice(0, -3), file: join(dir, f) });
  }
  return out;
}

/**
 * 小课堂按钮没写 `activity:` 时看完照哪个 activity 聊:这位老师家里头上写着 base: lecture 的那个(按名字排第一个;不照名字「小课堂」找)。
 * 没有 → null(首页检查报,孩子端不出这个按钮)
 */
export async function lectureActivity(root: string, tutor: string): Promise<string | null> {
  for (const r of await listActivities(join(root, 'agents'), tutor)) {
    const text = await readFile(r.file, 'utf8').catch(() => '');
    if (parseActivity(text).activity.base === 'lecture') return r.name;
  }
  return null;
}

/** workspace 中按老师和 activity 文件名定位，读取和安装共用 */
export function activityFile(root: string, tutor: string, name: string): string {
  return join(root, 'agents', tutor, ACTIVITIES_DIR, `${name}.md`);
}

export async function activityRunFor(root: string, tutor: string, name: string, raw = ''): Promise<ActivityRun> {
  const file = activityFile(root, tutor, name);
  const text = await readFile(file, 'utf8').catch(() => null);
  if (text === null) throw new UsageError(`${file} 不在;cotutor activity check ${tutor} 看这位老师有哪些`);
  const params: Record<string, string> = {};
  for (const pair of raw.split(/[;；]/).map((x) => x.trim()).filter(Boolean)) {
    // 值可以有几行(一段字)
    const m = /^([^=]+)=([\s\S]*)$/.exec(pair);
    if (!m) throw new UsageError(`--param 写成「名=值」,几个用 ; 隔开,如 --param '词=播种、羞愧;最多画=1'(「${pair}」不对)`);
    params[m[1].trim()] = m[2].trim();
  }
  const r = resolveParams(parseActivity(text).activity, params);
  if (r.issues.length) throw new UsageError(r.issues.join(';'));
  return { name, params: r.values };
}
