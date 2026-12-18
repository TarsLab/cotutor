/**
 * 工作台改 activity:孩子端首页的护栏(写坏了、参数解析不出的按钮不出);
 * 接口:列、读、边改边查(检查 / 首页按钮 / 预览 / 和出厂比,不落盘)、存(hash 对不上 409)、恢复出厂(留 .bak)、只认列得出的名字。
 */
import { mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { check, done } from './_check.ts';
import { SAMPLE_ACTIVITY } from './_activity-sample.ts';

const home = realpathSync(mkdtempSync(join(tmpdir(), 'cotutor-dev-act-')));
process.env.HOME = home;
delete process.env.COTUTOR_WORKSPACE;

const { initWorkspace } = await import('../src/app/cli/init.ts');
const { loadWorkspace } = await import('../src/app/workspace.ts');
const { createContext, route } = await import('../src/app/http/app.ts');
const { diffHunks, activitySections } = await import('../src/app/http/dev-activities.ts');
const { DEV_PAGE } = await import('../src/ui/dev/dev-page.ts');

try {
  const { root } = await initWorkspace({ slug: 'ming', name: '小明' });
  // 家长自己加的一份带参数的 activity(tests/_activity-sample.ts):护栏、边改边查拿它试
  writeFileSync(join(root, 'agents', 'chinese-tutor', 'activities', '练词.md'), SAMPLE_ACTIVITY);
  const ctx = createContext(loadWorkspace(root));
  const file = join(root, 'agents', 'chinese-tutor', 'activities', '练词.md');
  const shipped = readFileSync(file, 'utf8');
  // ---- 纯函数:按行比、节 ----
  check('diffHunks:改一行、加一行、删一行,行号按现在这份', JSON.stringify(diffHunks('a\nb\nc\nd', 'a\nB\nc\nx\nd')) === JSON.stringify([{ at: 2, oldAt: 2, old: ['b'], now: ['B'] }, { at: 4, oldAt: 4, old: [], now: ['x'] }]) && JSON.stringify(diffHunks('a\nb', 'a')) === JSON.stringify([{ at: 2, oldAt: 2, old: ['b'], now: [] }]) && diffHunks('a', 'a').length === 0, JSON.stringify(diffHunks('a\nb\nc\nd', 'a\nB\nc\nx\nd')));
  const secs = activitySections(shipped);
  check('节:头 + 每个 ## 一节,读者标对,围栏里的 ## 不算', secs[0].title === '头' && secs.some((x) => x.title === '老师怎么带' && x.reader === '老师的系统提示') && secs.some((x) => x.title === '认字收到什么' && x.reader === '拍照认词') && secs.find((x) => x.title === '家长填的')?.line === 9, JSON.stringify(secs));

  // ---- 列 ----
  type Row = { tutor: string; name: string; state: string; fixes: number; buttons: number; examples: number };
  const list = (await route('GET', '/api/dev/activities', ctx)).json as Row[];
  const row = (t: string, n: string) => list.find((r) => r.tutor === t && r.name === n);
  check('列:出厂十八个加家长自己加的一份,例子文件不算 activity', list.length === 19 && row('english-tutor', '英语课本')?.state === 'latest' && !list.some((r) => r.name.endsWith('.例子')), JSON.stringify(list.map((r) => r.tutor + '/' + r.name)));
  check('列:练词 没有出厂记录、一个照片册入口、没有例子;看图说话 出厂最新、4 个例子', row('chinese-tutor', '看图说话')?.state === 'latest' && row('chinese-tutor', '看图说话')?.examples === 4 && row('chinese-tutor', '练词')?.state === 'untracked' && row('chinese-tutor', '练词')?.buttons === 1 && row('chinese-tutor', '练词')?.examples === 0, JSON.stringify(row('chinese-tutor', '练词')));
  check('列:听写不是 activity,不列', !row('chinese-tutor', '听写') && !row('english-tutor', '听写'));

  // ---- 读 ----
  const own0 = '/api/dev/activities/chinese-tutor/' + encodeURIComponent('练词');
  const kfile = join(root, 'agents', 'chinese-tutor', 'activities', '看图说话.md');
  const kantu = readFileSync(kfile, 'utf8');
  const base = '/api/dev/activities/chinese-tutor/' + encodeURIComponent('看图说话');
  const doc = (await route('GET', base, ctx)).json as { text: string; hash: string; state: string; path: string; shipped: boolean };
  check('读:原文、hash、相对路径、是出厂的', doc.text === kantu && doc.hash.length > 10 && doc.path === 'agents/chinese-tutor/activities/看图说话.md' && doc.shipped && doc.state === 'latest', JSON.stringify({ ...doc, text: undefined }));
  check('不认得的名字 404;拼路径的 404', (await route('GET', '/api/dev/activities/chinese-tutor/' + encodeURIComponent('没有这个'), ctx)).status === 404 && (await route('GET', '/api/dev/activities/chinese-tutor/' + encodeURIComponent('..'), ctx)).status === 404 && (await route('GET', '/api/dev/activities/nobody-tutor/x', ctx)).status === 404);

  // ---- 边改边查(不落盘) ----
  type Chk = { issues: { level: string; line?: number }[]; buttons: { label: string; ok: boolean; detail: string }[]; diff: { at: number; old: string[]; now: string[] }[] | null; preview: { text: string | null }; summary: { params: { name: string }[] } };
  const broken = shipped.replace('最多问: 数,可空', '最多问: 整数,可空');
  const c1 = (await route('POST', own0 + '/check', ctx, { text: broken })).json as Chk;
  check('查:要改的带行号', c1.issues.some((i) => i.level === 'fix' && i.line === 13), JSON.stringify(c1.issues));
  const kline = kantu.split('\n').findIndex((l) => l.includes('说话慢,一次只问一个问题')) + 1;
  const k1 = (await route('POST', base + '/check', ctx, { text: kantu.replace('说话慢,一次只问一个问题', '说话慢,一次只问一件事') })).json as Chk;
  check('查:和出厂比一块,行号对', k1.diff?.length === 1 && k1.diff[0].at === kline && k1.diff[0].now[0].includes('一次只问一件事'), JSON.stringify(k1.diff));
  check('查:不落盘', readFileSync(file, 'utf8') === shipped && readFileSync(kfile, 'utf8') === kantu);
  const c2 = (await route('POST', own0 + '/check', ctx, { text: shipped, params: { 词: '播种、羞愧' } })).json as Chk;
  const c3 = (await route('POST', own0 + '/check', ctx, { text: shipped })).json as Chk;
  check('预览:填了词那段在,没填不在;注释剥了;不再列卡', (c2.preview.text ?? '').includes('### 用上这周的词') && !(c3.preview.text ?? '').includes('### 用上这周的词') && !(c2.preview.text ?? '').includes('<!--') && !('cards' in c2.preview), JSON.stringify(c2.preview));

  // ---- 存 ----
  const edited = kantu.replace('说话慢,一次只问一个问题', '说话慢,一次只问一件事');
  const bad = await route('PUT', base, ctx, { text: edited, base: 'sha256:不对' });
  check('存:hash 对不上 409,文件不动', bad.status === 409 && (bad.json as { error: string }).error === 'conflict' && readFileSync(kfile, 'utf8') === kantu, JSON.stringify(bad.json));
  const ok = await route('PUT', base, ctx, { text: edited, base: doc.hash });
  check('存:写进去,变成改过', ok.status === 200 && readFileSync(kfile, 'utf8') === edited && (ok.json as { state: string }).state === 'custom', JSON.stringify(ok.json));
  check('存:存完再用旧 hash 存 409(别处改过就是这样)', (await route('PUT', base, ctx, { text: kantu, base: doc.hash })).status === 409);
  check('列:改过', ((await route('GET', '/api/dev/activities', ctx)).json as Row[]).find((r) => r.tutor === 'chinese-tutor' && r.name === '看图说话')?.state === 'custom');

  // ---- 恢复出厂 ----
  const rs = await route('POST', base + '/restore', ctx, {});
  check('恢复出厂:换回出厂那份,你这份留 .bak,状态回最新', rs.status === 200 && readFileSync(kfile, 'utf8') === kantu && readFileSync(kfile + '.bak', 'utf8') === edited && (rs.json as { bak: string }).bak === 'agents/chinese-tutor/activities/看图说话.md.bak' && ((await route('GET', base, ctx)).json as { state: string }).state === 'latest', JSON.stringify(rs.json));
  writeFileSync(join(root, 'agents', 'math-tutor', 'activities', '自家的.md'), '---\nname: 自家的\ndescription: 试\nbase: homework\n---\n\n## 老师怎么带\n\n你是数学老师。\n');
  const own = '/api/dev/activities/math-tutor/' + encodeURIComponent('自家的');
  check('自家加的:列得出、没有出厂那份可比、恢复出厂 400', ((await route('GET', own, ctx)).json as { state: string; shipped: boolean }).state === 'untracked' && ((await route('POST', own + '/check', ctx, { text: '---\nname: 自家的\n---\n' })).json as Chk).diff === null && (await route('POST', own + '/restore', ctx, {})).status === 400);

  check('页面:侧栏有 activity 标签,地址能直达某一个', DEV_PAGE.includes('data-tab="activity"') && DEV_PAGE.includes("q.get('a')"));

} finally {
  rmSync(home, { recursive: true, force: true });
}
done();
