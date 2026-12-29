/** 舞台二次连接的回归。用两个按需画笔把公共模块拆碎，核对启动、打开一篇、审稿和封面独立进入的范围。 */
import './_check.ts';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { buildSync } from 'esbuild';
import { shapeLayouts } from '../src/schema/legacy-math/shapes.ts';
import { tableLayouts } from '../src/schema/legacy-math/table.ts';
import { previewLayouts } from '../src/schema/legacy-math/preview.ts';
import { actionLayouts } from '../src/schema/legacy-math/actions.ts';
import { selectLayouts } from '../src/schema/legacy-math/select.ts';
import { markLayouts } from '../src/schema/legacy-math/marks.ts';
import { fieldLayouts } from '../src/schema/legacy-math/layout.ts';
import { noteLayouts } from '../src/schema/legacy-math/notes.ts';
import { colorLayouts } from '../src/schema/legacy-math/color.ts';
import { measureLayouts } from '../src/schema/legacy-math/measure.ts';

const { bundleStage, checkLessonChunks } = await import(new URL('../scripts/stage-chunks.mjs', import.meta.url).href);

// 静态引用即使藏在共享分片里也要发现。普通题不附带逐问画法，跟学不附带答卷。
function entry(name: string, ...imports: string[]) {
  const entryPoint = 'src/ui/stage/' + name + '.tsx';
  return { entryPoint, inputs: { [entryPoint]: { bytesInOutput: 1 } },
    imports: imports.map(path => ({ path, kind: 'import-statement' })) };
}
const lessons = {
  'stage.js': entry('main', 'shared.js'),
  'shared.js': entry('book'),
  'guide.js': entry('book-lesson-guide'),
  'v1.js': entry('book-sheet-row'),
  'old-paper.js': entry('legacy-math/paper'),
  'paper.js': entry('book-lesson-paper'),
  'picture.js': entry('legacy-math/lesson-picture', 'drawing.js'),
  'compatibility.js': {
    entryPoint: 'src/ui/stage/legacy-math/paper-mode.ts',
    inputs: { 'src/ui/stage/legacy-math/paper-mode.ts': { bytesInOutput: 1 } }, imports: [],
  },
  'explore.js': entry('book-explore-guide'),
  'study.js': entry('book-study-guide'),
  'multiples.js': entry('book-multiples-picture'),
  'track.js': entry('book-track-picture'),
  'links.js': entry('legacy-math/controls/links', 'drawing.js'),
  'match.js': entry('legacy-math/controls/match'),
  'sketch.js': { ...entry('legacy-math/controls/drawing'), imports: [{ path: 'treasure.js', kind: 'dynamic-import' }] },
  'treasure.js': entry('legacy-math/treasure-plan'),
  'campus.js': entry('legacy-math/campus-map'),
  'shapes.js': { ...entry('legacy-math/controls/shapes'), imports: [
    { path: 'shade.js', kind: 'dynamic-import' }, { path: 'outline.js', kind: 'dynamic-import' },
  ] },
  'shade.js': entry('legacy-math/shade', 'pieces.js'),
  'outline.js': entry('legacy-math/polygon'),
  'pieces.js': entry('legacy-math/pieces'),
  'color.js': { ...entry('legacy-math/controls/color'), imports: [
    { path: 'paint.js', kind: 'dynamic-import' }, { path: 'track-lab.js', kind: 'dynamic-import' },
  ] },
  'paint.js': entry('legacy-math/decimal-paint', 'pieces.js'),
  'track-lab.js': entry('legacy-math/decimal-track'),
  'notes.js': { ...entry('legacy-math/controls/notes'), imports: [
    { path: 'tray.js', kind: 'dynamic-import' }, { path: 'poll.js', kind: 'dynamic-import' },
  ] },
  'tray.js': entry('legacy-math/lunch-tray'),
  'poll.js': entry('legacy-math/lunch-poll', 'bar.js'),
  'measure.js': { ...entry('legacy-math/controls/measure'), imports: [
    { path: 'ruler.js', kind: 'dynamic-import' }, { path: 'loop.js', kind: 'dynamic-import' },
    { path: 'protractor.js', kind: 'dynamic-import' },
  ] },
  'ruler.js': entry('legacy-math/ruler'),
  'loop.js': entry('legacy-math/perimeter'),
  'protractor.js': entry('legacy-math/protractor', 'scale.js'),
  'table.js': { ...entry('legacy-math/controls/table'), imports: [
    { path: 'dice.js', kind: 'dynamic-import' }, { path: 'bar.js', kind: 'dynamic-import' },
  ] },
  'dice.js': entry('legacy-math/dice-trial'),
  'bar.js': entry('legacy-math/bar-chart'),
  'preview.js': { ...entry('legacy-math/controls/preview'), imports: [
    { path: 'rings.js', kind: 'dynamic-import' }, { path: 'fold.js', kind: 'dynamic-import' },
  ] },
  'rings.js': entry('legacy-math/integer-rings', 'circle.js'),
  'fold.js': entry('legacy-math/fold'),
  'circle.js': entry('legacy-math/integer-circle'),
  'numbers.js': { ...entry('legacy-math/controls/numbers'), imports: [
    { path: 'code.js', kind: 'dynamic-import' }, { path: 'integers.js', kind: 'dynamic-import' },
  ] },
  'integers.js': entry('legacy-math/integers', 'circle.js'),
  'code.js': entry('legacy-math/code'),
  'calculator.js': { ...entry('legacy-math/controls/calculator'), imports: [
    { path: 'verify.js', kind: 'dynamic-import' }, { path: 'long.js', kind: 'dynamic-import' },
  ] },
  'verify.js': entry('legacy-math/calculator'),
  'long.js': entry('legacy-math/long-digits'),
  'actions.js': { ...entry('legacy-math/controls/actions'), imports: [
    { path: 'cage.js', kind: 'dynamic-import' }, { path: 'courier.js', kind: 'dynamic-import' },
  ] },
  'cage.js': entry('legacy-math/cage', 'legs.js'),
  'courier.js': entry('legacy-math/courier'),
  'legs.js': entry('leg-count'),
  'layout.js': { ...entry('legacy-math/controls/layout'), imports: [
    { path: 'tally.js', kind: 'dynamic-import' }, { path: 'source.js', kind: 'dynamic-import' },
    { path: 'cage-table.js', kind: 'dynamic-import' },
  ] },
  'tally.js': entry('legacy-math/frequency-fields', 'stat.js'),
  'source.js': entry('legacy-math/stat-source', 'stat.js'),
  'stat.js': entry('legacy-math/stat-fields'),
  'cage-table.js': entry('legacy-math/cage-table', 'legs.js'),
  'trials.js': entry('legacy-math/controls/trials', 'read.js'),
  'read.js': entry('legacy-math/stat-table'),
  'select.js': { ...entry('legacy-math/controls/select'), imports: [
    { path: 'overlay.js', kind: 'dynamic-import' }, { path: 'turn.js', kind: 'dynamic-import' },
    { path: 'rank.js', kind: 'dynamic-import' },
  ] },
  'overlay.js': entry('legacy-math/motion', 'spin.js'),
  'turn.js': entry('legacy-math/turn-series', 'spin.js'),
  'spin.js': entry('legacy-math/spin-shape'),
  'rank.js': entry('legacy-math/metric-rank', 'list.js'),
  'list.js': entry('legacy-math/rank-list'),
  'mark.js': { ...entry('legacy-math/controls/mark'), imports: [
    { path: 'list.js', kind: 'dynamic-import' }, { path: 'dot.js', kind: 'dynamic-import' },
  ] },
  'dot.js': entry('legacy-math/decimal-dot'),
  'columns.js': entry('legacy-math/controls/columns'),
  'ray.js': entry('legacy-math/controls/ray', 'scale.js'),
  'scale.js': entry('legacy-math/scale'),
  'drawing.js': entry('legacy-math/compass'),
  'basic.js': entry('book-instrument-paper'),
  'scratch.js': entry('legacy-math/scratch'),
  'illustration.js': entry('book-lesson-picture'),
};
checkLessonChunks(lessons);
const oldStyle = { inputs: { 'src/ui/stage/legacy-math/lesson.css': { bytesInOutput: 1 } }, imports: [] };
assert.throws(() => checkLessonChunks({ ...lessons, 'dist/stage.css': oldStyle }), /全局样式/);
for (const name of ['book-lesson-guide', 'book-lesson-paper', 'book-instrument-paper', 'book-sheet-row']) {
  const root = Object.keys(lessons).find(key => lessons[key as keyof typeof lessons].entryPoint.endsWith('/' + name + '.tsx'))!;
  for (const input of ['src/schema/legacy-math/options.ts', 'src/ui/stage/legacy-math/features.ts']) {
    const data = { ...entry(name), inputs: { [input]: { bytesInOutput: 1 } } };
    assert.throws(() => checkLessonChunks({ ...lessons, [root]: data }), /提前加载/);
  }
}
// 作图入口按需取画板，配对题可以复用图形，但不能经共享分片载入交互画板。
assert.throws(() => checkLessonChunks({ ...lessons, 'sketch.js': entry('legacy-math/controls/drawing') }), /作图画板缺少按需入口/);
for (const file of ['sketch.js', 'links.js', 'match.js'] as const) {
  const feature = lessons[file];
  const imports = [...feature.imports, { path: 'via.js', kind: 'import-statement' }];
  assert.throws(() => checkLessonChunks({ ...lessons, [file]: { ...feature, imports },
    'via.js': entry('shared-icon', 'treasure.js') }), /提前加载了作图画板/);
}
assert.throws(() => checkLessonChunks({ ...lessons,
  'treasure.js': entry('legacy-math/treasure-plan', 'campus.js') }), /提前加载校园选点/);
// 小数与分数只共享等份图。其他扩展、填绘入口和兄弟控件都不能静态载入分数涂色。
assert.throws(() => checkLessonChunks({ ...lessons, 'shapes.js': entry('legacy-math/controls/shapes') }), /填绘控件缺少按需入口/);
for (const file of ['shapes.js', 'color.js', 'outline.js'] as const) {
  const feature = lessons[file];
  const imports = [...feature.imports, { path: 'shade.js', kind: 'import-statement' }];
  assert.throws(() => checkLessonChunks({ ...lessons, [file]: { ...feature, imports } }), /提前加载了填绘控件/);
}
assert.throws(() => checkLessonChunks({ ...lessons, 'table.js': entry('legacy-math/controls/table') }), /表格控件缺少按需入口/);
for (const file of ['table.js', 'dice.js'] as const) {
  const feature = lessons[file];
  const imports = [...feature.imports, { path: 'via.js', kind: 'import-statement' }];
  assert.throws(() => checkLessonChunks({ ...lessons, [file]: { ...feature, imports },
    'via.js': entry('graph', 'bar.js') }), /提前加载了表格控件/);
}
// 单圈选数和合圈预览同用圆面。数字控件、预览入口和其他预览都不应直接导入合圈。
assert.throws(() => checkLessonChunks({ ...lessons, 'preview.js': entry('legacy-math/controls/preview') }), /联动预览缺少按需入口/);
for (const file of ['preview.js', 'numbers.js', 'fold.js'] as const) {
  const feature = lessons[file];
  const imports = [...feature.imports, { path: 'via.js', kind: 'import-statement' }];
  assert.throws(() => checkLessonChunks({ ...lessons, [file]: { ...feature, imports },
    'via.js': entry('shared-circle', 'rings.js') }), /提前加载了联动预览/);
}
for (const [name, sibling, target, label] of [
  ['numbers', 'integers.js', 'code.js', /分组记录控件/], ['calculator', 'verify.js', 'long.js', /计算控件/],
] as const) {
  assert.throws(() => checkLessonChunks({ ...lessons, [name + '.js']: entry('legacy-math/controls/' + name) }), label);
  for (const file of [sibling, 'preview.js', 'links.js'] as const) {
    const current = lessons[file];
    const imports = [...current.imports, { path: 'via.js', kind: 'import-statement' }];
    assert.throws(() => checkLessonChunks({ ...lessons, [file]: { ...current, imports },
      'via.js': entry('helper', target) }), label);
  }
}
// 鸡兔表复用计数，不应把换鸡兔的操作带入表格、其他操作或操作入口。
assert.throws(() => checkLessonChunks({ ...lessons, 'actions.js': entry('legacy-math/controls/actions') }), /操作控件缺少按需入口/);
for (const file of ['actions.js', 'layout.js', 'courier.js'] as const) {
  const feature = lessons[file];
  const imports = [...feature.imports, { path: 'via.js', kind: 'import-statement' }];
  assert.throws(() => checkLessonChunks({ ...lessons, [file]: { ...feature, imports },
    'via.js': entry('shared-legs', 'cage.js') }), /提前加载了操作控件/);
}
// 转向图共享轮廓，排名共享列表，其他扩展和同级选择控件不能间接带进整块画板。
assert.throws(() => checkLessonChunks({ ...lessons, 'select.js': entry('legacy-math/controls/select') }), /选择控件缺少按需入口/);
for (const [file, target] of [['select.js', 'overlay.js'], ['turn.js', 'overlay.js'], ['mark.js', 'rank.js']] as const) {
  const feature = lessons[file];
  const imports = [...feature.imports, { path: 'via.js', kind: 'import-statement' }];
  assert.throws(() => checkLessonChunks({ ...lessons, [file]: { ...feature, imports },
    'via.js': entry('shared-control', target) }), /提前加载了选择控件/);
}
// 点位、排名及统计行只按当前答卷加载。旧统计试做也不能带入抄表的来源。
assert.throws(() => checkLessonChunks({ ...lessons, 'mark.js': entry('legacy-math/controls/mark') }), /标记控件缺少按需入口/);
assert.throws(() => checkLessonChunks({ ...lessons, 'layout.js': entry('legacy-math/controls/layout') }), /答格排版缺少按需入口/);
for (const [file, target, error] of [
  ['mark.js', 'dot.js', /提前加载了标记控件/], ['list.js', 'dot.js', /提前加载了标记控件/],
  ['preview.js', 'dot.js', /提前加载了标记控件/], ['layout.js', 'source.js', /提前加载了答格排版/],
  ['tally.js', 'source.js', /提前加载了答格排版/], ['trials.js', 'source.js', /提前加载了答格排版/],
] as const) {
  const feature = lessons[file];
  const imports = [...feature.imports, { path: 'via.js', kind: 'import-statement' }];
  assert.throws(() => checkLessonChunks({ ...lessons, [file]: { ...feature, imports },
    'via.js': entry('shared-fields', target) }), error);
}
// 调查读条形图，移取周长才用到图尺。量角器供旧卷，不能随通用射线接入。
assert.throws(() => checkLessonChunks({ ...lessons, 'notes.js': entry('legacy-math/controls/notes') }), /笔记控件缺少按需入口/);
assert.throws(() => checkLessonChunks({ ...lessons, 'color.js': entry('legacy-math/controls/color') }), /涂色控件缺少按需入口/);
assert.throws(() => checkLessonChunks({ ...lessons, 'measure.js': entry('legacy-math/controls/measure') }), /测量控件缺少按需入口/);
for (const [file, target, error] of [
  ['notes.js', 'tray.js', /提前加载了笔记控件/], ['poll.js', 'tray.js', /提前加载了笔记控件/],
  ['table.js', 'tray.js', /提前加载了笔记控件/], ['color.js', 'paint.js', /提前加载了涂色控件/],
  ['track-lab.js', 'paint.js', /提前加载了涂色控件/], ['shapes.js', 'paint.js', /提前加载了涂色控件/],
  ['measure.js', 'ruler.js', /提前加载了测量控件/], ['loop.js', 'ruler.js', /提前加载了测量控件/],
  ['ray.js', 'protractor.js', /提前加载了测量控件/],
] as const) {
  const feature = lessons[file];
  const imports = [...feature.imports, { path: 'via.js', kind: 'import-statement' }];
  assert.throws(() => checkLessonChunks({ ...lessons, [file]: { ...feature, imports },
    'via.js': entry('shared-figure', target) }), error);
}
// 再检查真实入口。把其中一个动态导入改回静态，会令对应的子入口消失。
for (const [name, layouts] of [['shapes', shapeLayouts], ['table', tableLayouts],
  ['preview', previewLayouts], ['actions', actionLayouts], ['select', selectLayouts],
  ['mark', markLayouts], ['layout', fieldLayouts], ['notes', noteLayouts], ['color', colorLayouts],
  ['measure', [...measureLayouts, 'protractor']]] as const) {
  const module = 'src/ui/stage/legacy-math/controls/' + name + '.tsx';
  const built = buildSync({ entryPoints: [module], bundle: true, splitting: true, format: 'esm', outdir: 'out',
    write: false, metafile: true, packages: 'external', loader: { '.css': 'empty' } });
  const registry = Object.values(built.metafile.outputs).find(o => o.entryPoint === module)!;
  const controls = registry.imports.filter(i => i.kind === 'dynamic-import').map(i => i.path);
  assert.equal(new Set(controls).size, layouts.length);
}
// 射线复用尺面和原笔。不应为了取刻度而附带旧量角器的实验、示范和整张答卷。
const ray = buildSync({ entryPoints: ['src/ui/stage/legacy-math/controls/ray.tsx'], bundle: true,
  write: false, metafile: true, packages: 'external', loader: { '.css': 'empty' } });
const rayInputs = Object.keys(ray.metafile.inputs);
assert.ok(rayInputs.includes('src/ui/stage/legacy-math/scale.tsx'));
assert.deepEqual(rayInputs.filter(path => path.endsWith('/legacy-math/paper-mode.ts') ||
  /\/stage\/(?:book-instrument-paper|legacy-math\/(?:protractor|controls\/measure))\.tsx$/.test(path)), []);
for (const [file, name, spec] of [
  ['v1.js', 'book-sheet-row', 'old-paper.js'],
  ['v1.js', 'book-sheet-row', 'scratch.js'],
  ['basic.js', 'book-instrument-paper', 'old-paper.js'],
  ['basic.js', 'book-instrument-paper', 'v1.js'],
  ['shared.js', 'book', 'guide.js'],
  ['guide.js', 'book-lesson-guide', 'explore.js'],
  ['guide.js', 'book-lesson-guide', 'study.js'],
  ['guide.js', 'book-lesson-guide', 'multiples.js'],
  ['guide.js', 'book-lesson-guide', 'track.js'],
  ['basic.js', 'book-instrument-paper', 'links.js'],
  ['basic.js', 'book-instrument-paper', 'trials.js'],
  ['basic.js', 'book-instrument-paper', 'compatibility.js'],
  ['ray.js', 'legacy-math/controls/ray', 'compatibility.js'],
  ['trials.js', 'legacy-math/controls/trials', 'basic.js'],
  ['links.js', 'legacy-math/controls/links', 'columns.js'],
  ['guide.js', 'book-lesson-guide', 'scratch.js'],
  ['guide.js', 'book-lesson-guide', 'illustration.js'],
  ['illustration.js', 'book-lesson-picture', 'picture.js'],
  ['scratch.js', 'legacy-math/scratch', 'picture.js'],
  ['guide.js', 'book-lesson-guide', 'drawing.js'],
  ['paper.js', 'book-lesson-paper', 'basic.js'],
  ['basic.js', 'book-instrument-paper', 'drawing.js'],
  ['basic.js', 'book-instrument-paper', 'ray.js'],
  ['shared.js', 'book', 'ray.js'],
  ['ray.js', 'legacy-math/controls/ray', 'basic.js'],
  ['ray.js', 'legacy-math/controls/ray', 'links.js'],
  ['picture.js', 'legacy-math/lesson-picture', 'basic.js'],
  ['basic.js', 'book-instrument-paper', 'picture.js'],
]) assert.throws(() => checkLessonChunks({ ...lessons, [file]: entry(name, spec) }), /提前加载/);
assert.throws(() => checkLessonChunks({ ...lessons, 'picture.js': entry('other') }), /缺少按需入口/);
assert.throws(() => checkLessonChunks({ ...lessons, 'trials.js': entry('other') }), /缺少按需入口/);
assert.throws(() => checkLessonChunks({ ...lessons, 'compatibility.js': entry('other') }), /缺少按需入口/);
for (const name of ['book-tool-runtime', 'book-program-runtime', 'book-paper-workers', 'book-sheet-runtime', 'teaching-frame', 'teaching-tree']) {
  const runtime = { ...entry('book'), inputs: { [`src/ui/stage/${name}.ts`]: { bytesInOutput: 1 } } };
  assert.throws(() => checkLessonChunks({ ...lessons, 'shared.js': runtime }), /提前加载/);
}
for (const name of ['stage.js', 'cover.js', 'guide-review.js']) {
  const rule = { ...entry('book'), inputs: { 'src/schema/legacy-math/options.ts': { bytesInOutput: 1 } } };
  assert.throws(() => checkLessonChunks({ ...lessons, [name]: entry('main', 'shared.js'), 'shared.js': rule }), /提前加载了题面规则/);
  checkLessonChunks({ ...lessons, 'drawing.js': rule });
}
for (const name of ['legacy-math/lesson', 'book-lesson-steps']) {
  const rule = { ...entry('book'), inputs: { ['src/schema/' + name + '.ts']: { bytesInOutput: 1 } } };
  for (const file of ['extra.js', 'drawing.js'])
    assert.throws(() => checkLessonChunks({ ...lessons, [file]: rule }), /包含教具推演规则/);
}

for (const input of ['src/schema/math-drawing-slots.json', 'src/schema/math-drawing-bindings.json', 'src/ui/stage/legacy-math/program.ts']) {
  const template = { ...entry('book'), inputs: { [input]: { bytesInOutput: 1 } } };
  assert.throws(() => checkLessonChunks({ ...lessons, 'shared.js': template }), /提前加载了数学画法/);
  assert.throws(() => checkLessonChunks({ ...lessons, 'drawing.js': template }), /提前加载了数学画法/);
  checkLessonChunks({ ...lessons, 'picture.js': { ...lessons['picture.js'], inputs: template.inputs } });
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
    'first.js': 'globalThis.loaded.push("first"); export { a } from "./a.js"',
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
  const loaded: string[] = [];
  Object.assign(globalThis, { loaded });
  const review = await load('guide-review'), cover = await load('cover');
  assert.equal((await review.preview()).paper, cover.paper);
  assert.deepEqual(loaded, []);
  const stage = await load('stage');
  assert.equal(stage.paper, cover.paper);
  assert.deepEqual(loaded, ['a', 'b']);
  assert.equal((await stage.first()).a, stage.a);
  assert.deepEqual(loaded, ['a', 'b', 'first']);
  assert.equal((await stage.second()).b, stage.b);
  assert.deepEqual(loaded, ['a', 'b', 'first', 'second']);
} finally {
  await rm(dir, { recursive: true, force: true });
}
