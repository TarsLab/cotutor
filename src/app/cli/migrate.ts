/**
 * 老 workspace 的迁移:cotutor.json 补缺(下面大半),和目录搬家、清掉不再用的机器文件(文件末尾的 migrateLayout)。
 *
 * cotutor.json 是**政策文件**:init 只在缺失时写模板,已有的那份机器永不改(家长的决定不由机器代做)。
 * 代价是包更新带来的新出厂件不会自己出现在老 workspace 里,而且「没有」的表现是**静默**的——
 * 所以有这一层:把「出厂模板有、你这份没有」算出来(doctor 的 `config.migrate` 点名、家长端设置页顶部提示),
 * `cotutor refresh --config` 只**补缺**——加缺的键;家长写过的值一个都不动(改小的预算、换掉的 default 运行时全都原样留着)。
 * 清理退役配置时，只移除点名的字段和常驻入口。补丁打在原始 JSON 上，保留家长自己的设置。
 *
 * 差异是**现算的**:拿家长自己的 slug / name / port 生成一份出厂模板,和她这份逐项比,
 * 所以以后模板再加东西,这里不用跟着改。
 */
import { workspaceGradePack } from './grades.ts';
import { lstat, mkdir, readFile, readdir, rename, rm, rmdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { CotutorConfigSchema, SKILLS_DIR, explainIssues, withoutRetiredExtras } from '../../schema/index.ts';
import { configTemplate, shippedAgents } from './skeleton.ts';
import { installTutors, type InstallStep } from './tutors.ts';
import { CONFIG_FILE, ConfigError, readJson } from '../workspace.ts';

/** section 补上缺少的出厂配置段，retired 移除退役字段或列表中的旧入口。 */
export type GapKind = 'tutor' | 'runtime' | 'section' | 'retired';

export interface ConfigGap {
  kind: GapKind;
  /** 点位:tutors.math-tutor / runtimes.api-flash / dictation */
  path: string;
  /** 人话:缺的是什么、补上有什么用 */
  detail: string;
  /** 改完后这个点位的值。undefined 表示删除整个字段。 */
  value: unknown;
}

const isObj = (v: unknown): v is Record<string, unknown> => Boolean(v) && typeof v === 'object' && !Array.isArray(v);

/** 出厂模板:拿这份配置自己的 slug / name / port 生成,免得差异里混进「孩子叫什么」这种无关项 */
async function factoryConfig(raw: Record<string, unknown>, agentsDir?: string): Promise<Record<string, unknown>> {
  const kid = isObj(raw.kid) ? raw.kid : {};
  const server = isObj(raw.server) ? raw.server : {};
  return JSON.parse(
    configTemplate({
      slug: typeof kid.slug === 'string' ? kid.slug : 'kid',
      name: typeof kid.name === 'string' ? kid.name : undefined,
      port: typeof server.port === 'number' ? server.port : undefined,
      tutors: await shippedAgents(agentsDir),
    }),
  ) as Record<string, unknown>;
}

/**
 * 这份 cotutor.json 比出厂模板少了什么。只看「有没有」,不看值——值是家长的。
 * 注意:出厂老师是家长手动从 tutors 里删掉的(页面删不了出厂老师),这里也会当成缺,
 * 所以 `--dry-run` 先列、doctor 那条不是必需项。
 */
export async function configGaps(raw: unknown, agentsDir?: string): Promise<ConfigGap[]> {
  if (!isObj(raw)) return [];
  const factory = await factoryConfig(raw, agentsDir);
  const gaps: ConfigGap[] = [];

  const mineTutors = isObj(raw.tutors) ? raw.tutors : {};
  const factoryTutors = isObj(factory.tutors) ? factory.tutors : {};
  for (const [name, entry] of Object.entries(factoryTutors)) {
    if (name in mineTutors) continue;
    const display = isObj(entry) && typeof entry.display === 'string' ? entry.display : name;
    gaps.push({ kind: 'tutor', path: `tutors.${name}`, detail: `出厂老师 ${display}(${name})不在 tutors 里`, value: entry });
  }
  // 课里没有卡:老师条目里的卡的清单(cards)与板书开关(policy.board)不再读,补缺时删掉
  for (const [name, mine] of Object.entries(mineTutors)) {
    if (!isObj(mine)) continue;
    if (Array.isArray(mine.extras)) {
      const extras = withoutRetiredExtras(mine.extras);
      if (extras.length !== mine.extras.length) gaps.push({ kind: 'retired', path: `tutors.${name}.extras`, detail: `${name} 的 extras 移除旧入口 talk，口语课由首页方砖控制`, value: extras });
    }
    if ('cards' in mine) gaps.push({ kind: 'retired', path: `tutors.${name}.cards`, detail: `${name} 的 cards(卡的清单)不再用了:课里没有卡,老师在讲稿里写动作,删掉`, value: undefined });
    if (isObj(mine.policy) && 'board' in mine.policy) gaps.push({ kind: 'retired', path: `tutors.${name}.policy.board`, detail: `${name} 的 policy.board(板书开关)不再用了,删掉`, value: undefined });
  }
  if (isObj(raw.policyDefaults) && 'board' in raw.policyDefaults) gaps.push({ kind: 'retired', path: 'policyDefaults.board', detail: 'policyDefaults.board(板书开关)不再用了,删掉', value: undefined });

  const mineRuntimes = isObj(raw.runtimes) ? raw.runtimes : {};
  const factoryRuntimes = isObj(factory.runtimes) ? factory.runtimes : {};
  for (const [name, rt] of Object.entries(factoryRuntimes)) {
    if (name === 'default' || name in mineRuntimes) continue;
    gaps.push({ kind: 'runtime', path: `runtimes.${name}`, detail: `出厂运行时 ${name} 不在 runtimes 里`, value: rt });
  }
  // 后加的整段(2026-10-10 听写的拍照认词要求):写进文件家长才看得见、改得动;已经有这一段就不碰
  for (const key of SECTIONS) {
    if (key in raw || !(key in factory)) continue;
    gaps.push({ kind: 'section', path: key, detail: `缺 ${key} 这一段(${SECTION_WHAT[key]})`, value: factory[key] });
  }
  for (const key of RETIRED) {
    if (key in raw) gaps.push({ kind: 'retired', path: key, detail: `${key} 这一段不再用了(${RETIRED_WHAT[key]}),删掉`, value: undefined });
  }
  return gaps;
}

/** 补缺时会整段补上的配置段:出厂模板写了、写进文件才好改的 */
const SECTIONS = ['dictation'] as const;
const SECTION_WHAT: Record<(typeof SECTIONS)[number], string> = { dictation: '听写拍照认词用的模型,补上就能在文件里改(挑词的要求在老师家里的听写.md)' };

/** 不再用的出厂段:老模板写进去的,应用已经不读(契约照样放过,只是留着让人以为还管用) */
const RETIRED = ['tts', 'talk'] as const;
const RETIRED_WHAT: Record<(typeof RETIRED)[number], string> = { tts: '配音 2026-10-31 并进了应用,直连百炼,不再起 voxtell 命令', talk: '口语课从老师首页的方砖进英语书' };

function setAt(obj: Record<string, unknown>, path: string, value: unknown): void {
  const keys = path.split('.');
  let cur: Record<string, unknown> = obj;
  for (const k of keys.slice(0, -1)) {
    if (!isObj(cur[k])) cur[k] = {};
    cur = cur[k] as Record<string, unknown>;
  }
  const last = keys[keys.length - 1] as string;
  if (value === undefined) delete cur[last];
  else cur[last] = value;
}

export interface UpgradeConfigResult {
  file: string;
  gaps: ConfigGap[];
  /** 真写了没有(--dry-run 与没有差异时都是 false) */
  applied: boolean;
  /** 新老师进了表之后顺带补的家(agents/<name>/) */
  installed: InstallStep[];
}

/**
 * 补缺并落盘:补丁打在**原始 JSON** 上(`$schema` `_note` 这些机器不认识的键原样留着),
 * 整份过契约才写;不过就抛,原文件不动。
 */
export async function upgradeConfig(root: string, opts: { dryRun?: boolean } = {}): Promise<UpgradeConfigResult> {
  const file = join(root, CONFIG_FILE);
  const raw = readJson(file);
  if (raw === null) throw new ConfigError(file, '不存在:先 cotutor init <slug> 建 workspace');
  if (!isObj(raw)) throw new ConfigError(file, '顶层不是一个 JSON 对象');
  const gaps = await configGaps(raw, (await workspaceGradePack(root)).agentsDir);
  if (opts.dryRun || !gaps.length) return { file, gaps, applied: false, installed: [] };

  const merged = JSON.parse(JSON.stringify(raw)) as Record<string, unknown>;
  for (const g of gaps) setAt(merged, g.path, g.value);
  const r = CotutorConfigSchema.safeParse(merged);
  if (!r.success) {
    throw new ConfigError(file, `补完之后不合契约,没有写入:\n${explainIssues(r.error.issues).map((l) => `  - ${l}`).join('\n')}`);
  }
  const tmp = `${file}.tmp`;
  await writeFile(tmp, `${JSON.stringify(merged, null, 2)}\n`);
  await rename(tmp, file);

  // 新老师进了表,他的家还得在,否则 doctor 立刻报家不在——
  // 补缺就补到底(installTutors 是 init 用的同一条路:缺的拷、有的不动)
  // 老布局先搬:不然新位置是空的,出厂老师先拷进去,家长改过的那份晾在 .claude/agents/
  if (gaps.some((g) => g.kind === 'tutor')) await migrateLayout(root);
  const installed = gaps.some((g) => g.kind === 'tutor')
    ? (await installTutors(root, Object.keys(r.data.tutors))).filter((s) => s.action === 'created' || s.action === 'replaced')
    : [];
  return { file, gaps, applied: true, installed };
}

/** doctor 与家长端都要:读文件算差异;文件读不到 / 坏了就当没有差异(那边有别的检查在报) */
export async function configGapsOf(root: string): Promise<ConfigGap[]> {
  try {
    return await configGaps(JSON.parse(await readFile(join(root, CONFIG_FILE), 'utf8')), (await workspaceGradePack(root)).agentsDir);
  } catch {
    return [];
  }
}

// ---- 目录搬家:老师文件 .claude/agents/ → agents/,技能 .claude/skills/ → .agents/skills/ ----
// 起因:Claude CLI 2026-10-28 移除后 .claude/ 只是历史名字;Codex、Qwen Code 认 .agents/skills,老师文件和老师的家并排才和包里一样。
// 老 workspace 都搬完了这一段就删。

/** 还没搬完的老位置(实体目录才算;.claude/skills 是链就是新布局) */
const LEGACY_DIRS = [
  { from: '.claude/agents', to: 'agents' },
  { from: '.claude/skills', to: SKILLS_DIR },
] as const;

/**
 * 不再用的机器文件(相对 workspace 根):2026-10-31 配音的缓存合成一份 .cotutor/tts/,试听、听写念词原来各存一处,设置页的「试一句」也去掉了;
 * 同日 drawtell 并进本包,做课包是 cotutor chalk,不再要指向 drawtell CLI 的壳 .cotutor/drawtell
 */
const RETIRED_FILES = ['.cotutor/tts-preview', '.cotutor/dictation-say', '.cotutor/tts-try.mp3', '.cotutor/drawtell'] as const;

export interface LayoutStep {
  item: string;
  action: 'moved' | 'kept' | 'removed';
  note?: string;
}

/** doctor 用:老位置里还有东西的那几个(相对 workspace 根) */
export async function legacyLayout(root: string): Promise<string[]> {
  const out: string[] = [];
  for (const { from } of LEGACY_DIRS) {
    const st = await lstat(join(root, from)).catch(() => null);
    if (st?.isDirectory() && (await readdir(join(root, from))).some((n) => n !== '.DS_Store')) out.push(`${from}/`);
  }
  return out;
}

/**
 * init / refresh 第一步:老位置里的东西原样挪到新位置(不改内容、不看 hash),出厂件新不新由后面安装那一步照常查。
 * 必须在 installTutors / installSkills 之前:不然新位置是空的,出厂件先拷进去,家长改过的那份就晾在老位置。
 * 新位置已经有同名的不挪、报一声;老目录搬空了删掉(.claude/skills 随后换成链,见 skills.ts 的 linkClaudeSkills),.claude/ 里别的东西不碰。
 * 顺带删掉 RETIRED_FILES(机器文件,删了也只是缓存没了)。
 */
export async function migrateLayout(root: string): Promise<LayoutStep[]> {
  const steps: LayoutStep[] = [];
  for (const { from, to } of LEGACY_DIRS) {
    const dir = join(root, from);
    if (!(await lstat(dir).catch(() => null))?.isDirectory()) continue;
    await rm(join(dir, '.DS_Store'), { force: true });
    for (const name of (await readdir(dir)).sort()) {
      const dest = join(root, to, name);
      if (await lstat(dest).catch(() => null)) {
        steps.push({ item: `${from}/${name}`, action: 'kept', note: `${to}/${name} 已经有了,没挪;对一下要哪份,删掉另一份` });
        continue;
      }
      await mkdir(join(root, to), { recursive: true });
      await rename(join(dir, name), dest);
      steps.push({ item: `${to}/${name}`, action: 'moved', note: `从 ${from}/ 挪来` });
    }
    if (await rmdir(dir).then(() => true, () => false)) steps.push({ item: `${from}/`, action: 'removed', note: '搬空了' });
  }
  for (const rel of RETIRED_FILES) {
    if (!(await lstat(join(root, rel)).catch(() => null))) continue;
    await rm(join(root, rel), { recursive: true, force: true });
    steps.push({ item: rel, action: 'removed', note: '不再用的机器文件' });
  }
  return steps;
}
