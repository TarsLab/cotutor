/** 孩子书架图随教材内容走。用临时原件验证改名、换版、换图和缺图。 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, readdir, rename, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readCover, savedShelfCover, saveCover, saveShelfCover, shelfCover } from '../src/memory/textbook-cover.ts';

const image = (text: string) => {
  const data = Buffer.from(text);
  return { data, sha256: createHash('sha256').update(data).digest('hex') };
};
const root = await mkdtemp(join(tmpdir(), 'cotutor-cover-'));
try {
  const dir = root, folder = join(root, '.cotutor', 'shelf-covers');
  const pdf = Buffer.from('edition A'), id = { sha256: image('edition A').sha256, bytes: pdf.length };
  const name = '语文二年级上册.pdf', renamed = '语文二年级上册-改名.pdf';
  const shelf = (book: string) => shelfCover(root, dir, book);
  const read = async (book: string) => (await shelf(book))?.read() ?? null;
  await writeFile(join(dir, name), pdf);
  assert.equal(await shelf(name), null, '没取过封面');
  assert.equal(await savedShelfCover(root, id.sha256), null);

  const first = image('第一张'), second = image('第二张');
  await saveShelfCover(root, id, first);
  const art = join(folder, first.sha256 + '.webp');
  assert.equal(await read(name), art);
  assert.equal(await savedShelfCover(root, id.sha256), first.sha256);
  assert.equal(await shelf('../' + name), null);
  await rename(join(dir, name), join(dir, renamed));
  assert.equal(await read(renamed), art);

  const old = await shelf(renamed);
  const reprint = { sha256: 'b'.repeat(64), bytes: 999 };
  await saveShelfCover(root, reprint, first);
  await saveShelfCover(root, id, second);
  const next = join(folder, second.sha256 + '.webp');
  assert.equal(await read(renamed), next);
  assert.notEqual((await shelf(renamed))?.key, old?.key, '换图要换缓存版本号');
  assert.equal(await savedShelfCover(root, reprint.sha256), first.sha256, '别的印次还在用的旧图不删');
  await saveShelfCover(root, reprint, second);
  assert.deepEqual((await readdir(folder)).sort(), [second.sha256 + '.webp', 'books.json'].sort(), '没人用的旧图清掉');

  const jpg = 'data:image/jpeg;base64,' + Buffer.from('ffd8ffe000104a46494600010100000100010000ffd9', 'hex').toString('base64');
  assert.ok(await saveCover(dir, dir, renamed, jpg));
  const original = await readCover(dir, dir, renamed);
  assert.ok(original?.file.endsWith('.jpg'));
  assert.equal(await read(renamed), next);
  await rm(next);
  assert.equal(await read(renamed), null);
  assert.equal(await savedShelfCover(root, id.sha256), null, '图丢了要重新取');
  assert.deepEqual(await readCover(dir, dir, renamed), original);

  await saveShelfCover(root, id, second);
  const before = await shelf(renamed);
  await writeFile(join(dir, name), 'edition B');
  await rename(join(dir, name), join(dir, renamed));
  assert.notEqual((await shelf(renamed))?.key, before?.key);
  assert.equal(await read(renamed), null, '同名、同大小换版也不能用旧图');
  await writeFile(join(dir, renamed), 'other');
  assert.equal(await shelf(renamed), null);
  await writeFile(join(folder, 'books.json'), '坏的');
  assert.equal(await shelf(renamed), null, '清单坏了仍用原封面');
} finally {
  await rm(root, { recursive: true, force: true });
}
