/**
 * PLAYWRIGHT_CORE=<模块目录> node scripts/probe-book-illustrations.mjs <整册.zones.json> [chromium|webkit]
 * 把每一道原图题另编一题，同页共存。只改临时题稿，验证同一版舞台、跟学和批改。
 * 只验题型和作答数据，不把虚拟页拿去裁原书。裁图和手势另用实书探针。
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { programDefine } from './book-program-build.mjs';
import { toolReader } from '../../cotutor-textbook-guides/tools/guide-audio/instruments.mjs';
import { upperPaper } from '../../cotutor-textbook-guides/tools/sheets/upper/project.mjs';
import { gradingForZone } from '../../cotutor-textbook-guides/tools/sheets/grading/project.mjs';
import { build } from 'esbuild';
import { withBookActivities } from '../src/memory/textbook-activities.ts';
import { checkBookActivities, checkGuideRelease } from '../src/runtime/journal/book-guide-check.ts';
import { kidPracticeSummary } from '../src/runtime/journal/book-kid-summary.ts';
import { squareInputs, squareRule, submittedGroups } from '../src/runtime/journal/book-grade-rules.ts';
import { followFrames, followPage } from '../src/schema/book-follow.ts';
import { pageCues } from '../src/schema/book-voice-cues.ts';
import { nextGuideStart } from '../src/schema/book-guide-roll.ts';
import { dependsOnRow } from '../src/schema/book-row-check.ts';
import { seriesTool } from '../src/schema/book-grid-series.ts';
import { INDEPENDENT_MIN_VERSION } from '../src/schema/book-answer.ts';
import { lessonExtras, pageParts } from '../src/schema/book-squares.ts';
import { illustrationInk, illustrationNotes } from '../src/schema/book-illustration.ts';
import { parseZonePack } from '../src/memory/textbook-pack.ts';
import { changeDiagram, diagramSamples } from '../tests/_book-illustration-diagrams.ts';
import { walkZones } from '../src/schema/zones.ts';

const engine = process.argv[3] ?? 'chromium';
if (!process.env.PLAYWRIGHT_CORE || !['webkit', 'chromium'].includes(engine)) throw Error('需要 PLAYWRIGHT_CORE 和支持的浏览器');
const playwright = createRequire(resolve(process.env.PLAYWRIGHT_CORE, 'package.json'))('playwright-core');
const file = process.argv[2];
if (!file) throw Error('需要绑定教具的二上整册讲稿包');
const pack = parseZonePack(await readFile(file, 'utf8'));
const { content } = pack;
const originals = [];
for (const page of content.pages) walkZones(page.zones, q => {
  if (q.teacher?.activity?.layout === 'illustration') originals.push({ page, q });
});
assert.ok(originals.length, '缺少原图题');
const target = content.pages.find(p => p.printed && !originals.some(({ page }) => page === p));
assert.ok(target, '找不到另一张正文页');
function duplicate({ page, q }, i) {
  const names = new Map(q.teacher.activity.groups.flat().map((id, j) => [id, '练习' + i + '-空' + j]));
  const copy = JSON.parse(JSON.stringify(q), (_, value) => names.get(value) ?? value);
  copy.id = '复用-' + i + '.1';
  copy.teacher.activity.printed = target.printed;
  copy.teacher.activity.badge = String(i + 11);
  copy.teacher.activity.heading = '新练习第' + (i + 1) + '题';
  target.zones.push(copy);
  return { page, q, copy };
}
const copies = originals.map(duplicate);

// 合成三图与换数题使用相同的 3 行 6 列和 4 阶阶梯。配套动作、算式与揭晓值必须随题更新。
function gridSample(entry, mode) {
  const tool = seriesTool(mode, { rows: 3, cols: 6, side: 4 });
  const move = (step, row, lit, gesture, from, to, left, right, top, bottom) =>
    ({ step, row, lit, action: { gesture, from, ...(to && { to }) }, areas: [{ left, right, top, bottom }] });
  const motions = mode === 'rows' ? tool.rows.flatMap(([, cols], n) =>
    Array.from({ length: cols }, (_, i) => move('swipe', n + 1, i, 'swipe', [i * 100 + 20, n * 100 + 50],
      [580, n * 100 + 50], 0, cols, n, n + 1))) : mode === 'slide'
    ? [move('slide', 1, 0, 'drag', [550, 150], [650, 150], 0, 7, 1, 2)]
    : [move('turn', 1, 0, 'tap', [150, 350], null, 0, 3, 3, 4), move('move', 1, 0, 'drag', [150, 250], [550, 150], 0, 3, 2, 3)];
  const review = entry.stage.review.filter(r => r.progress.row !== 4).map(({ progress, ms }, i) => ({
    progress, ms, speech: entry.cues[i], expression: progress.row ? Array(progress.row).fill(6).join(' + ') :
      mode === 'stair' ? '4 × 4 =' : '6 × 3 =',
    ...(['result', 'fill'].includes(progress.phase) && { result: mode === 'stair' ? 16 : 18 }),
  }));
  return { tool, motions, review };
}

// 另加三道不同数量、不同跟学稿的题。和原题共用服务进程，不能从原题借讲词和答案。
const varied = diagramSamples.map((zone, i) => {
  const item = originals.find(({ q }) => q.id === zone);
  assert.ok(item, '缺少换数用的样题 ' + zone);
  const { copy } = duplicate(item, copies.length + i);
  const { activity } = copy.teacher, { explanation } = copy;
  const answers = changeDiagram(activity, explanation);
  for (const step of explanation.methods[0].steps) {
    for (const w of step.write ?? []) w.text = answers[activity.groups[0].indexOf(w.at)];
  }
  for (const [j, entry] of explanation.follow.entries.entries()) {
    const cue = k => '新图第' + (j + 1) + '问第' + (k + 1) + '句';
    if (entry.kind === 'grid') {
      entry.cues = Array.from({ length: [13, 4, 5][j] }, (_, k) => cue(k));
      entry.stage = gridSample(entry, entry.stage.tool.mode);
      continue;
    }
    if (activity.task === 'keys') entry.stage.picture.octaves = 4;
    if (activity.task === 'cake') Object.assign(entry.stage.picture, { groups: 5, berries: 2, slices: 8 });
    for (const [k, f] of entry.frames.entries()) {
      f.speech = cue(k);
      if (f.caption) f.caption = cue(k);
      if (f.demo) f.demo = ['2 × 5 = 10（颗）', '一共有 10 颗草莓。'];
    }
  }
  return { copy, answers };
});

// 改题后从原稿重算公开答卷和私有批改依据，不能把原题的数量、图和答案带到新题。
const questions = [...copies, ...varied].map(({ copy }) => copy);
const read = toolReader();
for (const q of questions) {
  q.teacher.paper = upperPaper({ zone: q.id, activity: q.teacher.activity, explanation: q.explanation });
  q.teacher.grading = gradingForZone(target.page, q, read);
}
const { rows } = checkBookActivities(content);
assert.equal(checkGuideRelease(pack), INDEPENDENT_MIN_VERSION);
assert.throws(() => checkGuideRelease(pack, '0.6.33'), /播放器版本/);
withBookActivities(Object.fromEntries(rows), () => {
  for (const q of questions) {
    const plan = rows.get(q.id);
    if (plan.task !== 'cake') continue;
    const frame = followFrames(q.id, plan.starts[0], q.explanation.follow).at(-1);
    assert.equal(frame.instrument.id, 'scene-objects');
    const { groups, berries, slices } = frame.picture;
    assert.deepEqual([groups, berries, slices], [plan.diagram.groups, plan.diagram.berries, plan.diagram.slices]);
  }
  let entries = 0, positions = 0;
  for (const { page, q, copy } of copies) {
    const id = copy.id, source = q.id, script = copy.explanation.follow;
    const rule = squareRule(target, id), before = squareRule(page, source);
    assert.deepEqual([...rule.answers.values()], [...before.answers.values()], id);
    assert.deepEqual([...rule.answers.keys()], copy.teacher.activity.groups.flat().map(cell => target.page + '.' + cell), id);
    positions += rule.answers.size;
    assert.equal(dependsOnRow(id), dependsOnRow(source), id);
    const old = illustrationNotes(source, rows.get(source));
    for (const cell of illustrationNotes(id, rows.get(id))) assert.ok(!old.includes(cell), cell);
    const parts = pageParts(id);
    assert.equal(parts.length, pageParts(source).length);
    for (const { start } of parts) {
      assert.deepEqual(pageCues(id, start), [], id + ' 不应借用旧版讲词');
      for (const fn of [followFrames, followPage, pageCues])
        assert.deepEqual(fn(id, start, script), fn(source, start, q.explanation.follow), id + '/' + start + ' ' + fn.name);
      assert.equal(nextGuideStart(id, start), nextGuideStart(source, start), id);
      entries++;
    }
  }
  for (const { copy, answers } of varied) {
    const id = copy.id;
    assert.deepEqual([...squareRule(target, id).answers.values()], answers, id);
    for (const { start } of pageParts(id)) {
      assert.deepEqual(pageCues(id, start), []);
      const cues = pageCues(id, start, copy.explanation.follow);
      assert.ok(cues.length && cues.every(text => text.startsWith('新图')), id);
    }
  }
  console.log('另编 ' + copies.length + ' 题，' + entries + ' 个跟学入口、' + positions + ' 个作答位置，' +
    '另换数 ' + varied.length + ' 题，整册 ' + rows.size + ' 题通过');
});

// 与真舞台一样不带题面快照，只给渲染器传课页接口能拿到的公开参数。
const summary = kidPracticeSummary([target]);
const activities = Object.fromEntries(questions.map(q => [q.id, summary.activities[q.id]]));
assert.doesNotMatch(JSON.stringify(activities), /"grading":|"judge-|"keys":/);
const scripts = {};
for (const plan of Object.values(activities)) for (const { sheet: { id } } of plan.paper.rows) if (!scripts[id]) {
  const data = read(id);
  scripts[id] = { source: data.toString('utf8'), bytes: data.length, sha256: createHash('sha256').update(data).digest('hex') };
}
const { outputFiles } = await build({
  entryPoints: [fileURLToPath(new URL('./_book-illustration-paper.mjs', import.meta.url))],
  outdir: 'probe', bundle: true, write: false, minify: true, jsx: 'automatic',
  define: { ...await programDefine(), __COTUTOR_STAGE__: 'true' },
});
const executablePath = engine === 'chromium' ? process.env.CHROME_BIN : process.env.WEBKIT_BIN;
const browser = await playwright[engine].launch({ executablePath, args: engine === 'chromium' ? ['--use-mock-keychain'] : [] });
try {
  const page = await browser.newPage({ viewport: { width: 1024, height: 768 }, serviceWorkers: 'block' });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const url = 'http://127.0.0.1/';
  await page.route(/^https?:/, r => r.request().url() === url
    ? r.fulfill({ contentType: 'text/html', body: '<!DOCTYPE html><div id="book"></div>' }) : r.abort());
  await page.goto(url);
  await page.addStyleTag({ content: outputFiles.find(f => f.path.endsWith('.css')).text });
  await page.addScriptTag({ content: outputFiles.find(f => f.path.endsWith('.js')).text });
  await page.evaluate(data => window.install(data), { activities, scripts });
  const show = id => page.evaluate(zone => window.showPaper(zone), id);
  const draw = async surface => {
    await surface.scrollIntoViewIfNeeded();
    const { x, y, width, height } = await surface.boundingBox();
    await page.mouse.move(x + width / 3, y + height / 3);
    await page.mouse.down();
    await page.mouse.move(x + width / 2, y + height / 2, { steps: 3 });
    await page.mouse.up();
  };
  const submit = async (zone, ids) => {
    await page.locator('.bk-page-submit').click({ timeout: 3000 });
    const { items, fields, work, oral } = await page.evaluate(() => window.sent);
    assert.deepEqual(items.map(s => s.cell), ids, zone);
    withBookActivities(Object.fromEntries(rows), () => {
      const rule = squareRule(target, zone);
      assert.ok(squareInputs(rule, work, oral), zone);
      assert.ok(submittedGroups(rule, items, fields), zone);
    });
  };
  for (const zone of Object.keys(activities)) {
    const plan = rows.get(zone);
    const result = await show(zone);
    assert.equal(result.zone, zone);
    assert.equal(result.title, plan.heading, zone);
    assert.equal(result.badge, plan.badge, zone);
    assert.doesNotMatch(result.text, /NaN|undefined/, zone);
    assert.deepEqual(result.ids, plan.task === 'links' ? [] : plan.groups.flat().map(name => plan.page + '.' + name), zone);
    if (plan.statements) for (const word of plan.statements.flat()) assert.ok(result.text.includes(word), zone);
    const { work, question } = illustrationInk(zone, plan);
    if (plan.task === 'cake' || plan.task === 'cards') {
      const cake = plan.task === 'cake';
      if (cake) assert.deepEqual(result.berries, Array(plan.diagram.groups).fill(plan.diagram.berries), zone);
      const field = page.locator('.bk-lesson-oral');
      const text = cake ? '第' + plan.badge + '题中有很多盘蛋糕，每盘分成相同大小的几份，每份上面都有草莓吗？一共有几颗草莓？' : '试着说出口诀';
      await field.fill(text);
      assert.equal(await field.getAttribute('data-cell'), cake ? question : result.ids[0]);
      await show(zone);
      assert.equal(await field.inputValue(), text);
      if (cake) {
        await page.locator('.bk-blank-target').click({ timeout: 3000 });
        await draw(page.locator('.bk-blank-window'));
      }
      await submit(zone, result.ids);
    }
    if (!['keys', 'grid'].includes(plan.task)) continue;
    if (plan.task === 'keys') assert.equal(result.keys, plan.diagram.octaves * 12, zone);
    else {
      const { rows, cols, side } = plan.diagram;
      assert.deepEqual(result.figures, [rows * cols, rows * cols, side * side], zone);
    }
    const id = lessonExtras(zone, 0, plan.page)[2];
    const surface = page.locator(plan.task === 'keys' ? '[data-keyboard]' : '.bk-grid-marks').first();
    await draw(surface);
    await page.waitForFunction(key => window.written[key]?.length, id, { timeout: 3000 });
    await show(zone);
    const marks = surface.locator(plan.task === 'keys' ? '[data-keyboard-mark]' : 'path');
    assert.equal(await marks.count(), 1, zone);
    await page.locator('.bk-page-erase').click({ timeout: 3000 });
    await draw(surface);
    await page.waitForFunction(key => !window.written[key].length, id, { timeout: 3000 });
    if (plan.task === 'keys') {
      const paper = page.locator('.bk-lesson-work');
      await draw(paper);
      await page.waitForFunction(key => window.written[key]?.length, work, { timeout: 3000 });
      await show(zone);
      assert.equal(await marks.count(), 0, '圈画和演算独立保存');
      assert.equal(await paper.locator('path').count(), 1, zone);
      for (const button of await page.locator('.bk-blank-target').all()) {
        await button.click({ timeout: 3000 });
        await draw(page.locator('.bk-blank-window'));
      }
      await submit(zone, result.ids);
    }
  }
  await page.evaluate(() => window.release());
  assert.deepEqual(errors, []);
  console.log(engine + ' 同一版舞台按公开题面挂载 ' + questions.length + ' 道随书答卷，换题、交卷图和笔迹恢复通过');
} finally {
  await browser.close();
}
