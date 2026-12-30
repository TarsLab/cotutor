/**
 * 按原件盘点讲稿仓已跟踪的数学教具、随书答卷、语文动景与舞台画法。只读源稿和源码，不读取家庭目录和录音库，输出不含讲稿正文和答案。
 * node scripts/book-resource-inventory.mjs ../cotutor-textbook-guides > inventory.md
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { logicalCells } from '../src/schema/book-activity.ts';
import { checkIndependentPaper, IndependentPaperSchema } from '../src/schema/book-independent.ts';
import { SceneLayersSchema } from '../src/schema/scene-layers.ts';
import { animationRenderers } from '../src/schema/scene-renderers.ts';

const root = fileURLToPath(new URL('..', import.meta.url));
const guides = resolve(process.argv[2] ?? join(root, '../cotutor-textbook-guides'));
const git = (...args) => execFileSync('git', ['-C', guides, ...args], { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 });
const files = git('ls-files', '-z', '--', 'books').split('\0').filter(f => f.endsWith('.json'));
const read = file => JSON.parse(readFileSync(join(guides, file), 'utf8'));
// 与制包一致，连页编排按登记名找源文件，逐笔图层核对本篇 JSON 的版本和画法名。
const selections = read('resources/books.json');
const painters = new Map();
for (const file of git('ls-files', '-z', '--', 'resources').split('\0')) {
  const kind = file.match(/^resources\/animation\/([a-z]+)-background\.ts$/)?.[1];
  if (kind && Object.hasOwn(animationRenderers, kind) && existsSync(join(guides, file))) painters.set(kind, file);
  const name = file.match(/^resources\/([a-z]+)\.json$/)?.[1];
  if (!name || Object.hasOwn(animationRenderers, name) || !existsSync(join(guides, file))) continue;
  const layers = read(file);
  if (layers.v === 1 && layers.renderer === name && SceneLayersSchema.safeParse(layers).success) painters.set(name, file);
}
const books = new Map(), tools = new Map(), scenes = [], sheets = new Map(), independent = new Map();
for (const file of files) {
  if (!/\/(questions|scenes)\//.test(file)) continue;
  const [, , subject, edition, term, source] = file.split('/');
  if (!books.has(source)) books.set(source, {
    label: subject + term + ' · ' + edition, source, questions: 0, layouts: new Map(), scenes: 0,
  });
  const book = books.get(source);
  const item = read(file);
  if (file.includes('/scenes/')) {
    const renderer = item.design.renderer;
    scenes.push({ book, entry: item.entry, renderer,
      file: selections[source]?.includes(renderer) ? painters.get(renderer) : undefined });
    book.scenes++;
    continue;
  }
  book.questions++;
  if (item.paper !== undefined && (subject !== '数学' || !item.activity || item.activity.layout === 'mathLesson'))
    throw Error('独立答卷与题稿布局不符 ' + file);
  if (subject !== '数学') continue;
  if (item.activity?.layout === 'mathLesson') {
    const { parts, judges, groups } = item.activity;
    if (!sheets.has(book)) sheets.set(book, {
      questions: 0, parts: 0, papers: 0, rows: 0, cells: 0, guides: new Set(), answers: new Set(), judges: new Set(),
    });
    const counts = sheets.get(book);
    counts.questions++;
    if (groups.length) counts.papers++;
    for (const [i, { tool, sheet, blanks }] of parts.entries()) {
      const judge = judges?.[i];
      if (!tool?.ref?.id || sheet?.v !== 1 || !!blanks.length !== !!sheet.id || !!blanks.length !== !!judge?.id)
        throw Error('逐问教具、随书答卷或判据不符 ' + file + ' 第 ' + (i + 1) + ' 问');
      counts.parts++;
      counts.guides.add(tool.ref.id);
      if (!sheet.id) continue;
      counts.rows++;
      counts.cells += blanks.length;
      counts.answers.add(sheet.id);
      counts.judges.add(judge.id);
    }
    continue;
  }
  // 整表可以把多个作答组合在一行。原页相邻的格也可以合写，不能按原页格数推算答卷格数。
  const groups = item.activity?.groups ?? [];
  if (groups.length || item.paper !== undefined) {
    const parsed = IndependentPaperSchema.safeParse(item.paper);
    if (!parsed.success) throw Error('缺少独立答卷或格式有误 ' + file);
    const paper = parsed.data;
    checkIndependentPaper(file, paper, groups.map(g => logicalCells(item.activity, g)));
    if (!independent.has(book)) independent.set(book, {
      papers: 0, whole: 0, groups: 0, rows: 0, original: 0, cells: 0, answers: new Set(),
    });
    const counts = independent.get(book);
    counts.papers++;
    if (paper.whole) counts.whole++;
    counts.groups += groups.length;
    counts.original += groups.flat().length;
    for (const { cells, sheet } of paper.rows) {
      counts.rows++;
      counts.cells += cells.length;
      counts.answers.add(sheet.id);
    }
  }
  // 讲解布局和正式答卷分别盘点。探究等布局的原题面仍以题面工具名区分。
  const layout = item.activity?.layout ?? '未标布局';
  book.layouts.set(layout, (book.layouts.get(layout) ?? 0) + 1);
  const parts = item.activity?.parts?.filter(p => p.tool?.kind) ?? [];
  for (const { tool: { kind } } of parts) {
    if (!tools.has(kind)) tools.set(kind, { count: 0, layouts: new Set(), uses: new Map() });
    const tool = tools.get(kind);
    tool.count++;
    tool.layouts.add(layout);
    if (!tool.uses.has(book)) tool.uses.set(book, item.zone);
  }
}
// 编排记录实际引用。公开题面名可能由多个脚本共用，普通讲解也可以单独绑定脚本。
const scripted = new Map(), extra = new Map();
for (const file of files.filter(f => f.includes('/数学/') && f.endsWith('/stage.json'))) {
  const { source, questions } = read(file);
  const book = books.get(source);
  if (!book) throw Error('教具编排缺少同原件的题稿 ' + file);
  for (const { zone, entries } of questions) for (const { kind, picture, instrument, views } of entries) {
    for (const [slot, id] of Object.entries(views ?? {})) {
      if (!extra.has(id)) extra.set(id, { count: 0, slots: new Set(), uses: new Map() });
      const view = extra.get(id);
      view.count++;
      view.slots.add(slot);
      if (!view.uses.has(book)) view.uses.set(book, zone);
    }
    if (kind !== 'lesson') continue;
    const ref = instrument ?? picture.instrument ?? (picture.tool?.kind === 'instrument' && picture.tool.ref);
    if (!ref) continue;
    if (!scripted.has(ref.id)) scripted.set(ref.id, { api: ref.api, count: 0, trials: 0, uses: new Map() });
    const tool = scripted.get(ref.id);
    if (ref.api !== tool.api) throw Error('教具编号跨版混用 ' + ref.id);
    tool.count++;
    if (ref.modes.includes('paper')) tool.trials++;
    if (!tool.uses.has(book)) tool.uses.set(book, zone);
  }
}
if (!books.size) throw Error('请检查讲稿仓目录');
const used = new Set(scenes.map(s => s.renderer));
const label = b => b.label + ' (' + b.source.slice(0, 8) + ')';
const table = (title, headers, rows) => {
  console.log('\n## ' + title + '\n');
  for (const row of [headers, headers.map(() => '---'), ...rows])
    console.log('| ' + row.map(s => String(s).replaceAll('|', '\\|')).join(' | ') + ' |');
};
console.log('# 数学教具与语文动景清单\n');
console.log('按讲稿仓工作区内已跟踪文件统计，基于提交 `' + git('rev-parse', '--short', 'HEAD').trim() + '`。按完整原件指纹区分册，表中显示前八位。');
console.log('\n动景 ' + scenes.length + ' 份，引用 ' + used.size + ' 种画法。登记 ' + painters.size +
  ' 种，缺少对应实现的动景 ' + scenes.filter(s => !s.file).length + ' 份。');
table('逐册统计', ['课本', '题稿', '逐问数学题', '逐问答卷', '独立答卷', '动景'],
  [...books.values()].map(b => [label(b), b.questions, sheets.get(b)?.questions ?? 0, sheets.get(b)?.papers ?? 0,
    independent.get(b)?.papers ?? 0, b.scenes]));
const rows = [...sheets].map(([book, s]) => [label(book), s.questions, s.parts, s.papers, s.rows, s.cells,
  s.guides.size, s.answers.size, s.judges.size]);
const total = (data, key) => data.reduce((n, row) => n + row[key], 0);
const unique = (data, key) => new Set(data.flatMap(row => [...row[key]])).size;
const combined = (data, counts, programs) => ['合计（程序按编号去重）',
  ...counts.map(key => total(data, key)), ...programs.map(key => unique(data, key))];
rows.push(combined([...sheets.values()], ['questions', 'parts', 'papers', 'rows', 'cells'], ['guides', 'answers', 'judges']));
table('逐问数学题与随书答卷', ['课本', '题稿', '小问', '答卷', '作答行', '答格', '教具编号数', '作答程序数', '判据程序数'], rows);
const keys = ['papers', 'whole', 'groups', 'rows', 'original', 'cells'];
table('独立答卷', ['课本', '答卷', '其中整卷合排', '原作答组', '作答行', '原页格', '答格', '作答程序数'], [
  ...[...independent].map(([book, s]) => [label(book), ...keys.map(key => s[key]), s.answers.size]),
  combined([...independent.values()], keys, ['answers']),
]);
const all = [...sheets.values(), ...independent.values()];
console.log('\n逐问与独立答卷合计 ' + total(all, 'papers') + ' 份，' + total(all, 'rows') + ' 行，' +
  total(all, 'cells') + ' 个答格，按编号去重共 ' + unique(all, 'answers') + ' 个作答程序。');
table('附加画面（主编排）', ['程序', '用途', '引用数', '各册示例题号'],
  [...extra].sort(([a], [b]) => a.localeCompare(b)).map(([id, v]) => [id, [...v.slots].join('、'), v.count,
    [...v.uses].map(([book, zone]) => book.label + ' ' + zone).join('、')]));
table('其他数学讲解布局', ['课本', '布局', '题数'],
  [...books.values()].flatMap(b => [...b.layouts].map(([layout, count]) => [label(b), layout, count])));
console.log('\n按各题主编排共引用 ' + scripted.size + ' 个独立教具，' +
  [...scripted.values()].reduce((n, t) => n + t.count, 0) + ' 个跟学入口。试做栏统计声明的用途。');
table('数学随书脚本', ['教具', '接口', '跟学', '试做', '各册示例题号'],
  [...scripted].sort(([a], [b]) => a.localeCompare(b)).map(([id, tool]) => [id, tool.api, tool.count, tool.trials,
    [...tool.uses].map(([b, zone]) => label(b) + ' ' + zone).join('、')]));
table('其他布局的数学公开题面', ['工具名', '布局', '小问引用', '册数', '各册示例题号'],
  [...tools].sort((a,b) => b[1].uses.size - a[1].uses.size || b[1].count - a[1].count)
    .map(([name,t]) => [name, [...t.layouts].join('、'), t.count, t.uses.size,
      [...t.uses].map(([b,id]) => label(b) + ' ' + id + (selections[b.source]?.includes(name) ? '（随书）' : '')).join('、')]));
table('语文动景', ['课本', '目录项', '画法', '讲稿仓资源与舞台画法'],
  scenes.map(s => [label(s.book), s.entry, s.renderer, s.file ?? '核对画法入口']));
