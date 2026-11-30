/** 家长体检与老师选同一篇。全库对照实际配置，涵盖扫不到的文件、保留下来的旧学期和合法的多册教材。 */
import { mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { check, done } from './_check.ts';

const home = await mkdtemp(join(tmpdir(), 'cotutor-vault-check-'));
process.env.HOME = home;
const { initWorkspace } = await import('../src/app/cli/init.ts');
const { loadWorkspace } = await import('../src/app/workspace.ts');
const { inspectVault } = await import('../src/app/vault-check.ts');
const { scanVault } = await import('../src/memory/vault.ts');
try {
  const { root } = await initWorkspace({ slug: 'ming', grade: 2 });
  const ws = loadWorkspace(root);
  const write = async (path: string, md: string) => {
    const file = join(ws.paths.vault, path);
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file, md);
  };
  const note = (head: string, body = '') => `---\n${head}\n---\n${body}\n`;
  const entry = (semester: string) => note(`cotutor: subject\nsubject: 数学\nsemester: ${semester}`);
  const subject = 'cotutor: textbook\nsubject: 数学\nsemester: 二年级上';
  await write('孩子.md', note('cotutor: profile\nsemester: 二年级上', '甲'.repeat(5000)));
  await write('其他档案.md', note('cotutor: profile'));
  await write('课程/A.md', entry('二年级上'));
  await write('课程/B.md', entry('二年级上'));
  await write('课程/旧学期.md', entry('一年级下'));
  await write('教材/第一册.md', note(subject));
  await write('教材/第二册.md', note(subject));
  await write('归属.md', note('cotutor: memory\nagent: math-tutor/检查作业'));
  await write('老师.md', note('cotutor: memory\nagent: math-tutor'));
  await write('共用A.md', note('cotutor: memory\nagent: all'));
  await write('共用B.md', note('cotutor: memory\nagent: all'));
  await write('没有这位.md', note('cotutor: memory\nagent: 不存在'));
  await write('没有这课.md', note('cotutor: memory\nagent: math-tutor/不存在'));
  await write('没填归属.md', note('cotutor: memory'));
  await write('未知.md', note('cotutor: profiles'));
  await write('空的种类.md', note('cotutor:'));
  await write('学科和学期.md', note('cotutor: subject\nsubject: 并无此科'));
  await write('坏文件头.md', '---\ncotutor: memory\nagent: all\n');
  await write('冒号.md', note('cotutor：memory'));
  await write('坏属性.md', note('cotutor: memory\nagent: math-tutor/没有此课\n其他字段漏冒号'));
  await write('引号.md', note('cotutor: memory\nagent: "all'));
  await write('两个键.md', note('cotutor: profile\ncotutor: nope'));
  await write('缺开头.md', 'cotutor: profile\n---\n');
  await write('家长随笔.md', '---\ntags:\n  - 家长\n家庭:\n  agent: 说明文字\n---\n正文里举例 cotutor: profile');
  await write('日记/2026-11-30.md', '## 数学 · 摆一摆\n');
  await write('计划/2026-W49.md', note('week: 2026-W49\nstatus: foo'));
  await write('计划/错放.md', note('cotutor: memory\nagent: all'));
  await write('.git/不查.md', note('cotutor: 坏'));
  await write('.obsidian/daily-notes.json', '{"folder":"旧日记","format":"YYYYMMDD"}');
  if (process.platform !== 'win32') {
    await writeFile(join(home, '外部.md'), note('cotutor: profile'));
    await symlink(join(home, '外部.md'), join(ws.paths.vault, '外部链接.md'));
  }
  const report = await inspectVault(ws, new Date(2026, 10, 30));
  const of = (path: string) => report.files.find((r) => r.path === path);
  const says = (path: string, word: string) => of(path)?.issues.some((i) => (i.detail + i.fix).includes(word));
  check('档案的选择与老师一致，有学期优先；重复双方都点名实际读哪篇', ['孩子.md', '其他档案.md'].every((p) => says(p, '老师读的是 孩子.md')) && report.semester === '二年级上');
  check('超长档案如实说明读哪头', says('孩子.md', '开头 4000 字'));
  check('同科同学期重复，同科旧学期、同学期多册均通过', says('课程/B.md', '老师读的是 课程/A.md') && ['课程/旧学期.md', '教材/第一册.md', '教材/第二册.md'].every((p) => of(p)?.issues.length === 0));
  check('老师与已安装的 activity 分开，all 只取第一篇', ['归属.md', '老师.md'].every((p) => of(p)?.issues.length === 0) && says('共用B.md', '共用A.md'));
  check('老师、activity、空归属都指出修法', ['没有这位.md', '没有这课.md', '没填归属.md'].every((p) => says(p, '老师/activity')));
  check('未知与空种类，缺学期与未知学科', says('未知.md', '认不出') && says('空的种类.md', '认不出') && says('学科和学期.md', 'subject') && says('学科和学期.md', 'semester'));
  check('前后分隔符、全角冒号、未配对引号、重复键都有修法', [['缺开头.md', '第一行'], ['坏文件头.md', '末尾缺'], ['冒号.md', '顶格'], ['引号.md', '引号'], ['坏属性.md', '键: 值'], ['两个键.md', '重复写']].every(([p, w]) => says(p, w)));
  check('普通 Obsidian 元数据与日记照常通过，隐藏条目与外链不列', of('家长随笔.md')?.issues.length === 0 && of('日记/2026-11-30.md')?.issues.length === 0 && !of('.git/不查.md') && !of('外部链接.md'));
  check('计划按日期读取，错放带类型的笔记给出位置；日记设置点到对应文件', says('计划/2026-W49.md', 'status') && says('计划/错放.md', '不会参与选篇') && says('.obsidian/daily-notes.json', 'YYYY-MM-DD'));
  check('doctor 采用同一条按文件的原因与修法', report.checks.some((c) => c.name === 'vault.file.没有这位.md' && c.detail.includes(of('没有这位.md')!.issues[0].detail) && c.fix === of('没有这位.md')!.issues[0].fix));
  const { files, notes } = await scanVault(ws);
  check('运行时照旧跳过日记计划，没有把坏文件头读成档案', !files.includes('计划/错放.md') && !files.includes('日记/2026-11-30.md') && !notes.some((n) => n.path === '坏文件头.md'));
} finally {
  await rm(home, { recursive: true, force: true });
}
done();
