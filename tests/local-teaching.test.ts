/** 用临时家庭和自造的教材跑一次 serve，核对本机教案和逐题源稿的更新、备份与重开。 */
import './_check.ts';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rm, stat, utimes, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { makePdf } from './_text-pdf.ts';
import { BOOK_INDEX_VERSION, LOCAL_TEACHING_FILE, type ZonePack } from '../src/schema/index.ts';
import { guideAnchor } from '../src/memory/textbook-guide-pack.ts';
import { jsonDigest } from '../src/memory/textbook-pack.ts';
import { bookIndex, pdfIdentity } from '../src/memory/textbook-pdf.ts';
import { readZoneBook, readZoneDir, writeZonePages } from '../src/memory/textbook-zones.ts';

const home = await mkdtemp(join(tmpdir(), 'cotutor-local-teaching-'));
process.env.HOME = home;
delete process.env.COTUTOR_WORKSPACE;
try {
  const { initWorkspace } = await import('../src/app/cli/init.ts');
  const { loadWorkspace } = await import('../src/app/workspace.ts');
  const { serveWorkspace } = await import('../src/app/cli/serve.ts');
  const { syncLocalTeaching } = await import('../src/app/cli/local-teaching.ts');
  const { readManifest, writeManifest, sha256, SHIPPED_FILE } = await import('../src/app/cli/shipped.ts');
  const { backupsOf, listBackups } = await import('../src/app/cli/backup.ts');
  const { root } = await initWorkspace({ slug: 'ming', dir: join(home, 'ws'), port: 8443 });
  const ws = loadWorkspace(root);
  const config = join(root, LOCAL_TEACHING_FILE);
  const text = (path: string) => readFile(path, 'utf8');
  const serve = () => serveWorkspace({ workspace: root, host: '127.0.0.1', port: 0, http: true, awake: false });

  // 两份教案都与出厂稿不同，只有第一份与上次出厂的记录一致。
  const lesson = 'agents/math-tutor/activities/课本.md';
  const original = await text(join(root, lesson));
  const old = original + '\n旧稿\n';
  const custom = join(root, 'agents/chinese-tutor/activities/课本.md');
  const mine = await text(custom) + '\n家长改过的\n';
  const manifest = await readManifest(root);
  manifest.activities!['math-tutor/课本'].hash = sha256(old);
  await writeManifest(root, manifest);
  await writeFile(join(root, lesson), old);
  await writeFile(custom, mine);
  await syncLocalTeaching(ws);
  assert.equal(await text(join(root, lesson)), old, '未配置时不改教案');
  await writeFile(config, JSON.stringify({ activities: true, guides: 'book.json' }));
  const invalid = await serve();
  await new Promise<void>(resolve => invalid.server.close(() => resolve()));
  assert.ok(invalid.warnings.some(w => w.includes(LOCAL_TEACHING_FILE)));
  assert.equal(await text(join(root, lesson)), old, '配置无效时照常开服，跳过更新');

  const file = '数学二年级上册-试验版.pdf';
  const pdf = join(ws.paths.textbooks, file);
  await mkdir(ws.paths.textbooks, { recursive: true });
  await writeFile(pdf, makePdf([['MAPLE']]));
  const id = await pdfIdentity(pdf);
  const index = (await bookIndex(ws.paths.textbooks, join(root, '.cotutor', 'textbooks'), file))!;
  const content: ZonePack['content'] = {
    source: { sha256: id.sha256, bytes: id.bytes, pages: 1 }, extractor: BOOK_INDEX_VERSION, revision: 1,
    layout: 'math', toc: [], lessons: [{ title: '甲', from: 1, to: 1, pages: [1, 1], unit: null, no: null, kind: 'lesson' }],
    pages: [{ page: 1, name: '1', kind: '正文', printed: 1, base: jsonDigest(index.pages[0]),
      zones: [{ id: '1-1', kind: 'problem', label: '第 1 题', box: [0, 0, 1000, 1000] }] }],
  };
  const pack = () => JSON.stringify({ v: 4, sha256: jsonDigest(content), content });
  const unit = join(home, 'units', 'first');
  const book = join(home, 'book.json');
  const question = join(unit, 'questions', '1-1.json');
  const script = (say: string) => JSON.stringify({
    page: 1, zone: '1-1', anchor: guideAnchor(content.pages[0], content.pages[0].zones[0]),
    explanation: { methods: [{ id: 'count', name: '数一数', steps: [{ say }] }] },
  });
  await mkdir(join(unit, 'questions'), { recursive: true });
  await writeFile(join(unit, 'base.zones.json'), pack());
  await writeFile(book, JSON.stringify({ v: 1, title: '数学', source: id.sha256, revision: 2, units: [{ id: 'first', title: '甲' }] }));
  await writeFile(question, script('先看第一排。'));
  const ready = join(home, '成品.zones.json');
  await writeFile(ready, '{');
  await writeFile(config, JSON.stringify({ activities: true, guides: [ready, book] }));
  const zoneDir = join(root, 'textbook-zones', id.sha256);
  const current = () => text(join(zoneDir, '.current'));
  const say = async () => (await readZoneDir(zoneDir)).pages[1].zones[0].explanation?.methods[0].steps[0].say;
  await syncLocalTeaching({ ...ws, sandbox: { from: root, vault: ws.paths.vault, forkedAt: new Date().toISOString() } });
  assert.equal(await text(join(root, lesson)), old, '试用时不更新');
  await assert.rejects(current(), { code: 'ENOENT' });

  // 用普通文件占住备份目录。备份失败时，教案和讲稿都应保持原样。
  await mkdir(join(home, '.backups'), { recursive: true });
  await writeFile(backupsOf(root), 'blocked');
  const blocked = await syncLocalTeaching(ws);
  assert.ok(blocked.warnings.some(w => w.includes('备份失败')));
  assert.equal(await text(join(root, lesson)), old);
  await assert.rejects(current(), { code: 'ENOENT' });
  await rm(backupsOf(root));

  // 坏的成品不挡另一册和教案，也不挡孩子打开课本。
  const running = await serve();
  try {
    assert.ok(running.warnings.some(w => w.includes('成品.zones.json')));
    const query = new URLSearchParams({ b: file, page: '1', id: '1-1', generation: await current() });
    const result = await fetch(`http://127.0.0.1:${running.port}/api/kid/textbook/guide?${query}`);
    assert.equal(result.status, 200);
    assert.deepEqual(await result.json(), JSON.parse(script('先看第一排。')).explanation);
    await writeFile(question, script('先看第二排。'));
    await assert.rejects(serveWorkspace({ workspace: root, port: running.port, http: true }), { code: 'EADDRINUSE' });
    assert.equal(await say(), '先看第一排。', '第二个进程没有拿到端口，不能更新正在用的资料');
    await writeFile(question, script('先看第一排。'));
  } finally {
    await new Promise<void>((resolve, reject) => running.server.close(err => err ? reject(err) : resolve()));
  }
  assert.equal(await text(join(root, lesson)), original);
  assert.equal(await text(custom), mine);
  assert.equal((await readZoneBook(zoneDir))?.pack?.revision, 2);
  const backups = await listBackups(root);
  assert.equal(backups.length, 1);
  assert.equal(await text(join(backupsOf(root), backups[0].name, lesson)), old);

  await writeFile(config, JSON.stringify({ activities: true, guides: [book] }));
  const before = await current();
  const shipped = join(root, SHIPPED_FILE);
  await utimes(shipped, 1, 1);
  await syncLocalTeaching(ws);
  assert.equal(await current(), before);
  assert.equal((await stat(shipped)).mtimeMs, 1000, '没有改动不重写出厂记录');
  assert.deepEqual(await listBackups(root), backups, '没有改动不重复备份');
  await writeFile(question, script('先看第二排。'));
  ws.config.tutors['math-tutor'].hidden = true;
  await syncLocalTeaching(ws);
  assert.equal(await current(), before, '撤下的册跳过本机备课');
  ws.config.tutors['math-tutor'].hidden = false;
  await syncLocalTeaching(ws);
  assert.equal(await say(), '先看第二排。', '同一修订号内改讲词也要更新');
  const changed = await current();
  await writeFile(question, '{');
  assert.ok((await syncLocalTeaching(ws)).warnings.length);
  assert.equal(await current(), changed, '坏稿保留上次安装');

  await writeFile(config, JSON.stringify({ guides: [ready] }));
  await writeFile(ready, pack());
  await syncLocalTeaching(ws);
  assert.equal(await current(), changed, '旧版成品不能降级');
  content.revision = 3;
  await writeFile(ready, pack());
  await syncLocalTeaching(ws);
  assert.equal((await readZoneBook(zoneDir))?.pack?.digest, jsonDigest(content));
  const edited = (await readZoneDir(zoneDir)).pages[1];
  edited.zones[0].label = '家长改的题面';
  await writeZonePages(zoneDir, index, [edited], 'workbench');
  content.revision++;
  await writeFile(ready, pack());
  assert.ok((await syncLocalTeaching(ws)).warnings.length);
  assert.equal((await readZoneDir(zoneDir)).pages[1].zones[0].label, '家长改的题面');
  console.log('启动更新本机教案、源稿和成品，保护家长改稿和可用版本通过');
} finally {
  await rm(home, { recursive: true, force: true });
}
