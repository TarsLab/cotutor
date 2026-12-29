/**
 * 逐问教具的公开帧与按需取件。只用合成脚本，另用 probe-book-tool-player 在浏览器内核对实际 Worker 和控件。
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { TeachingFrameSchema, teachingActionAllowed } from '../src/schema/teaching-frame.ts';
import { validateTeachingTree, teachingTreeAllows, type TeachingTreeFrame } from '../src/schema/teaching-tree.ts';
import type { MathPart } from '../src/schema/book-lesson-part.ts';
import type { SelectSlot, ActionSlot, PreviewSlot, ShapeSlot, TableSlot } from '../src/schema/book-answer.ts';
import { noteLayouts } from '../src/schema/legacy-math/notes.ts';
import { colorLayouts } from '../src/schema/legacy-math/color.ts';
import { measureLayouts } from '../src/schema/legacy-math/measure.ts';
import { markLayouts } from '../src/schema/legacy-math/marks.ts';
import { fieldLayouts } from '../src/schema/legacy-math/layout.ts';
import { selectLayouts, type SelectLayout } from '../src/schema/legacy-math/select.ts';
import { actionLayouts, type ActionLayout } from '../src/schema/legacy-math/actions.ts';
import { previewLayouts, type PreviewLayout } from '../src/schema/legacy-math/preview.ts';
import { shapeEntries, shapeLayouts, type ShapeLayout } from '../src/schema/legacy-math/shapes.ts';
import { tableLayouts, type TableLayout } from '../src/schema/legacy-math/table.ts';
import { noteNames, colorNames, measureNames, markNames, layoutNames, selectNames, actionNames, answerViews, controlSideRoom, drawingNames, paperFeatures, previewNames, shapeNames, tableNames } from '../src/ui/stage/legacy-math/features.ts';
import { needsLegacy } from '../src/ui/stage/legacy-math/paper-selection.ts';
import { instrumentPaper, legacyViews, needsSideRoom, paperCapabilities } from '../src/ui/stage/legacy-math/paper-mode.ts';
import { loadTool, type ToolFile, type ToolPreview } from '../src/ui/stage/book-tool-source.ts';

const slider = { kind: 'slider', id: 'move', label: '滑动', min: -1, max: 1, step: .1, value: .2 };
const line = { kind: 'line', from: [0, 1], to: [1, 0], stroke: '#173620' };
const group = { kind: 'group', shapes: [line], transform: [{ kind: 'rotate', cx: 0, cy: 1, angle: { input: 'move', from: -30, to: 30 } }] };
const source = { state: { x: .2 }, shapes: [group], controls: [slider, { kind: 'button', id: 'swap', label: '换一换' }] };
const frame = TeachingFrameSchema.parse(source);
assert.ok(teachingActionAllowed(frame, { type: 'tap', target: 'swap' }));
assert.ok(!teachingActionAllowed(frame, { type: 'tap', target: 'move' }));
assert.ok(!teachingActionAllowed(frame, { type: 'tap', target: 'open' }));
assert.ok(teachingActionAllowed(frame, { type: 'commit', target: 'move', value: -.3 }));
for (const value of [Infinity, NaN, -.51, 1.1]) assert.ok(!teachingActionAllowed(frame, { type: 'commit', target: 'move', value }));
assert.ok(!teachingActionAllowed(frame, { type: 'commit', target: 'swap', value: 0 }));
let deep: unknown = line;
for (let i = 0; i < 10000; i++) deep = { kind: 'group', shapes: [deep] };
for (const change of [
  { answers: [] }, { controls: [] }, { controls: [slider, slider] }, { controls: [{ ...slider, value: 2 }] },
  { shapes: [{ ...line, stroke: 'url(https://example.test)' }] }, { shapes: [{ ...line, onClick: 'run()' }] },
  { shapes: [{ kind: 'path', d: 'M0 0<script>' }] }, { shapes: [{ kind: 'image', src: 'file:' }] },
  { shapes: [deep] }, { shapes: Array(33).fill(group) }, { shapes: Array(221).fill(line) },
  { shapes: [{ ...group, transform: [{ kind: 'scale', x: 1 }] }] },
  { state: Object.fromEntries(Array.from({ length: 16 }, (_, k) => ['v' + k, '字'.repeat(90)])) },
]) assert.equal(TeachingFrameSchema.safeParse({ ...source, ...change }).success, false);

const item = { id: 'sample', slot: 'main', mode: 'guide' as const, start: 3 };
const signal = new AbortController().signal;
const file = (source: string) => ({
  source, sha256: createHash('sha256').update(source).digest('hex'), bytes: Buffer.byteLength(source),
});
const a = file('() => "试一试"'), b = file('() => "再试一次"');
const received: Parameters<ToolPreview>[0][] = [];
const preview: ToolPreview = async request => {
  received.push(request);
  return { ...a, source: request.known ? undefined : a.source, programTicket: 'preview' };
};
const [first, second] = await Promise.all([loadTool({ preview }, item, signal),
  loadTool({ preview }, { ...item, mode: 'paper', start: 8 }, signal)]);
assert.deepEqual(first, { source: a.source, ticket: undefined });
assert.deepEqual(second, first);
assert.deepEqual(received.map(r => [r.mode, r.start, r.known]), [['guide', 3, undefined], ['paper', 8, a.sha256]]);
const get = (value: ToolFile) => loadTool({ preview: async () => value }, item, signal);
for (const wrong of [{ ...b, source: undefined }, { ...b, source: a.source }, { ...a, bytes: 1 },
  { ...a, source: undefined, bytes: 1 }, { ...b, sha256: '0'.repeat(64) }]) await assert.rejects(get(wrong));
await assert.rejects(loadTool({ preview: async () => { throw Error('停用'); } }, item, signal));
assert.equal((await get(b)).source, b.source);
const cancelled = new AbortController();
cancelled.abort();
await assert.rejects(loadTool({ preview }, item, cancelled.signal));
assert.equal(received.length, 2);

const drawing: TeachingTreeFrame = { state: {}, tree: ['g', { transform: 'rotate(-30) scale(1.5)' },
  ['clipPath', { id: 'mask' }, ['rect', { x: 0, y: 1, width: 40, height: 50 }]],
  ['text', { clipPath: 'url(#mask)', letterSpacing: 5 }, '转过一个角']] };
validateTeachingTree(drawing, 'guide');
const paper: TeachingTreeFrame = { state: { n: 0 }, tree: [
  ['div', { style: { width: 'min(90%, 450px)' } },
    ['button', { onClick: 'a' }, '换一下'], ['button', { onClick: 'b', disabled: true }, '请稍等'],
    ['input', { type: 'range', onChange: 'c', min: 0, max: 10, value: 1 }],
    ['svg', { viewBox: '0 0 30 30', onPointerDown: 'd' }, ['circle', { r: 6 }]]],
] };
validateTeachingTree(paper, 'paper');
assert.throws(() => validateTeachingTree(paper, 'guide'));
assert.ok(teachingTreeAllows(paper, { type: 'click', target: 'a' }));
assert.ok(!teachingTreeAllows(paper, { type: 'click', target: 'b' }));
assert.ok(!teachingTreeAllows(paper, { type: 'change', target: 'a', value: '3' }));
assert.ok(teachingTreeAllows(paper, { type: 'change', target: 'c', value: '8' }));
assert.ok(!teachingTreeAllows(paper, { type: 'change', target: 'c', value: '20' }));
assert.ok(!teachingTreeAllows(paper, { type: 'pointerdown', target: 'd', x: Infinity, y: 0, width: 30, height: 30 }));
assert.ok(teachingTreeAllows(paper, { type: 'pointerdown', target: 'd', x: 1, y: 2, width: 30, height: 30 }));
let tooDeep: unknown = 'x';
for (let i = 0; i < 10000; i++) tooDeep = ['g', {}, tooDeep];
for (const tree of [
  ['script', {}, 'x=3'], ['input', { type: 'file' }], ['input', { type: 'range', name: 'x' }],
  ['svg', {}, ['foreignObject', {}]], ['svg', {}, ['path', { fill: 'url(https://example.test)' }]],
  ['svg', {}, ['g', { clipPath: 'url(#outside) url(https://example.test)' }]],
  ['div', { dangerouslySetInnerHTML: { __html: '<a>' } }], ['div', { style: { background: 'url(abc)' } }],
  ['button', { onClick: 'alert(1)' }], ['span', { style: { position: 'fixed' } }],
  ['span', { 'data-paper-cell': 'another' }], ['span', { className: 'external-class' }],
  ['svg', {}, tooDeep], Array(4097).fill(['br', {}]),
]) assert.throws(() => validateTeachingTree({ state: {}, tree }, 'paper'));
assert.throws(() => validateTeachingTree({ state: { x: '字'.repeat(5500) }, tree: ['g', {}] }, 'guide'));
assert.throws(() => validateTeachingTree({ state: {}, tree: ['g', { onClick: 'test' }] }, 'guide'));

validateTeachingTree({ state: {}, tree: ['g', { style: { transition: 'transform .6s ease-in-out' } }] }, 'guide');
for (const transition of ['all 1s ease-in-out', 'transform 10s ease-in-out', 'transform .6s ease-in-out, top .3s'])
  assert.throws(() => validateTeachingTree({ state: {}, tree: ['g', { style: { transition } }] }, 'guide'));

// 旧题面仍可在一卷里混排只跟学的题和随书试做。观察问不产生答格，专用记录绝不能拆成普通手写。
const spec = { id: 'trial', slot: 'frame', modes: ['guide', 'paper'], api: 2, params: {}, stateVersion: 1 } as const;
const question = (tool: string, kinds: string[], paper: boolean) => ({
  tool: { kind: tool }, instrument: { ...spec, modes: paper ? ['guide','paper'] : ['guide'] },
  prompt: '合成题', lines: 1, blanks: kinds.map(kind => ({ kind, label: '试一试', choices: ['左', '右'] })),
}) as MathPart;
const pure = { ...question('tiles', ['choice'], true), instrument: undefined,
  tool: { kind: 'instrument', ref: { ...spec, modes: ['guide','paper'] } } } as MathPart;
assert.equal(needsLegacy(pure), false);
const draw = question('stickTriangle', ['choice'], true);
const read = question('tiles', ['choice'], false);
const mixed = [question('protractor', [], false), pure, draw, read, question('decimalShift', ['decimalKeys'], true)];
assert.equal(mixed.some(needsLegacy), true);
assert.ok(instrumentPaper(mixed));
function withTool(kind: string, props: object, blanks: string[], paper = false): MathPart {
  return { ...question(kind, blanks, paper), tool: { kind, ...props } } as MathPart;
}

// 一样的题面按本问实际出现的控件分流。只读数时能换随书量角器，画射线必须保留原笔。
for (const [row, expected] of [
  [question('stickTriangle', ['choice'], false), ['trials']],
  [question('protractor', ['ray'], true), ['measure']],
  [question('protractor', ['digits'], true), []],
  [question('barChart', ['barHeights'], false), ['table']],
  [withTool('longDivision', { paper: 'digits' }, ['digits']), ['columns']],
  [withTool('fraction', { asks: ['top','bottom'] }, ['digits','digits']), ['pairs']],
  [withTool('fraction', { asks: ['count'] }, ['digits']), []],
  [question('regroup', ['choice'], true), ['mark']],
  [withTool('decimalProduct', { mode: '点位' }, ['choice']), ['mark']],
  [question('placeValue', ['digits'], true), ['place']],
  [withTool('rectangle', { lab: false }, ['digits']), []],
  [withTool('rectangle', { lab: true }, ['digits']), ['trials']],
  [question('stickTriangle', ['links','links'], true), ['links']],
  [question('barChart', [], false), []],
  [{ ...draw, calculator: '计算' as const }, ['calculator']],
] as const) {
  assert.deepEqual(paperCapabilities(row), expected, row.tool.kind);
  assert.deepEqual(legacyViews(row), expected.map(name => name === 'links' ? 'network' : name));
  assert.equal(instrumentPaper([draw, row]), !expected.length, row.tool.kind);
}
assert.ok(!instrumentPaper([draw, { ...read, instrument: undefined }]));
assert.ok(needsLegacy({ ...pure, blanks: question('protractor', ['ray'], true).blanks }));

// 新声明按视图加载。换随书教具名、插入观察问和旧式小问都不会把这格改回旧量角器。
const ray = (start: 0 | 180): MathPart => ({
  ...pure, tool: { kind: 'instrument', ref: { ...spec, id: 'other', modes: ['guide'] } },
  blanks: [{ kind: 'ray', start, label: '射线' }],
  answer: { version: 1, slots: [{ name: 'edge', codec: 'ray@1', start, label: '射线' }],
    views: [{ kind: 'ray', bind: ['edge'], clockwise: !!start }] },
});
const rays = [ray(0), ray(180)];
assert.equal(rays.some(needsLegacy), false);
assert.equal([...rays, pure].some(needsLegacy), false);
assert.equal([...mixed, ...rays].some(needsLegacy), true);
assert.ok(instrumentPaper([...mixed, ...rays]));
assert.deepEqual(paperCapabilities(rays[0]), []);
const withTable = [rays[0], question('barChart', ['barHeights'], false), rays[1]];
assert.equal(withTable.some(needsLegacy), true);
assert.deepEqual(withTable.flatMap(paperCapabilities), ['table']);
// 同一张旧题图可继续试做，正式连线只按声明加载。空白观察问不占格，换成纯随书讲解也复用同一控件。
const dots = ['北', '南', '甲', '乙'].map((name, i) => ({ name, x: i % 2 ? 600 : 200, y: i < 2 ? 80 : 260 }));
const graph = { dots, split: 2, label: '配对' };
const matching: MathPart = {
  ...question('observe', ['links'], true),
  blanks: [{ ...graph, kind: 'links', rule: 'match', unique: true }],
  answer: { version: 1, slots: [{ ...graph, name: 'pairs', codec: 'links@1' }],
    views: [{ kind: 'links', bind: ['pairs'] }] },
};
const previous = { ...matching, answer: undefined };
// 信息卡只在跟学时出现。独立配对、画角和选项在两种卷中都要给浮动工具留边。
const guideOnly = question('tiles', ['digits'], false);
const pairOnly = { ...matching, instrument: guideOnly.instrument, tool: guideOnly.tool };
for (const room of [controlSideRoom, needsSideRoom]) {
  assert.ok(room(pairOnly));
  assert.ok(room({ ...rays[0], instrument: guideOnly.instrument, tool: guideOnly.tool }));
  assert.ok(room(read));
  assert.ok(room(pure));
  assert.ok(room(question('tiles', ['digits'], true)));
  assert.ok(room(question('tiles', ['letterKeys'], false)));
  assert.ok(!room(guideOnly));
}
const matches = [question('observe', [], false), matching, { ...matching, tool: pure.tool, instrument: undefined }];
assert.equal(needsLegacy(previous), true);
assert.deepEqual(paperCapabilities(previous), ['links']);
assert.equal(matches.some(needsLegacy), false);
assert.ok(instrumentPaper(matches));
assert.equal([...mixed, ...matches].some(needsLegacy), true);
assert.ok(instrumentPaper([...mixed, ...matches]));
assert.deepEqual([...matches, ...withTable].flatMap(paperCapabilities), ['table']);
assert.deepEqual([...matches, previous, ...rays].flatMap(answerViews), ['links', 'links', 'ray', 'ray']);
const places: MathPart[] = [{
  ...question('placeValue', ['placeKeys'], false), tool: { kind: 'placeValue', mode: '写数', reading: '十' },
  blanks: [{ kind: 'placeKeys', entry: '写数', label: '写数' }],
  answer: { version: 1, slots: [{ name: 'p1', codec: 'place@1', entry: '写数', label: '写数' }],
    views: [{ kind: 'place', bind: ['p1'] }] },
}];
assert.deepEqual(places.flatMap(paperCapabilities), []);
assert.equal(places.some(needsLegacy), false);
// 竖式行复用原格，独立的验算器和同卷的旧连线仍按需加载。纯手写行保留原宽度。
const oldColumn = withTool('longDivision', { a: 68, b: 2, paper: 'work' }, ['digits']);
const column: MathPart = { ...oldColumn,
  answer: { version: 1, slots: [{ name: 'c1', codec: 'columns@1', entry: 'digits', label: '试一试' }],
    views: [{ kind: 'columns', layout: 'longDivision', bind: ['c1'] }] },
};
const verify: MathPart = {
  ...withTool('longProduct', { a: 312, b: 13, mode: 'column', paper: 'work' }, ['digits']), calculator: '验算',
  answer: { version: 1, slots: [{ name: 'c1', codec: 'columns@1', entry: 'digits', label: '试一试' }],
    views: [{ kind: 'columns', layout: 'longProduct', bind: ['c1'] }] },
};
assert.deepEqual(paperCapabilities(oldColumn), ['columns']);
assert.deepEqual(paperCapabilities(column), []);
assert.equal(needsLegacy(column), false);
assert.ok(instrumentPaper([column, ...places]));
assert.equal(controlSideRoom(column), needsSideRoom(oldColumn));
assert.equal(controlSideRoom(verify), true);
assert.equal([column, verify].some(needsLegacy), true);
assert.deepEqual(paperCapabilities(verify), ['calculator']);
assert.ok(!instrumentPaper([column, verify]));
assert.deepEqual([column, previous].flatMap(paperCapabilities), ['links']);
assert.ok(!instrumentPaper([column, previous]));
// 作图只取本卷用到的画板。旧版积木配对要显示投影题面，新版连线只取配对格。
const originalGrid = withTool('gridMotion', { freeSheet: true }, ['latticeTrace']);
const grid: MathPart = { ...originalGrid,
  answer: { version: 1, slots: [{ name: 'd1', codec: 'drawing@1', entry: 'latticeTrace', label: '试一试' }],
    views: [{ kind: 'drawing', layout: 'gridMotion', bind: ['d1'] }] },
};
const cubePairs = withTool('cubeViews', { mode: '连线' }, ['links']);
const cubeLinks = { ...matching, tool: cubePairs.tool };
const drawingMix = [grid, question('setSquare', [], false), cubeLinks, column, grid];
assert.equal(drawingMix.some(needsLegacy), false);
assert.ok(instrumentPaper(drawingMix));
assert.deepEqual(drawingMix.flatMap(paperCapabilities), []);
assert.deepEqual(drawingMix.flatMap(drawingNames), ['gridMotion', 'gridMotion']);
assert.deepEqual(drawingNames(originalGrid), ['gridMotion']);
assert.deepEqual(drawingNames(cubePairs), ['cubeViews']);
assert.deepEqual(paperCapabilities(cubePairs), ['drawing', 'links']);
assert.deepEqual(paperCapabilities(originalGrid), ['drawing']);
assert.deepEqual(paperCapabilities(grid), []);
assert.ok(controlSideRoom(grid));
assert.ok(!instrumentPaper([grid, originalGrid]));
assert.deepEqual([grid, question('regroup', ['choice'], true)].flatMap(paperCapabilities), ['mark']);
// 填绘按具体格型取控件。先写宽再分割、双涂色、配分数线都不能把图限制为第一格。
function fill(layout: ShapeLayout, entries: ShapeSlot['entry'][], props: object = {}): MathPart {
  const row = withTool(layout, props, entries);
  const slots = entries.map((entry, i) => ({ name: 's' + (i + 1), codec: 'shapes@1', entry, label: row.blanks[i].label }));
  return { ...row, answer: { version: 1, slots,
    views: [{ kind: 'shapes', layout, bind: slots.map(s => s.name) }] } } as MathPart;
}
for (const layout of shapeLayouts) {
  const now = fill(layout, [shapeEntries[layout]]);
  const old = { ...now, answer: undefined };
  assert.deepEqual(shapeNames(now), [layout]);
  assert.deepEqual(shapeNames(old), [layout]);
  assert.deepEqual(paperCapabilities(old), ['shapes']);
  assert.deepEqual(paperCapabilities(now), []);
  assert.equal(controlSideRoom(now), needsSideRoom(old));
  assert.equal(needsLegacy(now), false);
}
const divide = fill('partition', ['digits', 'dividers']);
const dual = fill('fraction', ['shade', 'shade', 'text']);
const writeRatio = fill('fraction', ['shade', 'fraction']);
const topBottom = fill('fraction', ['shade', 'digits', 'digits'], { asks: ['shade', 'top', 'bottom'] });
const shapeMix = [divide, dual, question('wall', ['digits'], false), grid, writeRatio, question('snip', [], false)];
assert.deepEqual(shapeMix.flatMap(shapeNames), ['partition', 'fraction', 'fraction']);
assert.deepEqual(shapeMix.flatMap(paperCapabilities), []);
assert.ok(instrumentPaper(shapeMix));
assert.equal([divide, dual, writeRatio, grid].some(needsLegacy), false);
assert.equal(needsLegacy(topBottom), true);
assert.deepEqual(paperCapabilities({ ...topBottom, answer: undefined }), ['pairs', 'shapes']);
assert.deepEqual(paperCapabilities(topBottom), ['pairs']);
assert.ok(!instrumentPaper([divide, topBottom]));
assert.ok(controlSideRoom(fill('straight', ['trace', 'choice', 'choice'])));
assert.deepEqual([dual, previous].flatMap(paperCapabilities), ['links']);
// 读图旁的随书试做和表格本身独立。跨问作图只在用到对应控件的卷上加载。
function table(layout: TableLayout, entries: TableSlot['entry'][], props: object = {}, trial = false): MathPart {
  const row = withTool(layout, props, entries, trial);
  const slots = entries.map((entry, i) => ({ name: 't' + (i + 1), codec: 'table@1', entry, label: row.blanks[i].label }));
  return { ...row, answer: { version: 1, slots,
    views: [{ kind: 'table', layout, bind: slots.map(s => s.name) }] } } as MathPart;
}
const game = table('diceTrial', ['rollPaper', 'digits', 'digits'], { mode: '游戏' });
const chart = table('diceTrial', ['rollPaper', 'rollPaper'], { mode: '画图' });
const paired = table('barChart', ['choice', 'choice'], {}, true);
const tables = [paired, table('cashBook', Array(5).fill('decimalKeys')), table('numberWorkshop', ['ownNumber']),
  table('zooMap', ['zooTrip']), table('chanceTable', Array(18).fill('choice')),
  table('sampleLog', ['trialMarks', 'decimalKeys']), game, table('planting', ['treeRow', 'choice'])];
assert.deepEqual(tables.flatMap(tableNames).sort(), [...tableLayouts].sort());
for (const now of tables) {
  const old = { ...now, answer: undefined };
  assert.deepEqual(tableNames(now), tableNames(old));
  assert.deepEqual(paperCapabilities(old), ['table']);
  assert.deepEqual(paperCapabilities(now), []);
  assert.equal(controlSideRoom(now), needsSideRoom(old));
  assert.equal(needsLegacy(now), false);
}
const tableMix = [paired, grid, question('tally', ['choice'], true), question('cashBook', [], false)];
assert.equal(tableMix.some(needsLegacy), true);
assert.ok(instrumentPaper(tableMix));
assert.deepEqual(tableMix.flatMap(tableNames), ['barChart']);
assert.deepEqual([paired, previous].flatMap(paperCapabilities), ['links']);
assert.deepEqual(tableNames(chart), ['diceTrial', 'barChart']);
assert.deepEqual(tableNames({ ...chart, answer: undefined }), ['diceTrial', 'barChart']);
assert.deepEqual(tableNames(game), ['diceTrial']);
// 同一题面可能有观察、普通填写和联动三种小问。新版只取声明的预览，旧版仍按原格取同一个控件。
function linked(layout: PreviewLayout, entries: PreviewSlot['entry'][], props: object = {}): MathPart {
  const row = withTool(layout, props, entries);
  const slots = entries.map((entry, i) => ({ name: 'p' + (i + 1), codec: 'preview@1', entry, label: row.blanks[i].label }));
  return { ...row, answer: { version: 1, slots,
    views: [{ kind: 'preview', layout, bind: slots.map(s => s.name) }] } } as MathPart;
}
const joined = linked('integerRings', ['digits'], { other: { lo: 60, hi: 80 } });
const fold = linked('fold', ['faces']);
const previews = [
  linked('exchangeSheet', Array(9).fill('decimalKeys')), linked('tryValues', ['letterKeys']),
  linked('measureTrap', ['text', 'decimalKeys']), linked('surveyProduct', ['decimalKeys', 'decimalKeys']),
  linked('decimalProduct', ['digits', 'decimalKeys'], { mode: '变倍' }), linked('boundProduct', ['choice', 'digits']),
  linked('crease', ['choice', 'choice', 'choice']),
  linked('decimalColumn', ['columnSeat', 'decimalKeys', 'choice'], { arrange: true, verify: true }),
  linked('decimalPuzzle', ['decimalKeys', 'decimalKeys']), joined, fold,
  linked('operationLaw', Array(7).fill('decimalKeys'), { decimal: true }),
];
assert.deepEqual(previews.flatMap(previewNames).sort(), [...previewLayouts].sort());
for (const now of [...previews, linked('tryValues', ['digits'], { given: '2a' }),
  linked('decimalColumn', ['decimalKeys', 'choice'], { verify: true }),
  linked('fold', ['digits']), linked('fold', ['choice'])]) {
  const old = { ...now, answer: undefined };
  assert.deepEqual(previewNames(old), [now.tool.kind]);
  assert.deepEqual(previewNames(now), previewNames(old));
  assert.deepEqual(paperCapabilities(old), ['preview']);
  assert.deepEqual(paperCapabilities(now), []);
  assert.equal(controlSideRoom(now), needsSideRoom(old));
  assert.equal(needsLegacy(now), false);
}
assert.ok(!controlSideRoom(fold));
const rings = question('integerRings', ['integers'], false);
const previewMix = [rings, rings, joined];
assert.deepEqual(previewMix.flatMap(paperCapabilities), ['numbers', 'numbers']);
assert.deepEqual(previewMix.flatMap(previewNames), ['integerRings']);
assert.equal(previewMix.some(needsLegacy), true);
assert.ok(!instrumentPaper(previewMix));
const plain = [question('fold', [], false), question('decimalColumn', ['decimalKeys'], false),
  withTool('decimalProduct', { mode: '算积' }, ['decimalKeys']),
  withTool('operationLaw', { numbers: [2, 3], decimal: true }, ['decimalKeys'])];
assert.deepEqual(plain.flatMap(previewNames), []);
assert.deepEqual(plain.flatMap(paperCapabilities), []);
assert.ok(instrumentPaper([...previews, ...plain]));
assert.deepEqual(previewNames(withTool('decimalProduct', { mode: '点位' }, ['choice'])), []);
// 操作格在题图上保存，同行的手写和键盘顺序不变。百数表即使只用来试圈，也需要操作控件。
function action(layout: ActionLayout, entries: ActionSlot['entry'][], props: object = {}): MathPart {
  const row = withTool(layout, props, entries);
  const slots = entries.map((entry, i) => ({ name: 'a' + (i + 1), codec: 'actions@1', entry, label: row.blanks[i].label }));
  return { ...row, answer: { version: 1, slots,
    views: [{ kind: 'actions', layout, bind: slots.map(s => s.name) }] } } as MathPart;
}
const cage = action('cage', ['legPairs']), quantity = action('quantity', ['terms', 'expression', 'digits']);
const actions = [
  cage, action('sumGrid', ['sumGroups']), action('makeFormula', ['formulaKeys']),
  action('splitProduct', ['factorCut', 'digits', 'digits', 'digits']),
  action('rideRoutes', ['choice', 'choice', 'decimalKeys']), action('meanPile', ['pourMoves', 'digits'], { mode: '分一分' }),
  action('patternBench', ['patternTiles']), action('hundredWindow', ['windowNumbers'], { task: '圈田字' }),
  quantity, action('basket', ['baskets']), action('productCards', ['cardMaximum']),
  action('digitGame', ['deal']), action('courier', ['commands']),
];
assert.deepEqual(actions.flatMap(actionNames).sort(), [...actionLayouts].sort());
for (const now of [...actions, action('quantity', ['terms', 'digits']),
  action('hundredWindow', ['letterKeys', 'letterKeys'], { task: '十字' }),
  action('hundredWindow', Array(4).fill('letterKeys'), { task: '右下角' })]) {
  const old = { ...now, answer: undefined };
  assert.deepEqual(actionNames(old), [now.tool.kind]);
  assert.deepEqual(actionNames(now), actionNames(old));
  assert.deepEqual(paperCapabilities(old), ['actions']);
  assert.deepEqual(paperCapabilities(now), []);
  assert.equal(controlSideRoom(now), needsSideRoom(old));
  assert.equal(needsLegacy(now), false);
}
const nonActions = [question('cage', [], false), withTool('meanPile', { mode: '合计' }, ['digits', 'digits', 'digits'])];
assert.deepEqual(nonActions.flatMap(actionNames), []);
assert.deepEqual(nonActions.flatMap(paperCapabilities), []);
assert.ok(instrumentPaper([...actions, ...nonActions]));
// 格序出错时仍需操作控件，制稿工具应拦下此问。
const unordered = withTool('quantity', {}, ['digits', 'terms']);
assert.deepEqual(actionNames(unordered), ['quantity']);
assert.deepEqual(paperCapabilities(unordered), ['actions']);
// 四上 110-1 与四下 100-1 的旧知识图、鸡兔表仍走混排，操作问只加载自己的布局。
const actionMix = [quantity, question('topicTree', ['choice'], false), question('cageTable', ['digits'], false), cage];
assert.deepEqual(actionMix.flatMap(actionNames), ['quantity', 'cage']);
assert.deepEqual(actionMix.flatMap(paperCapabilities), ['layout', 'layout']);
assert.equal(actionMix.some(needsLegacy), true);
assert.ok(!instrumentPaper(actionMix));
// 选择题的旧入口与声明共用布局。四上 110-3 的旧主题树仍走混排。
function selection(layout: SelectLayout, entries: SelectSlot['entry'][]): MathPart {
  const row = withTool(layout, {}, entries);
  const slots = entries.map((entry, i) => ({ name: 's' + (i + 1), codec: 'select@1', entry, label: row.blanks[i].label }));
  return { ...row, answer: { version: 1, slots,
    views: [{ kind: 'select', layout, bind: slots.map(s => s.name) }] } } as MathPart;
}
const selections = [
  selection('overlay', ['choice']), selection('turnSeries', ['choice']), selection('headingDial', ['choice']),
  selection('campusMap', ['choice', 'digits', 'digits']), selection('edgeSort', ['edgeGroups', 'digits']),
  selection('triangleSort', ['choice']), selection('metricRank', ['rankCards']), selection('spinDial', ['choice', 'digits']),
];
assert.deepEqual(selections.flatMap(selectNames).sort(), [...selectLayouts].sort());
for (const now of [...selections, selection('spinDial', ['digits']), selection('campusMap', ['choice', 'choice'])]) {
  const old = { ...now, answer: undefined };
  assert.deepEqual(selectNames(old), [now.tool.kind]);
  assert.deepEqual(selectNames(now), selectNames(old));
  assert.deepEqual(paperCapabilities(old), ['select']);
  assert.deepEqual(paperCapabilities(now), []);
  assert.equal(controlSideRoom(now), needsSideRoom(old));
  assert.equal(needsLegacy(now), false);
}
const nonSelect = [question('spinDial', [], false), withTool('headingDial', {}, ['digits']), withTool('campusMap', {}, ['digits'])];
assert.deepEqual(nonSelect.flatMap(selectNames), []);
assert.deepEqual(nonSelect.flatMap(paperCapabilities), []);
assert.ok(instrumentPaper(selections));
const selectMix = [question('topicTree', ['choice'], false), selection('edgeSort', ['edgeGroups'])];
assert.deepEqual(selectMix.flatMap(paperCapabilities), ['layout']);
assert.equal(selectMix.some(needsLegacy), true);
// 两种声明同卷。原有试做不占统计格，带给定数的算式和小数验算不应取这些布局。
const marks = [withTool('regroup', {}, ['choice', 'digits', 'digits']),
  withTool('decimalProduct', { mode: '点位' }, ['choice']), withTool('runningScores', {}, ['rankCards'])];
const layouts = [withTool('frequency', { ask: '分组' }, ['digits', 'digits'], true),
  withTool('statTable', { from: 0 }, ['expression', 'digits']), withTool('operationLaw', {}, Array(4).fill('digits')),
  withTool('topicTree', {}, ['choice', 'choice']), withTool('cageTable', {}, Array(6).fill('digits'))];
assert.deepEqual(marks.flatMap(markNames), markLayouts);
assert.deepEqual(layouts.flatMap(layoutNames), fieldLayouts);
const others = [withTool('decimalProduct', { mode: '辨析' }, ['choice']), withTool('operationLaw', { numbers: [3,5] }, ['digits']),
  withTool('operationLaw', { decimal: true }, ['decimalKeys']), withTool('frequency', { ask: '查等级' }, ['choice'], true),
  withTool('statTable', {}, ['digits'], true), question('topicTree', [], false)];
assert.deepEqual(others.flatMap(layoutNames), []);
assert.deepEqual(others.flatMap(markNames), []);
const combined = [...marks, ...layouts].map(old => {
  const kind = markNames(old).length ? 'mark' : 'layout';
  const slots = old.blanks.map(({kind: entry, label}, i) => ({name: 's' + i, codec: kind + '@1', entry, label}));
  const views = [{kind, layout: old.tool.kind, bind: slots.map(s => s.name)}];
  const now = {...old, answer: {version: 1, slots, views}} as MathPart;
  assert.deepEqual(paperCapabilities(old), [kind]);
  assert.deepEqual(paperCapabilities(now), []);
  assert.equal(controlSideRoom(now), needsSideRoom(old));
  assert.deepEqual(markNames(old), markNames(now));
  assert.deepEqual(layoutNames(old), layoutNames(now));
  return now;
});
assert.equal([...combined, ...selections].some(needsLegacy), false);
assert.ok(instrumentPaper(combined));
// 记录板用独立草稿，移取周长还需图尺。旧量角器和射线的分流不能改。
const noteRows = [question('pace', ['choice'], false), question('tunnel', ['choice', 'choice'], false),
  question('areaStrip', Array(3).fill('digits'), false), withTool('paperArea', {task:'格点六边形'}, ['decimalKeys']),
  question('localWeek', ['digits'], false), withTool('lunchTray', {mode:'配餐'}, ['lunchCodes']),
  question('lunchPoll', ['digits', 'choice'], false), question('twoKinds', Array(4).fill('digits'), false),
  withTool('batchScale', {material:'米'}, ['text'])];
const paintRows = [question('decimalTrack', ['scalePoints'], false), question('decimalPaint', ['decimalFill'], false),
  withTool('areaRuler', {drawOnly:true}, ['rulerFoot']), question('areaPaint', ['paintedArea', ...Array(3).fill('decimalKeys')], false),
  withTool('chancePaint', {mode:'球'}, ['chanceFill'])];
const rulers = [withTool('ruler', {asks:['segment']}, ['segment']), withTool('perimeter', {mode:'周长'}, ['digits'])];
assert.deepEqual(noteRows.flatMap(noteNames), noteLayouts);
assert.deepEqual(paintRows.flatMap(colorNames), colorLayouts);
assert.deepEqual(rulers.flatMap(measureNames), measureLayouts);
assert.deepEqual(measureNames(question('protractor', ['ray'], true)), ['protractor']);
assert.deepEqual(measureNames(question('protractor', ['digits'], true)), []);
const transfer = withTool('perimeter', {mode:'移取'}, ['segment']);
assert.deepEqual(measureNames(transfer), ['perimeter','ruler']);
const activities = [...noteRows, ...paintRows, ...rulers, transfer].map(old => {
  const kind = noteNames(old).length ? 'notes' : colorNames(old).length ? 'color' : 'measure';
  const slots = old.blanks.map(({kind: entry, label}, i) => ({name: 's' + (i+1), codec: kind + '@1', entry, label}));
  const views = [{kind, layout: old.tool.kind, bind: slots.map(s => s.name)}];
  const now = {...old, answer: {version: 1, slots, views}} as MathPart;
  assert.deepEqual(paperCapabilities(old), [kind]);
  assert.deepEqual(paperCapabilities(now), []);
  assert.equal(controlSideRoom(now), needsSideRoom(old));
  for (const names of [noteNames, colorNames, measureNames]) assert.deepEqual(names(old), names(now));
  return now;
});
assert.equal([...activities, ...combined].some(needsLegacy), false);
assert.ok(instrumentPaper(activities));
let noteLoads = 0, colorLoads = 0, measureLoads = 0;
let markLoads = 0, layoutLoads = 0;
let selectLoads = 0;
let actionLoads = 0;
let loads = 0, linkLoads = 0, placeLoads = 0, columnLoads = 0, drawingLoads = 0, shapeLoads = 0, tableLoads = 0, previewLoads = 0;
const controls = paperFeatures({
  ray: async () => {
    if (++loads === 1) throw Error('中断');
    return '画射线';
  },
  links: async () => { linkLoads++; return '连线'; },
  network: async () => '路线',
  pairs: async () => '分数线',
  calculator: async () => '试算器',
  numbers: async () => '分组记录',
  place: async () => { placeLoads++; return '数位表'; },
  columns: async () => { columnLoads++; return '竖式'; },
  drawing: async () => { drawingLoads++; return '作图'; },
  shapes: async () => { shapeLoads++; return '填绘'; },
  table: async () => { tableLoads++; return '表格'; },
  preview: async () => { previewLoads++; return '联动预览'; },
  notes: async () => { noteLoads++; return '记录'; },
  color: async () => { colorLoads++; return '涂色'; },
  measure: async () => { measureLoads++; return '测量'; },
  mark: async () => { markLoads++; return '标记'; },
  layout: async () => { layoutLoads++; return '版式'; },
  select: async () => { selectLoads++; return '选择'; },
  actions: async () => { actionLoads++; return '操作'; },
}, answerViews);
const existing = [...mixed, question('protractor', ['ray'], true)];
await controls.preload(existing);
assert.ok(controls.ready(existing));
assert.equal(loads, 0);
await assert.rejects(controls.preload(rays), /中断/);
assert.ok(!controls.ready(withTable));
await controls.preload(withTable);
assert.ok(controls.ready(rays));
assert.equal(controls.loaded.get('ray'), '画射线');
await controls.preload(rays);
assert.equal(loads, 2);
await controls.preload([previous]);
assert.equal(linkLoads, 0);
assert.ok(!controls.ready(matches));
await controls.preload(matches);
assert.ok(controls.ready([...matches, ...rays]));
assert.equal(controls.loaded.get('links'), '连线');
await controls.preload([...matches, ...withTable]);
assert.equal(linkLoads, 1);
assert.equal(placeLoads, 0);
await controls.preload([...places, ...places, ...matches]);
assert.equal(controls.loaded.get('place'), '数位表');
assert.equal(placeLoads, 1);
assert.equal(loads, 2);
await controls.preload([oldColumn]);
assert.equal(columnLoads, 0);
await controls.preload([column, verify, previous]);
assert.equal(controls.loaded.get('columns'), '竖式');
await controls.preload([column, ...places]);
assert.equal(columnLoads, 1);
assert.equal(drawingLoads, 0);
assert.ok(!controls.ready(drawingMix));
await controls.preload(drawingMix);
assert.ok(controls.ready(drawingMix));
assert.equal(drawingLoads, 1);
assert.equal(shapeLoads, 0);
assert.ok(!controls.ready(shapeMix));
await controls.preload(shapeMix);
assert.ok(controls.ready(shapeMix));
assert.equal(shapeLoads, 1);
assert.equal(tableLoads, 0);
assert.ok(!controls.ready(tableMix));
await controls.preload(tableMix);
await controls.preload(tables);
assert.ok(controls.ready([...tableMix, ...tables]));
assert.equal(tableLoads, 1);
await controls.preload(plain);
assert.equal(previewLoads, 0);
assert.ok(!controls.ready(previewMix));
await controls.preload(previewMix);
await controls.preload(previews);
assert.ok(controls.ready([...previewMix, ...previews]));
assert.equal(previewLoads, 1);
await controls.preload(nonActions);
assert.equal(actionLoads, 0);
assert.ok(!controls.ready(actionMix));
await controls.preload(actionMix);
await controls.preload(actions);
assert.ok(controls.ready([...actionMix, ...actions]));
assert.equal(actionLoads, 1);
await controls.preload(nonSelect);
assert.equal(selectLoads, 0);
assert.ok(!controls.ready(selectMix));
await controls.preload(selectMix);
await controls.preload(selections);
assert.ok(controls.ready([...selectMix, ...selections]));
assert.equal(selectLoads, 1);
assert.deepEqual([markLoads, layoutLoads], [0, 0]);
await controls.preload([combined[0]]);
assert.ok(!controls.ready(combined));
assert.deepEqual([markLoads, layoutLoads], [1, 0]);
await controls.preload([...combined, ...selectMix]);
assert.ok(controls.ready(combined));
assert.deepEqual([markLoads, layoutLoads], [1, 1]);
assert.deepEqual([noteLoads, colorLoads, measureLoads], [0, 0, 0]);
await controls.preload([activities[0]]);
assert.ok(!controls.ready(activities));
assert.deepEqual([noteLoads, colorLoads, measureLoads], [1, 0, 0]);
await controls.preload([...activities, ...combined]);
assert.ok(controls.ready(activities));
assert.deepEqual([noteLoads, colorLoads, measureLoads], [1, 1, 1]);

// 旧声明的附加排版与新协议用同一控件。主视图已缓存，仍要等齐另一项。
const augmented = [verify, topBottom].map((part, i) => ({
  ...part, answer: { ...part.answer, views: [part.answer!.views[0], i === 0
    ? {kind:'calculator', mode:'验算', bind:[]}
    : {kind:'pairs', layout:'fraction', bind:['s1','s2','s3'], stacks:[['s2','s3']]}] },
})) as MathPart[];
assert.deepEqual(augmented.flatMap(answerViews), ['columns','calculator','shapes','pairs']);
assert.equal(augmented.some(needsLegacy), false);
assert.deepEqual([verify, topBottom].flatMap(legacyViews), ['calculator', 'pairs']);
assert.deepEqual(augmented.flatMap(legacyViews), []);
assert.deepEqual(legacyViews(withTool('cubeViews', { mode:'连线' }, ['links'])), ['drawing', 'network']);
assert.deepEqual(legacyViews(matching), []);
assert.deepEqual(legacyViews(previous), ['network']);
assert.ok(instrumentPaper(augmented));
assert.ok(!controls.ready(augmented));
await controls.preload(augmented);
assert.ok(controls.ready(augmented));
assert.equal(controls.loaded.get('pairs'), '分数线');
assert.ok(!controls.loaded.has('network') && !controls.loaded.has('numbers'));
const records = [
  ['numbers','code','serial'], ['numbers','transfer','strides'], ['numbers','integerRings','integers'],
  ['numbers','venn','members'], ['numbers','meeting','trip'], ['numbers','rental','fleet'],
  ['network','network','links'], ['network','pairSeries','links'], ['network','tangram','links'],
  ['calculator','productPattern','longDigits'], ['pairs','fraction','digits'],
].map(([kind,layout,entry]) => {
  const old = question(layout,[entry],layout === 'tangram');
  const now = { ...old, answer:{ version:1, views:[{kind,layout,bind:['s']}],
    slots:[{name:'s',codec:kind === 'network' ? 'links@2' : kind+'@1',label:'试一试',entry}] } } as MathPart;
  assert.deepEqual(paperCapabilities(now), []);
  assert.equal(controlSideRoom(now), !!needsSideRoom(old), layout);
  return now;
});
assert.ok(instrumentPaper(records));
assert.ok(!controls.ready(records));
await controls.preload(records);
assert.ok(controls.ready(records));
assert.equal(controls.loaded.get('network'), '路线');
assert.equal(controls.loaded.get('numbers'), '分组记录');

// 本卷加载过方格纸，下一卷仍须等三角尺备齐。一件加载失败可以重试，其他画板保持可用。
const ruler = withTool('setSquare', {}, ['setLine']);
const fetched: string[] = [];
let failRuler = true;
const boards = paperFeatures({
  gridMotion: async () => { fetched.push('grid'); return '方格'; },
  setSquare: async () => {
    fetched.push('ruler');
    if (failRuler) throw Error('中断');
    return '三角尺';
  },
}, part => drawingNames(part).filter(k => k === 'gridMotion' || k === 'setSquare'));
const parent = paperFeatures({ drawing: async () => boards },
  part => drawingNames(part).length ? ['drawing'] : []);
await parent.preload(drawingMix);
assert.ok(parent.ready(drawingMix));
assert.ok(!parent.ready([grid, ruler]));
await assert.rejects(parent.preload([grid, ruler]), /中断/);
assert.ok(parent.ready([grid]));
assert.ok(!parent.ready([ruler]));
failRuler = false;
await parent.preload([grid, ruler]);
assert.ok(parent.ready([ruler]));
await parent.preload([grid, ruler, ruler]);
assert.deepEqual(fetched, ['grid', 'ruler', 'ruler']);
