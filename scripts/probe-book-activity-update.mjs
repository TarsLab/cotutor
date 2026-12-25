/**
 * node scripts/probe-book-activity-update.mjs <数学二上原件.pdf> <整册.zones.json>
 * 在一个临时家庭合并并安装三代会员讲稿。只模拟清单、识图和配音，不访问会员服务。
 * 核对纯参数更新、同页另加题、跨代读写和新题交卷。退出时删除临时原件和作答。
 */
import { activities as legacyActivities } from '../src/schema/book-activity-data.ts';
import { isShopTask, timesShop, relationShop } from '../src/schema/book-shop.ts';
import assert from 'node:assert/strict';
import { copyFile, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { createHash } from 'node:crypto';
import { lessonPage, lessonStep } from '../src/board/lesson.ts';
import { guideObjectsDir } from '../src/memory/textbook-disk.ts';
import { combineGuideUnits } from '../src/memory/textbook-guide-pack.ts';
import { installZonePack } from '../src/memory/textbook-install.ts';
import { jsonDigest, parseZonePack } from '../src/memory/textbook-pack.ts';
import { checkGuideRelease } from '../src/runtime/journal/book-guide-check.ts';
import { updateLesson } from '../src/runtime/journal/lesson-store.ts';
import { normalizedActivity } from '../src/schema/book-illustration-legacy.ts';
import { cardInk, cutInk } from '../src/schema/book-operations.ts';
import { encodeSpan } from '../src/schema/book-distance-material.ts';
import { animalQuestions, comparisons, sachetQuestions } from '../src/schema/book-practice-combinations.ts';
import { encodeMatch } from '../src/schema/book-practice.ts';
import { illustrationInk } from '../src/schema/book-illustration.ts';
import { GuideReleaseSchema } from '../src/schema/textbook-guides.ts';
import { lessonLayout } from '../src/schema/book-activity-source.ts';
import { shortenExercises } from '../tests/_book-short-exercises.ts';
import { changeDiagram } from '../tests/_book-illustration-diagrams.ts';
import { startFakeTts } from '../tests/_fake-tts.ts';

// 口算缩成三行，除法机器保留两列各自的开头。只改变临时副本，不改原题印好的格。
function shortRows(a) {
  const shape = lessonLayout(a);
  if (shape?.list && a.groups.flat().length > 1) {
    const n = Math.min(6, a.groups.flat().length - 1);
    return n > 2 ? [1, n - 1] : [n];
  }
  switch (a.layout) {
    case 'arithmetic': return a.expressions.length > 6 ? [1, 3, 2] : a.expressions.length > 1 ? [1] : undefined;
    case 'family': return a.facts.length > 1 ? [(a.facts.length - 1) * 3] : undefined;
    case 'missing': return a.equations.length > 1 ? [Math.min(4, a.equations.length - 1)] : undefined;
    case 'machine': {
      const lengths = a.machines.map(m => m.inputs.length);
      const i = lengths.findIndex(n => n > 1);
      if (i < 0) return lengths.length > 1 ? [1] : undefined;
      lengths[i] = Math.ceil(lengths[i] / 2);
      return lengths;
    }
  }
}

// 同页保留原题和同构题。副本只验制包与按题取课，不依赖原题号和格名，不拿重叠的题框做视觉验收。
function addExercises(content) {
  const added = [];
  function visit(zones, page) {
    for (const q of zones.slice()) {
      if (q.children) visit(q.children, page);
      const a = q.teacher?.activity;
      if (!a) continue;
      const id = '加练' + (added.length + 1);
      const cells = new Map(a.groups.flat().map((s, i) => [s, id + '格' + i]));
      // 同一页的子图、格子和作答区共用编号空间，表格里的引用也要一同改名。
      function rename(zone) {
        for (const item of [...zone.children ?? [], ...zone.regions ?? [], ...zone.objects ?? []]) {
          if (!cells.has(item.id)) cells.set(item.id, id + '区' + cells.size);
          if (item.children || item.regions || item.objects) rename(item);
        }
      }
      rename(q);
      const copy = JSON.parse(JSON.stringify(q), (_, s) => cells.get(s) ?? s);
      copy.id = id;
      const lengths = shortRows(a);
      if (lengths) shortenExercises(copy, lengths);
      zones.push(copy);
      added.push({ page, copy, original: q.id, lengths });
    }
  }
  for (const p of content.pages) visit(p.zones, p.page);
  return added;
}

const [, , pdf, file] = process.argv;
if (!pdf || !file) throw Error('需要人教数学二上原件和整册讲稿');
const { content } = parseZonePack(await readFile(file, 'utf8'));
const sheet = content.pages.find(p => p.printed === 76);
const group = sheet.zones.find(q => q.children?.some(c => c.teacher?.activity?.task === 'keys'));
const keys = group.children.find(q => q.teacher?.activity?.task === 'keys');
const { sha256: source } = content.source, { extractor } = content;
const page = sheet.page, b = basename(pdf), zone = '补充题.琴键';
const tutor = 'math-tutor', date = '2026-01-10', thread = '0930-1', base = b + '#' + page;
const home = await mkdtemp(join(tmpdir(), 'cotutor-math-update-'));
process.env.HOME = process.env.USERPROFILE = home;
const fake = await startFakeTts();
try {
  process.env.COTUTOR_TTS_ENDPOINT = fake.url;
  const { initWorkspace } = await import('../src/app/cli/init.ts');
  const { loadWorkspace } = await import('../src/app/workspace.ts');
  const { createContext, route } = await import('../src/app/http/app.ts');
  const { writeKeys } = await import('../tests/_keys.ts');
  writeKeys(home, { payg: 'local-probe', workspaceId: 'local-probe' });
  const { root } = await initWorkspace({ slug: 'probe', dir: join(home, 'ws') });
  const ws = loadWorkspace(root);
  let text = JSON.stringify({ work: ['7×4=28（个）', '5×4=20（个）'], answers: ['28', '20'] });
  const ctx = createContext(ws, { look: async () => ({ ok: true, text, ms: 1 }) });
  await mkdir(ws.paths.textbooks, { recursive: true });
  await copyFile(pdf, join(ws.paths.textbooks, b));
  const dir = guideObjectsDir(root, source);
  await mkdir(dir, { recursive: true });
  const get = (path, args) => route('GET', '/api/kid/textbook/' + path + '?' + new URLSearchParams(args), ctx);
  const lines = async (pin = {}) => {
    const res = await get('lines', { b, p: String(page), summary: '1', ...pin });
    assert.equal(res.status, 200);
    assert.doesNotMatch(JSON.stringify(res.json), /"teacher":|"teaching":|"feedback":|"answers":|"prep":|"follow":|"distanceKey":|"clueAnswers":|"measureUnits":|"answerUnits":/);
    return res.json;
  };
  const install = async minimum => {
    const unit = JSON.stringify({ v: 4, content, sha256: jsonDigest(content) });
    const sha256 = createHash('sha256').update(unit).digest('hex');
    const release = GuideReleaseSchema.parse({
      v: 1, title: '数学二上', source, extractor, revision: content.revision,
      commit: sha256.slice(0, 40), review: 1, minCotutor: minimum,
      units: [{ id: 'math', title: '整册', sha256, bytes: Buffer.byteLength(unit), url: 'https://example.invalid/unit' }],
    });
    await writeFile(join(dir, sha256 + '.zones.json'), unit);
    const combined = combineGuideUnits([parseZonePack(unit)], source, extractor, release.revision);
    assert.equal(checkGuideRelease(combined, release.minCotutor), minimum);
    await installZonePack(ws, JSON.stringify(combined), undefined, release);
    const material = await lines();
    assert.ok(material.generation && material.practiceZones.includes(keys.id));
    return material;
  };
  const grade = (revision, question = { zone }, body) => route(body ? 'POST' : 'GET',
    '/api/kid/textbook/grid-grade?' + new URLSearchParams({ tutor, date, thread, base, revision, ...question }), ctx, body);
  const update = ev => updateLesson(ws, tutor, date, thread, l => lessonStep(l, ev));
  // 同一个原题号，旧包可由家庭服务补条件，新包缺材料必须在安装前被拒绝。
  if (content.revision >= 57) {
    // 把价签暂时换回原书旧契约。旧版可读，但新版不能再根据版式猜小问。
    const zones = content.pages.flatMap(p => p.zones).flatMap(q => [q, ...q.children ?? []]);
    for (const id of ['26-2', '45-4']) {
      const a = zones.find(q => q.id === id).teacher.activity;
      const key = a.layout === 'timesLesson' ? 'material' : 'model';
      const saved = a[key];
      a[key] = legacyActivities[id][key];
      assert.throws(() => checkGuideRelease({ content }), /第 57 版起须在题稿中给齐/);
      assert.equal(checkGuideRelease({ content: { ...content, revision: 56 } }), '0.6.4');
      a[key] = saved;
    }
  }
  if (content.revision >= 56) {
    const activities = content.pages.flatMap(p => p.zones).map(q => q.teacher?.activity);
    for (const task of ['sachets', 'compareLengths', 'poultry']) {
      const a = activities.find(a => a?.layout === 'practice' && a.task === task);
      const saved = a.material, { questions, ...legacy } = saved;
      if (task === 'sachets') Object.assign(legacy, {
        strings: questions.find(q => q.kind === 'each').parts, perString: questions.find(q => q.kind === 'parts').each,
      });
      a.material = legacy;
      assert.throws(() => checkGuideRelease({ content }), /第 56 版起须在题稿中给齐/);
      assert.equal(checkGuideRelease({ content: { ...content, revision: 55 } }), '0.6.4');
      a.material = saved;
    }
  }
  if (content.revision >= 55) {
    const activities = content.pages.flatMap(p => p.zones).map(q => q.teacher?.activity);
    for (const [task, key] of [['matchFacts', 'columns'], ['symbols', 'options'], ['measure', 'guides']]) {
      const { material } = activities.find(a => a?.layout === 'practice' && a.task === task);
      const source = task === 'matchFacts' ? material.links : material;
      const previous = source[key];
      delete source[key];
      assert.throws(() => checkGuideRelease({ content }), /第 55 版起须在题稿中给齐/);
      assert.equal(checkGuideRelease({ content: { ...content, revision: 54 } }), '0.6.4');
      source[key] = previous;
    }
  }
  if (content.revision >= 54) {
    const activities = content.pages.flatMap(p => p.zones).map(q => q.teacher?.activity);
    for (const task of ['classify', 'cars', 'homes']) {
      const { material } = activities.find(a => a?.layout === 'practice' && a.task === task);
      const { words } = material;
      delete material.words;
      assert.throws(() => checkGuideRelease({ content }), /第 54 版起须在题稿中给齐/);
      assert.equal(checkGuideRelease({ content: { ...content, revision: 53 } }), '0.6.4');
      material.words = words;
    }
  }
  if (content.revision >= 53) {
    const activities = content.pages.flatMap(p => p.zones).map(q => q.teacher?.activity);
    for (const task of ['discs', 'books', 'frame', 'cube', 'balls', 'reflection']) {
      const { material } = activities.find(a => a?.layout === 'review' && a.task === task);
      const { words } = material;
      delete material.words;
      assert.throws(() => checkGuideRelease({ content }), /第 53 版起须在题稿中给齐/);
      assert.equal(checkGuideRelease({ content: { ...content, revision: 52 } }), '0.6.4');
      material.words = words;
    }
  }
  if (content.revision >= 52) {
    const all = content.pages.flatMap(p => p.zones.flatMap(q => [q, ...q.children ?? []]));
    for (const task of ['pose', 'poultry']) {
      const a = all.find(q => q.teacher?.activity?.task === task).teacher.activity;
      const m = a.poster ?? a.material, { words } = m;
      delete m.words;
      assert.throws(() => checkGuideRelease({ content }), /第 52 版起须在题稿中给齐/);
      assert.equal(checkGuideRelease({ content: { ...content, revision: 51 } }), '0.6.4');
      m.words = words;
    }
  }
  if (content.revision >= 51) {
    const table = content.pages.flatMap(p => p.zones).find(q => q.teacher?.activity?.motif === 'tangram');
    for (const q of [keys, table]) {
      const a = q.teacher.activity, { material } = a;
      delete a.material;
      assert.throws(() => checkGuideRelease({ content }), /第 51 版起须在题稿中给齐/);
      assert.equal(checkGuideRelease({ content: { ...content, revision: 50 } }), '0.6.4');
      a.material = material;
    }
  }
  if (content.revision >= 50) {
    const activities = content.pages.flatMap(p => p.zones).map(q => q.teacher?.activity).filter(Boolean);
    const ask = activities.find(a => a.model?.kind === 'ask');
    const { buyer, unit, ...previous } = ask.model;
    for (const [a, key, old] of [[ask, 'model', previous], [activities.find(a => a.layout === 'word'), 'material'],
      [activities.find(a => a.task === 'partition').operation, 'boxes'], [activities.find(a => a.task === 'order').operation, 'direction']]) {
      const latest = a[key];
      if (old) a[key] = old;
      else delete a[key];
      assert.throws(() => checkGuideRelease({ content }), /第 50 版起须在题稿中给齐/);
      a[key] = latest;
    }
  }
  if (content.revision >= 49) {
    for (const layout of ['study', 'connections']) {
      const original = content.pages.flatMap(p => p.zones).find(q => q.teacher?.activity?.layout === layout);
      const a = original.teacher.activity, { material } = a;
      delete a.material;
      assert.throws(() => checkGuideRelease({ content }), /第 49 版起须在题稿中给齐/);
      assert.equal(checkGuideRelease({ content: { ...content, revision: 48 } }), '0.6.4');
      a.material = material;
    }
  }
  if (content.revision >= 48) {
    const original = content.pages.flatMap(p => p.zones).find(q => q.teacher?.activity?.task === 'golomb');
    const a = original.teacher.activity, { material } = a;
    delete a.material;
    assert.throws(() => checkGuideRelease({ content }), /第 48 版起须在题稿中给齐/);
    assert.equal(checkGuideRelease({ content: { ...content, revision: 47 } }), '0.6.4');
    a.material = material;
  }
  if (content.revision >= 47) {
    const original = content.pages.flatMap(p => p.zones).find(q => q.teacher?.activity?.task === 'facing');
    const a = original.teacher.activity, { material } = a;
    delete a.material;
    assert.throws(() => checkGuideRelease({ content }), /第 47 版起须在题稿中给齐/);
    assert.equal(checkGuideRelease({ content: { ...content, revision: 46 } }), '0.6.4');
    a.material = material;
  }
  if (content.revision >= 46) {
    const original = content.pages.flatMap(p => p.zones).find(q => q.teacher?.activity?.layout === 'sorting');
    const a = original.teacher.activity, { material } = a;
    delete a.material;
    assert.throws(() => checkGuideRelease({ content }), /第 46 版起须在题稿中给齐/);
    assert.equal(checkGuideRelease({ content: { ...content, revision: 45 } }), '0.6.4');
    a.material = material;
  }
  if (content.revision >= 45) {
    const original = content.pages.flatMap(p => p.zones).find(q => q.teacher?.activity?.layout === 'sharingLesson');
    const a = original.teacher.activity, { material } = a;
    delete a.material;
    assert.throws(() => checkGuideRelease({ content }), /第 45 版起须在题稿中给齐/);
    assert.equal(checkGuideRelease({ content: { ...content, revision: 44 } }), '0.6.4');
    a.material = material;
  }
  const old = await install(checkGuideRelease({ content }));
  const lesson = await update({ t: 'act', act: { k: '翻', page: {
    kind: 'book', id: base, src: b, title: '临时课', layout: 'math', pages: [page],
    cut: 0, pick: false, notebook: { source, tops: [0] },
  } } });
  assert.equal(lessonPage(lesson)?.id, base);
  assert.equal((await grade(old.revision, { zone: keys.id })).status, 200);

  // 兼容从旧包开始演练。跨到新版本时，逐题补齐旧书原有的条件。
  function upgrade(q) {
    if (q.teacher?.activity) q.teacher.activity = normalizedActivity(q.id, q.teacher.activity);
    const a = q.teacher?.activity;
    if (a?.layout === 'practice' && !a.material.questions) {
      const m = a.material;
      if (a.task === 'sachets') {
        const { strings, perString, ...common } = m;
        a.material = { ...common, questions: sachetQuestions(m) };
      }
      if (a.task === 'compareLengths') m.questions = comparisons(m);
      if (a.task === 'poultry') m.questions = animalQuestions(m);
    }
    if (a?.layout === 'timesLesson' && isShopTask(a.task) && !a.material.questions)
      a.material = { ...timesShop(a.material), pictures: a.material.pictures };
    if (a?.layout === 'relations' && a.model.kind === 'shop' && !a.model.questions)
      a.model = { kind: 'shop', ...relationShop(a.model) };
    q.children?.forEach(upgrade);
  }
  content.pages.forEach(page => page.zones.forEach(upgrade));
  content.revision++;
  keys.teacher.activity.heading = '分别数一数白键和黑键。';
  await assert.rejects(install('0.6.3'), /低估了所需的播放器版本/);
  assert.equal((await lines()).generation, old.generation);
  const edited = await install('0.6.4');
  assert.deepEqual(edited.zones, old.zones);
  assert.notEqual(edited.revision, old.revision);
  assert.equal(edited.activities[keys.id].heading, keys.teacher.activity.heading);
  assert.equal((await grade(old.revision, { zone: keys.id })).status, 409);

  const names = new Map(keys.teacher.activity.groups[0].map((cell, i) => [cell, '新琴键' + i]));
  const copy = JSON.parse(JSON.stringify(keys), (_, v) => names.get(v) ?? v);
  copy.id = zone;
  const { activity } = copy.teacher;
  activity.heading = activity.headings[0] = '四组琴键一共有多少个白键、多少个黑键？';
  activity.badge = '6';
  changeDiagram(activity, copy.explanation);
  activity.material = { white: 6, black: [1, 3, 4] };
  const answers = ['24', '12'];
  const papers = ['白键　6 × 4 = 24（个）', '黑键　3 × 4 = 12（个）'];
  const cells = activity.groups[0];
  for (const step of copy.explanation.methods[0].steps) {
    if (step.paper) step.paper = papers.shift();
    for (const w of step.write ?? []) w.text = answers[cells.indexOf(w.at)];
  }
  const first = copy.explanation.follow.entries[0].frames[0];
  first.speech = '这回只看四组琴键。';
  content.revision++;
  const added = addExercises(content);
  group.children.push(copy);
  const partition = added.find(({ copy }) => copy.teacher.activity.task === 'partition');
  if (partition) {
    const { teacher, explanation } = partition.copy;
    const { steps } = explanation.methods[0];
    const entries = explanation.follow.entries;
    teacher.activity.operation.parts[2] = 4;
    assert.throws(() => checkGuideRelease({ content }), /题面|示范/);
    const [from, hint, end] = steps.slice(-3);
    from.tool.board.map.parts = 4;
    from.say = '右图也试试分成四个。';
    hint.say = '先连第一条竖线。';
    hint.workMoves = [[0]];
    hint.links = hint.links.slice(0, 1);
    end.say = '再连两条，就分成一样大的四份。';
    end.workMoves = [[1], [2]];
    end.links.pop();
    const last = entries.at(-1);
    Object.assign(last, structuredClone(entries[1]), { hit: last.hit });
    teacher.teaching.parts[2].facts = [...teacher.teaching.parts[1].facts];
  }
  const order = added.find(({ copy }) => copy.teacher.activity.task === 'order');
  if (order) {
    const { teacher, explanation } = order.copy;
    const { steps } = explanation.methods[0];
    teacher.activity.operation.cards[0] = '45÷9';
    assert.throws(() => checkGuideRelease({ content }), /题面|示范/);
    steps[0].tool.board.layout.cards[0] = '45÷9';
    steps[1].workMoves = [[1, 0, 5]];
    steps[15].write[0].text = '45÷9';
    steps[15].paper = '45÷9＝5';
    for (const i of [0, 7]) {
      const entry = explanation.follow.entries[i];
      entry.frames[0].speech = steps[2 * i].say = '想，九乘几得四十五？';
      entry.frames[0].caption = '想一想口诀';
      entry.frames[1].speech = steps[2 * i + 1].say = '五九四十五。四十五除以九得五。';
      entry.frames[1].caption = '五九四十五';
      entry.frames[1].demo = ['45 ÷ 9 = 5'];
      teacher.teaching.parts[i].facts = ['45÷9＝5。'];
    }
  }
  const symbols = added.find(({ copy }) => copy.teacher.activity.layout === 'study' && copy.teacher.activity.task === 'symbols');
  if (symbols) {
    const { teacher, explanation } = symbols.copy;
    teacher.activity.material.sums[1] = 29;
    assert.throws(() => checkGuideRelease({ content }), /复习题面/);
    const { frames } = explanation.follow.entries.at(-1);
    frames[0].speech = '把九放到三角形里，从二十九里去掉九。';
    frames[0].caption = '从 29 里去掉 9';
    frames[1].demo = ['9 + 20 = 29'];
    frames[1].speech = '二十九减九得二十，方框里填二十。';
    frames[1].caption = '方框里填 20';
    assert.throws(() => checkGuideRelease({ content }), /交题规则/);
    const { steps } = explanation.methods[0];
    steps.at(-2).say = '三角加方框得二十九，怎样算出方框里的数？';
    steps.at(-1).say = frames[1].speech;
    steps.at(-1).write[0].text = '20';
    teacher.teaching.parts.at(-1).facts[0] = '右组△＝9，9＋□＝29，□＝20。';
  }
  const products = added.find(({ copy }) => copy.teacher.activity.layout === 'connections' && copy.teacher.activity.task === 'products');
  if (products) {
    const { teacher, explanation } = products.copy;
    teacher.activity.material.divisions[1] = [3, 3];
    assert.throws(() => checkGuideRelease({ content }), /复习题面/);
    const { frames } = explanation.follow.entries.at(-1);
    frames[1].speech = '三乘三得九。九除以三得三，只写一道除法。';
    frames[1].caption = '3 和 3 相同';
    frames[2].demo[2] = '9 ÷ 3 = 3';
    const last = explanation.methods[0].steps.at(-1);
    last.paper = '3×3＝9　9÷3＝3';
    last.say = frames[1].speech;
    teacher.teaching.parts.at(-1).facts[0] = '4×6对应两道除法，3×3只对应9÷3＝3。';
  }
  const segment = added.find(({ copy }) => copy.teacher.activity.layout === 'lengthLesson' && copy.teacher.activity.task === 'copy');
  if (segment) {
    // 换成五格长的样线，反向从非零刻度画。原题的六格在新尺上也能画出来，但长度不合题意。
    const { teacher, explanation } = segment.copy;
    teacher.activity.material = { length: 5, end: 9 };
    assert.throws(() => checkGuideRelease({ content }), /题面/);
    for (const { frames } of explanation.follow.entries) {
      const last = frames.at(-1);
      last.demo = ['两条都长 5 大格。'];
      last.speech = '在图上，两条都从零到五，长度一样。纸书上的线要用真尺另量。';
    }
    const [first, next] = teacher.teaching.parts;
    first.facts[0] = '图尺上原线跨5格。纸书上的长度要用真尺量。';
    next.facts[0] = '图尺上两端差5即可，如0到5、2到7或7到2都成立。';
    next.misconception = next.approaches[1].when = '从2画到5仍说是五格';
  }
  const fit = added.find(({ copy }) => copy.teacher.activity.layout === 'lengthLesson' && copy.teacher.activity.task === 'fit');
  if (fit) {
    // 题意不变，身体尺按新列序连。主讲的示范笔迹也要跟着改。
    const { teacher: { activity: a }, explanation } = fit.copy;
    const { distanceKey } = a;
    delete a.distanceKey;
    assert.throws(() => checkGuideRelease({ content }), /题面/);
    a.distanceKey = distanceKey;
    a.material.targets.reverse();
    const { steps } = explanation.methods[0];
    steps[0].tool.board.layout.right.reverse();
    assert.throws(() => checkGuideRelease({ content }), /题面/);
    steps[1].workMoves[0][2] = 0;
  }
  const clues = added.find(({ copy }) => copy.teacher.activity.layout === 'campus' && copy.teacher.activity.task === 'clues');
  if (clues) {
    // 选项换序时，教师稿仍按文字判。副本缺少判断依据要在安装前拦下。
    const a = clues.copy.teacher.activity, { clueAnswers } = a;
    delete a.clueAnswers;
    assert.throws(() => checkGuideRelease({ content }), /题面/);
    a.clueAnswers = clueAnswers;
    for (const item of a.material.items) item.options.reverse();
  }
  const buttons = added.find(({ copy }) => copy.teacher.activity.layout === 'sorting' && copy.teacher.activity.task === 'buttons');
  if (buttons) {
    // 对调两个圆扣盒，逐盒移动时也交换对应的两句跟学。原题的落点不能用于副本。
    const { teacher, explanation } = buttons.copy;
    const { boxes } = teacher.activity.material;
    [boxes[2], boxes[3]] = [boxes[3], boxes[2]];
    const { frames } = explanation.follow.entries.at(-1);
    [frames[2], frames[3]] = [frames[3], frames[2]];
  }
  const houses = added.find(({ copy }) => copy.teacher.activity.task === 'houses');
  if (houses) {
    // 保留相同题意，调换两座房子。原版跟学仍指向相同算式，但交卷时的触控端点不同。
    const { teacher, explanation } = houses.copy;
    const { labels } = teacher.activity.material;
    const { right } = explanation.methods[0].steps[0].tool.board.layout;
    [labels[1], labels[2]] = [labels[2], labels[1]];
    [right[1], right[2]] = [right[2], right[1]];
  }
  const fruit = added.find(({ copy }) => copy.teacher.activity.task === 'fruit');
  if (fruit) {
    // 交换一条真连线和一个干扰项。保持跟学按题意讲解，附卷按新列序存笔迹。
    const { teacher, explanation } = fruit.copy;
    const { expressions } = teacher.activity.material;
    const { right } = explanation.methods[0].steps[0].tool.board.layout;
    [expressions[0], expressions[2]] = [expressions[2], expressions[0]];
    [right[0], right[2]] = [right[2], right[0]];
  }
  const measure = added.find(item => item.copy.teacher.activity.task === 'measure');
  if (measure) {
    const { teacher, explanation } = measure.copy;
    const { segments } = teacher.activity.material;
    const n = segments[1] === 6 ? 7 : 6;
    segments[1] = n;
    assert.throws(() => checkGuideRelease({ content }), /题面/);
    const frames = explanation.follow.entries[1].frames;
    frames[2].counts = Array.from('一二三四五六七八九').slice(0, n);
    frames[3].demo = ['下面的线段长 ' + n + ' 厘米。'];
    frames[3].speech = frames[3].demo[0];
    assert.throws(() => checkGuideRelease({ content }), /交题规则/);
    const last = explanation.methods[0].steps.at(-1);
    last.write[0].text = String(n);
    last.say = frames[3].speech;
    teacher.teaching.parts[1].facts = ['下线段长 ' + n + ' 厘米。'];
  }
  // 改同构题时连同主讲、跟学及备课里的物品一起换。原题与副本在同一份课包内保持各自的用词。
  const renamed = new Set();
  function replaceWords(task, terms, extra) {
    const item = added.find(({ copy: { teacher: { activity: a } } }) =>
      (a.layout === 'reasoning' || a.layout === 'practice' || a.layout === 'review') && a.task === task);
    if (!item) return;
    const { copy } = item;
    // targets 的键、触点名、讲词会引用同一段文字，样例中的替换要同时覆盖键和值。
    const changed = JSON.parse(terms.reduce((s, [before, after]) => s.replaceAll(before, after), JSON.stringify(copy)));
    const a = changed.teacher.activity;
    Object.assign((a.poster ?? a.material).words, extra);
    if (task === 'price') {
      for (const m of changed.explanation.methods)
        for (const s of m.steps) if (s.share) s.share.item = 'counter';
    }
    if (task === 'poultry') {
      const original = copy.teacher.activity.material.words;
      copy.teacher.activity.material.words = a.material.words;
      assert.throws(() => checkGuideRelease({ content }), /题面.*示范/, '动物已换，跟学答句也要一起换');
      copy.teacher.activity.material.words = original;
    }
    Object.assign(copy, changed);
    renamed.add(copy);
  }
  replaceWords('intervals', [['米', '厘米'], ['棵树', '根柱子']], { icon: 'dots' });
  replaceWords('pose', [['张贴', '贴'], ['书法作品', '照片'], ['作品', '照片']], { mark: '照', units: ['张'] });
  replaceWords('compare', [['浇', '折'], ['棵', '朵'], ['树', '花']], { icon: 'dots' });
  replaceWords('price', [['玻璃杯', '信封'], ['杯子', '信封'], ['元', '角']], { icon: 'dots' });
  replaceWords('patterns', [['棋子', '圆片'], ['颗', '枚']], { icon: 'dots' });
  replaceWords('transfer', [['摩天轮', '缆车'], ['碰碰车', '小船'], ['辆', '艘']], { icon: 'dots' });
  replaceWords('factsLife', [['苹果', '桃子']], { icon: 'dots' });
  replaceWords('sachets', [['香包', '礼物'], ['串', '袋'], ['穿', '装']], { icon: 'dots' });
  replaceWords('compareLengths', [['小刀', '蓝纸条'], ['铅笔', '红纸条']], { icon: 'bars' });
  replaceWords('lengthUnits', [['亮亮', '星星'], ['他', '她']], {});
  replaceWords('poultry', [['鸡', '金鱼'], ['鸭', '鲤鱼']], { icon: 'labels' });
  if (content.revision >= 52) {
    assert.equal(renamed.size, 11);
    const { explanation } = [...renamed].find(q => q.teacher.activity.task === 'sachets');
    const step = explanation.methods[0].steps.find(s => s.groups?.to > 1);
    step.groups.to++;
    assert.throws(() => checkGuideRelease({ content }), /主讲教具/, '分物题主讲组数也要与原题一致');
    step.groups.to--;
  }
  if (content.revision >= 53) {
    replaceWords('discs', [['圆片', '纽扣'], ['个', '颗']], { units: ['颗', '枚'] });
    replaceWords('books', [['本', '支'], ['书', '铅笔'], ['组', '队']], { icon: 'dots' });
    replaceWords('frame', [['框架', '模型'], ['连接头', '接头'], ['小棒', '木条']], {});
    replaceWords('cube', [['魔方', '方盒'], ['小正方形', '贴纸'], ['元', '角']], { money: ['角'] });
    for (const task of ['balls', 'reflection'])
      replaceWords(task, [['足球', '文具盒'], ['皮球', '橡皮'], ['篮球', '笔筒']], { icon: 'labels' });
    assert.equal(renamed.size, 17);
    const { explanation } = [...renamed].find(q => q.teacher.activity.task === 'cube');
    const step = explanation.methods[0].steps.find(s => s.groups?.to > 1);
    step.groups.to--;
    assert.throws(() => checkGuideRelease({ content }), /主讲教具/, '展开图的面数要与题稿一致');
    step.groups.to++;
  }
  if (content.revision >= 54) {
    replaceWords('classify', [['卡片', '图卡'], ['张数', '枚数'], ['张', '枚']], {});
    replaceWords('homes', [['小鸡', '小鹿'], ['小动物', '小伙伴']], {});
    replaceWords('cars', [['车型', '车种'], ['牌', '旗']], {});
    assert.equal(renamed.size, 20);
    const example = task => [...renamed].find(q => q.teacher.activity.task === task);
    const cards = example('classify'), rooms = example('homes'), cars = example('cars');
    const { material } = cards.teacher.activity;
    // 不连续的印刷号随卡片走。保留教具旧编号或错放手势都应拦下。
    material.cards[12].number = 37;
    assert.throws(() => checkGuideRelease({ content }), /主讲教具/);
    for (const method of cards.explanation.methods)
      for (const step of method.steps) if (step.tool?.board) step.tool.board.tokens[12].name = '37';
    const move = cards.explanation.methods[0].steps[1].workMoves[1];
    move[2] = 1;
    assert.throws(() => checkGuideRelease({ content }), /主讲教具/, '同一编号不能拖到别的类别');
    move[2] = 0;
    // 只保留三间房。主讲方位顺序和题稿写格顺序不同。
    const { teacher, explanation } = rooms, a = teacher.activity;
    a.material.rooms.pop();
    const removed = a.groups[0].pop();
    a.groups[1].pop();
    a.sequence.pop();
    a.fields = [[], [], [0, 3], [1, 4], [2, 5]];
    rooms.regions = rooms.regions.filter(r => r.id !== removed);
    const steps = explanation.methods[0].steps;
    steps.splice(-2);
    for (const step of steps) {
      if (step.tool) {
        const map = step.tool.board.map;
        map.places.pop();
        map.sides = ['北', '西', '南'];
      }
      if (step.workMoves?.[0][0] === 2) step.workMoves = [[2, 1]];
    }
    delete explanation.targets[explanation.follow.entries.pop().hit];
    teacher.teaching.parts.pop();
    for (const q of [cards, rooms, cars]) {
      const { groups, fields } = q.teacher.activity;
      const before = groups.flat();
      groups.forEach(g => g.reverse());
      const after = groups.flat();
      for (const row of fields) row.forEach((v, i) => { row[i] = after.indexOf(before[v]); });
    }
  }
  if (content.revision >= 55) {
    const practice = task => added.find(({ copy: q }) =>
      q.teacher.activity.layout === 'practice' && q.teacher.activity.task === task).copy;
    const match = practice('matchFacts'), { material } = match.teacher.activity;
    material.rhymes.unshift('七九六十三');
    material.links.y.unshift(600);
    material.links.columns = [[620, 666, 714, 763, 810, 860], [637, 703, 775, 860]];
    const { steps } = match.explanation.methods[0];
    for (const step of steps) if (step.tool) step.tool.board.layout.right = [...material.rhymes];
    assert.throws(() => checkGuideRelease({ content }), /主讲教具/, '多了一句口诀，旧的连线不能接着用');
    for (const step of steps) for (const move of step.workMoves ?? []) if (move[0] === 0) move[2]++;
    const life = practice('factsLife'), story = practice('lengthUnits');
    shortenExercises(life, [4, 3]);
    const models = life.teacher.activity.material.models = ['countRows', 'rows', 'rows', 'rows', 'each', 'each', 'each'];
    assert.throws(() => checkGuideRelease({ content }), /主讲教具|示范|跟学/, '第一道除法按份数分，不能改成按每份个数分');
    models[4] = 'parts';
    shortenExercises(story, [2, 1]);
    const circles = practice('symbols');
    shortenExercises(circles, [1, 3, 1]);
    const { options } = circles.teacher.activity.material;
    options.operations.reverse();
    options.comparisons.reverse();
    const sums = practice('mixed'), all = sums.teacher.activity.groups.flat();
    // 保留最后一题的另一种解法，改成三行。
    sums.teacher.activity.groups = [all.slice(0, 1), all.slice(1, 4), all.slice(4)];
    const lengths = practice('measure'), guide = lengths.teacher.activity.material.guides[1];
    const { label } = guide;
    guide.label = '乙';
    assert.throws(() => checkGuideRelease({ content }), /题面|示范/);
    guide.label = label;
    for (const q of [match, circles, sums, lengths, life, story]) {
      const { groups, fields } = q.teacher.activity;
      const before = groups.flat();
      if (q === match || q === lengths) groups.reverse();
      else (q === life ? groups.slice(0, -1) : groups).forEach(row => row.reverse());
      const after = groups.flat();
      for (const row of fields) row.forEach((v, i) => { row[i] = after.indexOf(before[v]); });
    }
  }
  if (content.revision >= 56) {
    // 整问取舍，入口连同主讲、跟学、备课一起搬。故意打乱物理格序，保留末问配对。
    function select(task, items, entries) {
      const q = [...renamed].find(q => q.teacher.activity.task === task) ??
        added.find(row => row.original === task).copy;
      const { activity: a, teaching } = q.teacher, { methods: [main], follow } = q.explanation;
      const data = a.material ?? a.model;
      const starts = main.steps.flatMap((s, i) => !i || s.hit ? [i] : []);
      const ids = a.groups.flat(), cells = entries.map(i => a.fields[i].map(slot => ids[slot]));
      data.questions = items.map(i => data.questions[i]);
      if (data.intro && !entries.includes(0)) delete data.intro;
      a.groups = cells.filter(row => row.length).map((row, i) =>
        data.questions[i].kind === 'pose' ? row : row.toReversed());
      const after = a.groups.flat();
      a.fields = cells.map(row => row.map(id => after.indexOf(id)));
      a.sequence = entries.map((_, i) => i);
      if (q.regions) q.regions = q.regions.filter(r => after.includes(r.id));
      main.steps = entries.flatMap(i => main.steps.slice(starts[i], starts[i + 1]));
      for (const hit of Object.keys(q.explanation.practiceRows ?? {}))
        if (!main.steps.some(s => s.hit === hit)) delete q.explanation.practiceRows[hit];
      follow.entries = entries.map(i => follow.entries[i]);
      teaching.parts = entries.map(i => teaching.parts[i]);
      return data.questions;
    }
    select('sachets', [2, 0], [2, 0]);
    const [comparison] = select('compareLengths', [1], [1]);
    comparison.kind = 'shorter';
    assert.throws(() => checkGuideRelease({ content }), /题面|示范/, '差相同也要核对长短方向');
    comparison.kind = 'longer';
    select('poultry', [1, 2], [2, 3, 4]);
    if (content.revision >= 57) {
      select('27-1.1', [0], [0, 1]);
      select('27-1.5', [1, 0, 2], [2, 1, 3]);
      select('45-4', [1, 2], [1, 2]);
      const [cost] = select('99-3', [1, 2, 3], [3, 4, 5, 6, 7, 8]);
      cost.count--;
      assert.throws(() => checkGuideRelease({ content }), /题面|示范/);
      cost.count++;
    }
  }
  const fresh = await install('0.6.4');
  const pages = new Map();
  let resized = 0;
  for (const { page, copy, original, lengths } of added) {
    if (!pages.has(page)) pages.set(page, await lines({ p: String(page) }));
    const { activities, followZones } = pages.get(page);
    assert.ok(activities[original] && activities[copy.id] && followZones.includes(copy.id), copy.id);
    assert.deepEqual(activities[copy.id].groups, copy.teacher.activity.groups);
    assert.deepEqual(activities[copy.id].fields, copy.teacher.activity.fields);
    assert.equal(activities[copy.id].starts.length, copy.explanation.follow.entries.length);
    if (activities[copy.id].groups.flat().length !== activities[original].groups.flat().length) resized++;
    if (lengths) {
      assert.notEqual(activities[copy.id].starts.length, activities[original].starts.length);
      assert.equal(activities[copy.id].starts.length, copy.teacher.activity.fields.length);
    }
    for (const field of ['material', 'model', 'operation', 'numbers', 'relay', 'poster', 'fingers',
      'expressions', 'facts', 'equations', 'machines', 'total', 'item', 'parts', 'gaps', 'flowers', 'card', 'examples',
      'picture', 'rows', 'cols', 'long', 'withResult']) {
      if (field in copy.teacher.activity) assert.deepEqual(activities[copy.id][field], copy.teacher.activity[field]);
    }
    if (renamed.has(copy)) {
      const words = a => (a.poster ?? a.material).words;
      assert.notDeepEqual(words(activities[copy.id]), words(activities[original]));
      assert.ok(!('measureUnits' in activities[copy.id]));
    }
    if ([symbols, products, buttons, measure, houses, fruit, clues, fit, segment].some(item => item?.copy === copy))
      assert.notDeepEqual(activities[copy.id].material, activities[original].material);
  }
  console.log('同页新增 ' + added.length + ' 道同构题，' + resized +
    ' 道改格数，' + renamed.size + ' 道换用词或图例，核对新旧材料、格名和跟学入口');
  const current = fresh.activities[zone];
  assert.equal(current.diagram.octaves, 4);
  assert.deepEqual(current.material, { white: 6, black: [1, 3, 4] });
  assert.deepEqual(fresh.activities[keys.id].material, { white: 7, black: [1, 2, 4, 5, 6] });
  assert.equal(fresh.activities[keys.id].diagram.octaves, 7);
  assert.ok(fresh.followZones.includes(zone));
  const [prior, latest] = await Promise.all([lines({ generation: old.generation }), lines()]);
  assert.deepEqual(prior.activities, old.activities);
  assert.deepEqual(latest.activities, fresh.activities);
  assert.equal(prior.revision, old.revision);
  const voice = generation => get('grid-voice', { b, generation, zone, start: '0', cue: '0', tutor });
  assert.equal((await voice(old.generation)).status, 404);
  assert.equal((await voice(fresh.generation)).status, 200);
  assert.equal(fake.requests.at(-1).text, first.speech);

  const pen = [[[100, 80], [220, 80], [100, 260]]];
  const work = illustrationInk(zone, current).work;
  const submissions = cells.map(cell => ({ cell: page + '.' + cell, strokes: pen }));
  for (const id of [work, ...submissions.map(s => s.cell)]) await update({ t: 'cell', id, strokes: pen });
  const body = { submissions, work: pen };
  assert.equal((await grade(edited.revision, { zone }, body)).status, 409);
  const outdated = await grade(fresh.revision, { zone }, body);
  assert.equal(outdated.status, 200);
  assert.equal(outdated.json.medal, false);
  assert.equal(outdated.json.verdict, 'equation');
  text = JSON.stringify({ work: ['6×4=24（个）', '3×4=12（个）'], answers });
  const result = await grade(fresh.revision, { zone }, body);
  assert.equal(result.status, 200);
  assert.equal(result.json.medal, true, JSON.stringify(result.json));
  const all = async () => (await grade(fresh.revision, { all: '1' })).json;
  const grades = await all();
  assert.equal(grades[zone].medal, true);
  assert.equal(grades[keys.id].medal, false);
  await update({ t: 'cell', id: work, strokes: [] });
  await update({ t: 'cell', id: work, strokes: pen });
  assert.deepEqual((await all())[zone].passed, [], '擦掉再写回原算式，不能复活旧凭据');
  async function checkStrokes({ page: p, copy, original }, before, after) {
    const id = b + '#' + p;
    await update({ t: 'act', act: { k: '翻', page: {
      kind: 'book', id, src: b, title: '同页加练', layout: 'math', pages: [p],
      cut: 0, pick: false, notebook: { source, tops: [0] },
    } } });
    const { activities, revision } = pages.get(p);
    const submit = async (zone, marks) => {
      const submissions = activities[zone].groups.flat().map((cell, i) => ({
        cell: p + '.' + cell, strokes: marks[i],
      }));
      for (const item of submissions) await update({ t: 'cell', id: item.cell, strokes: item.strokes });
      const res = await grade(revision, { zone, base: id }, { submissions });
      assert.equal(res.status, 200, JSON.stringify(res.json));
      return res.json.medal;
    };
    assert.equal(await submit(original, before), true);
    assert.equal(await submit(copy.id, before), false);
    assert.equal(await submit(copy.id, after), true);
  }
  function checkConnections(item, before, after, count = 4) {
    const mark = n => encodeMatch(n, count);
    return checkStrokes(item, before.map(mark), after.map(mark));
  }
  if (partition) {
    const grid = partition.copy.teacher.activity.operation;
    const vertical = [[1, 0, 1, 2], [2, 0, 2, 2], [3, 0, 3, 2]], horizontal = [0, 1, 4, 1];
    const cuts = [cutInk([horizontal], grid), cutInk(vertical, grid)];
    await checkStrokes(partition, [...cuts, cutInk([...vertical, horizontal], grid)], [...cuts, cutInk([horizontal, vertical[1]], grid)]);
  }
  if (order) {
    const arrange = cards => [0, 5, 3, 2, 1, 4, 6].map(i => cardInk(i, cards));
    const original = pages.get(order.page).activities[order.original];
    await checkStrokes(order, arrange(original.operation.cards), arrange(order.copy.teacher.activity.operation.cards));
  }
  if (segment) await checkStrokes(segment, [encodeSpan(8, 2)], [encodeSpan(7, 2)]);
  if (fit) await checkConnections(fit, [2, 1, 0], [0, 1, 2], 3);
  if (clues) await checkConnections(clues, [0, 1, 1, 0], [1, 0, 0, 1], 2);
  if (buttons) await checkConnections(buttons,
    [1, 2, 2, 3, 2, 0, 0, 1, 0, 1, 2, 3, 1, 1, 0, 2, 1, 3],
    [1, 3, 3, 2, 3, 0, 0, 1, 0, 1, 3, 2, 1, 1, 0, 3, 1, 2]);
  if (houses) await checkConnections(houses, [0, 1, 1, 2, 2, 3, 3, 3], [0, 2, 2, 1, 1, 3, 3, 3]);
  if (fruit) await checkConnections(fruit, [2, 1], [0, 1]);
  console.log('三代会员讲稿同进程切换通过，核对了题面更新、旧课回看、新题配音、过期交卷、独立批改和撤回');
} finally {
  await fake.close();
  await rm(home, { recursive: true, force: true });
}
