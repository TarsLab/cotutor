/** init 幂等补缺、老师文件是拷贝;doctor 把缺文件、坏配置、坏账本摆到明面。 */
import { chmodSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readlinkSync, realpathSync, renameSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { check, done } from './_check.ts';
// 包根 skills/:不能静态 import skills.ts(它会带进 workspace.ts,HOME 得先注入再动态 import)
const PACKAGE_SKILLS_DIR = join(import.meta.dirname, '..', 'skills');

const home = realpathSync(mkdtempSync(join(tmpdir(), 'cotutor-init-home-')));
process.env.HOME = home;
// 这台电脑配好了百炼(没配时 doctor 的 bailian 是红的必需项)
mkdirSync(join(home, '.config', 'cotutor'), { recursive: true });
writeFileSync(join(home, '.config', 'cotutor', 'bailian.json'), JSON.stringify({ apiKey: 'sk-test0000000000000000', workspaceId: 'llm-test' }));
delete process.env.COTUTOR_WORKSPACE;
const originalCwd = process.cwd();

const { initWorkspace } = await import('../src/app/cli/init.ts');
const { doctorWorkspace } = await import('../src/app/cli/doctor.ts');
const { PACKAGE_AGENTS_DIR } = await import('../src/app/cli/skeleton.ts');

try {
  const r1 = await initWorkspace({ slug: 'ming', name: '小明' });
  const ws = join(home, 'cotutor', 'ming');
  const vault = join(home, 'cotutor', 'ming-vault');
  check('缺省建在 ~/cotutor/<slug>', r1.root === ws && existsSync(ws), r1.root);
  check('vault 和 workspace 分开(2026-11-09):缺省建在旁边的 <slug>-vault,paths.vault 写成 ~/…;档案、参考在 vault 里,不在 workspace 根', existsSync(join(vault, '孩子.md')) && existsSync(join(vault, '参考', 'README.md')) && !existsSync(join(ws, '孩子.md')) && !existsSync(join(ws, '参考')) && (JSON.parse(readFileSync(join(ws, 'cotutor.json'), 'utf8')) as { paths: Record<string, string> }).paths.vault === '~/cotutor/ming-vault', readFileSync(join(ws, 'cotutor.json'), 'utf8').slice(0, 400));
  check('init 说 vault 在哪、不用装 Obsidian', r1.steps.some((s) => s.item.endsWith('cotutor/ming-vault') && s.action === 'created') && r1.suggestions.some((l) => l.includes('ming-vault') && l.includes('不用装 Obsidian')), JSON.stringify(r1.suggestions));
  check('骨架目录齐(.qwen/ 退役,不建)', ['agents', 'ledger', 'conversations', 'bundles'].every((d) => existsSync(join(ws, d))) && !existsSync(join(ws, 'scenes')) && !existsSync(join(ws, 'snaps')) && !existsSync(join(ws, '.qwen')));
  check('老师目录齐', ['math-tutor', 'chinese-tutor', 'english-tutor'].every((n) => existsSync(join(ws, 'agents', n, '.gitkeep'))));
  check('老师文件不出厂了(2026-11-16):只有老师的家,activity 是拷贝、内容同本包', !existsSync(join(ws, 'agents', 'math-tutor.md')) && readFileSync(join(ws, 'agents', 'math-tutor', 'activities', '检查作业.md'), 'utf8') === readFileSync(join(PACKAGE_AGENTS_DIR, 'math-tutor', 'activities', '检查作业.md'), 'utf8'));
  check('出厂 hash 记下(activity)', (JSON.parse(readFileSync(join(ws, '.cotutor', 'shipped.json'), 'utf8')) as { activities: Record<string, { hash: string }> }).activities['math-tutor/检查作业'].hash.startsWith('sha256:'));
  check('产物账本空文件在', existsSync(join(ws, 'ledger', 'artifacts.jsonl')));
  const skillMd = readFileSync(join(ws, '.agents', 'skills', 'cotutor-home', 'SKILL.md'), 'utf8');
  check('首页技能出厂(机器件):SKILL.md 有 frontmatter、和包里 skills/ 一致,references/ 有两种牌;板书技能 cotutor-board 不出厂了(2026-11-17)', skillMd.startsWith('---\nname: cotutor-home\ndescription: ') && existsSync(join(ws, '.agents', 'skills', 'cotutor-home', 'references', 'tutor.md')) && skillMd === readFileSync(join(PACKAGE_SKILLS_DIR, 'cotutor-home', 'SKILL.md'), 'utf8') && !existsSync(join(ws, '.agents', 'skills', 'cotutor-board')));
  const analyzeMd = readFileSync(join(ws, '.agents', 'skills', 'cotutor-analyze', 'SKILL.md'), 'utf8');
  check('analyze 技能出厂(2026-09-15):手写 SKILL.md + 生成的 references/命令与文件.md(命令行从 usage 取、文件名从 conversationFiles 取)', analyzeMd.startsWith('---\nname: cotutor-analyze\ndescription: ') && readFileSync(join(ws, '.agents', 'skills', 'cotutor-analyze', 'references', '命令与文件.md'), 'utf8').includes('cotutor replay <老师> <job>') && readFileSync(join(ws, '.agents', 'skills', 'cotutor-analyze', 'references', '命令与文件.md'), 'utf8').includes('<日期>.<job>.run.json'));
  const tuneRef = readFileSync(join(ws, '.agents', 'skills', 'cotutor-tune', 'references', '字段.md'), 'utf8');
  check('tune 技能出厂(2026-09-15):手写 SKILL.md + 生成的 references/字段.md(tutors 字段与政策缺省从契约取、老师怎么教在 activity 里)', readFileSync(join(ws, '.agents', 'skills', 'cotutor-tune', 'SKILL.md'), 'utf8').startsWith('---\nname: cotutor-tune\ndescription: ') && tuneRef.includes('| `display` | 必需 |') && tuneRef.includes('| `contextPack.entryChars` | 必需 | 4000 |') && tuneRef.includes('老师文件 agents/<name>.md 2026-11-16 起不读了') && tuneRef.includes('cotutor add <老师名>'));
  const claudeTo = readlinkSync(join(ws, '.claude', 'skills'));
  // Windows 上是目录联接(不要权限),读回绝对路径;别处是相对链
  const linkOk = process.platform === 'win32' ? resolve(claudeTo.replace(/^\\\\\?\\/, '')).toLowerCase() === resolve(ws, '.agents', 'skills').toLowerCase() : claudeTo === join('..', '.agents', 'skills');
  check('Claude Code 的 .claude/skills 链到 .agents/skills(相对链;Windows 上是目录联接),读得到同一份', lstatSync(join(ws, '.claude', 'skills')).isSymbolicLink() && linkOk && readFileSync(join(ws, '.claude', 'skills', 'cotutor-home', 'SKILL.md'), 'utf8') === skillMd);
  check('cotutor-vault 不再出厂(2026-10-30)', !existsSync(join(ws, '.agents', 'skills', 'cotutor-vault')));
  {
    // 旧 workspace:出厂记录里有退役的机器件 → upgrade 删目录、删记录
    const { upgradeSkills } = await import('../src/app/cli/skills.ts');
    const manifestFile = join(ws, '.cotutor', 'shipped.json');
    const before = readFileSync(manifestFile, 'utf8');
    const m = JSON.parse(before) as { skills: Record<string, unknown> };
    m.skills['cotutor-vault'] = { hash: 'sha256:old', version: '0.0.0' };
    writeFileSync(manifestFile, JSON.stringify(m));
    mkdirSync(join(ws, '.agents', 'skills', 'cotutor-vault'), { recursive: true });
    writeFileSync(join(ws, '.agents', 'skills', 'cotutor-vault', 'SKILL.md'), '---\nname: cotutor-vault\n---\n');
    const steps = await upgradeSkills(ws);
    const after = JSON.parse(readFileSync(manifestFile, 'utf8')) as { skills: Record<string, unknown> };
    check('upgrade 删掉退役的 cotutor-vault:目录与出厂记录都没了', steps.some((s) => s.name === 'cotutor-vault' && s.action === 'retired') && !existsSync(join(ws, '.agents', 'skills', 'cotutor-vault')) && !('cotutor-vault' in after.skills), JSON.stringify(steps.filter((s) => s.action !== 'latest')));
    // drawtell-*(2026-10-31 改名 chalk-*):没改过的删,家长改过的留着、不再记在出厂清单里
    const { dirHash } = await import('../src/app/cli/skills.ts');
    const m2 = JSON.parse(readFileSync(manifestFile, 'utf8')) as { skills: Record<string, unknown> };
    for (const n of ['drawtell-scene', 'drawtell-cli']) {
      mkdirSync(join(ws, '.agents', 'skills', n), { recursive: true });
      writeFileSync(join(ws, '.agents', 'skills', n, 'SKILL.md'), `---\nname: ${n}\n---\n`);
      m2.skills[n] = { hash: await dirHash(join(ws, '.agents', 'skills', n)), version: '0.2.0' };
    }
    writeFileSync(join(ws, '.agents', 'skills', 'drawtell-cli', 'SKILL.md'), '---\nname: drawtell-cli\n---\n家长加的一行\n');
    writeFileSync(manifestFile, JSON.stringify(m2));
    const steps2 = await upgradeSkills(ws);
    const after2 = JSON.parse(readFileSync(manifestFile, 'utf8')) as { skills: Record<string, unknown> };
    check('drawtell-*:没改过的删,改过的留着(kept-custom),出厂记录都去掉', steps2.some((s) => s.name === 'drawtell-scene' && s.action === 'retired') && !existsSync(join(ws, '.agents', 'skills', 'drawtell-scene')) && steps2.some((s) => s.name === 'drawtell-cli' && s.action === 'kept-custom') && existsSync(join(ws, '.agents', 'skills', 'drawtell-cli', 'SKILL.md')) && !('drawtell-scene' in after2.skills) && !('drawtell-cli' in after2.skills), JSON.stringify(steps2.filter((s) => s.action !== 'latest')));
    rmSync(join(ws, '.agents', 'skills', 'drawtell-cli'), { recursive: true, force: true });
    writeFileSync(manifestFile, before);
  }
  check('做课包的四个 chalk-* 拷进 .agents/skills/,hash 记下', existsSync(join(ws, '.agents', 'skills', 'chalk-scene', 'SKILL.md')) && existsSync(join(ws, '.agents', 'skills', 'chalk-teaching', 'models-index.md')) && (JSON.parse(readFileSync(join(ws, '.cotutor', 'shipped.json'), 'utf8')) as { skills: Record<string, { hash: string }> }).skills['chalk-verify'].hash.startsWith('sha256:'));
  check('出厂主题拷进 themes/default/,hash 记下', existsSync(join(ws, 'themes', 'default', 'theme.json')) && existsSync(join(ws, 'themes', 'default', 'kid.css')) && (JSON.parse(readFileSync(join(ws, '.cotutor', 'shipped.json'), 'utf8')) as { themes: Record<string, { hash: string }> }).themes.default.hash.startsWith('sha256:'));
  check('不再建 drawtell 壳(做课包是 cotutor chalk)', !existsSync(join(ws, '.cotutor', 'drawtell')));
  check('没有画图老师(2026-10-07 删了):老师表、运行时、老师文件都没有', !('scene-maker' in (JSON.parse(readFileSync(join(ws, 'cotutor.json'), 'utf8')) as { tutors: Record<string, unknown> }).tutors) && !('claude-scene' in (JSON.parse(readFileSync(join(ws, 'cotutor.json'), 'utf8')) as { runtimes: Record<string, unknown> }).runtimes) && !existsSync(join(ws, 'agents', 'scene-maker.md')));
  const cfg = JSON.parse(readFileSync(join(ws, 'cotutor.json'), 'utf8')) as { kid: { slug: string; name?: string } };
  check('cotutor.json 模板带 slug 与名', cfg.kid.slug === 'ming' && cfg.kid.name === '小明');
  {
    const file = join(ws, 'cotutor.json');
    const before = readFileSync(file, 'utf8');
    const legacy = JSON.parse(before);
    legacy.runtimes.old = { run: ['/no/claude', '-p', '{prompt}'], resume: ['/no/claude', '--resume', '{session}', '{prompt}'] };
    legacy.runtimes.default = 'old';
    legacy.proxy = 'http://127.0.0.1:7890';
    writeFileSync(file, JSON.stringify(legacy));
    const retired = await doctorWorkspace(ws, { probeEnv: false, env: {} });
    check('旧配置仍能读;缺省运行时是命令行的时点名怎么改,不检查旧代理', retired.checks.some((c) => c.name === 'runtime.old' && !c.ok && c.required && c.detail.includes('不再支持') && c.detail.includes('api')) && !retired.checks.some((c) => c.name === 'proxy'));
    legacy.runtimes.default = 'api';
    writeFileSync(file, JSON.stringify(legacy));
    const unused = await doctorWorkspace(ws, { probeEnv: false, env: {} });
    check('闲置的旧运行时只提醒,不是必需项', unused.checks.some((c) => c.name === 'runtime.old' && !c.required));
    legacy.tutors['math-tutor'].runtime = 'old';
    writeFileSync(file, JSON.stringify(legacy));
    const tutor = await doctorWorkspace(ws, { probeEnv: false, env: {} });
    check('老师单独指定了退役运行时也报必需失败', tutor.checks.some((c) => c.name === 'runtime.old' && c.required && !c.ok));
    writeFileSync(file, before);
  }
  check('家规不再出厂(老师要知道的都在老师文件与技能里)', !existsSync(join(ws, 'CLAUDE.md')) && !existsSync(join(ws, 'QWEN.md')));
  check('用户配置指过来', (JSON.parse(readFileSync(join(home, '.config', 'cotutor', 'config.json'), 'utf8')) as { workspace: string }).workspace === ws);
  check('首跑全部 created', r1.steps.every((s) => s.action === 'created'), JSON.stringify(r1.steps.filter((s) => s.action !== 'created')));

  writeFileSync(join(ws, 'QWEN.md'), '# 我家的规矩');
  const r2 = await initWorkspace({ slug: 'ming' });
  check('同一个称呼重跑照常', (await initWorkspace({ slug: 'ming', name: '小明' })).root === ws);
  const other = await initWorkspace({ slug: 'ming', name: '豆豆' }).then(() => '', (e: Error) => e.message);
  check('称呼对不上(别的孩子推出了同一个短名):init 拦下,不装进第一个孩子的文件夹', other.includes('「小明」') && other.includes('换个短名') && JSON.parse(readFileSync(join(ws, 'cotutor.json'), 'utf8')).kid.name === '小明', other);
  check('重跑没有 created', r2.steps.every((s) => s.action !== 'created'), JSON.stringify(r2.steps.filter((s) => s.action === 'created')));
  check('家长自建的家规,init 不动', readFileSync(join(ws, 'QWEN.md'), 'utf8') === '# 我家的规矩');
  unlinkSync(join(ws, 'QWEN.md'));
  writeFileSync(join(ws, '.agents', 'skills', 'cotutor-home', 'references', 'gone.md'), '退役的牌');
  writeFileSync(join(ws, '.agents', 'skills', 'chalk-cli', 'SKILL.md'), '家长改过');
  const r2b = await initWorkspace({ slug: 'ming' });
  check('机器件重跑按包里覆盖(家长改了也刷);家长的 skill 不动', readFileSync(join(ws, '.agents', 'skills', 'chalk-cli', 'SKILL.md'), 'utf8') === '家长改过' && !existsSync(join(ws, '.agents', 'skills', 'cotutor-home', 'references', 'gone.md')), JSON.stringify(r2b.steps.filter((s) => s.action === 'replaced')));

  const r3 = await initWorkspace({ slug: 'hong', dir: join(home, 'elsewhere') });
  check('--dir 覆盖缺省位置', r3.root === join(home, 'elsewhere') && existsSync(join(home, 'elsewhere', 'cotutor.json')));
  check('用户配置已指向别处 → kept', r3.steps.find((s) => s.item === 'user-config')?.action === 'kept');

  const d1 = await doctorWorkspace(ws, { probeEnv: false });
  check('健康workspace体检通过', d1.ok, JSON.stringify(d1.checks.filter((c) => c.required && !c.ok)));
  // vault(2026-09-17):档案与入口文件按属性找;init 补的档案模板带 cotutor: profile,学期没填 doctor 提醒
  check('init 补的档案带 cotutor: profile', readFileSync(join(vault, '孩子.md'), 'utf8').startsWith('---\ncotutor: profile\n'));
  const vp = d1.checks.find((c) => c.name === 'vault.profile');
  check('doctor:档案在但算不出学期 → 提醒写 school_start;入口文件先指回档案', vp?.ok === false && vp.fix?.includes('school_start') === true && d1.checks.find((c) => c.name === 'vault.entry.math-tutor')?.fix === '先让档案算得出学期(见 vault.profile)', JSON.stringify(vp));
  writeFileSync(join(vault, '孩子.md'), '---\ncotutor: profile\nsemester: 二年级上\n---\n\n小明\n');
  mkdirSync(join(vault, '课程', '二年级上'), { recursive: true });
  writeFileSync(join(vault, '课程', '二年级上', '数学.md'), '---\ncotutor: subject\nsubject: 数学\nsemester: 二年级上\n---\n\n会凑十\n');
  const dv = await doctorWorkspace(ws, { probeEnv: false });
  const zhEntry = dv.checks.find((c) => c.name === 'vault.entry.chinese-tutor');
  check('doctor:档案齐了;数学有入口文件,语文没有 → 入口文件可选(2026-10-30),算过,说想写的话建哪、写什么属性', dv.checks.find((c) => c.name === 'vault.profile')?.ok === true && dv.checks.find((c) => c.name === 'vault.entry.math-tutor')?.ok === true && zhEntry?.ok === true && zhEntry.detail.includes('可选') && zhEntry.detail.includes('课程/二年级上/语文.md') && zhEntry.detail.includes('subject: 语文'), JSON.stringify(zhEntry));
  check('doctor:每个 agent 查记忆文件,还没有不算错、说会建在哪', ['math-tutor', 'chinese-tutor'].every((n) => dv.checks.some((c) => c.name === `vault.memory.${n}` && c.ok)) && dv.checks.find((c) => c.name === 'vault.memory.chinese-tutor')?.detail.includes('记忆/语文老师.md') === true);
  const again = await initWorkspace({ slug: 'ming' });
  check('doctor:vault 分开 → vault.separate 过', dv.checks.find((c) => c.name === 'vault.separate')?.ok === true, JSON.stringify(dv.checks.find((c) => c.name === 'vault.separate')));
  {
    // vault 放哪:不能在孩子的 cotutor 文件夹里、不能把 cotutor 文件夹装进去、不能和别的孩子共用;已有的再给 --vault 对不上就报错,不悄悄换
    const { UsageError } = await import('../src/app/workspace.ts');
    const refused = async (o: Parameters<typeof initWorkspace>[0], re: RegExp): Promise<boolean> => {
      try {
        await initWorkspace(o);
        return false;
      } catch (err) {
        return err instanceof UsageError && re.test(err.message);
      }
    };
    check('--vault 在孩子的 cotutor 文件夹里:拒', await refused({ slug: 'lan', vault: join(home, 'cotutor', 'lan', 'notes') }, /不能放在孩子的 cotutor 文件夹里/) && !existsSync(join(home, 'cotutor', 'lan')));
    check('--vault 把 cotutor 文件夹装进去:拒', await refused({ slug: 'lan', vault: join(home, 'cotutor') }, /不能放在笔记文件夹\(vault\)里面/));
    check('--vault 用别的孩子的 vault:拒(一孩一 vault)', await refused({ slug: 'lan', vault: vault }, /一个孩子一个笔记文件夹/));
    check('--vault 在别的孩子的 cotutor 文件夹里:拒', await refused({ slug: 'lan', vault: join(ws, 'notes') }, /别的孩子的 cotutor 文件夹/));
    check('短名撞上别的孩子的 vault(init ming-vault):拒,不在 vault 里建 workspace', await refused({ slug: 'ming-vault' }, /的笔记文件夹里/) && !existsSync(join(vault, 'cotutor.json')));
    check('已有的 workspace 再给别的 --vault:拒,不改向', await refused({ slug: 'ming', vault: join(home, 'other-vault') }, /不换笔记文件夹/));
    const lib = join(home, 'Obsidian', '家');
    mkdirSync(lib, { recursive: true });
    writeFileSync(join(lib, '读书笔记.md'), '家长自己的');
    const r4 = await initWorkspace({ slug: 'lan', vault: lib, grade: 2 });
    const lanCfg = JSON.parse(readFileSync(join(r4.root, 'cotutor.json'), 'utf8')) as { paths: Record<string, string> };
    check('--vault 指家长已有的库:用它(exists),档案补进去,家长的笔记不动', lanCfg.paths.vault === '~/Obsidian/家' && r4.steps.some((s) => s.item.endsWith('Obsidian/家') && s.action === 'exists') && readFileSync(join(lib, '孩子.md'), 'utf8').includes('cotutor: profile') && readFileSync(join(lib, '读书笔记.md'), 'utf8') === '家长自己的', JSON.stringify(lanCfg.paths));
    check('同一个 --vault 再跑:照常', (await initWorkspace({ slug: 'lan', vault: lib })).root === r4.root);
    rmSync(r4.root, { recursive: true, force: true });
    // 旧版的布局(没写 paths.vault,vault 就是根):照旧能用,init 不改,doctor 说怎么分
    const old = join(home, 'oldkid');
    await initWorkspace({ slug: 'oldkid', dir: old });
    const oldFile = join(old, 'cotutor.json');
    const oldCfg = JSON.parse(readFileSync(oldFile, 'utf8')) as { paths: Record<string, string> };
    oldCfg.paths = {};
    writeFileSync(oldFile, JSON.stringify(oldCfg));
    const r5 = await initWorkspace({ slug: 'oldkid', dir: old });
    check('旧布局再 init:vault 照旧是根(kept),档案补在根', r5.steps.some((s) => s.item === 'vault' && s.action === 'kept') && existsSync(join(old, '孩子.md')), JSON.stringify(r5.steps.filter((s) => s.item.includes('vault') || s.item.includes('孩子'))));
    const sep5 = (await doctorWorkspace(old, { probeEnv: false })).checks.find((c) => c.name === 'vault.separate');
    check('旧布局:doctor 的 vault.separate 不过、不是必需项、交给人,说怎么分', sep5?.ok === false && !sep5.required && sep5.human === true && !sep5.cmd && sep5.detail.includes('旧版') && sep5.fix?.includes('paths.vault') === true && sep5.fix.includes('~/oldkid-vault'), JSON.stringify(sep5));
    rmSync(old, { recursive: true, force: true });
    rmSync(`${old}-vault`, { recursive: true, force: true });
  }
  check('init 再跑:档案按属性认出来,不再补', again.steps.some((x) => x.item.endsWith('孩子.md') && x.action === 'exists'), JSON.stringify(again.steps.filter((x) => x.item.includes('孩子'))));
  check('doctor 查首页技能(机器件,必需)', d1.checks.some((c) => c.name === 'skill.cotutor-home' && c.ok && c.required));
  check('老师的家都查了(三位),不再查老师文件', d1.checks.filter((c) => c.name.startsWith('tutor.') && c.name.endsWith('.home')).length === 3 && !d1.checks.some((c) => c.name.endsWith('.file')));
  check('doctor 不再报老师讲哪几种卡(课里的卡 2026-11-17 删了)', !d1.checks.some((c) => c.name.endsWith('.cards')));
  {
    // 学科色:手写的颜色白字压不住,doctor 提示;压得住的不说
    const cfgPath = join(ws, 'cotutor.json'), before = readFileSync(cfgPath, 'utf8');
    const cfg = JSON.parse(before); cfg.tutors['english-tutor'].color = '#d9a520'; cfg.tutors['chinese-tutor'].color = '#a33a2a';
    writeFileSync(cfgPath, JSON.stringify(cfg, null, 2));
    const dc = await doctorWorkspace(ws, { probeEnv: false });
    const light = dc.checks.find((c) => c.name === 'tutors.english-tutor.color');
    check('doctor:学科色太浅(黄 2.25)提示、说怎么改;深的不说;不算必需', light?.ok === false && !light.required && light.detail.includes('2.25') && !dc.checks.some((c) => c.name === 'tutors.chinese-tutor.color'), JSON.stringify(light));
    writeFileSync(cfgPath, before);
  }
  {
    // 实时老师的嘴:音色写错(这个模型不认)提示,写对的报谁用什么;都没写也报(用出厂的)
    const cfgPath = join(ws, 'cotutor.json'), before = readFileSync(cfgPath, 'utf8');
    const cfg = JSON.parse(before); cfg.live = { voices: { 'chinese-tutor': 'Serena', 'math-tutor': 'Bella' } };
    writeFileSync(cfgPath, JSON.stringify(cfg, null, 2));
    const dl = await doctorWorkspace(ws, { probeEnv: false });
    const lv = dl.checks.find((c) => c.name === 'live.voices');
    cfg.live.voices['math-tutor'] = 'Theo Calm';
    writeFileSync(cfgPath, JSON.stringify(cfg, null, 2));
    const lv2 = (await doctorWorkspace(ws, { probeEnv: false })).checks.find((c) => c.name === 'live.voices');
    writeFileSync(cfgPath, before);
    const lv0 = d1.checks.find((c) => c.name === 'live.voices');
    check('doctor:嘴的音色写错提示(不认的点名、说去哪换、不算必需);写对了报谁用什么;都没写报出厂的', lv?.ok === false && !lv.required && lv.detail.includes('math-tutor 的「Bella」') && !lv.detail.includes('Serena」') && Boolean(lv.fix) && lv2?.ok === true && lv2.detail.includes('math-tutor 用 Theo Calm') && lv0?.ok === true && lv0.detail.includes('english-tutor 用 Theo Calm') && lv0.detail.includes('math-tutor 用 Andre'), JSON.stringify([lv, lv2, lv0]));
  }
  check('doctor 查主题:清单过契约、出厂件最新', d1.checks.some((c) => c.name === 'theme.manifest' && c.ok) && d1.checks.some((c) => c.name === 'theme.default.origin' && c.ok));
  check('doctor 查 skill 与做课包的 Chrome', d1.checks.filter((c) => c.name.startsWith('skill.') && c.ok).length === 10 && !d1.checks.some((c) => c.name === 'skill.cotutor-vault' || c.name === 'skill.cotutor-board') && d1.checks.some((c) => c.name === 'skill.cotutor-home' && c.required) && !d1.checks.some((c) => c.name === 'skill.cotutor-prep') && d1.checks.filter((c) => c.name.startsWith('skill.chalk-') && !c.required).length === 4 && !d1.checks.some((c) => c.name === 'drawtell') && d1.checks.some((c) => c.name === 'chalk.chrome' && !c.required), JSON.stringify(d1.checks.filter((c) => c.name.startsWith('skill.') || c.name.startsWith('chalk')).map((c) => [c.name, c.ok])));
  check('不再查 .qwen 链', !d1.checks.some((c) => c.name.endsWith('.qwen')));
  check('git 是建议', d1.checks.some((c) => c.name === 'git' && !c.ok && !c.required));

  // 旧 workspace 里家长改过的老师文件:不删,doctor 提一句,init 不动
  const old = join(ws, 'agents', 'math-tutor.md');
  writeFileSync(old, '---\nname: math-tutor\n---\n再温柔一点。\n');
  await initWorkspace({ slug: 'ming' });
  check('旧老师文件 init 不动', readFileSync(old, 'utf8').includes('再温柔一点'));
  check('doctor 提一句旧老师文件不再读', (await doctorWorkspace(ws, { probeEnv: false })).checks.some((c) => c.name === 'tutor.files' && c.ok && c.detail.includes('agents/math-tutor.md')));
  unlinkSync(old);

  {
    // 老布局(2026-10-30 之前):老师文件在 .claude/agents/、技能在 .claude/skills/(实体目录)→ init / upgrade 原样挪过去
    const { migrateLayout } = await import('../src/app/cli/migrate.ts');
    const claude = join(ws, '.claude');
    rmSync(join(claude, 'skills'));
    renameSync(join(ws, '.agents', 'skills'), join(claude, 'skills'));
    mkdirSync(join(claude, 'skills', 'my-notes'));
    writeFileSync(join(claude, 'skills', 'my-notes', 'SKILL.md'), '---\nname: my-notes\n---\n家长自己的\n');
    // 旧版的老师文件(2026-11-16 起不读了,搬家照样原样搬)
    const link = join(ws, 'agents', 'math-tutor.md');
    for (const n of ['math-tutor', 'chinese-tutor', 'english-tutor']) writeFileSync(join(ws, 'agents', `${n}.md`), `---\nname: ${n}\n---\n${n === 'math-tutor' ? '再温柔一点。' : '旧的'}\n`);
    mkdirSync(join(claude, 'agents'));
    for (const n of ['math-tutor', 'chinese-tutor', 'english-tutor']) renameSync(join(ws, 'agents', `${n}.md`), join(claude, 'agents', `${n}.md`));
    writeFileSync(join(claude, 'settings.local.json'), '{}\n');
    // 不再用的机器文件(2026-10-31 配音的缓存合成 .cotutor/tts/ 一份)
    mkdirSync(join(ws, '.cotutor', 'tts-preview'), { recursive: true });
    writeFileSync(join(ws, '.cotutor', 'tts-preview', 'a.mp3'), 'x');
    mkdirSync(join(ws, '.cotutor', 'dictation-say'), { recursive: true });
    writeFileSync(join(ws, '.cotutor', 'tts-try.mp3'), 'x');
    mkdirSync(join(ws, '.cotutor', 'tts'), { recursive: true });
    writeFileSync(join(ws, '.cotutor', 'tts', 'b.mp3'), 'x');
    const dOld = await doctorWorkspace(ws, { probeEnv: false });
    check('老布局 → doctor 的 layout 必需失败,点名两处、附 refresh;链那项不过', !dOld.ok && dOld.checks.some((c) => c.name === 'layout' && c.required && !c.ok && c.detail.includes('.claude/agents/') && c.detail.includes('.claude/skills/') && c.fix?.includes('cotutor refresh') === true) && dOld.checks.some((c) => c.name === 'skills.claude' && !c.ok), JSON.stringify(dOld.checks.filter((c) => c.name === 'layout' || c.name === 'skills.claude')));
    const r = await initWorkspace({ slug: 'ming' });
    check('init 先搬家:改过的老师文件原样挪到 agents/,没被出厂件占位;老目录删掉', readFileSync(link, 'utf8').includes('再温柔一点') && r.steps.some((s) => s.item === 'agents/math-tutor.md' && s.action === 'moved') && r.steps.some((s) => s.item === '.claude/agents/' && s.action === 'removed') && !existsSync(join(claude, 'agents')), JSON.stringify(r.steps.filter((s) => s.action === 'moved' || s.action === 'removed' || s.item.startsWith('.claude'))));
    check('不再用的机器文件删掉,现用的配音缓存不碰', ['tts-preview', 'dictation-say', 'tts-try.mp3'].every((n) => !existsSync(join(ws, '.cotutor', n)) && r.steps.some((s) => s.item === `.cotutor/${n}` && s.action === 'removed')) && existsSync(join(ws, '.cotutor', 'tts', 'b.mp3')), JSON.stringify(r.steps.filter((s) => s.item.startsWith('.cotutor'))));
    check('技能连家长自己的一起挪进 .agents/skills/,.claude/skills 换成链;settings.local.json 不碰', existsSync(join(ws, '.agents', 'skills', 'my-notes', 'SKILL.md')) && existsSync(join(ws, '.agents', 'skills', 'cotutor-home', 'SKILL.md')) && lstatSync(join(claude, 'skills')).isSymbolicLink() && existsSync(join(claude, 'settings.local.json')));
    const dNew = await doctorWorkspace(ws, { probeEnv: false });
    check('搬完 doctor:没有 layout 项,链是绿的,旧老师文件提一句', !dNew.checks.some((c) => c.name === 'layout') && dNew.checks.some((c) => c.name === 'skills.claude' && c.ok) && dNew.checks.some((c) => c.name === 'tutor.files'), JSON.stringify(dNew.checks.filter((c) => !c.ok)));
    mkdirSync(join(claude, 'agents'));
    writeFileSync(join(claude, 'agents', 'math-tutor.md'), '旧的那份');
    const both = await migrateLayout(ws);
    check('新位置已有同名 → 不挪、点名,两份都在', both.some((s) => s.item === '.claude/agents/math-tutor.md' && s.action === 'kept') && readFileSync(link, 'utf8').includes('再温柔一点') && readFileSync(join(claude, 'agents', 'math-tutor.md'), 'utf8') === '旧的那份', JSON.stringify(both));
    rmSync(join(claude, 'agents'), { recursive: true });
    rmSync(join(ws, '.agents', 'skills', 'my-notes'), { recursive: true });
  }

  writeFileSync(join(ws, 'ledger', 'artifacts.jsonl'), '{"id":"a-1","kind":"课包","by":"scene-maker","at":"2026-09-08T16:30","status":"ready"}\n坏行\n');
  const d3 = await doctorWorkspace(ws, { probeEnv: false });
  check('账本坏行 → 必需失败并点名行号', !d3.ok && d3.checks.some((c) => c.name === 'ledger.artifacts' && !c.ok && c.detail.includes('第 2 行')));
  writeFileSync(join(ws, 'ledger', 'artifacts.jsonl'), '');

  writeFileSync(join(ws, 'cotutor.json'), '{ 坏');
  const d4 = await doctorWorkspace(ws, { probeEnv: false });
  check('配置坏 → 必需失败,不死', !d4.ok && d4.checks.some((c) => c.name === 'cotutor.json' && !c.ok && c.required));

  process.chdir(join(ws, 'agents', 'math-tutor'));
  const d5 = await doctorWorkspace(undefined, { probeEnv: false, env: {} });
  check('老师目录里跑 doctor 找到根', d5.root === ws && d5.source === 'cwd', JSON.stringify({ root: d5.root, source: d5.source }));
} finally {
  process.chdir(originalCwd);
  rmSync(home, { recursive: true, force: true });
}
{
  const { configTemplate } = await import('../src/app/cli/skeleton.ts');
  const tpl = JSON.parse(configTemplate({ slug: 'x', name: 'x', tutors: [] }));
  check('出厂运行时:缺省 api,还有 api-flash', Object.keys(tpl.runtimes).join() === 'default,api,api-flash' && tpl.runtimes.default === 'api' && tpl.runtimes.api.model === 'qwen4-max' && tpl.runtimes['api-flash'].model === 'qwen3.8-flash', JSON.stringify(tpl.runtimes));
}
// ---- 老 workspace 迁移(步 2):cotutor.json 是政策文件,机器不自动改,所以要算差异 + 只补缺 ----
{
  const { configGaps, upgradeConfig } = await import('../src/app/cli/migrate.ts');

  // 老版的 cotutor.json:还没有英语老师、没有 api-flash,缺省还是 Qwen Code(qwen 那条留着,升级不删也不改)
  const home2 = realpathSync(mkdtempSync(join(tmpdir(), 'cotutor-migrate-')));
  try {
    const r = await initWorkspace({ slug: 'ming', name: '小明', dir: join(home2, 'ws') });
    const ws = r.root;
    const cfgFile = join(ws, 'cotutor.json');
    const old = JSON.parse(readFileSync(cfgFile, 'utf8')) as Record<string, any>;
    delete old.tutors['english-tutor'];
    delete old.runtimes['api-flash'];
    old.runtimes.qwen = { run: ['qwen', '-m', 'qwen3.8-flash', '{prompt}'], resume: ['qwen', '--resume', '{session}', '{prompt}'] };
    old.policyDefaults = { replyMaxChars: 40 };
    old.runtimes.default = 'qwen';
    old.tutors['chinese-tutor'].enabled = false;
    old._note = '家长自己写的说明';
    // 2026-10-31 之前的模板写着配音命令(voxtell);家长自己加的键(myNote)不在不再用的表里
    old.tts = { say: ['voxtell', 'say', '{text}', '--voice', '{voice}', '--json', '-o', '{out}'], voices: ['voxtell', 'voices', '--json'] };
    old.myNote = '家长自己加的键';
    writeFileSync(cfgFile, `${JSON.stringify(old, null, 2)}\n`);
    // 那会儿英语老师还不存在:家、出厂记录都没有
    rmSync(join(ws, 'agents', 'english-tutor'), { recursive: true, force: true });
    const shipped = JSON.parse(readFileSync(join(ws, '.cotutor', 'shipped.json'), 'utf8')) as { tutors: Record<string, unknown> };
    delete shipped.tutors['english-tutor'];
    writeFileSync(join(ws, '.cotutor', 'shipped.json'), `${JSON.stringify(shipped, null, 2)}\n`);

    const gaps = await configGaps(old);
    check('差异三项:新老师 + api-flash + 不再用的 tts', gaps.map((g) => g.path).join(' ') === 'tutors.english-tutor runtimes.api-flash tts' && gaps[2].kind === 'retired' && gaps[2].detail.includes('不再用'), JSON.stringify(gaps.map((g) => g.path)));

    {
      // 课里的卡 2026-11-17 删了:老师条目里写着的 cards、policy.board 补缺时删掉
      const withCards = JSON.parse(JSON.stringify(old)) as Record<string, any>;
      withCards.tutors['chinese-tutor'].cards = ['text', 'read'];
      withCards.tutors['math-tutor'].policy = { board: 'off' };
      const cg = (await configGaps(withCards)).filter((g) => g.path.endsWith('.cards') || g.path.endsWith('.board'));
      check('写着 cards、policy.board 的老师 → 当不再用的删掉', cg.map((g) => `${g.kind}:${g.path}`).join() === 'retired:tutors.chinese-tutor.cards,retired:tutors.math-tutor.policy.board' && cg.every((g) => g.value === undefined), JSON.stringify(cg));
    }
    const d = await doctorWorkspace(ws, { probeEnv: false });
    const cap = d.checks.find((c) => c.name === 'captures');
    check('doctor:captures 还没拍过也绿(第一张时建),不是必需项', cap?.ok === true && cap.required === false && cap.detail.includes('还没有'), JSON.stringify(cap));
    const mig = d.checks.find((c) => c.name === 'config.migrate');
    check('doctor 点名 config.migrate,不是必需项(点名不拦体检)', mig !== undefined && !mig.ok && !mig.required && mig.detail.includes('english-tutor') && (mig.fix ?? '').includes('cotutor refresh --config'), JSON.stringify(mig));

    const before = readFileSync(cfgFile, 'utf8');
    const dry = await upgradeConfig(ws, { dryRun: true });
    check('--dry-run 列差异但不动文件', dry.gaps.length === 3 && !dry.applied && readFileSync(cfgFile, 'utf8') === before);

    const applied = await upgradeConfig(ws);
    const after = JSON.parse(readFileSync(cfgFile, 'utf8')) as Record<string, any>;
    check('补上之后:新老师、api-flash 都在', applied.applied && after.tutors['english-tutor'].display === '英语老师' && after.runtimes['api-flash']?.model === 'qwen3.8-flash');
    check('家长写过的一个都没动(每句字数、缺省运行时、关掉的老师、自己加的 --model、_note、自己加的键)', after.policyDefaults.replyMaxChars === 40 && after.runtimes.default === 'qwen' && after.tutors['chinese-tutor'].enabled === false && after.runtimes.qwen.run[2] === 'qwen3.8-flash' && after._note === '家长自己写的说明' && after.myNote === '家长自己加的键' && after.$schema === old.$schema);
    check('不再用的 tts 删掉了', !('tts' in after), JSON.stringify(Object.keys(after)));
    check('新老师的家跟着补上(老师文件不出厂了,不再建 .qwen 链)', !existsSync(join(ws, 'agents', 'english-tutor.md')) && !existsSync(join(ws, '.qwen', 'agents', 'english-tutor.md')) && existsSync(join(ws, 'agents', 'english-tutor', '.gitkeep')) && applied.installed.length > 0);

    const d2 = await doctorWorkspace(ws, { probeEnv: false });
    check('补完 doctor 的 config.migrate 与英语老师都绿(没配卡的配音音色只是提示)', d2.checks.find((c) => c.name === 'config.migrate')?.ok === true && d2.checks.filter((c) => c.name.startsWith('tutor.english-tutor') && !c.name.endsWith('.voice')).every((c) => c.ok));
    check('再补一次是空操作', (await upgradeConfig(ws)).gaps.length === 0);

    after.talk = { enabled: true };
    after.tutors['english-tutor'].extras = ['talk', 'dictation', 'talk'];
    after.tutors['english-tutor'].tiles = { talk: false };
    after.tutors['chinese-tutor'].extras = ['talk'];
    const oldTalk = JSON.stringify(after);
    writeFileSync(cfgFile, oldTalk);
    const preview = await upgradeConfig(ws, { dryRun: true });
    check('预览列出 talk 段和两位老师的旧入口', preview.gaps.map((g) => g.path).sort().join() === 'talk,tutors.chinese-tutor.extras,tutors.english-tutor.extras' && !preview.applied && readFileSync(cfgFile, 'utf8') === oldTalk);
    await upgradeConfig(ws);
    delete after.talk;
    after.tutors['english-tutor'].extras = ['dictation'];
    after.tutors['chinese-tutor'].extras = [];
    check('只移除 talk 段与旧入口，保留听写、显式空列表、口语方砖开关和其余原始配置', JSON.stringify(JSON.parse(readFileSync(cfgFile, 'utf8'))) === JSON.stringify(after));
    check('旧口语配置清完再 refresh --config 无改动', !(await upgradeConfig(ws)).applied);
  } finally {
    rmSync(home2, { recursive: true, force: true });
  }
}

// ---- .claude/skills 的链:按指到哪儿认(Windows 上的目录联接读回绝对路径);建不了就跳过,init 不停 ----
{
  const { linkClaudeSkills } = await import('../src/app/cli/skills.ts');
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'cotutor-link-')));
  try {
    mkdirSync(join(root, '.agents', 'skills'), { recursive: true });
    mkdirSync(join(root, '.claude'));
    symlinkSync(join(root, '.agents', 'skills'), join(root, '.claude', 'skills'), 'junction');
    check('已有的链是绝对路径、指到同一处(Windows 的目录联接就是这样)→ 认作已经有了', (await linkClaudeSkills(root)).action === 'exists');
    rmSync(join(root, '.claude', 'skills'));
    // 建不了链:拿只读的 .claude 模拟(Windows 上目录的只读不拦,root 也不拦,跳过)
    if (process.platform !== 'win32' && process.getuid?.() !== 0) {
      chmodSync(join(root, '.claude'), 0o555);
      const s = await linkClaudeSkills(root);
      chmodSync(join(root, '.claude'), 0o755);
      check('建不了链 → 跳过并说一句(不抛,init 不停)', s.action === 'kept' && (s.note ?? '').includes('建不了链(EACCES)') && !existsSync(join(root, '.claude', 'skills')), JSON.stringify(s));
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

// ---- doctor --json 给 agent 用:每条不过的要么能跑(cmd),要么要人来(human),INSTALL.md 靠这个分流 ----
{
  const slug = 'agentcheck';
  const ws = join(home, 'cotutor', slug);
  await initWorkspace({ slug, name: '测' });
  rmSync(join(ws, 'agents', 'math-tutor'), { recursive: true });
  rmSync(join(ws, '.agents', 'skills', 'cotutor-home'), { recursive: true });
  const bailianFile = join(home, '.config', 'cotutor', 'bailian.json');
  const bailianText = existsSync(bailianFile) ? readFileSync(bailianFile, 'utf8') : null;
  rmSync(bailianFile, { force: true });
  try {
    const r = await doctorWorkspace(ws, { probeEnv: true, firewall: false });
    const by = (name: string) => r.checks.find((c) => c.name === name);
    const failed = r.checks.filter((c) => !c.ok);
    check('每条不过的:有 cmd 或 human,不会两个都有', failed.length > 0 && failed.every((c) => Boolean(c.cmd) !== Boolean(c.human)), JSON.stringify(failed.filter((c) => Boolean(c.cmd) === Boolean(c.human))));
    check('过了的:没有 cmd 也没有 human', r.checks.filter((c) => c.ok).every((c) => !c.cmd && !c.human));
    check('百炼要人填:human,没有 cmd(不能让 agent 碰 key)', by('bailian')?.required === true && by('bailian')?.human === true && !by('bailian')?.cmd);
    check('PIN 家长定:human', by('server.access')?.human === true);
    check('老师的家没了:补缺的 init,带年级,缺省位置不写 --dir', /^cotutor init agentcheck --grade \d$/.test(by('tutor.math-tutor.home')?.cmd ?? ''), by('tutor.math-tutor.home')?.cmd);
    check('机器件技能没了:同一条 init', by('skill.cotutor-home')?.cmd === by('tutor.math-tutor.home')?.cmd, by('skill.cotutor-home')?.cmd);
    check('没装服务:cmd 带上体检时指的 --workspace', by('service')?.cmd === `cotutor service install --no-open --workspace "${join('$HOME', 'cotutor', 'agentcheck')}"`, by('service')?.cmd);
    check('没进 git:git init 指到 workspace', by('git')?.cmd === `git init "${join('$HOME', 'cotutor', 'agentcheck')}"`, by('git')?.cmd);
    check('cmd 里没有真的家目录(用户名不传给 agent 的厂商)', !r.checks.some((c) => c.cmd?.includes(home)), r.checks.find((c) => c.cmd?.includes(home))?.cmd);
    // cmd 跟着 workspace 从哪来走:不是 --workspace 指的就不带
    const viaEnv = await doctorWorkspace(undefined, { probeEnv: true, firewall: false, env: { ...process.env, COTUTOR_WORKSPACE: ws } });
    check('workspace 从环境变量来:cmd 不带 --workspace', viaEnv.checks.find((c) => c.name === 'service')?.cmd === 'cotutor service install --no-open', viaEnv.checks.find((c) => c.name === 'service')?.cmd);
    // 还没坏,但 brew upgrade 以后就坏了:要提醒,能自动修(只在 Mac 上写得出 plist)
    if (process.platform === 'darwin') {
      const { launchdPlist, serviceLogDir } = await import('../src/app/cli/service.ts');
      const brew = join(home, 'brew');
      const cellar = join(brew, 'Cellar', 'node', '1.2.3', 'bin', 'node');
      for (const f of [cellar, join(brew, 'opt', 'node', 'bin', 'node')]) { mkdirSync(join(f, '..'), { recursive: true }); writeFileSync(f, ''); }
      const bin = join(home, 'bin-cotutor.js');
      writeFileSync(bin, '');
      const plist = join(home, 'Library', 'LaunchAgents', 'com.tarslab.cotutor.agentcheck.plist');
      mkdirSync(join(plist, '..'), { recursive: true });
      const hostLike = { platform: 'darwin' as const, home, uid: 501, env: process.env, run: async () => ({ code: 0, stdout: '', stderr: '' }) };
      writeFileSync(plist, launchdPlist({ name: 'agentcheck', label: 'com.tarslab.cotutor.agentcheck', root: ws, logDir: serviceLogDir(hostLike, 'agentcheck'), path: '/usr/bin', args: [cellar, bin, 'serve', '--workspace', ws, '--log-dir', join(home, 'L')] }));
      const dn = (await doctorWorkspace(ws, { probeEnv: true, firewall: false })).checks.find((c) => c.name === 'service.node');
      check('服务写死了带版本号的 node:说清楚,能自动修', dn?.ok === false && dn.required === false && dn.cmd === `cotutor service install --no-open --workspace "${join('$HOME', 'cotutor', 'agentcheck')}"`, JSON.stringify(dn));
      rmSync(plist);
    }
    // 不在缺省位置的,init 要写 --dir
    const elsewhere = realpathSync(mkdtempSync(join(tmpdir(), 'cotutor-agentcheck-')));
    await initWorkspace({ slug, dir: elsewhere, name: '测' });
    rmSync(join(elsewhere, 'agents', 'math-tutor'), { recursive: true });
    const moved = await doctorWorkspace(elsewhere, { probeEnv: false });
    check('不在缺省位置:init 带 --dir', moved.checks.find((c) => c.name === 'tutor.math-tutor.home')?.cmd?.endsWith(`--dir "${elsewhere}"`) === true, moved.checks.find((c) => c.name === 'tutor.math-tutor.home')?.cmd);
    rmSync(elsewhere, { recursive: true, force: true });
  } finally {
    if (bailianText !== null) writeFileSync(bailianFile, bailianText);
    rmSync(ws, { recursive: true, force: true });
  }
  // 证书:mkcert -install 是人的事,做过了(根证书在)才能交给 agent 跑 cotutor cert
  const { mkcertReady, mkcertUntrusted } = await import('../src/app/cli/cert.ts');
  // mkcert 真实的 stderr。2026-11-07 Windows 上没人跑过 -install,cotutor cert 照样成功,这台电脑的浏览器却不信任
  check('没进系统信任:看得出来', mkcertUntrusted('Note: the local CA is not installed in the system trust store.\nRun "mkcert -install" for certificates to be trusted automatically ⚠️\n'));
  check('只差 Firefox、Java 的信任库:不算', !mkcertUntrusted('Note: the local CA is not installed in the Firefox trust store.\nRun "mkcert -install" for certificates to be trusted automatically ⚠️\n'));
  check('都信任了:不提', !mkcertUntrusted('Created a new certificate valid for the following names 📜\n'));
  const ca = realpathSync(mkdtempSync(join(tmpdir(), 'cotutor-caroot-')));
  check('mkcert 在、还没建根证书:不能自己签', await mkcertReady(async () => ca) === false);
  writeFileSync(join(ca, 'rootCA.pem'), 'x');
  check('根证书建过了:能自己签', await mkcertReady(async () => ca) === true);
  check('mkcert 不在:不能自己签,不抛', await mkcertReady(async () => { throw new Error('ENOENT'); }) === false);
  rmSync(ca, { recursive: true, force: true });
}

// ---- 证书的提示按系统说装法(2026-11-02:Windows 上原来也说 brew)----
{
  const { mkcertHint } = await import('../src/app/cli/cert.ts');
  const win = mkcertHint('win32');
  check('mkcert 装法:Mac 说 brew;Windows 说 winget、没有就下官方 exe,再 mkcert -install,不说 brew', mkcertHint('darwin').startsWith('brew install mkcert') && win.includes('winget install FiloSottile.mkcert') && win.includes('github.com/FiloSottile/mkcert/releases') && win.includes('mkcert -install') && !win.includes('brew'), win);
  check('mkcert 装法:Linux 说 apt 带上 libnss3-tools(这台电脑的 Chrome、Firefox 才认证书)', mkcertHint('linux').includes('apt install mkcert libnss3-tools') && mkcertHint('linux').includes('mkcert -install'), mkcertHint('linux'));
  const { trustCommand, trustPrompt } = await import('../src/app/cli/cert.ts');
  check('这台电脑信任根证书:Mac 信任到登录钥匙串(弹框输登录密码),不走 sudo 的 mkcert -install', trustCommand('darwin').includes('login.keychain-db') && !trustCommand('darwin').includes('sudo') && mkcertHint('darwin').includes(trustCommand('darwin')) && !mkcertHint('darwin').includes('mkcert -install') && trustPrompt('darwin').includes('登录密码'), mkcertHint('darwin'));
  check('这台电脑信任根证书:Windows 还是 mkcert -install,说不用管理员', trustCommand('win32') === 'mkcert -install' && trustPrompt('win32').includes('不用管理员') && mkcertHint('win32').includes('不用管理员'), mkcertHint('win32'));
}

done();
