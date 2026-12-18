/** 年级包的安装来源、自定义文件保护和损坏记录的诊断。 */
import { mkdtempSync, realpathSync, readFileSync, writeFileSync, rmSync, existsSync, mkdirSync, cpSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { check, done } from './_check.ts';

const testHome = realpathSync(mkdtempSync(join(tmpdir(), 'cotutor-grades-')));
process.env.HOME = testHome;
delete process.env.COTUTOR_WORKSPACE;
const { gradePacks, requireGradePack } = await import('../src/app/cli/grades.ts');
const { gradeOfSemester } = await import('../src/memory/grade.ts');
const { initWorkspace } = await import('../src/app/cli/init.ts');
const { readManifest, writeManifest, sha256 } = await import('../src/app/cli/tutors.ts');
const { upgradeActivities, restoreActivity, shippedActivityText, shippedActivities } = await import('../src/app/cli/activities.ts');
const { lintActivity, resolveParams, renderTutorSection } = await import('../src/runtime/activity.ts');
const { parseExamples } = await import('../src/app/activity-eval-rules.ts');
const { doctorWorkspace } = await import('../src/app/cli/doctor.ts');
const { loadWorkspace } = await import('../src/app/workspace.ts');
const { packDryRun } = await import('../src/runtime/runner.ts');

async function rejects(label: string, fn: () => Promise<unknown>, pattern: RegExp): Promise<void> {
  try { await fn(); check(label, false, '没有拒绝'); }
  catch (err) { check(label, pattern.test((err as Error).message), (err as Error).message); }
}

try {
  check('当前只提供二年级', (await gradePacks()).map((p) => p.grade).join() === '2');
  for (const n of [0, 7, 2.5, NaN]) await rejects(`年级 ${n} 不合法`, () => requireGradePack(n), /1–6/);
  await rejects('未提供年级不回退', () => requireGradePack(3), /可用年级:2/);
  const absent = join(testHome, 'unsupported');
  await rejects('初始化前验证年级', () => initWorkspace({ slug: 'a', dir: absent, grade: 6 }), /没有完整/);
  check('失败的初始化不留半个 workspace', !existsSync(absent));
  check('学期对比支持上下学期与假期', ['二年级上', '二年级下', '二年级暑假', '2年级上'].every((s) => gradeOfSemester(s) === 2) && gradeOfSemester(null) === null && gradeOfSemester('初一') === null);

  // 发现靠目录和必要内容,不写死每个年级;不完整的包不列出。
  const catalog = join(testHome, 'catalog');
  const source = await requireGradePack(2);
  cpSync(source.dir, join(catalog, 'grade-4'), { recursive: true });
  mkdirSync(join(catalog, 'grade-3'), { recursive: true });
  check('贡献新年级无需注册表,不完整的包不列出', (await gradePacks(catalog)).map((p) => p.grade).join() === '4' && (await requireGradePack(4, catalog)).agentsDir === join(catalog, 'grade-4', 'agents'));

  const root = join(testHome, 'family');
  const first = await initWorkspace({ slug: 'kid', dir: root, grade: 2 });
  check('显式安装来源写入清单', (await readManifest(root)).teachingPack.grade === 2 && first.steps.some((s) => s.item === 'teachingPack'));
  const activity = join(root, 'agents/math-tutor/activities/检查作业.md');
  const factoryActivity = readFileSync(activity, 'utf8');
  const mineActivity = factoryActivity + '\n家长的话:今天只看一题。\n';
  writeFileSync(activity, mineActivity);
  const profile = join(`${root}-vault`, '孩子.md'); // vault 在旁边(2026-11-09)
  const profileText = '---\ncotutor: profile\nsemester: 三年级上\n---\n孩子英语刚起步。\n';
  writeFileSync(profile, profileText);
  const configText = readFileSync(join(root, 'cotutor.json'), 'utf8');

  const manifestFile = join(root, '.cotutor/shipped.json');
  const recorded = readFileSync(manifestFile, 'utf8');
  rmSync(manifestFile);
  await rejects('已有 workspace 缺清单时 init 提示恢复', () => initWorkspace({ slug: 'kid', dir: root }), /缺少.*shipped.json/);
  check('init 保留缺清单的现场', !existsSync(manifestFile));
  writeFileSync(manifestFile, JSON.stringify({ version: '1', activities: {} }));
  await rejects('已有清单缺年级时停止 refresh', () => upgradeActivities(root), /teachingPack.grade/);
  await rejects('已有清单缺年级时 init 也不补写', () => initWorkspace({ slug: 'kid', dir: root, grade: 2 }), /teachingPack.grade/);
  writeFileSync(manifestFile, recorded);
  const acts = await upgradeActivities(root);
  check('自定义 activity 保留', acts.find((s) => s.key === 'math-tutor/检查作业')?.action === 'kept-custom' && readFileSync(activity, 'utf8') === mineActivity);
  await initWorkspace({ slug: 'kid', dir: root });
  check('重复 init 保留自定义、档案和配置', readFileSync(activity, 'utf8') === mineActivity && readFileSync(profile, 'utf8') === profileText && readFileSync(join(root, 'cotutor.json'), 'utf8') === configText);
  await restoreActivity(root, 'math-tutor', '检查作业');
  check('恢复正确包的出厂件并备份', readFileSync(activity, 'utf8') === factoryActivity && readFileSync(activity + '.bak', 'utf8') === mineActivity);
  const report = await doctorWorkspace(root, { probeEnv: false, now: new Date('2026-10-27T00:00:00Z') });
  check('doctor 提醒年级不匹配但不自动换包', report.checks.some((c) => c.name === 'teachingPack.grade' && !c.ok && !c.required) && (await readManifest(root)).teachingPack.grade === 2);

  // 每个新 activity 都能检查、解析例子、填参数并进入独立提示词。
  const refs = await shippedActivities(root);
  // 三科的预习和复习都由「课本」带
  const common: Record<string, string[]> = { 'chinese-tutor': ['课本', '检查作业'], 'math-tutor': ['课本', '检查作业'], 'english-tutor': ['课本', '英语课本', '检查作业'] };
  for (const [tutor, names] of Object.entries(common)) {
    for (const name of names) {
      const file = refs.find((r) => r.tutor === tutor && r.name === name)!.file;
      const parsed = lintActivity(readFileSync(file, 'utf8'), { fileName: name });
      check(`${tutor}/${name} 独立提示词通过检查`, parsed.issues.length === 0 && !!renderTutorSection(parsed.activity, {})?.includes('二年级'), JSON.stringify(parsed.issues));
      const ex = parseExamples(readFileSync(file.replace(/\.md$/, '.例子.md'), 'utf8'));
      check(`${tutor}/${name} 有可运行的材料与结束例子`, ex.issues.length === 0 && ex.examples.length >= 3 && ex.examples.every((e) => resolveParams(parsed.activity, Object.fromEntries(e.params.split(';').filter(Boolean).map((s) => s.split('=')))).issues.length === 0), JSON.stringify(ex.issues));
    }
  }
  const ws = loadWorkspace(root);
  const dry = await packDryRun(ws, 'math-tutor', { from: 'kid', at: new Date('2026-10-27T00:00:00Z'), text: '帮我检查', activity: { name: '检查作业', params: { 范围: '23 + 18 = 31' } } });
  check('pack 里活动参数与孩子学期都在,不会伪改孩子年级', dry.prompt.includes('23 + 18 = 31') && dry.prompt.includes('三年级上') && dry.pack.activity?.name === '检查作业');

  // 三科原来的预习、复习:没改过的 refresh 删掉,改过的留着、报一句
  {
    const old = join(testHome, 'textbook-merged');
    await initWorkspace({ slug: 'kid', dir: old, grade: 2 });
    const dir = (t: string): string => join(old, 'agents', t, 'activities');
    const om = await readManifest(old);
    const put = (t: string, name: string, text: string, recorded: string): void => {
      writeFileSync(join(dir(t), `${name}.md`), text);
      om.activities![`${t}/${name}`] = { hash: sha256(recorded), version: '0.1.0' };
    };
    put('english-tutor', '预习', '旧英语预习', '旧英语预习');
    put('english-tutor', '复习', '旧英语复习', '旧英语复习');
    put('math-tutor', '预习', '旧的数学预习\n', '旧的数学预习\n');
    put('math-tutor', '预习.例子', '旧的例子\n', '旧的例子\n');
    put('math-tutor', '复习', '旧的数学复习\n', '旧的数学复习\n');
    put('chinese-tutor', '预习', '旧的语文预习\n家长加的一句\n', '旧的语文预习\n');
    put('chinese-tutor', '预习.例子', '旧的例子\n', '旧的例子\n');
    await writeManifest(old, om);
    const steps = await upgradeActivities(old);
    const act = (key: string): string | undefined => steps.find((s) => s.key === key)?.action;
    check('没改过的删掉(连例子),出厂记录也删', act('math-tutor/预习') === 'retired' && act('math-tutor/预习.例子') === 'retired' && act('math-tutor/复习') === 'retired' && !existsSync(join(dir('math-tutor'), '预习.md')) && !existsSync(join(dir('math-tutor'), '复习.md')) && !('math-tutor/预习' in (await readManifest(old)).activities!), JSON.stringify(steps.filter((s) => s.action.includes('retired'))));
    check('改过的留着、例子跟着留,说为什么', act('chinese-tutor/预习') === 'kept-retired' && act('chinese-tutor/预习.例子') === 'kept-retired' && existsSync(join(dir('chinese-tutor'), '预习.例子.md')) && readFileSync(join(dir('chinese-tutor'), '预习.md'), 'utf8').includes('家长加的一句') && steps.find((s) => s.key === 'chinese-tutor/预习')?.note === '出厂已经合成「课本」');
    check('英语预习、复习也退役,三科都有课本', act('english-tutor/预习') === 'retired' && act('english-tutor/复习') === 'retired' && act('english-tutor/课本') === 'latest' && act('math-tutor/课本') === 'latest' && act('chinese-tutor/课本') === 'latest', JSON.stringify(steps.filter((s) => s.key.startsWith('english-tutor'))));
  }

  const { readLecture } = await import('../src/runtime/lecture.ts');
  const { default: sample } = await import('../grades/grade-2/examples/2026-10-27-pingjunfen.ts');
  const sampleDir = join(source.dir, 'examples', sample.id);
  const lesson = await readLecture({ dirs: { bundles: join(source.dir, 'examples') } }, sample.id);
  const sceneJson = JSON.parse(readFileSync(join(sampleDir, 'scene.json'), 'utf8'));
  const lessonManifest = JSON.parse(readFileSync(join(sampleDir, 'manifest.json'), 'utf8'));
  check('平均分样例可读取、已烤画面、讲稿与源一致', lesson?.baked && lesson.subject === '数学' && isDeepStrictEqual(sceneJson.skeletons, sample.skeletons) && lessonManifest.steps.every((step: { line: string }, i: number) => step.line === sample.steps![i].line));
  check('平均分样例配音齐全,没有失效引用', lessonManifest.steps.every((step: { audioSrc?: string; audioDurationMs?: number }) => step.audioSrc && existsSync(join(sampleDir, step.audioSrc)) && (step.audioDurationMs ?? 0) > 0));

  const good = readFileSync(join(root, '.cotutor/shipped.json'), 'utf8');
  const broken = JSON.parse(good);
  broken.teachingPack.grade = 3;
  writeFileSync(join(root, '.cotutor/shipped.json'), JSON.stringify(broken));
  for (const [label, op] of [
    ['升级 activity', () => upgradeActivities(root)],
    ['恢复 activity', () => restoreActivity(root, 'math-tutor', '检查作业')],
    ['查看 activity 出厂差异', () => shippedActivityText('math-tutor', '检查作业', root)],
  ] as const) await rejects(`${label} 不回退到二年级`, op, /没有完整的 3/);
  const missing = await doctorWorkspace(root, { probeEnv: false });
  check('doctor 报缺失包而不崩溃', missing.checks.some((c) => c.name === 'teachingPack' && !c.ok && c.required));
  check('失败操作不改 activity', readFileSync(activity, 'utf8') === factoryActivity);
  writeFileSync(join(root, '.cotutor/shipped.json'), '{bad');
  await rejects('损坏记录不重建 hash', () => initWorkspace({ slug: 'kid', dir: root }), /出厂记录用不了/);
  const corrupt = await doctorWorkspace(root, { probeEnv: false });
  check('doctor 报损坏记录而不崩溃', corrupt.checks.some((c) => c.name === 'teachingPack' && !c.ok));
  check('损坏记录保留原样供修复', readFileSync(join(root, '.cotutor/shipped.json'), 'utf8') === '{bad');
} finally {
  rmSync(testHome, { recursive: true, force: true });
}
done();
