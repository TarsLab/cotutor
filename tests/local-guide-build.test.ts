/** 本机同步经制稿仓的制包器把教具带进家里。合成册配一个假制包器，核对补件、换稿、坏稿，以及不签名的清单只在这条路上有效。 */
import './_check.ts';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { makePdf } from './_text-pdf.ts';
import { base, judge, source as question, stage } from './_book-teaching-tool.ts';
import { BOOK_INDEX_VERSION, LOCAL_TEACHING_FILE } from '../src/schema/index.ts';
import { buildGuideUnit, combineGuideUnits, guideAnchor } from '../src/memory/textbook-guide-pack.ts';
import { guideProgramReceipt, installedGuidePrograms, localReceipt, readTeachingTool } from '../src/memory/textbook-guide-programs.ts';
import { splitGuideUnit } from '../src/memory/textbook-guide-parts.ts';
import { toolIds, toolIndex } from '../src/memory/textbook-guide-tools.ts';
import { activeZoneDir, guideObjectsDir, installedZonesDir } from '../src/memory/textbook-disk.ts';
import { jsonDigest, parseZonePack } from '../src/memory/textbook-pack.ts';
import { bookIndex, pdfIdentity } from '../src/memory/textbook-pdf.ts';
import { readZoneBook, readZoneDir } from '../src/memory/textbook-zones.ts';

const home = await mkdtemp(join(tmpdir(), 'cotutor-local-guide-'));
process.env.HOME = home;
delete process.env.COTUTOR_WORKSPACE;
try {
  const { initWorkspace } = await import('../src/app/cli/init.ts');
  const { loadWorkspace } = await import('../src/app/workspace.ts');
  const { syncLocalTeaching } = await import('../src/app/cli/local-teaching.ts');
  const { installZonePack } = await import('../src/memory/textbook-install.ts');
  const { listBackups } = await import('../src/app/cli/backup.ts');
  const { root } = await initWorkspace({ slug: 'ming', dir: join(home, 'ws'), port: 8443 });
  const ws = loadWorkspace(root);
  const file = '数学二年级上册-试验版.pdf', pdf = join(ws.paths.textbooks, file);
  await mkdir(ws.paths.textbooks, { recursive: true });
  await writeFile(pdf, makePdf(Array.from({ length: 10 }, (_, i) => ['PAGE ' + i])));
  const id = await pdfIdentity(pdf), source = id.sha256;
  const index = (await bookIndex(ws.paths.textbooks, join(root, '.cotutor', 'textbooks'), file))!;

  // 制稿仓的样子：册清单、单元源稿和制包器。
  const repo = join(home, '制稿仓'), dir = join(repo, 'books', '数学'), unitDir = join(dir, 'units', 'shapes');
  const { content } = JSON.parse(base);
  Object.assign(content, { source: { sha256: source, bytes: id.bytes, pages: 10 }, extractor: BOOK_INDEX_VERSION });
  content.pages[0].base = jsonDigest(index.pages[6]);
  const anchor = guideAnchor(content.pages[0], content.pages[0].zones[0]);
  await mkdir(join(unitDir, 'questions'), { recursive: true });
  await writeFile(join(unitDir, 'base.zones.json'), JSON.stringify({ v: 4, sha256: jsonDigest(content), content }));
  await writeFile(join(unitDir, 'questions', '3-2.json'), JSON.stringify({ ...question, anchor }));
  await writeFile(join(unitDir, 'stage.json'), JSON.stringify({ ...stage, source, questions: [{ ...stage.questions[0], anchor }] }));
  const book = { v: 1, title: '数学', source, revision: 1, units: [{ id: 'shapes', title: '图形' }] };
  await writeFile(join(dir, 'book.json'), JSON.stringify(book));
  await writeFile(join(root, LOCAL_TEACHING_FILE), JSON.stringify({ guides: [join(dir, 'book.json')] }));

  const sync = () => syncLocalTeaching(ws);
  const zones = installedZonesDir(root, source), objects = guideObjectsDir(root, source);
  const current = () => activeZoneDir(zones);
  const bare = await sync();
  assert.ok(bare.warnings.some(w => w.includes('需要签名')), '没有制包器的来源照旧不收教具');
  assert.equal(await current(), zones);

  const ref = (data: Buffer | string) => ({ sha256: createHash('sha256').update(data).digest('hex'), bytes: Buffer.byteLength(data) });
  const made = join(home, '成品');
  async function make(script: string) {
    const pack = parseZonePack(JSON.stringify(await buildGuideUnit(unitDir)));
    const raw = JSON.stringify(pack), { baseSha256, questions } = splitGuideUnit(pack);
    const bodies = [script, '() => ({v:1,state:{}})', judge];
    const scripts = toolIds(pack).map((id, i) => ({ id, api: 2 as const, ...ref(bodies[i]) }));
    const table = toolIndex('shapes', pack, scripts)!;
    const guide = localReceipt({ v: 1, local: true, title: '数学', source, extractor: BOOK_INDEX_VERSION, revision: 1,
      units: [{ id: 'shapes', title: '图形', ...ref(raw), parts: { v: 1, revision: 1, baseSha256,
        questions: questions.map(({ page, zone, data }) => ({ page, zone, ...ref(data) })) } }],
      tools: { scripts, indexes: [{ unit: 'shapes', ...ref(table) }] } });
    await rm(made, { recursive: true, force: true });
    await mkdir(join(made, 'files'), { recursive: true });
    for (const data of [raw, ...bodies]) await writeFile(join(made, 'files', ref(data).sha256), data);
    await writeFile(join(made, 'guide.json'), guide);
    return { pack, tool: scripts[0].sha256 };
  }
  const builder = join(repo, 'tools', 'guide-audio', 'home.mjs');
  await mkdir(join(repo, 'tools', 'guide-audio'), { recursive: true });
  const works = `import { createHash } from 'node:crypto'
import { appendFileSync, cpSync, readFileSync } from 'node:fs'
const at = k => process.argv[process.argv.indexOf(k) + 1]
const made = ${JSON.stringify(made)}
const same = process.argv.includes('--known') && at('--known') === createHash('sha256').update(readFileSync(made + '/guide.json')).digest('hex')
if (!same) cpSync(made, at('--out'), { recursive: true })
appendFileSync(made + '/../runs', same ? 's' : 'b')
console.log(JSON.stringify({ status: same ? 'same' : 'built', missing: ['甲@1'] }))
`;
  await writeFile(builder, works);
  const runs = () => readFile(join(home, 'runs'), 'utf8');

  const first = await make('input => 1');
  const done = await sync();
  assert.ok(done.notes.some(n => n.includes('第 1 版，带 3 个教具')), done.warnings.join());
  assert.ok(done.warnings.some(w => w.includes('甲@1')), '缺素材的篇目要说出来');
  const active = await current();
  const pack = (await readZoneBook(active))!.pack!;
  assert.ok(pack.programs && !pack.commit);
  const zone = async () => (await readZoneDir(await current())).pages[7].zones[0];
  const take = async () => (await readTeachingTool(objects, await current(), source,
    { page: 7, zone: await zone(), start: 2, slot: 'frame', mode: 'paper' }))?.source;
  assert.equal(await take(), 'input => 1');

  // 没有改动时不重装，也不再备份。
  const saved = (await listBackups(root)).length;
  const again = await sync();
  assert.ok(again.notes.some(n => n.includes('1 册讲稿与本机一致')));
  assert.equal(await current(), active);
  assert.equal(await runs(), 'bs');

  // 家里的教具坏了，下次开服补回来。
  const broken = join(objects, 'tools', first.tool + '.js');
  await writeFile(broken, 'input => 9');
  await assert.rejects(take(), /改动/);
  await sync();
  assert.equal(await take(), 'input => 1');

  // 题稿没动，只换教具，也要更新。
  await make('input => 2');
  await sync();
  assert.notEqual(await current(), active);
  assert.equal(await take(), 'input => 2');
  assert.ok((await listBackups(root)).length >= saved);

  // 编不出来时留着上次装的。
  const kept = await current();
  await writeFile(builder, 'console.error("教具源文件有误")\nprocess.exitCode = 1\n');
  const failed = await sync();
  assert.ok(failed.warnings.some(w => w.includes('教具源文件有误')));
  assert.equal(await current(), kept);
  assert.equal(await take(), 'input => 2');

  // 不签名的清单只认本机同步的安装代。冒充会员代、改动清单，或直接导入分块包，都拿不到教具。
  const meta = join(kept, 'book.json'), raw = await readFile(meta, 'utf8');
  await writeFile(meta, JSON.stringify({ ...JSON.parse(raw), pack: { ...JSON.parse(raw).pack, commit: 'f'.repeat(40) } }));
  await assert.rejects(installedGuidePrograms(kept));
  await writeFile(meta, raw);
  const receipt = join(kept, guideProgramReceipt), text = await readFile(receipt, 'utf8');
  await writeFile(receipt, text.replace('"数学"', '"算术"'));
  await assert.rejects(installedGuidePrograms(kept), /已改变/);
  await writeFile(receipt, text);
  const merged = combineGuideUnits([first.pack], source, BOOK_INDEX_VERSION, 2);
  await assert.rejects(installZonePack(ws, JSON.stringify(merged)), /需要签名/);
} finally {
  await rm(home, { recursive: true, force: true });
}
console.log('本机制包器带入教具、坏件重补、只换教具和不签名清单的边界通过');
