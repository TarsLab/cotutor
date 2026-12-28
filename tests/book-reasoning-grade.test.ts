/**
 * 二上第 78、80、83 页的手势、问题、整行算式与答数。使用正式讲稿的题意和模拟认字回包，
 * 检查正确解法不会受书上示范限制，换组、漏写、计算错或偷偷改了单位也不能得到勋章。
 */
import './_book-current.ts';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createCanvas } from '@napi-rs/canvas';
import { lessonInit, lessonPage, lessonStep } from '../src/board/lesson.ts';
import { parseZonePack } from '../src/memory/textbook-pack.ts';
import { squareContext } from '../src/runtime/context/book-teaching.ts';
import { gradeComment, gradingRows, receiptCells, squareRule } from '../src/runtime/journal/book-grade-rules.ts';
import { gradeSquares } from '../src/runtime/journal/book-grid-grade.ts';
import { answerSheet } from '../src/runtime/journal/book-hand-in.ts';
import { updateSheet } from '../src/runtime/journal/book-ink.ts';
import { checkReasoning } from '../src/runtime/journal/book-reasoning-grade.ts';
import { answerKind, bookActivities, reasoningPlan } from '../src/schema/book-activity.ts';
import { activityProblems } from '../src/schema/book-activity-source.ts';
import type { ReasoningTask } from '../src/schema/book-reasoning.ts';
import { decodeOral, encodeOral, pageParts, questionUnit, SQUARES_SOURCE } from '../src/schema/book-squares.ts';
import { SquareGradeSchema, type HandInPaper, type PackedZone, type SquareSubmission, type Zone } from '../src/schema/index.ts';

function row(task: ReasoningTask, values: string[], group = 0) {
  const plan = Object.values(bookActivities()).find(p => p.layout === 'reasoning' && p.task === task);
  assert.ok(plan?.layout === 'reasoning');
  return checkReasoning(plan, group, values.map((_, i) => String(i)), values);
}
for (const s of ['9×10', '10×9', '9×9+9', '9×9+9=81+9', '45+45', '9×5×2', '9×(5+5)', '9×4+9×6', Array(10).fill(9).join('+')])
  assert.equal(row('price', [s + '=90（元）', '90']).verdict, 'correct', s);
for (const s of ['90', '90=90', '1×90=90', '72+18=90=80', '44+46=90', '90=9×10', '9×9=81+9=90', '2÷0=90'])
  assert.notEqual(row('price', [s, '90']).verdict, 'correct', s);
assert.equal(row('price', ['9×10=90个', '90']).verdict, 'unit');
assert.equal(row('compare', ['7×9=63棵', '9×7+7=70（棵）', '63', '70']).verdict, 'correct');
assert.deepEqual(row('compare', ['9×7=64', '64+7=71', '64', '71']).corrections, ['0', '1', '2', '3']);
assert.deepEqual(row('transfer', ['4x3=12', '10÷2=5', '12', '6']), { verdict: 'equation', corrections: ['1'] });
assert.deepEqual(row('transfer', ['4+4+4=12', '12÷2=6人', '12', '6']), { verdict: 'unit', corrections: ['1'] });
assert.deepEqual(row('transfer', ['3×4=12', '12÷2=6辆', '12', '5']), { verdict: 'answer', corrections: ['3'] });
for (const s of ['2×3', '3×2', '4÷2×3', '12÷2', '2+2+2', '3×(4÷2)', '(3×4)÷2'])
  assert.equal(row('transfer', ['3×4=12', s + '=6辆', '12', '6']).verdict, 'correct', s);
assert.equal(row('intervals', ['10', '5', '50', '米']).verdict, 'retry');
assert.deepEqual(row('intervals', ['9', '5', '45', '棵']).corrections, ['3']);
assert.equal(row('patterns', ['3×3=9', '1+3+5=9'], 1).verdict, 'correct');
assert.equal(row('patterns', ['3×3=9', '3+3+3=9'], 1).verdict, 'correct');
assert.equal(row('patterns', ['3×3=9', '4+5=9'], 1).verdict, 'correct');
assert.deepEqual(row('patterns', ['2×8=16', '4×4=16'], 2).corrections, ['0', '1']);
assert.equal(row('patterns', ['3×3=9', '4+6=9'], 1).verdict, 'calculation');
// 开放题不再通过逐字匹配问句判分。输入时只预印有明确所指的量词。
assert.notEqual(row('pose', ['前三行共贴多少张', '27']).verdict, 'correct');
assert.equal(questionUnit('如果每行贴 6 张，可以贴几行？'), '行');
assert.equal(questionUnit('平均每行有多少张作品'), '张');
assert.equal(questionUnit('先贴 6 行，还剩多少'), undefined);
assert.equal(questionUnit('一共几张，能贴几行'), undefined);

const file = new URL('../grades/grade-2/textbooks/人教数学二上-7至9的表内乘除法-73至83页.zones.json', import.meta.url);
const pack = parseZonePack(await readFile(file, 'utf8'));
const unpack = ({ label: _label, say: _say, children, ...z }: PackedZone): Zone =>
  ({ ...z, label: z.id, children: children?.map(unpack) });
const answers: Record<string, string[]> = {
  '78-1.1': ['四十五', '63'],
  '78-1.2': ['18', '81', '27', '72', '36', '63', '45', '54'],
  '78-2': ['54'],
  '80-1.1': ['9', '5', '45', '米'],
  '80-1.2': ['6', '每行一样多，前两行共贴多少张', '12'],
  '80-1.3': ['7x9=63', '7+63=70', '63', '70'],
  '80-1.4': ['9×5×2=90元', '90'],
  '80-1.5': Array.from({ length: 7 }, (_, i) => {
    const n = i + 2;
    return [n + '×' + n + '=' + n * n, (n - 1) ** 2 + '+' + (2 * n - 1) + '=' + n * n];
  }).flat(),
  '83-1': ['3×4=12（人）', '2×3=6（辆）', '12', '6'],
};
const shape = createCanvas(800, 900);
const image = 'data:image/jpeg;base64,' + shape.toBuffer('image/jpeg', 80).toString('base64');
const root = await mkdtemp(join(tmpdir(), 'book-reasoning-'));
try {
  for (const [id, valid] of Object.entries(answers)) {
    const n = reasoningPlan(id)!.page;
    const sheet = { page: n, zones: pack.content.pages.find(p => p.page === n)!.zones.map(unpack) };
    const rule = squareRule(sheet, id);
    assert.ok(rule, id);
    if (id === '83-1' || id === '80-1.3') {
      const q = structuredClone(sheet.zones.flatMap(z => [z, ...z.children ?? []]).find(z => z.id === id)!);
      const fields = q.teacher!.activity!.fields;
      [fields[0][1], fields.at(-1)![1]] = [fields.at(-1)![1], fields[0][1]];
      assert.ok(activityProblems(q).some(s => s.includes('作答位置')), '同组两问的答数互换应拒绝');
    }
    const groups = gradingRows(id), ids = groups.flat();
    assert.deepEqual([...rule.answers.keys()], ids);
    const page = lessonPage(lessonStep(lessonInit(), { t: 'act', act: { k: '翻', page: {
      kind: 'book', id: '数学.pdf#' + n, src: '数学.pdf', title: id, layout: 'math', pages: [n],
      cut: 0, pick: false, notebook: { source: SQUARES_SOURCE, tops: [0] },
    } } }));
    assert.ok(page?.kind === 'book');
    const items = ids.map((cell, i): SquareSubmission => {
      const kind = answerKind(id, cell);
      if (kind === 'finger') return { cell, strokes: [[[6, 0]]] };
      if (kind === 'question' && !i) return { cell, strokes: encodeOral('如果每行贴6张，可以贴几行？') };
      return { cell, strokes: [[[10, 10], [40, kind === 'equation' ? 33 : 110], [115, 10]]] };
    });
    const cells = Object.fromEntries(items.map(x => [x.cell, x.strokes]));
    for (const part of pageParts(id)) for (const cell of part.cells) {
      const ctx = squareContext({ base: '课本', key: part.key, revision: '0'.repeat(16), square: { cell, phase: 'write' } }, [sheet], cells)!;
      assert.ok(ctx.teacher.length && ctx.where.includes('第'), cell);
      if (id === '78-2') assert.match(ctx.where, /第6根手指/);
      if (id === '80-1.2' && !part.start) assert.match(ctx.where, /可以贴几行/);
    }
    const fields: HandInPaper['fields'] = ids.map((cell, i) => {
      const y = 20 + i * 64;
      return { cell, box: [20, y, 850, y + 50] };
    });
    const paper = { image, fields };
    assert.ok(SquareGradeSchema.safeParse({ submissions: items, paper }).success);
    const handIn = answerSheet(rule, items, paper)!;
    assert.ok(handIn);
    let calls = 0;
    const submit = (text: string[], selected = items, pending = selected) => gradeSquares(root, page, '模拟', async o => {
      calls++;
      assert.equal(o.image.mime, 'image/jpeg');
      if (id === '80-1.2') {
        assert.match(o.prompt, /如果每行贴6张，可以贴几行/);
        assert.doesNotMatch(o.prompt, /前两行共贴多少张/);
        for (const field of fields) assert.ok(o.prompt.includes(JSON.stringify(field.box)));
        return { ok: true, text: JSON.stringify({ rows: [
          { index: 1, question: text[1], written: text[2], expression: '36÷6×2', unit: '张', verdict: 'correct' },
          { index: 0, question: decodeOral(items[0].strokes), written: text[0], expression: '9×4÷6', unit: '行', verdict: 'correct' },
        ] }), ms: 1 };
      }
      for (const [i, item] of items.entries()) {
        const visual = pending.includes(item) && answerKind(id, item.cell) !== 'finger' && !decodeOral(item.strokes);
        assert.equal(o.prompt.includes(JSON.stringify(fields[i].box)), visual, item.cell);
      }
      if (id === '80-1.5' && pending.length === 1) assert.match(o.prompt, /第2幅图的乘法算式/);
      assert.doesNotMatch(o.prompt, /前三行|五九四十五|63\+7|12÷2|七九六十三/);
      return { ok: true, text: text.join('\n'), ms: 1 };
    }, selected, rule, undefined, undefined, handIn);
    const save = (selected = items) => updateSheet(root, SQUARES_SOURCE, n, s => {
      for (const item of selected) s.cells[item.cell] = item.strokes;
      return true;
    });
    assert.equal((await submit(valid)).verdict, 'pending');
    let pending = items, remaining = valid;
    if (id === '80-1.5') {
      const second = [items[2]];
      await save(second);
      const partial = await submit([valid[2]], second);
      assert.deepEqual(partial, { passed: [ids[2]], medal: false, verdict: 'correct' });
      assert.equal(gradeComment(rule, partial, second), '第二幅图还差加法算式。');
      assert.deepEqual(await submit([], second), partial);
      assert.equal(calls, 1);
      pending = items.filter(item => item !== items[2]);
      remaining = valid.filter((_, i) => i !== 2);
    }
    if (id === '80-1.4') {
      const answer = items.slice(1);
      await save(answer);
      const wrong = await submit(['91'], answer);
      assert.deepEqual(wrong.corrections, [ids[1]]);
      assert.equal(gradeComment(rule, wrong, answer), '再看一看答数。' + rule.feedback!.retry);
      const partial = await submit(['90'], answer);
      assert.deepEqual(partial, { passed: [ids[1]], medal: false, verdict: 'correct' });
      assert.equal(gradeComment(rule, partial, answer), '还差算式。');
      remaining = valid.slice(0, 1);
      pending = items.slice(0, 1);
    }
    if (id === '80-1.1') {
      const part = [items[1], items[3]];
      await save(part);
      const partial = await submit(['5', '米'], part);
      assert.deepEqual(partial, { passed: [ids[1], ids[3]], medal: false, verdict: 'correct' });
    }
    if (id === '78-2') {
      items[0].strokes = [[[5, 0]]];
      await save();
      const wrong = await submit(valid);
      assert.equal(wrong.medal, false);
      assert.deepEqual(wrong.corrections, [ids[0]]);
      assert.deepEqual(wrong.passed, [ids[1]]);
      pending = [items[0]];
      remaining = [];
      items[0].strokes = [[[6, 0]]];
    }
    await save();
    if (id === '83-1') {
      const wrong = await submit([valid[0], '10÷2=5', '12', '6']);
      assert.deepEqual(wrong.corrections, [ids[1]]);
      assert.match(gradeComment(rule, wrong, items)!, /第二步/);
      assert.deepEqual(wrong.passed, [ids[0], ids[2], ids[3]]);
      pending = [items[1]];
      remaining = [valid[1]];
      const blurred = await submit(['?'], pending);
      assert.equal(blurred.verdict, 'unclear');
      assert.deepEqual(blurred.corrections, [ids[1]]);
      assert.deepEqual(blurred.passed, wrong.passed);
    }
    if (id === '80-1.2') {
      assert.equal(answerSheet(rule, items.slice(0, 1), paper), undefined);
      assert.equal(answerSheet(rule, items.slice(1, 2), paper), undefined);
      const incorrect = await submit(['5', valid[1], '11']);
      assert.deepEqual(incorrect.corrections, [ids[1], ids[3]]);
      assert.equal(incorrect.openAnswers?.[ids[1]].value, undefined);
      assert.match(gradeComment(rule, incorrect, items)!, /第一问.*行数/);
      assert.doesNotMatch(gradeComment(rule, incorrect, items)!, /[?？]|6行|12张/);
    }
    const passed = await submit(remaining, items, pending);
    if (id === '78-2') assert.equal(calls, 1, '只改手势时不重新识图');
    if (id === '80-1.2') {
      assert.equal(calls, 2, '每次两问合交只需要一次识图');
      assert.match(gradeComment(rule, passed, items)!, /^第一问6行，第二问12张/);
      assert.deepEqual(passed.openAnswers, {
        [ids[1]]: { unit: '行', value: '6' }, [ids[3]]: { unit: '张', value: '12' },
      });
    }
    assert.equal(passed.medal, true, id + JSON.stringify(passed));
    assert.deepEqual(passed.passed, ids);
    assert.doesNotMatch(gradeComment(rule, passed, items)!, /[?？]/);
    if (id === '80-1.2' || id === '80-1.5') {
      const [first] = groups.at(-1)!;
      assert.deepEqual(receiptCells(n, first), id === '80-1.2' ? groups.at(-1)! : [first]);
      await updateSheet(root, SQUARES_SOURCE, n, s => { delete s.cells[first]; return true; });
      const restored = await gradeSquares(root, page, '', async () => { throw Error('不能重读已交笔迹'); }, undefined, rule);
      assert.equal(restored.medal, false);
      assert.deepEqual(restored.passed, id === '80-1.2' ? ids.slice(0, -2) : ids.filter(cell => cell !== first));
      if (id === '80-1.2') {
        assert.deepEqual(restored.openAnswers, { [ids[1]]: { unit: '行', value: '6' } });
        const question = '平均每行贴多少幅作品？';
        items[2].strokes = encodeOral(question);
        items[3].strokes = [[[1, 2]]];
        await save();
        const only = items.slice(2);
        assert.equal(answerSheet(rule, only, { image, fields: fields.slice(2) }), undefined, '只批第二组也要有整张卷面');
        const second = answerSheet(rule, only, paper)!;
        assert.ok(second);
        const mark = () => gradeSquares(root, page, '模拟', async request => {
          calls++;
          const tasks = JSON.parse(request.prompt.split('\n').at(-1)!);
          assert.equal(tasks.length, 1);
          assert.equal(tasks[0].index, 1);
          assert.equal(tasks[0].question, question);
          const row = { index: 1, question, written: '6', expression: '36÷6', unit: '幅', verdict: 'correct' };
          return { ok: true, text: JSON.stringify({ rows: [row] }), ms: 1 };
        }, only, rule, undefined, undefined, second);
        assert.equal((await mark()).verdict, 'unclear');
        assert.equal(calls, 2, '误触的小点不能交给模型补全');
        items[3].strokes = [[[12, 20], [85, 165], [32, 66]]];
        await save();
        const updated = await mark();
        assert.equal(calls, 3);
        assert.equal(updated.medal, true);
        assert.deepEqual(updated.openAnswers, {
          [ids[1]]: { unit: '行', value: '6' }, [ids[3]]: { unit: '幅', value: '6' },
        });
      }
    }
  }
} finally {
  await rm(root, { recursive: true, force: true });
}
