/**
 * 家长的笔记体检。doctor、vault check 和家长端按同一份检查呈现。
 * 每条问题挂在库内路径上；缺档案、老师配置等没有对应文件的情形单列。只读，报告不带笔记正文。
 */
import { lstat, readFile } from 'node:fs/promises';
import { basename, dirname, join, relative } from 'node:path';
import { parsePlan } from '../memory/plan.ts';
import { scanVault } from '../memory/vault.ts';
import { byNotePath, CHILD_MEMORY_AGENT, memoryPath, missingEntry, NOTE_KINDS, pickNotes, type VaultNote } from '../memory/vault-notes.ts';
import { listActivities } from '../runtime/activities.ts';
import { listTutors, type Workspace } from '../schema/index.ts';
import { localDate } from '../shared/time.ts';
import { defaultVaultOf, homePath, isInside, redactHome, vaultSeparate } from './workspace.ts';

interface Check { name: string; ok: boolean; detail: string; fix?: string }
export interface VaultIssue { detail: string; fix: string; kind?: 'owner' | 'duplicate' }
export interface VaultFileCheck { path: string; issues: VaultIssue[] }

export interface VaultInspection {
  semester: string | null;
  files: VaultFileCheck[];
  /** 没有对应笔记的库级问题。单篇检查只取 files 里的那篇。 */
  issues: VaultIssue[];
  /** doctor 沿用的检查名，供首页「还差几步」等按名取。 */
  checks: Check[];
}

const dailySettings = '.obsidian/daily-notes.json';

async function dailyNotesCheck(ws: Workspace): Promise<Check | null> {
  const dir = join(ws.paths.vault, '.obsidian');
  if (!(await lstat(dir).catch(() => null))?.isDirectory()) return null;
  const file = join(ws.paths.vault, dailySettings);
  if (!(await lstat(file).catch(() => null))?.isFile()) return null;
  const want = relative(ws.paths.vault, ws.paths.diary).replaceAll('\\', '/');
  const fix = `在 Obsidian 设置 → 日记里把目录设成「${want}」、格式设成 YYYY-MM-DD，才能打开记账追加的那篇`;
  try {
    const dn = JSON.parse(await readFile(file, 'utf8'));
    const ok = (dn.folder ?? '').replace(/\/+$/, '') === want && (!dn.format || dn.format === 'YYYY-MM-DD');
    return { name: 'vault.diary', ok, detail: `Obsidian 日记目录 ${dn.folder || '(未设)'}，日期格式 ${dn.format || 'YYYY-MM-DD'}，记账写 ${want}/YYYY-MM-DD.md`, fix: ok ? undefined : fix };
  } catch {
    return { name: 'vault.diary', ok: false, detail: '读不到 Obsidian 的日记设置，无法核对记账目录', fix };
  }
}

export async function inspectVault(ws: Workspace, now = new Date(), visit?: (note: VaultNote, indexed: boolean) => void): Promise<VaultInspection> {
  const checks: Check[] = [];
  const rows = new Map<string, VaultFileCheck>();
  const issues: VaultIssue[] = [];
  const row = (path: string): VaultFileCheck => {
    const r = rows.get(path) ?? { path, issues: [] };
    rows.set(path, r);
    return r;
  };
  function record(path: string | null, detail: string, fix: string, kind?: VaultIssue['kind']): VaultIssue {
    const issue = { detail, fix, ...(kind ? { kind } : {}) };
    (path === null ? issues : row(path).issues).push(issue);
    return issue;
  }
  function setting(c: Check, path: string | null): void {
    checks.push(c);
    if (!c.ok && c.fix) record(path, c.detail, c.fix);
  }

  const root = ws.paths.vault;
  if (!ws.sandbox) {
    const separate = vaultSeparate(ws.root, root);
    const rootInVault = !separate && !isInside(root, ws.root);
    setting({
      name: 'vault.separate', ok: separate,
      detail: separate ? `笔记文件夹(vault)在 ${redactHome(root)},和 cotutor 文件夹分开` : rootInVault ? `孩子的 cotutor 文件夹在笔记文件夹(${redactHome(root)})里面` : root === ws.root ? '笔记文件夹(vault)就是孩子的 cotutor 文件夹(旧版 init 的布局):恢复备份会连家长的笔记一起换掉' : `笔记文件夹(vault)在孩子的 cotutor 文件夹里(${redactHome(root)})`,
      fix: separate ? undefined : rootInVault ? '把孩子的 cotutor 文件夹挪到笔记文件夹外面(挪了要再 cotutor service install)，或者笔记文件夹换一个地方' : `想分开:cotutor service stop，建笔记文件夹 ${homePath(defaultVaultOf(ws.root))}，把笔记挪过去，cotutor.json 的 paths.vault 写成它，再 cotutor service start`,
    }, null);
  }
  const diary = await dailyNotesCheck(ws);
  if (diary) setting(diary, dailySettings);
  const tutors = listTutors(ws.config);
  const subjects = new Set(tutors.map((t) => t.subject).filter(Boolean));
  const owners = new Set([CHILD_MEMORY_AGENT, ...tutors.map((t) => t.name)]);
  for (const a of await listActivities(ws.dirs.agents)) {
    if (Object.hasOwn(ws.config.tutors, a.tutor)) owners.add(`${a.tutor}/${a.name}`);
  }
  const { notes, files } = await scanVault(ws, {
    unreadable: (path) => record(path, '读不到，无法检查这处笔记', '确认已下载到本机、当前用户有读取权限'),
    markdown(n, indexed, problems) {
      visit?.(n, indexed);
      row(n.path);
      if (problems.length) record(n.path, '文件头有属性读不准', problems.join('，'));
      const kind = n.props.cotutor;
      if (!indexed && dirname(join(root, n.path)) === ws.paths.plans && /^\d{4}-W\d{2}\.md$/.test(basename(n.path))) {
        const plan = parsePlan(n.text);
        if (!plan.plan) record(n.path, '老师读不到这份周计划', plan.errors.join('，'));
      }
      if (kind === undefined) return;
      if (!NOTE_KINDS.some((k) => k === kind)) {
        record(n.path, `cotutor 属性「${kind}」认不出，老师无法按种类找到这篇`, `用 ${NOTE_KINDS.join('、')} 之一，普通笔记可以去掉 cotutor 属性`);
      } else if (!indexed) {
        record(n.path, '日记与计划目录里的笔记按日期读取，这个 cotutor 属性不会参与选篇', '要让老师按属性读这篇，把它挪到库内其他目录');
      } else if (kind === 'memory' && !owners.has(n.props.agent?.trim())) {
        record(n.path, '记忆的 agent 对不上，老师读不到这篇记忆', '填 cotutor.json 里的老师名、已安装的 老师/activity 或 all', 'owner');
      } else if (kind === 'subject' || kind === 'textbook') {
        if (!subjects.has(n.props.subject?.trim())) record(n.path, 'subject 对不上，老师找不到这科的笔记', '照 cotutor.json 里这位老师的 subject 填学科');
        if (!n.props.semester?.trim()) record(n.path, '缺 semester，老师找不到这学期的笔记', '填这篇对应的学期，如 二年级上');
      }
    },
  });

  const date = localDate(now);
  const base = pickNotes(notes, files, { date });
  const absentProfile = { detail: '没有 cotutor: profile 的档案，老师不知道孩子的情况', fix: '在库里建一篇档案，写 cotutor: profile 和 school_start: YYYY-MM，正文写孩子的情况' };
  let profileIssue: VaultIssue | undefined;
  if (!base.profile) {
    profileIssue = absentProfile;
    issues.push(absentProfile);
  } else if (!base.semester) profileIssue = record(base.profile.path, '从档案算不出学期，老师找不到本学期的课程', '填 school_start: YYYY-MM（读一年级的年月），或直接写 semester: 二年级上');

  const repeated = new Map<string, VaultIssue>();
  function duplicates(paths: string[]): void {
    if (paths.length < 2) return;
    const detail = `同类笔记重复，老师读的是 ${paths[0]}`;
    const fix = '核对内容后只给一篇保留这组属性';
    for (const path of paths) repeated.set(path, record(path, path === paths[0] ? `${detail}，另有 ${paths.slice(1).join('、')}` : detail, fix, 'duplicate'));
  }
  if (base.profile) duplicates([base.profile.path, ...base.extraProfiles]);
  const groups = new Map<string, string[]>();
  const activityMemories = new Map<string, VaultNote>();
  for (const n of [...notes].sort(byNotePath)) {
    const { cotutor, agent, subject, semester } = n.props;
    let key: string;
    if (cotutor === 'memory' && agent?.trim()) {
      const owner = agent.trim();
      key = JSON.stringify([cotutor, owner]);
      if (owner.includes('/') && owners.has(owner) && !activityMemories.has(owner)) activityMemories.set(owner, n);
    } else if (cotutor === 'subject' && subject?.trim() && semester?.trim()) key = JSON.stringify([cotutor, subject.trim(), semester.trim()]);
    else continue;
    const paths = groups.get(key) ?? [];
    paths.push(n.path);
    groups.set(key, paths);
  }
  for (const paths of groups.values()) duplicates(paths);

  function lengthCheck(n: VaultNote | null, limit: number, display: string): VaultIssue | undefined {
    if (!n || n.text.length <= limit) return;
    const keep = n.props.cotutor === 'memory' ? '末尾' : '开头';
    return record(n.path, `${display}只带${keep} ${limit} 字，全文 ${n.text.length} 字`, `把要紧的留在${keep}，或调整这位老师的 policy.contextPack.entryChars`);
  }
  for (const t of tutors.filter((t) => t.enabled)) {
    const p = pickNotes(notes, files, { date, agent: t.name, subject: t.subject });
    const limit = t.policy.contextPack.entryChars;
    lengthCheck(p.profile, limit, t.display);
    lengthCheck(p.child, limit, t.display);
    const memoryIssue = lengthCheck(p.memory, limit, t.display) ?? repeated.get(p.memory?.path ?? '');
    const entryIssue = lengthCheck(p.entry, limit, t.display) ?? repeated.get(p.entry?.path ?? '');
    for (const [agent, note] of activityMemories) {
      if (agent.startsWith(`${t.name}/`)) lengthCheck(note, limit, `${t.display}（${agent}）`);
    }
    checks.push({ name: `vault.memory.${t.name}`, ok: !memoryIssue,
      detail: p.memory ? `${p.memory.path}（${p.memory.text.length} 字）${memoryIssue ? ' · ' + memoryIssue.detail : ''}` : `还没有；${t.display}第一次记东西时建 ${memoryPath(t.display)}`,
      fix: memoryIssue?.fix });
    const optional = !p.entry && !!t.subject && !!p.semester;
    const detail = p.entry ? `${p.entry.path}（${p.entry.text.length} 字） · 参考 ${p.refs.length} 篇${entryIssue ? ' · ' + entryIssue.detail : ''}` : optional ? `没有(可选):想写这学期${t.subject}的情况，建 课程/${p.semester}/${t.subject}.md，写 cotutor: subject、subject: ${t.subject}、semester: ${p.semester}` : missingEntry(t.subject, p);
    const fix = !t.subject ? `在 cotutor.json 的 tutors.${t.name} 里配 subject` : !p.semester ? '先让档案算得出学期(见 vault.profile)' : entryIssue?.fix;
    if (!t.subject && fix) record(null, detail, fix);
    checks.push({ name: `vault.entry.${t.name}`, ok: optional || (!!p.entry && !entryIssue), detail, fix });
  }
  profileIssue ??= repeated.get(base.profile?.path ?? '');
  checks.push({ name: 'vault.profile', ok: !!base.profile && !profileIssue,
    detail: base.profile ? `${base.profile.path} · 学期 ${base.semester ?? '算不出'}${profileIssue ? ' · ' + profileIssue.detail : ''}` : absentProfile.detail, fix: profileIssue?.fix });

  const result = [...rows.values()].sort((a, b) => a.path.localeCompare(b.path));
  for (const r of result) {
    if (r.issues.length && r.path !== dailySettings) checks.push({ name: `vault.file.${r.path}`, ok: false, detail: `${r.path} · ${r.issues.map((i) => i.detail).join('；')}`, fix: [...new Set(r.issues.map((i) => i.fix))].join('；') });
  }
  return { semester: base.semester, files: result, issues, checks };
}
