/**
 * 家长确认课本时，要重新核对待整理的原件，不能靠文件名、页数或浏览器给的册名入册。
 * 两本已知书只用公开的指纹。共用的入册步骤用合成小书检查换件、来历和手校保护。
 */
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, realpath, rm, symlink, truncate, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { makePdf } from './_text-pdf.ts';

const home = await realpath(await mkdtemp(join(tmpdir(), 'cotutor-parent-adopt-')));
process.env.HOME = process.env.USERPROFILE = home;
try {
  const { initWorkspace } = await import('../src/app/cli/init.ts');
  const { loadWorkspace } = await import('../src/app/workspace.ts');
  const { createContext, route } = await import('../src/app/http/app.ts');
  const { adoptCommand, inboxNames } = await import('../src/app/cli/textbook-inbox.ts');
  const { knownBook, CHINESE_2B } = await import('../src/app/textbook-known.ts');
  const { MATH_2B_SOURCE } = await import('../src/schema/book-squares.ts');
  const { ZONE_FORMAT } = await import('../src/schema/index.ts');
  const { pdfIdentity, textbookFiles } = await import('../src/memory/textbook-pdf.ts');
  const { vaultZonesDir, readZoneBook, writeZonePages } = await import('../src/memory/textbook-zones.ts');
  const now = new Date(2027, 0, 5);
  const { root } = await initWorkspace({ slug: 'family', grade: 2, dir: join(home, 'ws'), now });
  const ws = loadWorkspace(root), ctx = createContext(ws, { now: () => now, env: { HOME: home } });
  const dir = ws.paths.textbooks, inbox = join(dir, '待整理');
  const title = '数学二年级下册-人教版', file = title + '.pdf';
  const path = join(inbox, file), bytes = makePdf([['Example']]);
  const put = (file: string, sha256: string, extra = {}) => route('PUT',
    '/api/parent/books/adopt?' + new URLSearchParams({ file, sha256, ...extra }), ctx);
  assert.equal(knownBook(CHINESE_2B), '语文二年级下册-统编版');
  assert.equal(knownBook(MATH_2B_SOURCE), title);
  assert.equal(knownBook(CHINESE_2B.slice(0, 16)), undefined);
  await mkdir(inbox, { recursive: true });
  await writeFile(path, bytes);
  const { sha, sha256 } = await pdfIdentity(path);
  assert.equal(knownBook(sha256), undefined);
  const listed = (await route('GET', '/api/parent/books', ctx)).json as { inbox: { match?: unknown }[] };
  assert.equal(listed.inbox.length, 1);
  assert.equal(listed.inbox[0].match, undefined);
  assert.equal((await put(file, sha256)).status, 400, '不能靠文件名和自报的原件指纹入册');
  assert.equal((await put(file, MATH_2B_SOURCE, { replace: '1' })).status, 400);
  assert.equal((await put(file, MATH_2B_SOURCE, { title: '另一本' })).status, 400);
  assert.equal((await put('../' + file, MATH_2B_SOURCE)).status, 400);
  assert.equal((await put(file, CHINESE_2B)).status, 409, '确认时待整理原件与原来看到的不符');
  await symlink(path, join(inbox, '链接.pdf'));
  assert.equal((await put('链接.pdf', MATH_2B_SOURCE)).status, 404);
  assert.deepEqual(await inboxNames(ws), [file]);
  // 连文件长度也做得和原件一样，完整指纹仍必须对上。
  await truncate(path, 14_496_305);
  assert.equal((await put(file, MATH_2B_SOURCE)).status, 409);
  assert.deepEqual(await textbookFiles(dir), []);

  await writeFile(path, makePdf([['Changed']]));
  await assert.rejects(adoptCommand(ws, file, title, { expectedSha256: sha256 }, now), /重新确认/);
  assert.deepEqual(await textbookFiles(dir), []);
  await writeFile(path, bytes);
  const zones = vaultZonesDir(dir, sha);
  await writeZonePages(zones, { sha, title }, [{ v: ZONE_FORMAT, page: 1, name: '1', kind: '正文', zones: [] }], 'workbench', now);
  const before = await readZoneBook(zones);
  const book = await adoptCommand(ws, file, title, { expectedSha256: sha256 }, now);
  assert.equal(book.file, file);
  assert.equal(book.from.file, file);
  assert.deepEqual(await inboxNames(ws), []);
  assert.deepEqual(await readFile(join(dir, file)), bytes);
  const after = await readZoneBook(zones);
  assert.deepEqual(after?.pages, before?.pages);
  assert.equal(after?.from?.file, file);
  await writeFile(path, makePdf([['Other']]));
  const other = await pdfIdentity(path);
  await assert.rejects(adoptCommand(ws, file, title, { expectedSha256: other.sha256 }, now), /已有/);
  assert.deepEqual(await readFile(join(dir, file)), bytes);
  assert.deepEqual(await pdfIdentity(path), other);
  assert.deepEqual(await readZoneBook(zones), after);
} finally {
  await rm(home, { recursive: true, force: true });
}
