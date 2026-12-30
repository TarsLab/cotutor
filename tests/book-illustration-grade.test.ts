/**
 * 在测试进程的公开索引里另放一页，换掉题号、格名和数值。家用服务应能按新题面
 * 批改、撤回和提问。改用正式讲稿的题面后，错误示范不能单独充当正确答案。
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { changeDiagram } from './_book-illustration-diagrams.ts';
import { activities } from './_book-current.ts';
import type { BookInk, BookPracticePosition, Zone, ZonePage } from '../src/schema/index.ts';

const page = 145;
type Example = [original: string, zone: string, change: object, answers: number[]];
const cases: Example[] = [
  ['74-1.1', '123-1', { facts: [[2, 8], [3, 9], [4, 8], [8, 2], [9, 3], [8, 4]] }, [16, 27, 32, 16, 27, 32]],
  ['74-1.2', '123-2', { weeks: [4, 1], material: { columns: [...'一二三四五'], days: 23, unit: '天' } }, [4, 5, 20, 5, 1, 5]],
  ['74-1.3', '123-3', { factor: 8, leaves: [2, 3, 4, 5, 6], flowers: [24, 16, 48, 32, 40] }, [1, 0, 3, 4, 2]],
  ['74-2', '123-4', { card: [3, 8], method: '新卡片' }, [24]],
  ['76-1.1', '123-5', { facts: Array(12).fill([6, 9]) }, Array(12).fill(54)],
  ['76-1.2', '123-6', { diagram: { octaves: 4 }, material: { white: 6, black: [1, 3, 4] } }, [24, 12]],
  ['76-1.3', '123-7', { diagram: { rows: 3, cols: 6, side: 4 } }, [18, 18, 16]],
  ['76-1.4', '123-8', { pairs: [[4, 2], [5, 4], [7, 6]], material: { first: [0, -1, 1] } }, [2, 3, 4, 7, 6]],
  ['76-1.5', '123-9', { jumps: [[12, 4], [40, -5]] }, [16, 20, 24, 28, 35, 30, 25, 20, 15, 10, 5]],
  ['79-1.1', '123-10', { factor: 6, material: { factors: [9, 3, 2, 4, 1, 6, 7, 8, 5] } }, [54, 18, 12, 24, 6, 36, 42, 48, 30]],
  ['79-1.3', '123-11', { diagram: { groups: 5, berries: 2, slices: 8 } }, []],
  ['79-1.4', '123-12', { equations: ['3×_=24', '_×8=32', '_×7=42', '6×_=54', '5×_=10', '_×8=8'] }, [8, 4, 6, 9, 2, 1]],
];

// 数量改变时操作次数也可能变，按新题的教具重新生成跟学稿。
const quantities: Example[] = [
  ['39-1', '123-13', { total: 12, material: { parts: 3, each: 4,
    apple: [11, 21, 50, 60], bears: [[80, 80, 120, 160], [140, 80, 180, 160], [200, 80, 240, 160]] }, statements: [['每只熊分到', '个。'], ['一共能装', '袋。']] }, [4, 12, 3, 4, 3, 12, 4, 3]],
  ['39-2', '123-14', { berryGroups: 5, dotTotal: 8, material: { each: 3, parts: 4 },
    statements: [['15 里面有', '个 3。'], ['8 里面有 4 个', '。']] },
    [5, 15, 3, 5, 2, 8, 4, 2]],
  ['39-3', '123-15', { total: 8, material: { each: 2, parts: 4 } }, [2, 4, 8, 2, 4, 4, 2, 8, 4, 2]],
  ['79-1.2', '123-16', { counts: [3, 5], material: { sets: [
    { each: 6, unit: '颗', icon: 'dots' }, { each: 4, unit: '颗', icon: 'dots' },
  ] } }, [6, 3, 18, 4, 5, 20]],
];

// 测试板书按入口顺序手填，不能从待测的判题函数生成。
const demos: Record<string, string[][]> = {
  '123-1': ['2×8=16', '8×2=16', '3×9=27', '9×3=27', '4×8=32', '8×4=32'].map(s => [s]),
  '123-2': [['5×4=20（天）', '4周有20天'], ['5×4=20（天）', '4周有20天'], ['5×1=5（天）', '1周有5天']],
  '123-3': ['8×2=16', '8×3=24', '8×4=32', '8×5=40', '8×6=48'].map(s => [s]),
  '123-4': [['5×7=35', '7×5=35']],
  '123-10': [9, 9, 3, 2, 4, 1, 6, 7, 8, 5].map(n => ['6×' + n + '=' + n * 6]),
  '123-11': [['2×5=10（颗）', '有10颗草莓。']],
  '123-12': ['3×8=24', '4×8=32', '6×7=42', '6×9=54', '5×2=10', '1×8=8'].map(s => [s]),
  '123-13': [['4个', '12÷3=4'], ['4个', '12÷3=4'], ['3袋', '12÷4=3']],
  '123-14': [['15里面有5个3', '15÷3=5'], ['8里面有4个2', '8÷4=2']],
  '123-15': [['每盒2支，共4盒', '8÷2=4'], ['每盒2支，共4盒', '8÷2=4'], ['平均分成4份，每份2支', '8÷4=2']],
  '123-16': [['6×3=18'], ['4×5=20']],
};

// 索引与笔迹映射在服务启动时一次性构建。这里只改本进程的数据，不读写家庭目录。
for (const [old, zone, change] of [...cases, ...quantities]) {
  const plan = structuredClone(activities[old]);
  assert.ok(plan.layout === 'illustration');
  plan.groups = plan.groups.map((row, i) => row.map((_, j) => zone + '-' + i + '-' + j));
  plan.paper!.rows.forEach((row, i) => { row.cells = plan.groups[i]; });
  activities[zone] = Object.assign(plan, { page, printed: 117, badge: '16' }, change);
}
const { compileActivity } = await import('../src/memory/textbook-activity-index.ts');
const { pageGuide } = await import('../src/schema/book-page-steps.ts');
const { pageGesture } = await import('../src/ui/stage/book-page-gesture.ts');
const { parseZonePack } = await import('../src/memory/textbook-pack.ts');
const { illustrationInk, illustrationPlan } = await import('../src/schema/book-illustration.ts');
const { pageParts, encodeOral, lessonExtras } = await import('../src/schema/book-squares.ts');
const { squareContext } = await import('../src/runtime/context/book-teaching.ts');
const { slateOf } = await import('../src/runtime/context/board-pack.ts');
const { cardAnswer, correctRow, receiptCells, squareRule, squareInputs } = await import('../src/runtime/journal/book-grade-rules.ts');
const { lessonDrawing } = await import('../src/schema/book-lesson-steps.ts');
const { openFormat, readOpenPaper } = await import('../src/runtime/journal/book-open-grade.ts');
const { transcriptPrompt } = await import('../src/runtime/journal/book-hand-in.ts');
const { GuideActivitySchema } = await import('../src/schema/book-activity-source.ts');
const { addStage, drawingFollow } = await import('./_book-layout.ts');
const { mathLesson } = await import('./_book-math-paper.ts');
const file = new URL('./fixtures/math-2a-follow.zones.json', import.meta.url);
const pack = parseZonePack(readFileSync(file, 'utf8'));
const source = pack.content.pages.flatMap(p => p.zones.flatMap(z => z.children ?? [z]));
const attach = (q: Zone) => addStage({ ...pack.content, pages: [{
  page, printed: 117, name: '117', kind: '正文', base: 'a'.repeat(64), zones: [q],
}] });
const sheet: ZonePage = { page, zones: [] };
for (const [old, zone, , answers] of cases) {
  const { kind, box, teacher, regions, explanation } = structuredClone(source.find(z => z.id === old)!);
  assert.ok(teacher && explanation);
  const { page: _page, starts, kind: _kind, method, diagram, paper: _paper, ...activity } = { diagram: undefined, ...illustrationPlan(zone)! };
  if (diagram) changeDiagram(activity, explanation);
  if (activity.task === 'group' || activity.task === 'jump') {
    let i = -1, turn = 0;
    for (const step of explanation.methods[0].steps) {
      if (step.hit) { i++; turn = 0; }
      if (activity.task === 'group' && step.groups) {
        const [each, to] = activity.pairs[i], d = activity.material.first[i] || 1;
        Object.assign(step.groups, { each, from: to + (turn++ ? d : -d), to });
      }
      if (step.tool?.kind === 'jump') step.tool.start = i < 4 ? 4 : 50;
      if (activity.task === 'jump' && step.jump) step.jump.label = i < 4 ? '+4' : '−5';
    }
  }
  teacher.activity = GuideActivitySchema.parse(activity);
  if (activity.task === 'keys') {
    const paper = ['白键　6 × 4 = 24（个）', '黑键　3 × 4 = 12（个）'];
    for (const step of explanation.methods[0].steps) if (step.paper) step.paper = paper.shift();
  }
  if (activity.task === 'cake') {
    assert.deepEqual(lessonDrawing(zone, 0)?.picture, { kind: 'objects', item: 'cake', groups: 5, berries: 2, slices: 8, material: activity.material });
  }
  if (activity.task === 'cards') {
    teacher.prep![0].method = method;
    explanation.methods[0].id = method;
    teacher.teaching!.parts[0].approaches[0].method = method;
  }
  if (activity.task === 'grid') for (const [i, start] of starts.entries()) {
    const hit = '第' + (i + 1) + '幅';
    for (const m of explanation.methods) if (m.forHit === teacher.teaching!.parts[i].hit) m.forHit = hit;
    teacher.teaching!.parts[i].hit = hit;
    explanation.methods[0].steps[start].hit = hit;
    explanation.follow!.entries[i].hit = hit;
  }
  const ids = activity.groups.flat(), before = activities[old].groups.flat();
  for (const region of regions ?? []) region.id = ids[before.indexOf(region.id)];
  const writes = explanation.methods[0].steps.flatMap(s => s.write ?? []);
  for (const write of writes) {
    const index = before.indexOf(write.at);
    write.at = ids[index];
    write.text = String(answers[index]);
  }
  teacher.paper = activities[zone].paper;
  const q: Zone = { id: zone, label: method, kind, box, teacher, regions, explanation };
  explanation.follow = drawingFollow(zone, teacher.teaching!.parts.map(p => p.hit), demos[zone]);
  if (activity.task === 'keys')
    assert.equal(pageGuide(zone, 0, explanation.follow), undefined, '没有编排时不能只凭题号回放');
  if (activity.task !== 'grid') attach(q);
  if (activity.task === 'keys') {
    const guide = pageGuide(zone, 0, explanation.follow);
    assert.ok(guide?.kind === 'keys' && guide.octaves === 4);
    assert.deepEqual(guide.keyboard, { white: 6, black: [1, 3, 4] });
    const black = pageGesture(guide, guide.frames[2])!;
    assert.equal(black.action.to[0], black.area.right * 4 / 6);
    const swipe = pageGesture(guide, guide.frames[4])!;
    assert.equal(swipe.action.from[0], swipe.area.right / 8);
    assert.equal(swipe.action.to[0], swipe.area.right * 7 / 8);
  }
  assert.deepEqual(compileActivity(page, q, 117), activities[zone], zone);
  sheet.zones.push(q);
  const rule = squareRule(sheet, zone);
  assert.ok(rule, zone);
  if (answers.length) assert.deepEqual([...rule.answers.values()], answers.map(String), zone);
  if (writes.length) {
    const text = writes[0].text;
    writes[0].text = '98';
    assert.equal(squareRule(sheet, zone), undefined, '题面不能接受错误的示范数值 ' + zone);
    writes[0].text = text;
  }
  if (activity.task === 'grid') {
    const entry = explanation.follow.entries[0];
    assert.ok(entry.kind === 'grid');
    assert.equal(entry.cues.length, 13);
    entry.cues.push('多余的一句');
    assert.throws(() => compileActivity(page, q, 117), /跟学分句数/);
    entry.cues.pop();
    const broken = structuredClone(q);
    const script = broken.explanation!, id = script.methods[0].steps[starts[2]].grid!.id;
    script.grids![id].cut!.to[1]++;
    assert.throws(() => compileActivity(page, broken, 117), /原图教具/);
    assert.equal(squareRule({ page, zones: [broken] }, zone), undefined);
  }
  if (activity.task === 'links') {
    // 仍是一对一的合法连线，但把两朵花的积调换，原来的示范失效。
    const flowers = activity.flowers;
    [flowers[0], flowers[1]] = [flowers[1], flowers[0]];
    teacher.activity = GuideActivitySchema.parse(activity);
    assert.equal(squareRule(sheet, zone), undefined);
    [flowers[0], flowers[1]] = [flowers[1], flowers[0]];
    teacher.activity = GuideActivitySchema.parse(activity);
  }
  if (activity.task === 'cake') {
    assert.equal(openFormat(zone), 'product');
    assert.equal(squareInputs(rule), false);
    assert.equal(squareInputs(rule, undefined, '一共有几颗草莓？'), true);
    const ask = async (question: string, unit: string, expression: string, written: string) => {
      let stem = '';
      const cell = page + '.' + ids[0];
      const [result] = await readOpenPaper(zone, [{ index: 0, question, cells: [cell] }], '模拟', async request => {
        stem = JSON.parse(request.prompt.split('\n').at(-1)!)[0].stem;
        const rows = [{ index: 0, question, unit, expression, written, verdict: 'correct' }];
        return { ok: true, text: JSON.stringify({ rows }), ms: 1 };
      }, { image: { data: Buffer.from('答卷'), mime: 'image/jpeg' }, fields: [{ cell, box: [0, 0, 900, 900] }] });
      assert.match(stem, /五个蛋糕.*八小块.*两小块.*六小块/);
      return result.verdict;
    };
    assert.equal(await ask('一共有多少颗草莓？', '颗', '5×2', '2×5=10'), 'correct');
    assert.equal(await ask('三个蛋糕共切成几块？', '块', '3×8', '8×3=24'), 'correct');
    assert.equal(await ask('没放草莓的有几块？', '块', '5×6', '（8−2）×5=30'), 'correct');
    assert.notEqual(await ask('没放草莓的有几块？', '块', '5×2', '2×5=10'), 'correct');
    assert.notEqual(await ask('一共有多少颗草莓？', '颗', '7×3', '3×7=21'), 'correct');
    assert.notEqual(await ask('三个蛋糕共切成几块？', '块', '5×8', '8×5=40'), 'correct');
    const broken = structuredClone(q);
    broken.explanation!.targets!['新图第一盘'].pop();
    assert.equal(squareRule({ page, zones: [broken] }, zone), undefined);
    broken.explanation!.targets!['新图第一盘'] = [];
    assert.throws(() => compileActivity(page, broken, 117), /原图教具/);
  }
}
for (const [, zone, , answers] of quantities) {
  const plan = illustrationPlan(zone)!;
  const lines = plan.groups.flat().map((at, i) => ({ at, text: String(answers[i]) }));
  const [q] = mathLesson(zone, plan, lines).zones;
  q.teacher!.activity = GuideActivitySchema.parse(q.teacher!.activity);
  q.explanation!.follow = drawingFollow(zone, q.teacher!.teaching!.parts.map(p => p.hit), demos[zone]);
  attach(q);
  assert.deepEqual(compileActivity(page, q, 117), plan);
  const start = q.explanation!.follow.entries[0];
  assert.ok(start.kind === 'lesson');
  const end = start.frames.at(-1)!, good = end.demo;
  end.demo = ['其他题的示范', '9÷3=3'];
  assert.throws(() => compileActivity(page, q, 117), /原图教具/);
  end.demo = good;
  sheet.zones.push(q);
  const rule = squareRule(sheet, zone);
  assert.ok(rule, zone);
  assert.deepEqual([...rule.answers.values()], answers.map(String));
  // 牙刷换成每盒一支在独立作答时成立，但不符合这次每盒两支的演示。
  const wrong = plan.task === 'brushes' ? [1, 8, 8, 1, 8] : [99];
  wrong.forEach((value, i) => { lines[i].text = String(value); });
  assert.equal(squareRule(sheet, zone), undefined, zone);
  wrong.forEach((_, i) => { lines[i].text = String(answers[i]); });
}
assert.ok(correctRow('123-15', ['1', '8', '8', '1', '8'], ['2', '4', '8', '2', '4']));
assert.equal(correctRow('123-15', ['2', '5', '10', '2', '5'], ['2', '4', '8', '2', '4']), false);
assert.ok(correctRow('123-16', ['3', '6', '18'], ['6', '3', '18']));
assert.ok(correctRow('123-2', ['5', '4', '20'], ['4', '5', '20']));
assert.equal(correctRow('123-2', ['5', '5', '20'], ['4', '5', '20']), false);
for (const answer of ['三八二十四', '八三，24', '八乘以三等于二十四', '３ × ８ ＝ ２４', '答案是24'])
  assert.equal(cardAnswer(answer, [3, 8]), '24');
for (const answer of ['四七二十八', '五七三十五', '五七二十四', '24或28', '2.4'])
  assert.equal(cardAnswer(answer, [3, 8]), '');
assert.equal(cardAnswer('二三得六', [3, 2]), '6');
assert.equal(cardAnswer('二五一十', [2, 5]), '10');

const keys = illustrationInk('123-6'), cake = illustrationInk('123-11');
const cells = (zone: string) => pageParts(zone)[0].cells;
assert.deepEqual(receiptCells(page, keys.work), cells('123-6'));
assert.deepEqual(receiptCells(page, cake.question), cells('123-11'));
const marks = ['123-6', '123-7'].map(zone => lessonExtras(zone, 0)[2]);
for (const key of marks) assert.deepEqual(receiptCells(page, key), [key]);
const special = [...marks, keys.work, cake.question, ...cells('123-11'), ...cells('123-3'), ...cells('123-4')];
const { did } = slateOf({ page: { id: '书', show: '数学' }, others: [], now: 0,
  lesson: { ops: [], covers: { 遮: [], 盖: [] }, revealed: [] },
  events: special.map(id => ({ at: '', k: 'cell', base: '书', id, blank: true })),
});
assert.match(did.join(''), /琴键图.*琴键题.*方格图.*荷叶.*自己的问题.*列式.*数学游戏/);
assert.doesNotMatch(did.join(''), /填了|在原图上圈画/);
const ink: BookInk['cells'] = { [cake.question]: encodeOral('一共几颗草莓？'), [cells('123-3')[0]]: [[[0, 1]]] };
function context(zone: string, i = 0, progress: Omit<NonNullable<BookPracticePosition['square']>, 'cell'> = { phase: 'write' }, active = 0) {
  const { cells, key } = pageParts(zone)[i];
  const result = squareContext({ base: '课本', key, revision: 'a'.repeat(16), square: { cell: cells[active], ...progress } }, [sheet], ink);
  assert.ok(result, zone);
  return result.where;
}
assert.match(context('123-3'), /8×2连到16/);
assert.match(context('123-4'), /三和八的卡片/);
assert.match(context('123-6', 0, { phase: 'multiply', step: 3 }), /已数过四组/);
assert.match(context('123-7', 0, { phase: 'count', row: 3 }), /第3排，共18格/);
assert.match(context('123-7', 1, { phase: 'slide' }), /中间一排/);
assert.match(context('123-7', 2, { phase: 'move', reviewStart: 2 }), /课本第117页第16题.*回看「第2幅」/);
assert.match(context('123-9', 4, { phase: 'jump', step: 0 }), /从40出发，每次减5/);
assert.match(context('123-11'), /一共几颗草莓/);
ink[lessonExtras('123-13', 0)[2]] = [[[1, 0], [3, 1]]];
ink[lessonExtras('123-14', 1)[2]] = [[[1, 1], [2, 1], [5, 0]]];
assert.match(context('123-13'), /每只熊分到（ ）个.*各有1、1、0个，未分10个/);
assert.match(context('123-13', 2), /一共能装（ ）袋/);
assert.match(context('123-16'), /正在看3组圆点，每组6颗/);
assert.match(context('123-14'), /15 里面有（ ）个 3/);
assert.match(context('123-14', 1), /8 里面有 4 个（ ）.*各有1、2、0、0个，未分5个/);
assert.match(context('123-15', 0, undefined, 1), /答句第2空/);
assert.match(context('123-15', 0, undefined, 2), /除法算式/);
assert.match(context('123-16', 1), /5组圆点，每组4颗/);
const petals = pageParts('123-10').slice(1).map(p => p.cells[0]);
const prompt = transcriptPrompt('123-10', petals.map(cell => ({ cell, box: [0, 0, 10, 10] })), petals.slice(-1));
assert.match(prompt, /顺时针第9片花瓣外框/);

const newGrid = sheet.zones.find(q => q.id === '123-7')!;
const blank = structuredClone(newGrid);
delete blank.teacher!.activity;
delete blank.teacher!.feedback;
assert.equal(squareRule({ page, zones: [blank] }, blank.id), undefined);
const part = pageParts(newGrid.id)[0];
delete newGrid.explanation!.follow;
assert.equal(squareContext({ base: '课本', key: part.key, revision: 'a'.repeat(16),
  square: { cell: part.cells[0], phase: 'multiply' } }, [sheet]), undefined);
