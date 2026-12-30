/**
 * 临时源稿盘点不依赖同机的制稿仓。验证逐笔图层与连页编排分别按命名和分册选用表认领。
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const guides = mkdtempSync(join(tmpdir(), 'cotutor-inventory-'));
const run = () => execFileSync(process.execPath,
  [fileURLToPath(new URL('../scripts/book-resource-inventory.mjs', import.meta.url)), guides], { encoding: 'utf8' });
const git = (...args: string[]) => execFileSync('git', ['-C', guides, ...args]);
function write(path: string, value: unknown) {
  const file = join(guides, path);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify(value));
}
const layers = (renderer: string) => ({ v: 1, renderer, size: [64, 64], sheets: [], frame: [['image', 'ink', 0, 0]] });
try {
  const keys = ['tower', 'waterfall', 'budtip'], kinds = [...keys, 'pebbles'];
  write('resources/books.json', { sample: kinds });
  for (const renderer of kinds)
    write('books/小学/语文/示例/上册/sample/units/u/scenes/' + renderer + '.json', { entry: renderer, design: { renderer } });
  for (const name of keys) write('resources/' + name + '.json', layers(name));
  write('resources/animation/pebbles-background.ts', 'fixture');
  git('init', '-q');
  git('add', '.');
  git('-c', 'user.name=test', '-c', 'user.email=test@example.invalid', '-c', 'core.hooksPath=/dev/null',
    'commit', '--no-gpg-sign', '-qm', 'fixture');
  const full = run();
  assert.match(full, /登记 4 种，缺少对应实现的动景 0 份/);
  for (const name of keys) assert.ok(full.includes('resources/' + name + '.json'));
  assert.ok(full.includes('resources/animation/pebbles-background.ts'));

  write('resources/waterfall.json', layers('tower'));
  write('resources/tower.json', { ...layers('tower'), v: 2 });
  write('resources/books.json', { sample: keys });
  assert.match(run(), /登记 2 种，缺少对应实现的动景 3 份/);
} finally {
  rmSync(guides, { recursive: true, force: true });
}
