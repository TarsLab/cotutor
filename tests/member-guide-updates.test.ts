/** 已装会员整册讲稿的后台更新。只在临时家庭使用自造 PDF 和回环会员服务，核对实际请求和本地生效的安装代。 */
import './_check.ts';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { copyFile, mkdir, mkdtemp, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { makePdf } from './_text-pdf.ts';
import { fakeMember } from './_fake-member.ts';
import { BOOK_INDEX_VERSION, GuideReleaseSchema, memberCompatible, zoneCatalogPath, type ZonePack } from '../src/schema/index.ts';
import { installedZonesDir, activeZoneDir } from '../src/memory/textbook-disk.ts';
import { bookIndex, pdfIdentity } from '../src/memory/textbook-pdf.ts';
import { jsonDigest } from '../src/memory/textbook-pack.ts';
import { hash } from '../src/memory/textbook-update.ts';
import { isGuideBlocked } from '../src/memory/textbook-guide-safety.ts';
import { installZonePack } from '../src/memory/textbook-install.ts';
import { installedZonePage, readZoneBook, readZoneDir, writeZonePages } from '../src/memory/textbook-zones.ts';

const home = await mkdtemp(join(tmpdir(), 'member-guides-'));
process.env.HOME = process.env.USERPROFILE = home;
delete process.env.COTUTOR_WORKSPACE;
const member = await fakeMember(), live = globalThis.fetch;
process.env.COTUTOR_MEMBER_URL = member.url;
try {
  const { initWorkspace } = await import('../src/app/cli/init.ts');
  const { loadWorkspace } = await import('../src/app/workspace.ts');
  const { startMemberLogin, logoutMember } = await import('../src/app/member/auth.ts');
  const { downloadGuideUnits } = await import('../src/app/textbook-download.ts');
  const { root } = await initWorkspace({ slug: 'guide-test', grade: 2 });
  const ws = loadWorkspace(root), shelf = ws.paths.textbooks, file = '数学二年级上册-试验版.pdf';
  await mkdir(shelf, { recursive: true });
  await writeFile(join(shelf, file), makePdf([['PINE']]));
  const { sha256: source, bytes } = await pdfIdentity(join(shelf, file));
  const index = (await bookIndex(shelf, join(root, '.cotutor', 'textbooks'), file))!;
  const dir = installedZonesDir(root, source);
  const revision = async () => (await readZoneBook(dir))?.pack?.revision;
  const extractor = BOOK_INDEX_VERSION;
  function release(n: number) {
    const content: ZonePack['content'] = {
      source: { sha256: source, bytes, pages: 1 }, extractor, revision: n, layout: 'math', toc: [],
      lessons: [{ title: '观察', from: 1, to: 1, pages: [1, 1], unit: null, no: null, kind: 'lesson' }],
      pages: [{ page: 1, name: '1', printed: 1, kind: '正文', base: jsonDigest(index.pages[0]),
        zones: [{ id: '1-1', kind: 'para', label: '树木', box: [0, 0, 1000, 1000], teacher: { hint: '讲稿' + n } }] }],
    };
    const body = JSON.stringify({ v: 4, content, sha256: jsonDigest(content) });
    const name = 'unit-' + n;
    member.content[name] = body;
    return GuideReleaseSchema.parse({ v: 1, title: '试验册', source, extractor, revision: n, minCotutor: '0.6.1',
      commit: String(n).repeat(40), units: [{ id: 'one', title: '观察', sha256: hash(body),
        bytes: Buffer.byteLength(body), url: member.objectUrl + '/' + name }] });
  }
  const first = release(1), next = release(2);
  let offered: typeof first | null = first;
  let response: { status: number; data: unknown } | undefined;
  const manifest = member.url + '/v1/guides/' + zoneCatalogPath(source, extractor);
  const requests: Request[] = [];
  globalThis.fetch = async (input, init) => {
    const req = new Request(input, init);
    const url = new URL(req.url);
    requests.push(req);
    if (url.hostname !== '127.0.0.1') throw Error('仅允许回环请求');
    if (req.url.startsWith(manifest + '?') && response && url.searchParams.has('current'))
      return Response.json(response.data, { status: response.status });
    if (req.url.startsWith(manifest + '?') && offered) return Response.json(offered);
    return live(input, init);
  };
  const login = async () => {
    await (await startMemberLogin()).claim();
    requests.length = 0;
  };
  await login();
  const { guideUpdates, syncInstalledGuides } = await import('../src/app/member/guide-updates.ts');
  const { bookNeeds } = await import('../src/app/textbook-shelf.ts');
  const blank = loadWorkspace((await initWorkspace({ slug: 'guide-first', grade: 2 })).root);
  const other = '数学三年级下册-试验版.pdf', alias = '数学副本.pdf';
  await mkdir(blank.paths.textbooks, { recursive: true });
  await copyFile(join(shelf, file), join(blank.paths.textbooks, file));
  await copyFile(join(shelf, file), join(blank.paths.textbooks, alias));
  await writeFile(join(blank.paths.textbooks, other), makePdf([['ELM']]));
  const math = blank.config.tutors['math-tutor'];
  math.book = other;
  math.bookTerm = (await bookNeeds(blank)).find(t => t.tutor === 'math-tutor')!.season;
  const gate = guideUpdates(() => blank, () => false);
  const scan = async () => {
    requests.length = 0;
    await gate.check();
    return requests.map(r => new URL(r.url).pathname);
  };
  const otherSource = (await pdfIdentity(join(blank.paths.textbooks, other))).sha256;
  const here = installedZonesDir(blank.root, source);
  const checkPath = new URL(manifest).pathname;
  const otherPath = new URL(member.url + '/v1/guides/' + zoneCatalogPath(otherSource, extractor)).pathname;
  assert.deepEqual(await scan(), [otherPath], '未上架的原件不取清单');
  assert.equal(await activeZoneDir(here), here);
  math.shelf = [file, alias];
  math.enabled = false;
  assert.deepEqual(await scan(), [], '停用老师不取资源');
  math.enabled = true;
  math.hidden = true;
  assert.deepEqual(await scan(), [], '隐藏老师不取资源');
  math.hidden = false;
  math.tiles = { textbook: false };
  assert.deepEqual(await scan(), [], '课本入口关闭不取资源');
  math.tiles = {};
  math.book = file;
  assert.deepEqual(await scan(), [checkPath, '/unit-1'], '按完整原件首次取得整册，两份同版 PDF 只查一次');
  const originalBook = await activeZoneDir(here);
  assert.notEqual(originalBook, here);
  assert.deepEqual(await scan(), [], '同日打开不再查');
  math.book = other;
  math.shelf = [];
  assert.deepEqual(await scan(), [otherPath], '换册只取新的在学册');
  assert.equal(await activeZoneDir(here), originalBook, '撤下保留本机缓存');
  math.shelf = [file];
  assert.deepEqual(await scan(), [checkPath], '额外上架立即检查，已安装的同版不再下载');
  math.shelf = [];
  assert.deepEqual(await scan(), []);
  math.shelf = [file];
  offered = next;
  member.state.onObject = async () => { math.shelf = []; };
  assert.deepEqual(await scan(), [checkPath, '/unit-2']);
  assert.equal(await activeZoneDir(here), originalBook, '下载时撤下不能切代');
  assert.deepEqual(await scan(), []);
  math.shelf = [file];
  assert.deepEqual(await scan(), [checkPath], '重新启用直接复用已校验的文件');
  assert.equal((await readZoneBook(here))?.pack?.revision, 2);
  gate.stop();
  requests.length = 0;
  offered = first;
  await installZonePack(ws, member.content['unit-1'].toString());
  await syncInstalledGuides(ws);
  assert.equal(requests.length, 0, '本地导入的讲稿不参与云端更新');
  await downloadGuideUnits(ws, first);
  const original = await activeZoneDir(dir);
  assert.equal(await revision(), 1);
  await logoutMember();
  requests.length = 0;
  await syncInstalledGuides(ws);
  assert.equal(requests.length, 0, '无会话不联网');
  await login();
  await syncInstalledGuides({ ...ws, sandbox: { from: root, vault: ws.paths.vault, forkedAt: new Date().toISOString() } });
  assert.equal(requests.length, 0, '沙盒不联网');

  await rename(join(shelf, file), join(home, file));
  await syncInstalledGuides(ws);
  assert.equal(requests.length, 0, '移走原件后不再查云端');
  await rename(join(home, file), join(shelf, '数学改名.pdf'));

  async function round(checkForUpdates: () => unknown = () => syncInstalledGuides(ws)) {
    requests.length = 0;
    await checkForUpdates();
    const check = requests.filter(req => req.url.startsWith(manifest + '?'));
    assert.equal(check.length, 1);
    assert.equal(check[0].headers.get('authorization'), 'Bearer ' + member.token);
    assert.equal(check[0].method, 'GET');
    assert.ok(!requests.some(req => req.url.includes('/v1/zones/')), '无权或更新失败也不能改装基础分块');
    const files = requests.filter(req => req.url.startsWith(member.objectUrl + '/'));
    for (const req of files) assert.ok(!req.headers.has('authorization'));
    return files.map(req => new URL(req.url).pathname);
  }
  let now = 0, busy = true;
  const daily = guideUpdates(() => ws, () => busy, () => now);
  await daily.check();
  assert.equal(requests.length, 0, '正在上课时不发请求');
  busy = false;
  assert.deepEqual(await round(() => Promise.all([daily.check(), daily.check()])), [], '并发打开只查一次，同版不重下');
  requests.length = 0;
  now += 86_400_000 - 1;
  await daily.check();
  assert.equal(requests.length, 0, '当天不重复查同一册');
  now++;
  offered = null;
  assert.deepEqual(await round(), [], '云端撤下讲稿时不改装基础分块');
  member.textbooks.locked = true;
  assert.deepEqual(await round(), []);
  member.textbooks.locked = false;
  offered = { ...next, source: 'a'.repeat(64) };
  assert.deepEqual(await round(), [], '清单不属于本机原件时不取文件');
  offered = { ...next, minCotutor: '99.0.0' };
  assert.deepEqual(await round(), [], '播放器不兼容时不取文件');
  offered = next;
  member.state.corrupt = 'unit-2';
  assert.deepEqual(await round(daily.check), ['/unit-2']);
  assert.equal(await activeZoneDir(dir), original, '验包失败仍保留原讲稿');
  member.state.corrupt = '';
  requests.length = 0;
  now += 15 * 60_000 - 1;
  await daily.check();
  assert.equal(requests.length, 0, '失败后先等一段时间');
  now++;
  // 由真实首页触发，不显式调用检查或下载按钮。首屏响应不能等待云端更新。
  const { createContext, createHandler } = await import('../src/app/http/app.ts');
  let done!: (value: void | PromiseLike<void>) => void;
  const finished = new Promise<void>(resolve => { done = resolve; });
  const server = createServer(createHandler(createContext(ws), () => { done(daily.check()); }));
  try {
    await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
    const address = server.address();
    assert.ok(address && typeof address === 'object');
    const url = 'http://127.0.0.1:' + address.port + '/api/kid/home';
    const openHome = async () => {
      const res = await live(url, { signal: AbortSignal.timeout(8000) });
      assert.equal(res.status, 200);
      await res.json();
      await finished;
    };
    assert.deepEqual(await round(openHome), ['/unit-2'], '再打开首页时自动重试');
  } finally { server.close(); }
  assert.equal(await revision(), 2);
  assert.equal((await installedZonePage(dir, 1))?.zones[0].teacher?.hint, '讲稿2');
  assert.equal((await readZoneDir(original)).pages[1].zones[0].teacher?.hint, '讲稿1');
  offered = first;
  assert.deepEqual(await round(), [], '旧版不能覆盖新版');
  assert.equal(await revision(), 2);

  offered = release(3);
  member.state.onObject = async () => { await logoutMember(); };
  assert.deepEqual(await round(), ['/unit-3']);
  assert.equal(await revision(), 2, '签出清单后退出会员，不得让原会话继续切代');
  await login();

  now += 86_400_000;
  offered = release(4);
  member.state.onObject = async () => { daily.stop(); };
  assert.deepEqual(await round(daily.check), ['/unit-4']);
  assert.equal(await revision(), 2, '服务停止后不再切代');
  requests.length = 0;
  await daily.check();
  assert.equal(requests.length, 0);

  offered = next;
  response = { status: 400, data: { reason: 'request' } };
  await syncInstalledGuides(ws);
  assert.deepEqual(requests.map(r => new URL(r.url).searchParams.get('current')), ['2', null], '兼容不认识 current 的旧服务');
  const withdrawal = { reason: 'guide_withdrawn', source, extractor, revision: 2, withdrawn: [2] };
  for (const data of [{ ...withdrawal, source: hash('其他书') }, { ...withdrawal, extractor: 21 },
    { ...withdrawal, revision: 1, withdrawn: [1] }, { ...withdrawal, withdrawn: [1] },
    { ...withdrawal, withdrawn: [1, 2, 2] }, { ...withdrawal, reason: 'unauthorized' }]) {
    response = { status: 410, data };
    assert.deepEqual(await round(), []);
    assert.equal(await revision(), 2, '不匹配的通知不能回退');
  }
  response = { status: 403, data: withdrawal };
  assert.deepEqual(await round(), []);
  assert.equal(await revision(), 2);
  response = { status: 410, data: withdrawal };
  assert.deepEqual(await round(), []);
  assert.equal(await activeZoneDir(dir), original, '撤回本机修订后只切换本地指针');
  response = undefined;
  assert.deepEqual(await round(), []);
  assert.equal(await revision(), 1, '旧缓存或目录延迟不能让撤回版本立即装回');
  await assert.rejects(downloadGuideUnits(ws, next), /停用/);
  offered = release(3);
  assert.deepEqual(await round(), [], '复用上次退出时已经核验的对象');
  assert.equal(await revision(), 3, '修订提高后自动跟进');
  // 清单已签出但文件仍在下载时保存手校，写入新一代之前必须重新核对本机。
  offered = release(5);
  member.state.onObject = async () => {
    const page = (await installedZonePage(dir, 1))!;
    page.zones[0].label = '家长手校';
    await writeZonePages(dir, index, [page], 'workbench');
  };
  assert.deepEqual(await round(), ['/unit-5']);
  assert.equal(await revision(), 3);
  assert.equal((await installedZonePage(dir, 1))?.zones[0].label, '家长手校');
  requests.length = 0;
  await syncInstalledGuides(ws);
  assert.equal(requests.length, 0, '已有手校页也不再取新版');
  const edited = await activeZoneDir(dir);
  const meta = (await readZoneBook(edited))!;
  meta.pack!.programs = hash('本册还登记了签名程序');
  await writeFile(join(edited, 'book.json'), JSON.stringify(meta));
  assert.deepEqual(await round(), [], '手校后只查签名修订，不下载新版');
  response = { status: 410, data: { ...withdrawal, revision: 3, withdrawn: [3] } };
  assert.deepEqual(await round(), []);
  assert.equal(await isGuideBlocked(dir, 3, 'book'), true);
  assert.equal(await activeZoneDir(dir), edited);
  assert.equal((await installedZonePage(dir, 1))?.zones[0].label, '家长手校');
  response = undefined;
  console.log('会员讲稿自动更新、并发去重、失败重试、停服与手校保护通过');

  const pdf = process.env.COTUTOR_TEST_PROGRAM_PDF, folder = process.env.COTUTOR_TEST_PROGRAM_DIR;
  if (pdf || folder) {
    assert.ok(pdf && folder);
    const { record, next: newer } = await import('./_signed-program.ts');
    const { installProgramPatch, programPatchStatus } = await import('../src/memory/textbook-program-patch.ts');
    member.state.onObject = undefined;
    await copyFile(pdf, join(shelf, '数学二年级下册-人教版.pdf'));
    ws.config.tutors['math-tutor'].shelf = ['数学二年级下册-人教版'];
    member.textbooks.program = newer;
    member.content['program.zones.json'] = await readFile(join(folder, 'B.zones.json'));
    const { PACKAGE_VERSION } = await import('../src/app/cli/skeleton.ts');
    const full = '/v1/guides/' + zoneCatalogPath(record.source, record.extractor);
    const canQueryBook = memberCompatible(PACKAGE_VERSION, '0.6.9');
    function checkBook() {
      if (!canQueryBook) return;
      const req = requests.shift()!;
      assert.ok(new URL(req.url).pathname.endsWith(full));
      assert.equal(req.headers.get('authorization'), 'Bearer ' + member.token);
      assert.equal(new URL(req.url).searchParams.has('current'), false, '整册不带试点修订号');
    }
    await syncInstalledGuides(ws);
    checkBook();
    assert.equal(requests.length, 0, '整册不存在时，自动任务不能首装转盘');
    await installProgramPatch(ws, await readFile(join(folder, 'A.zones.json')), record);
    await syncInstalledGuides(ws);
    checkBook();
    const path = '/v1/programs/' + zoneCatalogPath(record.source, record.extractor);
    const [check, sign, file] = requests.map(req => new URL(req.url));
    assert.ok(check.pathname.endsWith(path) && sign.pathname.endsWith(path));
    assert.equal(check.searchParams.get('check'), '1');
    assert.equal(check.searchParams.get('current'), '14');
    assert.equal(sign.searchParams.has('check'), false);
    assert.equal(file.pathname, '/program.zones.json');
    assert.equal(requests[2].headers.has('authorization'), false);
    assert.equal((await programPatchStatus(ws, record.source))?.revision, 15);
    globalThis.fetch = async (input, init) => {
      const req = new Request(input, init), url = new URL(req.url);
      if (url.pathname.endsWith(full)) {
        assert.ok(canQueryBook);
        return Response.json({ reason: 'book_not_owned' }, { status: 403 });
      }
      assert.ok(url.pathname.endsWith(path));
      assert.equal(url.searchParams.get('current'), '15');
      assert.equal(req.headers.get('authorization'), 'Bearer ' + member.token);
      return Response.json({ ...withdrawal, source: record.source, revision: 15, withdrawn: [15] }, { status: 410 });
    };
    await syncInstalledGuides(ws);
    assert.equal((await programPatchStatus(ws, record.source))?.revision, 14);
    console.log('试点家庭从已装转盘自动查询、验签下载和撤回通过');
  }
} finally {
  globalThis.fetch = live;
  await member.close();
  await rm(home, { recursive: true, force: true });
}
