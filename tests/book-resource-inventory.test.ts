/**
 * 临时源稿盘点不依赖同机的制稿仓。核对动景认领，验证合写、整卷合排和跨册复用不重复计数。
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const guides = mkdtempSync(join(tmpdir(), 'cotutor-inventory-'));
const run = () => execFileSync(process.execPath,
  [fileURLToPath(new URL('../scripts/book-resource-inventory.mjs', import.meta.url)), guides], { encoding: 'utf8', stdio: 'pipe' });
const git = (...args: string[]) => execFileSync('git', ['-C', guides, ...args]);
function write(path: string, value: unknown) {
  const file = join(guides, path);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify(value));
}
const layers = (renderer: string) => ({ v: 1, renderer, size: [64, 64], sheets: [], frame: [['image', 'ink', 0, 0]] });
const row = (...cells: string[]) => ({
  prompt: '题干不进入盘点结果', lines: 1, cells, blanks: cells.map(label => ({ label, kind: 'digits' })),
  sheet: { v: 1, id: 'paper-common', params: {} },
});
try {
  const keys = ['tower', 'waterfall', 'budtip'], kinds = [...keys, 'pebbles'];
  write('resources/books.json', { sample: kinds });
  for (const renderer of kinds)
    write('books/小学/语文/示例/上册/sample/units/u/scenes/' + renderer + '.json', { entry: renderer, design: { renderer } });
  for (const name of keys) write('resources/' + name + '.json', layers(name));
  write('resources/animation/pebbles-background.ts', 'fixture');
  const upper = 'books/小学/数学/示例/上册/first/units/u/questions/';
  const lower = 'books/小学/数学/示例/下册/second/units/u/questions/';
  const activity = { layout: 'multiples', groups: [['甲', '乙', '丙', '丁'], ['戊']], lines: [['甲', '乙', '丙', '丁']] };
  const paper = { v: 1, whole: true, submit: { image: 'full', widths: ['wide', 'wide'], roles: ['digits', 'digits'] }, rows: [row('甲', '戊')] };
  write(upper + 'table.json', { activity, paper });
  write(upper + 'watch.json', { activity: { layout: 'relations', groups: [] } });
  write(lower + 'cards.json', { activity: { layout: 'explore', groups: [['甲'], ['乙', '丙']] },
    paper: { v: 1, submit: { image: 'full', widths: ['wide', 'wide'], roles: ['digits', 'digits', 'digits'] }, rows: [row('甲'), row('乙', '丙')] } });
  write(lower + 'lesson.json', { activity: { layout: 'mathLesson', groups: [['甲']], judges: [{ id: 'judge' }],
    parts: [{ tool: { ref: { id: 'guide' } }, sheet: { v: 1, id: 'paper-other' }, blanks: [{}] }] } });
  git('init', '-q');
  git('add', '.');
  git('-c', 'user.name=test', '-c', 'user.email=test@example.invalid', '-c', 'core.hooksPath=/dev/null',
    'commit', '--no-gpg-sign', '-qm', 'fixture');
  const full = run();
  assert.match(full, /登记 4 种，缺少对应实现的动景 0 份/);
  for (const name of keys) assert.ok(full.includes('resources/' + name + '.json'));
  assert.ok(full.includes('resources/animation/pebbles-background.ts'));
  assert.ok(full.includes('## 独立答卷'));
  assert.ok(full.includes('(first) | 1 | 1 | 2 | 1 | 5 | 2 | 1 |'));
  assert.ok(full.includes('(second) | 1 | 0 | 2 | 2 | 3 | 3 | 1 |'));
  assert.ok(full.includes('合计（程序按编号去重） | 2 | 1 | 4 | 3 | 8 | 5 | 1 |'));
  assert.ok(full.includes('逐问与独立答卷合计 3 份，4 行，6 个答格，按编号去重共 2 个作答程序'));
  assert.ok(!full.includes('题干不进入盘点结果'));

  write('resources/waterfall.json', layers('tower'));
  write('resources/tower.json', { ...layers('tower'), v: 2 });
  write('resources/books.json', { sample: keys });
  assert.match(run(), /登记 2 种，缺少对应实现的动景 3 份/);

  write(upper + 'table.json', { activity, paper: { ...paper, rows: [row('戊', '甲')] } });
  assert.throws(run, /随书格序与原题不符/);
  write(upper + 'table.json', { activity });
  assert.throws(run, /缺少独立答卷/);
} finally {
  rmSync(guides, { recursive: true, force: true });
}
