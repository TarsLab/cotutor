/**
 * 制作端运行 node scripts/sync-textbook-covers.mjs [制稿仓目录] [教材库目录]。
 * 只把孩子书架用的小图随应用分发。教材库只取书目里的字节数，首页用它跳过不可能命中的 PDF。
 */
import { createHash } from 'node:crypto';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { basename, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createCanvas, loadImage } from '@napi-rs/canvas';

const root = fileURLToPath(new URL('../', import.meta.url));
const source = resolve(process.argv[2] ?? join(root, '../cotutor-textbook-guides'), 'resources/covers');
const library = resolve(process.argv[3] ?? join(root, '../cotutor-textbook'));
const dest = join(root, 'assets/textbook-covers');
const books = async dir => JSON.parse(await readFile(join(dir, 'books.json'), 'utf8'));
const previous = await books(dest).catch(err => {
  if (err.code === 'ENOENT') return {};
  throw err;
});
const sizes = new Map((await books(library)).map(b => [b.sha256, b.bytes]));
const covers = {}, images = new Map();
for (const [sha, name] of Object.entries(await books(source))) {
  const bytes = sizes.get(sha);
  if (!/^[a-f0-9]{64}$/.test(sha) || !Number.isSafeInteger(bytes) || bytes < 1) throw Error('书目里找不到原件 ' + sha);
  if (basename(name) !== name || !name.endsWith('.png')) throw Error('封面文件名无效 ' + name);
  const file = name.slice(0, -4) + '.webp';
  if (!images.has(file)) {
    const image = await loadImage(await readFile(join(source, name)));
    if (Math.abs(image.width / image.height - Math.SQRT1_2) > .01) throw Error('封面不是常竖比例 ' + name);
    const canvas = createCanvas(453, 640);
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    images.set(file, await canvas.encode('webp', 88));
  }
  const key = createHash('sha256').update(images.get(file)).digest('hex').slice(0, 16);
  covers[sha] = { bytes, file, key };
}
if (!images.size) throw Error('没有可导出的封面');
await mkdir(dest, { recursive: true });
for (const [file, data] of images) await writeFile(join(dest, file), data);
await writeFile(join(dest, 'books.json'), JSON.stringify(covers, null, 2) + '\n');
for (const { file } of Object.values(previous)) {
  if (basename(file) === file && file.endsWith('.webp') && !images.has(file)) await rm(join(dest, file), { force: true });
}
console.log(`已为 ${Object.keys(covers).length} 份原件导出 ${images.size} 张书架封面`);
