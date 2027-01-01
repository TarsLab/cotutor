/** 舞台二次连接的回归。用两个按需画笔把公共模块拆碎，核对启动、打开一篇、审稿和封面独立进入的范围。 */
import './_check.ts';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { buildSync } from 'esbuild';
const { bundleStage, checkLessonChunks, checkStageBudget } = await import(new URL('../scripts/stage-chunks.mjs', import.meta.url).href);

// 以真实舞台入口验证动态分片。外部依赖不参与本次题面边界检查。
const built = buildSync({
  entryPoints: { stage: 'src/ui/stage/main.tsx', 'guide-review': 'src/ui/stage/guide-review.tsx', cover: 'src/ui/stage/pdf.ts' },
  bundle: true, splitting: true, format: 'esm', outdir: 'out', write: false, metafile: true,
  packages: 'external', loader: { '.css': 'empty' }, define: { __COTUTOR_STAGE__: 'true' },
});
checkLessonChunks(built.metafile.outputs);

// 首屏只计一次共享 JS 和页面引入的 stage.css。按需资源和审稿页不在这个预算内。
const budget = {
  linked: { 'stage.js': { bytes: 550 * 1024 }, 'shared.js': { bytes: 100 * 1024 },
    'out/stage.css': { bytes: 50 * 1024 }, 'late.js': { bytes: 1024 }, 'guide-review.css': { bytes: 1024 } },
  eager: new Set(['stage.js', 'shared.js']),
};
assert.deepEqual(checkStageBudget(budget), new Set(['stage.js', 'shared.js', 'out/stage.css']));
budget.linked['out/stage.css'].bytes++;
assert.throws(() => checkStageBudget(budget), /首屏.*700 KiB/);

// 用共享分片模拟静态依赖，漏判任意一条路径都会让孩子没点题就下载题面或解释器。
function entry(name: string, ...imports: string[]) {
  const entryPoint = 'src/ui/stage/' + name;
  return { entryPoint, inputs: { [entryPoint]: { bytesInOutput: 1 } },
    imports: imports.map(path => ({ path, kind: 'import-statement' })) };
}
const lessons = {
  'stage.js': entry('main.tsx', 'shared.js'),
  'shared.js': entry('book.tsx'),
  'guide.js': { ...entry('book-lesson-guide.tsx'), imports: [{ path: 'row.js', kind: 'dynamic-import' }] },
  'paper.js': entry('book-lesson-paper.tsx'),
  'page.js': entry('book-page-guide.tsx'),
  'prose.js': entry('book-prose-sheet.tsx', 'picture.js'),
  'picture.js': entry('book-prose-picture.tsx'),
  'math.js': entry('book-instrument-paper.tsx', 'row.js'),
  'row.js': entry('book-sheet-row.tsx', 'workers.js'),
  'workers.js': entry('book-paper-workers.ts'),
  'ink.js': entry('book-option-ink.ts'),
  'tool.js': entry('book-tool-runtime.ts'),
  'explore.js': entry('book-explore-guide.tsx'),
  'homework.js': entry('homework-example.tsx', 'demo.js'),
  'guide-review.js': entry('guide-review.tsx', 'demo.js'),
  'demo.js': entry('book-explanation.tsx'),
};
checkLessonChunks(lessons);
const pageStyles = ['book-page-guide', 'book-grid-guide', 'book-piano', 'book-square-lesson'];
for (const name of ['book-english-study', 'book-times-choice', 'book-explore-work', 'book-lesson-paper', 'book-page-pad', 'book-guide-roll', ...pageStyles]) {
  const css = { inputs: { ['src/ui/stage/' + name + '.css']: { bytesInOutput: 1 } } };
  assert.throws(() => checkLessonChunks({ ...lessons, 'out/stage.css': css }), /专用样式/);
}
for (const name of ['lesson-picture', 'explore-play', 'explore-place', 'work', 'ruler', 'ride-draw', 'piano', 'multiples-picture', 'study-guide', 'unit-paper', 'distance-paper', 'explore-paper', 'sharing-choice']) {
  assert.throws(() => checkLessonChunks({ ...lessons, 'extra.js': entry('book-' + name + '.tsx') }), /已移交随书/);
}
for (const [file, dependency] of [
  ['shared.js', 'guide.js'], ['shared.js', 'paper.js'], ['shared.js', 'ink.js'],
  ['shared.js', 'homework.js'], ['shared.js', 'demo.js'], ['paper.js', 'demo.js'],
  ['guide.js', 'explore.js'], ['shared.js', 'page.js'], ['guide.js', 'page.js'], ['page.js', 'paper.js'],
  ['guide.js', 'paper.js'], ['shared.js', 'picture.js'], ['shared.js', 'prose.js'],
  ['guide.js', 'row.js'], ['paper.js', 'math.js'], ['math.js', 'guide.js'], ['row.js', 'math.js'],
  ['ink.js', 'row.js'], ['ink.js', 'workers.js'], ['math.js', 'tool.js'],
] as const) {
  const source = lessons[file];
  const via = { ...source, imports: [...source.imports, { path: 'via.js', kind: 'import-statement' }] };
  assert.throws(() => checkLessonChunks({ ...lessons, [file]: via, 'via.js': entry('helper.ts', dependency) }), /提前加载/);
}
for (const file of ['guide.js', 'page.js', 'paper.js', 'math.js', 'row.js', 'ink.js', 'tool.js', 'homework.js'])
  assert.throws(() => checkLessonChunks({ ...lessons, [file]: entry('other.tsx') }), /缺少按需入口/);
function chunk(input: string) {
  return { inputs: { [input]: { bytesInOutput: 1 } }, imports: [] };
}
// 专用 CSS 即使编进 JS，也只能随原页播放器加载。普通跟学和答卷不可提前加载。
for (const name of pageStyles) {
  const style = chunk('src/ui/stage/' + name + '.css');
  checkLessonChunks({ ...lessons, 'page.js': entry('book-page-guide.tsx', 'style.js'), 'style.js': style });
  assert.throws(() => checkLessonChunks({ ...lessons, 'guide.js': entry('book-lesson-guide.tsx', 'style.js'),
    'style.js': style }), /提前加载/);
}
for (const name of ['book-tool-runtime', 'book-program-runtime', 'book-paper-workers', 'book-sheet-runtime',
  'book-sheet-frame', 'teaching-tree']) {
  assert.throws(() => checkLessonChunks({ ...lessons, 'shared.js': chunk('src/ui/stage/' + name + '.ts') }), /提前加载/);
}
for (const name of ['stage.js', 'cover.js', 'guide-review.js']) {
  for (const rule of ['row-check', 'lesson-fields', 'sheet-record']) {
    const hidden = chunk('src/schema/book-' + rule + '.ts');
    assert.throws(() => checkLessonChunks({ ...lessons, [name]: entry('main.tsx', 'shared.js'),
      'shared.js': hidden }), /提前加载了题面规则/);
  }
}
for (const name of ['lesson-steps', 'lesson-material', 'activity-source', 'sheet', 'independent']) {
  const extra = chunk('src/schema/book-' + name + '.ts');
  assert.throws(() => checkLessonChunks({ ...lessons, 'extra.js': extra }), /包含题稿校验规则/);
}

const dir = await mkdtemp(join(tmpdir(), 'cotutor-stage-chunks-'));
try {
  const src = {
    'package.json': '{"type":"module"}',
    'cover.js': 'export const paper = {}',
    'guide-review.js': 'export { paper } from "./cover.js"; export const preview = () => import("./preview.js")',
    'preview.js': 'export { paper } from "./cover.js"',
    'a.js': 'globalThis.loaded.push("a"); export const a = {}',
    'b.js': 'globalThis.loaded.push("b"); export const b = {}',
    'book-instrument-paper.css': '.math-card { height: 77px }',
    'first.js': 'import "./book-instrument-paper.css"; globalThis.loaded.push("first"); export { a } from "./a.js"',
    'second.js': 'globalThis.loaded.push("second"); export { b } from "./b.js"',
    'stage.js': `
      export { paper } from "./cover.js";
      export { a } from "./a.js"; export { b } from "./b.js";
      export const first = () => import("./first.js"), second = () => import("./second.js");
    `,
  };
  for (const [name, contents] of Object.entries(src)) await writeFile(join(dir, name), contents);
  const outdir = join(dir, 'dist');
  await mkdir(outdir);
  const { files, eager } = await bundleStage({
    entryPoints: { stage: join(dir, 'stage.js'), 'guide-review': join(dir, 'guide-review.js'), cover: join(dir, 'cover.js') },
    bundle: true, splitting: true, format: 'esm', minify: true, metafile: true, outdir, chunkNames: 'chunk-[hash]',
  });
  for (const file of files) await writeFile(file.path, file.contents);
  assert.equal(eager.size, 3, '入口、封面共享模块、合并的 a 和 b');
  const load = (name: string) => import(pathToFileURL(join(outdir, name + '.js')).href);
  const styles: string[] = [];
  Object.assign(globalThis, { document: {
    createElement(tag: string) { assert.equal(tag, 'style'); return {}; },
    head: { append(el: { textContent: string }) { styles.push(el.textContent); } },
  } });
  const loaded: string[] = [];
  Object.assign(globalThis, { loaded });
  const review = await load('guide-review'), cover = await load('cover');
  assert.equal((await review.preview()).paper, cover.paper);
  assert.deepEqual(loaded, []);
  const stage = await load('stage');
  assert.equal(stage.paper, cover.paper);
  assert.deepEqual(loaded, ['a', 'b']);
  assert.deepEqual(styles, [], '点题前专用样式未装入');
  assert.equal((await stage.first()).a, stage.a);
  await stage.first();
  assert.equal(styles.length, 1);
  assert.match(styles[0], /math-card\{height:77px\}/);
  assert.deepEqual(loaded, ['a', 'b', 'first']);
  assert.equal((await stage.second()).b, stage.b);
  assert.deepEqual(loaded, ['a', 'b', 'first', 'second']);
} finally {
  await rm(dir, { recursive: true, force: true });
}
