/** 孩子书架图随教材内容走。用临时原件验证换版和缺图，不要求测试机装有教材库。 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadImage } from '@napi-rs/canvas';
import { readCover, saveCover, shelfCoverReader } from '../src/memory/textbook-cover.ts';

const hash = (data: Buffer) => createHash('sha256').update(data).digest('hex');
const folder = fileURLToPath(new URL('../assets/textbook-covers/', import.meta.url));
const books: Record<string, { file: string; bytes: number; key: string }> = JSON.parse(await readFile(join(folder, 'books.json'), 'utf8'));
const files = new Set<string>();
for (const [sha, { file, bytes, key }] of Object.entries(books)) {
  assert.match(sha, /^[a-f0-9]{64}$/);
  assert.ok(Number.isSafeInteger(bytes) && bytes > 0);
  const data = await readFile(join(folder, file));
  assert.equal(hash(data).slice(0, 16), key);
  const image = await loadImage(data);
  assert.deepEqual([image.width, image.height], [453, 640]);
  files.add(file);
}
for (const subject of ['语文', '数学']) for (const grade of '一二三四五六') for (const term of '上下') {
  const file = subject + grade + term + '.webp';
  assert.ok(files.has(file), file);
}

const dir = await mkdtemp(join(tmpdir(), 'cotutor-cover-'));
try {
  const pdf = Buffer.from('edition A'), file = '样书.webp', key = '1234567890abcdef';
  const name = '语文二年级上册.pdf', renamed = '语文二年级上册-改名.pdf';
  await writeFile(join(dir, name), pdf);
  assert.equal(await shelfCoverReader(dir)(dir, name), null);
  await writeFile(join(dir, 'books.json'), JSON.stringify({ [hash(pdf)]: { bytes: pdf.length, file, key } }));
  const shelf = shelfCoverReader(dir);
  const read = async (book: string) => (await shelf(dir, book))?.read() ?? null;
  const art = join(dir, file);
  const data = await readFile(join(folder, '语文二上.webp'));
  assert.equal(await read(name), null);
  await writeFile(art, data);
  assert.equal(await read(name), art);
  assert.equal(await shelf(dir, '../' + name), null);
  await rename(join(dir, name), join(dir, renamed));
  assert.equal(await read(renamed), art);
  const jpg = 'data:image/jpeg;base64,' + Buffer.from('ffd8ffe000104a46494600010100000100010000ffd9', 'hex').toString('base64');
  assert.ok(await saveCover(dir, dir, renamed, jpg));
  const original = await readCover(dir, dir, renamed);
  assert.ok(original?.file.endsWith('.jpg'));
  assert.equal(await read(renamed), art);
  await rm(art);
  assert.equal(await read(renamed), null);
  assert.deepEqual(await readCover(dir, dir, renamed), original);
  await writeFile(art, data);
  const before = await shelf(dir, renamed);
  await writeFile(join(dir, name), 'edition B');
  await rename(join(dir, name), join(dir, renamed));
  assert.notEqual((await shelf(dir, renamed))?.key, before?.key);
  assert.equal(await read(renamed), null, '同名、同大小换版也不能用旧图');
  await writeFile(join(dir, renamed), 'other');
  assert.equal(await shelf(dir, renamed), null);
} finally {
  await rm(dir, { recursive: true, force: true });
}
