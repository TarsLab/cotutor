/**
 * 数学课本按页验收填空、整行、连线和口述答卷。临时原页写合成笔迹，认字、读问题都由替身响应。
 * 74、79、81、82 页读取仓内样包。39 页构造三组原书格、触点与示范，不依赖家庭教材。
 */
import { activities, guides, lessonFrames, sources } from './_book-current.ts';
import assert from 'node:assert/strict';
import { testSheet } from './_book-answer-sheet.ts';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { lessonInit, lessonPage, lessonStep } from '../src/board/lesson.ts';
import { withBookActivities } from '../src/memory/textbook-activities.ts';
import { parseZonePack } from '../src/memory/textbook-pack.ts';
import { readBookInk, syncBookInk } from '../src/runtime/journal/book-ink.ts';
import { gradeSquares, rememberSquareHelp, sameSquareGroup, squareHistory, squareInputs, squareRule, type SquareSubmission } from '../src/runtime/journal/book-grid-grade.ts';
import { blankSizes, cardAnswer } from '../src/runtime/journal/book-grade-rules.ts';
import { squareContext } from '../src/runtime/context/book-teaching.ts';
import { lessonExtras, pageParts, decodeOral, encodeOral, pageGroups, pageNumber, pageZones, SQUARES_SOURCE } from '../src/schema/book-squares.ts';
import { BookPracticePositionSchema, SquareGradeSchema, type PackedZone, type Zone, type ZonePage } from '../src/schema/index.ts';
import type { Look } from '../src/scenes/look.ts';
import { check, done } from './_check.ts';

const CAKE_QUESTION = '84.题-79--1-点-3-问题';

const file = new URL('./fixtures/math-2a-follow.zones.json', import.meta.url);
const pack = parseZonePack(await readFile(file, 'utf8'));
const unpack = ({ label: _label, say: _say, children, ...z }: PackedZone): Zone =>
  ({ ...z, label: z.id, children: children?.map(unpack) });
function divide(id: string, digits: number[]): Zone {
  const { method, starts, fields } = activities[id], follow = guides[id];
  const parts = follow.entries.map(({ hit }) => ({
    hit, focus: '平均分', facts: ['分组'], needs: '数数', difficulty: '数清', misconception: '重数', evidence: '说出理由',
    approaches: [{ name: '圈一圈', when: '装盒', check: '数一数', hint: '看一组', stop: '平均分完' }],
  }));
  const cells = pageGroups(id).flat();
  const write = cells.map((at, i) => ({ at, text: String(digits[i]) }));
  return {
    id, kind: 'problem', label: id, box: [0, 0, 800, 200],
    regions: cells.map(id => ({ id, kind: 'write', label: id, box: [0, 0, 100, 100], cell: 'blank' })),
    teacher: { activity: sources[id], paper: activities[id].paper, teaching: { intent: '平均分', parts },
      prep: [{ method, goal: '除法', when: '装盒', needs: '分组', hint: '圈一圈', stop: '平均分完' }] },
    explanation: { follow, methods: [{ id: method, name: method, steps: Array.from({ length: starts.at(-1)! + 1 },
      (_, i) => {
        const part = starts.indexOf(i);
        if (part < 0) return { say: '想一想' };
        const row = fields[part];
        const first = fields.findIndex(group => group[0] === row[0]) === part;
        return { say: '平均分', hit: parts[part].hit, write: first ? row.map(index => write[index]) : undefined };
      }) }] },
  };
}
const sheets: ZonePage[] = [
  { page: 44, zones: [divide('39-1', [3, 6, 2, 3, 3, 6, 2, 3]), divide('39-2', [6, 24, 4, 6, 3, 9, 3, 3]),
    divide('39-3', [2, 5, 10, 2, 5, 5, 2, 10, 5, 2])] },
  ...pack.content.pages.filter(p => [79, 84, 86, 87].includes(p.page)).map(p => ({ page: p.page, zones: p.zones.map(unpack) })),
];
const rules = sheets.flatMap(sheet => pageZones(sheet.page).map(zone => {
  const rule = squareRule(sheet, zone);
  assert.ok(rule, zone);
  assert.equal(squareRule({ ...sheet, page: sheet.page - 5 }, zone), undefined);
  return rule;
}));
assert.equal(rules.length, 19);
const otherEdition = structuredClone(sheets.find(s => s.page === 86)!);
const example = otherEdition.zones.find(z => z.id === '81-2')!;
const line = example.explanation!.methods[0].steps.flatMap(s => s.write ?? []).find(w => w.at === '81-格18')!;
line.text = '56';
assert.equal(squareRule(otherEdition, example.id), undefined);
check('口诀横线在另一版改成只写积时，回到普通讲解', true);
const ruleFor = (zone: string) => rules.find(r => r.zone === zone)!;
assert.deepEqual(Object.fromEntries(rules.map(rule => [rule.zone, blankSizes(rule)])), {
  '39-1': ['square', 'square'], '39-2': ['wide', 'square'], '39-3': ['wide', 'wide'],
  '74-1.1': ['wide'], '74-1.2': ['wide', 'wide'], '74-1.3': [], '74-2': ['wide'],
  '81-2': ['square'], '81-3.1': ['square'], '81-3.2': ['wide'], '81-3.3': ['square'],
  '82-1': ['square'], '82-2.1': ['wide'], '82-2.2': ['square'], '82-3': ['long'],
  '79-1.1': ['wide'], '79-1.2': ['wide', 'wide'], '79-1.3': [], '79-1.4': ['square'],
});
check('从同组最长写法确定书写格，只提供组的尺寸。连线和自由列式不用放大格', true);
const ink = {
  [lessonExtras('39-1', 0)[2]]: [[[0, 1], [1, 0], [2, 0]] as [number, number][]],
  '79.74-荷叶0': [[[0, 1]] as [number, number][]],
  [CAKE_QUESTION]: encodeOral('七个蛋糕有多少小块？'),
};
for (const rule of rules) for (const part of pageParts(rule.zone)) {
  const at = (phase: string, step?: number, cell = part.cells[0]) => squareContext(BookPracticePositionSchema.parse({
    base: '数学', revision: 'a'.repeat(16), key: part.key, square: { cell, phase, step },
  }), sheets, ink);
  for (const frame of lessonFrames(part.zone, part.start)) {
    const context = at(frame.phase, frame.step)!;
    assert.ok(context.where.includes(frame.summary));
    assert.match(context.teacher.join(''), /教学重点.*只提示一步/);
    assert.doesNotMatch(context.where, /从左到右各有|七个蛋糕有多少小块|已连的线有/);
  }
  for (const cell of part.cells) {
    const placed = at('write', undefined, cell)!.where;
    assert.match(placed, /无提示作答/);
    if (part.zone === '81-2') assert.match(placed, /第81页例4/);
    if (part.zone === '82-1') assert.match(placed, /第82页例5/);
    if (part.zone === '82-3') {
      assert.match(placed, /数学游戏「四七二十八」/);
      assert.doesNotMatch(placed, /七九|三九/);
    }
    if (part.zone === '39-1' && part.start !== 4) assert.match(placed, /从左到右各有2、1个，未分3个/);
    if (part.zone === '74-1.3') assert.match(placed, /7×6连到42/);
    if (part.zone === '79-1.3') assert.match(placed, /七个蛋糕有多少小块/);
  }
  assert.equal(at('write', 0), undefined);
  assert.equal(at('fill', 0), undefined);
  assert.equal(at('write', undefined, '81.76-格0'), undefined);
}
check('同版备课按手势和小问核对，跟学与独立分物、连线、提问不混用', true);

const root = await mkdtemp(join(tmpdir(), 'cotutor-book-lesson-grade-'));
const pen: SquareSubmission['strokes'] = [[[130, 44], [210, 60], [110, 200], [295, 220]]];
const other: SquareSubmission['strokes'] = [[[170, 51], [170, 225]]];
const calls: Parameters<Look>[0][] = [];
let read: Look = async () => { throw new Error('离线'); };
const look: Look = async o => { calls.push(o); return read(o); };
const answer = (text: string) => { read = async () => ({ ok: true, text, ms: 1 }); };
function question(zone: string) {
  const rule = ruleFor(zone), n = pageNumber(zone);
  let lesson = lessonStep(lessonInit(), { t: 'act', act: { k: '翻', page: {
    kind: 'book', id: '数学.pdf#' + n, src: '数学.pdf', title: zone, layout: 'math', pages: [n - 1, n], cut: 0, pick: false,
    notebook: { source: SQUARES_SOURCE, tops: [0, 1300] },
  } } });
  const page = lessonPage(lesson);
  assert.ok(page?.kind === 'book');
  const rows = pageGroups(zone).map(g => g.map(id => ({ cell: n + '.' + id, strokes: pen })));
  return {
    rule, rows,
    save: async (...items: SquareSubmission[]) => {
      for (const { cell, strokes } of items) {
        lesson = await syncBookInk(root, lesson, lessonStep(lesson, { t: 'cell', id: cell, strokes }));
      }
    },
    grade: (items?: SquareSubmission[], oral?: string) => gradeSquares(root, page, 'simulated', look, items, rule, undefined, oral, items && testSheet(rule, items)),
    ink: () => readBookInk(root, page),
  };
}

async function run() {
  for (const zone of ['81-2', '82-1']) {
    const q = question(zone), [group] = q.rows;
    await q.save(...group);
    answer(zone === '81-2' ? '五十六\n七\n8\n8' : '9\n六九五十六');
    const first = await q.grade(group);
    assert.equal(first.verdict, 'retry');
    assert.equal(first.passed.length, group.length - 1);
    assert.equal(first.medal, false);
    const fact = group[zone === '81-2' ? 0 : 1];
    for (const wrong of ['五十六', '七八五六', '56', '七八五十六或六九五十四', '?']) {
      answer(wrong);
      assert.equal((await q.grade([fact])).medal, false);
    }
    answer(zone === '81-2' ? '七八五十六' : '6 9 54');
    assert.equal((await q.grade([fact])).medal, true);
    assert.doesNotMatch(calls.at(-1)!.prompt, /七八五十六|六九五十四|7856|6954/);
    await q.save({ ...fact, strokes: other });
    assert.equal((await q.grade()).passed.length, group.length - 1);
  }
  check('整句口诀可写汉字或数字，不能只写积。改一处保留其他空的凭据', true);

  const game = question('82-3'), [equations] = game.rows;
  assert.equal(sameSquareGroup(game.rule, equations.slice(0, 3)), false);
  assert.equal(squareInputs(game.rule, undefined, '四七二十八'), false);
  await game.save(...equations);
  for (const wrong of ['4×7=28\n4×7=28\n28÷4=7\n28÷7=4', '7×9=63\n9×7=63\n63÷9=7\n63÷7=9', '28\n28\n7\n4', '4×7=28\n7×4=28\n28÷4=7\n28÷7=5']) {
    answer(wrong);
    assert.equal((await game.grade(equations)).medal, false);
  }
  answer('28÷7=4\n4 × 7 = 28\n28÷4=7\n7×4=28');
  assert.equal((await game.grade(equations)).medal, true);
  assert.doesNotMatch(calls.at(-1)!.prompt, /28|四七/);
  await game.save({ ...equations[1], strokes: other });
  assert.deepEqual((await game.grade()).passed, []);
  check('独立游戏另抽卡，四道算式可换序但不能重复，改写撤回整张卡的凭据', true);

  for (const zone of ['81-3.1', '81-3.2', '81-3.3', '82-2.1', '82-2.2']) {
    const q = question(zone), [group] = q.rows;
    await q.save(...group);
    answer(group.map(item => q.rule.answers.get(item.cell)).join('\n'));
    assert.equal((await q.grade(group)).medal, true);
    assert.equal((await question(zone).grade()).medal, true);
  }
  check('圆片、算式组、补乘数和箭头求商按原题批改，重进保存勋章', true);

  for (const zone of ['74-1.1', '79-1.1', '79-1.4']) {
    const q = question(zone);
    assert.equal(q.rows.length, 1);
    assert.equal(q.rows[0].length, zone === '79-1.1' ? 9 : 6);
    assert.ok(SquareGradeSchema.safeParse({ submissions: q.rows[0] }).success);
    for (const [i, row] of q.rows.entries()) {
      await q.save(...row);
      answer(row.map(r => q.rule.answers.get(r.cell)).join('\n'));
      assert.equal((await q.grade(row)).medal, i === q.rows.length - 1);
    }
    assert.deepEqual(await question(zone).grade(), { passed: [...q.rule.answers.keys()], medal: true });
  }
  check('口诀、花瓣和缺乘数逐格通过，跨课从正确的 PDF 原页恢复勋章', true);

  for (const zone of ['39-1', '39-2', '74-1.2', '79-1.2']) {
    const q = question(zone);
    const independent = zone.startsWith('39');
    assert.equal(sameSquareGroup(q.rule, q.rows[0].slice(1)), false);
    assert.equal(sameSquareGroup(q.rule, [q.rows[1][0], ...q.rows[0].slice(1)]), false);
    assert.equal(squareInputs(q.rule, undefined, '28'), false);
    const before = calls.length;
    for (const [i, row] of q.rows.entries()) {
      await q.save(...row);
      const expected = row.map(r => q.rule.answers.get(r.cell)!);
      const wrong = expected.slice();
      if (zone.startsWith('39')) [wrong[2], wrong[3]] = [wrong[3], wrong[2]];
      else [wrong[0], wrong[1]] = ['1', wrong[2]];
      if (wrong.join() === expected.join()) wrong[0] = '4';
      answer(wrong.join('\n'));
      assert.equal((await q.grade(row)).verdict, 'retry');
      const kept = independent ? row.filter((_, j) => expected[j] === wrong[j]) : [];
      assert.deepEqual((await q.grade()).passed, [...q.rows.slice(0, i).flat(), ...kept].map(r => r.cell));
      if (!independent) [expected[0], expected[1]] = [expected[1], expected[0]];
      answer(expected.filter((_, j) => !kept.includes(row[j])).join('\n'));
      assert.equal((await q.grade(row.slice().reverse())).verdict, 'pending', '答卷位置与原笔顺序须一致');
      assert.equal((await q.grade(row)).medal, i === 1);
    }
    assert.equal(calls.length, before + 4);
    await q.save({ ...q.rows[0][1], strokes: other });
    await q.save(q.rows[0][1]);
    const kept = independent ? q.rows.flat().filter(item => item !== q.rows[0][1]) : q.rows[1];
    assert.deepEqual(await q.grade(), { passed: kept.map(r => r.cell), medal: false });
  }
  check('平均分按空订正。可交换乘数的算式与括号整行核对，任意改笔整行撤回', true);

  const boxes = question('39-3');
  const [top, bottom] = boxes.rows;
  top[0].strokes = other;
  await boxes.save(...top, ...bottom);
  for (const [s, verdict] of [['5 2 10 2 5', 'retry'], ['2 4 8 2 4', 'retry'], ['2 5 10 2 ?', 'unclear'],
    ['1 10 10 1 10', 'correct']] as const) {
    answer(s.split(' ').join('\n'));
    assert.equal((await boxes.grade(top)).verdict, verdict);
  }
  answer('2\n5\n10\n2\n5');
  assert.equal((await boxes.grade(bottom)).medal, true);
  await boxes.save({ ...bottom[1], strokes: other });
  assert.deepEqual((await boxes.grade()).passed, top.map(r => r.cell));
  check('牙刷两问各自选分法，直笔 1 和十支一盒可判，除法与所填条件不一致不能过', true);

  const links = question('74-1.3'), start = calls.length;
  const lines = links.rows[0].map(({ cell }, i): SquareSubmission => ({
    cell, strokes: [[[i, [1, 0, 3, 4, 2][i]], [i, i]]],
  }));
  const bad = { cell: lines[0].cell, strokes: lines[1].strokes };
  await links.save(bad, ...lines.slice(1));
  assert.deepEqual((await links.grade([bad, ...lines.slice(1)])).passed, lines.slice(1).map(r => r.cell));
  await rememberSquareHelp(root, bad.cell, 'guided', links.rule);
  await links.save(lines[0]);
  assert.equal((await links.grade([lines[0]])).medal, true);
  assert.deepEqual(await squareHistory(root, bad.cell, sheets), { accepted: 'guided', help: 'guided' });
  await links.save({ cell: lines[1].cell, strokes: [[[1, 1]]] });
  assert.equal((await links.grade()).passed.length, 4);
  assert.equal(calls.length, start);
  check('荷叶按真实示范端点核对，不能挪用别片叶子的线，修正一笔只重验一条线', true);

  const cards = question('74-2'), card = cards.rows[0][0];
  for (const text of ['四七二十八。', '七乘以四等于二十八', '4 × 7 = 28', '２８', '二十八']) assert.equal(cardAnswer(text, [4, 7]), '28');
  for (const text of ['五七三十五', '五七二十八', '答案是35或28', '2.8']) assert.notEqual(cardAnswer(text, [4, 7]), '28');
  const say = (text: string) => [{ cell: card.cell, strokes: encodeOral(text) }];
  assert.equal(decodeOral(encodeOral('四七二十八。')), '四七二十八。');
  assert.equal(decodeOral(pen), '');
  for (const length of [90, 91, 119, 120, 180]) {
    const oral = '字'.repeat(length);
    assert.ok(SquareGradeSchema.safeParse({ submissions: say(oral), oral }).success);
    assert.equal(decodeOral(encodeOral(oral)), oral);
  }
  for (const text of ['', '  ', '字'.repeat(181)]) assert.equal(SquareGradeSchema.safeParse({ submissions: [card], oral: text }).success, false);
  assert.ok(SquareGradeSchema.safeParse({ submissions: say('28'), oral: '28' }).success);
  await cards.save(...say('35'));
  assert.equal((await cards.grade(say('35'), '28')).verdict, 'pending');
  assert.equal((await cards.grade(say('35'), '35')).verdict, 'retry');
  await cards.save(...say('四七二十八'));
  assert.equal((await cards.grade(say('四七二十八'), '四七二十八')).medal, true);
  assert.equal(calls.length, start);
  await cards.save(card);
  assert.equal((await cards.grade()).medal, false);
  answer('28');
  assert.equal((await cards.grade([card])).medal, true);
  assert.equal(calls.length, start + 1);
  check('翻卡核对下一轮口令与已保存的作答，听写在本地判断，手写时才送认字', true);

  const cake = question('79-1.3'), sheet = cake.rows[0], beforeCake = calls.length;
  const ask = (text: string) => cake.save({ cell: CAKE_QUESTION, strokes: encodeOral(text) });
  const question1 = '这些蛋糕上一共有多少颗草莓？', question2 = '七个蛋糕共切成多少小块？';
  await cake.save(...sheet);
  assert.equal(squareInputs(cake.rule), false);
  assert.equal((await cake.grade(sheet, question1)).verdict, 'pending');
  await ask(question1);
  assert.equal((await cake.grade(sheet, question2)).verdict, 'pending');
  assert.equal(calls.length, beforeCake);
  const result = (written: string, question = question1, verdict = 'correct') => JSON.stringify({ rows: [{
    index: 0, question, written, expression: question === question1 ? '7×3' : '7×6', unit: question === question1 ? '颗' : '小块', verdict,
  }] });
  for (const [s, verdict] of [['21', 'unavailable'], [result('3×7=21', question1, 'retry'), 'retry'], [result('21'), 'equation'],
    [result('1×21=21'), 'equation'], [result('3×7=20'), 'calculation'], [result('7×3=21（块）'), 'unit']] as const) {
    answer(s);
    assert.equal((await cake.grade(sheet, question1)).verdict, verdict);
  }
  assert.ok(calls.at(-1)!.prompt.includes(question1));
  assert.doesNotMatch(calls.at(-1)!.prompt, /21|42|数学\.pdf|二十一/);
  let begin!: () => void, release!: () => void;
  const started = new Promise<void>(resolve => { begin = resolve; });
  const hold = new Promise<void>(resolve => { release = resolve; });
  read = async () => { begin(); await hold; return { ok: true, text: result('7×3=21（颗）'), ms: 1 }; };
  const pending = cake.grade(sheet, question1);
  await started;
  await ask(question2);
  release();
  assert.equal((await pending).verdict, 'pending');
  answer(result('6×7=42（小块）', question2));
  const count = calls.length;
  for (const result of await Promise.all([cake.grade(sheet, question2), cake.grade(sheet, question2)])) assert.equal(result.medal, true);
  assert.equal(calls.length, count + 1);
  const restored = await question('79-1.3').grade();
  assert.equal(restored.medal, true);
  assert.deepEqual(restored.openAnswers?.[sheet[0].cell], { unit: '小块', value: '42' });
  assert.equal('openAnswers' in await cake.ink(), false);
  await ask(question1);
  assert.equal((await cake.grade()).medal, false);
  assert.equal((await cake.grade()).openAnswers, undefined);
  answer(result('7×3=21'));
  assert.equal((await cake.grade(sheet, question1)).medal, true);
  assert.equal(decodeOral((await cake.ink()).cells[CAKE_QUESTION]), question1);
  await cake.save({ ...sheet[0], strokes: [] });
  assert.equal((await cake.grade()).medal, false);
  check('蛋糕要有自己的问题和手写乘法。接受数草莓、数小块，问题或原笔一改就撤回，认图中改口不误发', true);
}
try {
  await withBookActivities(activities, run);
} finally {
  await rm(root, { recursive: true, force: true });
}
done();
