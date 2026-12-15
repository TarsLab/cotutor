/** 验人教数学二上的随书讲解。直接读可导入的资源包，核对覆盖范围、示范格、原图分组和孩子提问时的上下文。 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseZonePack } from '../src/memory/textbook-pack.ts';
import { kidBookLines } from '../src/memory/textbook-zones.ts';
import { bookGuideContext, practiceContext, practiceOffer } from '../src/runtime/context/book-explanation.ts';
import { BookGuidePositionSchema, explanationProblems, guideEnd, zonesKidPage, type BookGuidePosition, type PackedZone, type Zone } from '../src/schema/index.ts';
import { bookReadParts, bookSheets, zoneBlocks } from '../src/chalk/kit/book.ts';
import { check, done } from './_check.ts';

const file = new URL('../grades/grade-2/textbooks/人教数学二上-7至9的表内乘除法-73至83页.zones.json', import.meta.url);
const { content } = parseZonePack(readFileSync(file, 'utf8'));
const page = content.pages.find(p => p.page === 81 && p.printed === 76)!;
const questions = page.zones[0].children!;
const scripts = questions.map(q => q.explanation!);
assert.equal(questions.length, 5);
for (const [i, q] of questions.entries()) {
  assert.deepEqual(explanationProblems(scripts[i], q.regions ?? []), []);
}
const [formulas, piano, shapes, groups, sequence] = scripts.map(s => s.methods[0].steps);
const answers = (steps: typeof formulas) => steps.flatMap(s => s.write?.map(w => w.text) ?? []);
assert.deepEqual(answers(formulas), ['14', '35', '42', '40', '28', '49', '24', '64', '21', '42', '40', '32']);
assert.equal(formulas.filter(s => s.hit).length, 12);
assert.deepEqual(piano.flatMap(s => s.paper ?? []), ['白键　7 × 7 = 49（个）', '黑键　5 × 7 = 35（个）']);
assert.equal(scripts[1].targets!.黑键.length, 7 * 5);
assert.deepEqual(answers(shapes), ['32', '32', '25']);
assert.deepEqual(answers(groups), ['3', '5', '6', '7', '6']);
assert.deepEqual(answers(sequence), ['28', '35', '42', '49', '56', '48', '40', '32', '24', '16', '8']);
check('原件中的五道题逐题可播，示范各写进自己的位置', true);

const stairs = scripts[2].grids!.右图, cut = stairs.cut!;
const cells = stairs.rows.flatMap(([start, n], y) => Array.from({ length: n }, (_, i) => [start + i, y]));
const cutAt = shapes.findIndex(s => s.hit === '右图');
assert.deepEqual(shapes.slice(cutAt).map(s => s.grid?.cut), ['line', 'move', 'joined', 'joined']);
assert.deepEqual(cut.line, [[4, 1], [4, 5]]);
assert.deepEqual(cut.cells, cells.flatMap(([x], i) => x < 4 ? [i] : []));
assert.equal(cut.cells.length, 10);
assert.equal(cut.quarters, -1);
const joined = cells.map(([x, y], i) => cut.cells.includes(i)
  ? [cut.to[0] + (y + .5 - cut.pivot[1]) - .5, cut.to[1] - (x + .5 - cut.pivot[0]) - .5] : [x, y]);
const square = Array.from({ length: 25 }, (_, i) => [4 + i % 5, Math.floor(i / 5)]);
assert.deepEqual(new Set(joined.map(p => p.join())), new Set(square.map(p => p.join())));
assert.deepEqual(answers(scripts[2].methods[1].steps), ['25']);
check('第三幅图切下整块，转四分之一圈后 25 格正好铺满 5×5', true);

const bad = structuredClone(scripts[2]);
bad.grids!.右图.cut!.to = [6, 2];
assert.ok(explanationProblems(bad, questions[2].regions!).some(s => s.includes('重叠')));
bad.methods[0].steps[0].hit = '没有这幅图';
assert.ok(explanationProblems(bad, questions[2].regions!).some(s => s.includes('位置')));

const q = questions[2];
const privateExercise: Zone = {
  id: q.id, kind: q.kind, label: '第 3 题', box: q.box, explanation: scripts[2], regions: q.regions,
  teacher: { goal: '观察小正方形', answers: [{ at: [q.regions![0].id], ok: ['老师私用答案'] }] },
};
const projected = zonesKidPage({ page: 81, zones: [privateExercise] }).zones[0];
assert.deepEqual(projected.explanation, scripts[2]);
assert.ok(!JSON.stringify(projected).includes('老师私用答案'));
check('重叠和失效触点会报出，给老师的答案保留在服务端', true);

const base = '数学二上#7～9的乘法口诀', sha = content.source.sha256;
const pages = [{ n: 81, printed: 76, w: 1000, h: 1400, lines: [] }];
const zones = [{ page: 81, zones: [privateExercise] }];
const revision = kidBookLines(sha, pages, zones).revision;
const cursor: BookGuidePosition = { base, revision, page: 81, id: q.id, method: '切拼', from: cutAt, step: cutAt + 1, fraction: .4, done: false, audio: false };
const context = (p: Partial<BookGuidePosition> = {}) => bookGuideContext({ ...cursor, ...p }, base, sha, pages, zones);
assert.ok(BookGuidePositionSchema.safeParse(cursor).success);
assert.ok(!BookGuidePositionSchema.safeParse({ ...cursor, step: 0 }).success);
assert.equal(guideEnd(shapes, cutAt, 'hint'), cutAt + 2);
assert.equal(guideEnd(shapes, cutAt, 'part'), shapes.length);
assert.equal(guideEnd(shapes, cutAt + 1, 'hint'), undefined);
const hint = context({ clip: 'hint', fraction: 1, done: true })!;
assert.deepEqual(hint.choices, ['讲一讲', '再听一遍']);
assert.deepEqual(context()!.choices, ['换个讲法', '再听一遍']);
assert.deepEqual(context({ from: 2, step: 4 })!.choices, ['再听一遍']);
assert.deepEqual(context({ closed: true })!.choices, []);
assert.match(hint.progress.join(''), /只播放提示.*已播完.*已转到拼合位置/u);
assert.doesNotMatch(hint.progress.join(''), /二十五|25|写入/u);
assert.equal(context({ clip: 'hint', step: cutAt + 2 }), undefined);
assert.equal(context({ clip: 'hint', from: 1 }), undefined);
const invalid = structuredClone(scripts[0]);
invalid.methods[0].steps[0].hintSteps = 2;
invalid.methods[0].steps[22].partSteps = 3;
const errors = explanationProblems(invalid, questions[0].regions!);
for (const why of ['提示后要留一步', '提示不能写入示范答案', '小问超过讲稿末尾']) assert.ok(errors.some(s => s.includes(why)));
const focused = practiceContext({ zone: q.id, page: 81, box: q.box, start: cutAt }, [{ page: 81, zones: [{ ...privateExercise, teacher: q.teacher }] }], 3)!;
assert.match(focused.where, /右图.*草稿纸上有3笔.*以前的笔迹/u);
assert.match(focused.prep.join(''), /沿整格剪开一块/u);
assert.doesNotMatch(focused.where, /独立|对|错|掌握/u);
assert.equal(focused.hint, true);
assert.match(focused.reference, /备课核对.*第3格填25/u);
assert.match(focused.reference, /原图从上到下每排格数依次为1、3、5、7、9/u);
assert.doesNotMatch(focused.where, /1、3、5、7、9/u);
assert.doesNotMatch(focused.reference + focused.prep.join(''), /左图|中图|32/u);
assert.doesNotMatch(focused.where, /25|二十五/u);
check('提示和小问按起点截断，错位进度被拒，选题只给老师这道题的备课', true);

const selection = { zone: q.id, page: 81, box: q.box, start: 0 };
const closed = { ...cursor, closed: true as const };
const alternate = { ...closed, method: '配十', from: 0, step: 0 };
for (const position of [closed, alternate]) {
  assert.ok(bookGuideContext(position, base, sha, pages, zones, { ...selection, start: cutAt }));
  assert.equal(bookGuideContext(position, base, sha, pages, zones, selection), undefined, '右图收起后换左图，不附之前的讲解');
}
const selected = (start: number, zone = privateExercise) =>
  practiceContext({ ...selection, start }, [{ page: 81, zones: [zone] }], 0);
const left = selected(0)!;
assert.match(left.reference, /老师私用答案/u);
assert.doesNotMatch(left.where, /老师私用答案/u);
assert.doesNotMatch(selected(0, { ...privateExercise, teacher: q.teacher })!.prep.join(''), /配十|右图|25/u);
const middle = selected(2)!.reference;
assert.match(middle, /第2格填32/u);
assert.match(middle, /每排格数依次为8、8、8、8/u);
assert.doesNotMatch(middle, /老师私用答案|左图|右图|第1格|第3格/u);
assert.equal(selected(1), undefined);
assert.equal(selected(100), undefined);
assert.equal(practiceContext({ ...selection, page: 82 }, zones, 0), undefined);
assert.equal(practiceContext(selection, [{ page: 81, zones: [privateExercise, privateExercise] }], 0), undefined);
const invalidHint = structuredClone(privateExercise);
invalidHint.explanation!.methods[0].steps[0].hintSteps = 2;
assert.equal(selected(0, invalidHint)!.hint, false);

// 老师看图决定是否卡住。只有孩子这句明确求助，才不依赖讲稿动作。
for (const words of ['我不知道从哪儿开始。', '我不会做这题', '我卡住了', '我不知道该怎么算。', '老师，帮帮我！']) {
  assert.deepEqual(practiceOffer(words, true), { next: 'hint', automatic: true }, words);
  assert.deepEqual(practiceOffer(words, true, 'hint'), { next: 'hint', automatic: true }, words);
  assert.deepEqual(practiceOffer(words, true, 'hint', 'hint'), { next: 'example', automatic: true }, words);
}
for (const words of ['我算出来了，可是我不知道怎么说。', '我不会说。', '刚才不会，现在我会了。']) {
  assert.deepEqual(practiceOffer(words, true, 'hint', 'hint'), { next: null, automatic: false }, words);
}
for (const words of [
  '先别讲，我想自己试。', '我不要提示。', '今天先到这儿。', '这一题我自己来。', '我想自己试一试。', '我想自己先想一想。',
  '这一小题我想自己试试，你先等等。', '我不会做，让我自己来。',
]) {
  assert.deepEqual(practiceOffer(words, true, 'hint', 'hint'), { next: null, automatic: false, holdHelp: true }, words);
}
for (const words of [
  '我自己试了，还是不会。', '我自己算不出来。', '我想自己试，给点提示吧', '我自己试了，不会做。',
  '我自己想了半天，不知道从哪儿开始。', '我刚才不要提示，现在还是不会。',
]) {
  assert.deepEqual(practiceOffer(words, true), { next: 'hint', automatic: true }, words);
}
assert.equal(practiceOffer('自己算出来了，能换个讲法吗？', true).holdHelp, undefined);
assert.equal(practiceOffer('我不想自己做。', true).holdHelp, undefined);
for (const words of ['', '会不会是二十五？', '为什么这样移？', '我写了个二。']) {
  assert.deepEqual(practiceOffer(words, true), { next: 'hint', automatic: false }, words);
}
assert.equal(practiceOffer('我不会', false).next, null);
assert.deepEqual(practiceOffer('老师，我还是不会。', false), { next: 'example', automatic: true });
assert.deepEqual(practiceOffer('我不要提示，直接给我讲一讲', true), { next: 'example', automatic: true });
assert.deepEqual(practiceOffer('给点提示，好吗？', true, 'hint', 'hint'), { next: 'hint', automatic: true });
assert.deepEqual(practiceOffer('提示我听完了，还是不会。', true, 'hint', 'hint'), { next: 'example', automatic: true });
assert.deepEqual(practiceOffer('请给我一个提示。', true), { next: 'hint', automatic: true });
assert.equal(practiceOffer('我来讲一讲我的做法。', true).next, null);
assert.equal(practiceOffer('我听讲解还是不会', true, 'example', 'example').next, null);
assert.equal(practiceOffer('我刚才看讲解没听懂', true, 'example', 'example').next, null);
assert.equal(practiceOffer('给点提示', false).next, null);
assert.deepEqual(practiceOffer('我想看讲法', false), { next: 'example', automatic: true });
assert.deepEqual(practiceOffer('我还是不会', true, 'example'), { next: 'example', automatic: true });
assert.equal(practiceOffer('我还是不会', true, 'example', 'example').next, null);
assert.deepEqual(practiceOffer('再听一遍提示', true, 'example', 'example'), { next: 'hint', automatic: true });
assert.deepEqual(practiceOffer('老师再讲一遍', true, 'example', 'example'), { next: 'example', automatic: true });
check('只取当前小问的私用答案和对应讲法，跳过无效触点、重号题区和无效提示', true);
const mid = context()!;
assert.equal(mid.note.text.length, shapes.length + 1);
assert.ok(mid.note.text.join('').includes('五五二十五'));
assert.ok(!mid.note.text.join('').includes('首尾') && !mid.note.text.join('').includes('老师私用答案'));
assert.match(mid.progress.join(''), /从第 6 步（右图）点入，停在第 7 步/u);
assert.match(mid.progress.join(''), /只显示字幕。.*整块正在转动/u);
assert.doesNotMatch(mid.progress.join(''), /25|二十五|32|左图|中图|写入/u);
assert.match(context({ fraction: 1 })!.progress.join(''), /已转到拼合位置/u);
assert.match(context({ from: 2, step: 4, fraction: .2 })!.progress.join(''), /中图的方格已移到位/u);
assert.match(context({ closed: true })!.progress.join(''), /已收起讲解.*收起前的字幕.*收起前的示范/u);
const last = context({ step: shapes.length - 1, fraction: 1, done: true, audio: true })!;
assert.match(last.progress.join(''), /已播完.*播放了配音.*第 3 格已示范写入 25/u);
assert.doesNotMatch(last.progress.join(''), /写入 32/u);
const other = context({ method: '配十', from: 0, step: 1, fraction: 1 })!;
assert.match(other.progress.join(''), /右图首尾配十.*三格配七格/u);
assert.equal(other.note.text.length, 4);
assert.doesNotMatch(other.note.text.join(''), /切一刀/u);
for (const bad of [{ revision: '1111111111111111' }, { base: '另一本' }, { page: 82 }, { id: '别题' }, { method: '别的讲法' }, { step: 50 }, { done: true }]) assert.equal(context(bad), undefined);
assert.equal(bookGuideContext(cursor, base, '另一印次', pages, zones), undefined);
const edited = structuredClone(zones);
edited[0].zones[0].explanation!.methods[0].steps[0].say += '看看。';
assert.equal(bookGuideContext(cursor, base, sha, pages, edited), undefined);
check('按住时只报本次看到的步骤，完整稿按讲法取。换页、改包与旧进度不会串题', true);

const guided = new Map<string, NonNullable<PackedZone['explanation']>>();
const counts = content.pages.map(p => {
  let count = 0;
  function visit(z: PackedZone) {
    if (z.explanation) {
      assert.deepEqual(explanationProblems(z.explanation, z.regions ?? []), [], z.id);
      count++; guided.set(z.id, z.explanation);
    }
    z.children?.forEach(visit);
  }
  p.zones.forEach(visit);
  assert.equal(p.printed, p.page - 5);
  assert.equal(Boolean(p.fallback), p.printed! > 83);
  return count;
});
assert.deepEqual(counts, [1,4,2,5,1,3,4,5,4,4,1,0,0,0,0,0,0,0]);
const links = guided.get('74-1.3')!.methods[0].steps.at(-1)!.links!;
assert.equal(links.length, 5);
assert.equal(new Set(links.flat()).size, 10);
const plum = guided.get('77-1')!;
assert.equal(plum.methods[0].steps.filter(s => s.tint).at(-1)?.tint!.flatMap(k => plum.targets![k]).length, 81);
const tree = guided.get('80-1.1')!.methods[0].steps.at(-1)!;
assert.equal(tree.light?.length, 9);
assert.deepEqual(answers([tree]), ['5','9','45','米']);
const water: Zone = { ...privateExercise, teacher: undefined, regions: undefined, explanation: guided.get('80-1.3') };
const firstGroup = selected(0, water)!, secondGroup = selected(2, water)!;
assert.equal(firstGroup.hint, true);
assert.match(firstGroup.reference, /9 × 7 ＝ 63/u);
assert.doesNotMatch(firstGroup.reference, /70|第二组/u);
assert.match(secondGroup.reference, /70/u);
assert.doesNotMatch(secondGroup.reference, /9 × 7/u);
const keys = selected(0, { ...water, explanation: scripts[1] })!;
assert.equal(keys.hint, false);
assert.match(keys.reference, /白键.*49.*黑键.*35/u);
check('未标小问长度的题在下一触点前截断，整题只摘题下算式，无提示时不提供提示播放', true);
const wheel = guided.get('83-1')!;
const poses = wheel.methods[0].steps.map(s => s.light ?? []);
assert.ok(poses.some(l => l.filter(k => k.startsWith('轿厢')).length === 3));
assert.ok(poses.some(l => l.filter(k => k.startsWith('碰碰车')).length === 6));
assert.ok(wheel.methods[0].steps.some(s => s.say.includes('十二人里有几组两人')));
const onlyFigure: Zone = { id: '游戏', label: '数学游戏', kind: 'column', box: [100,200,900,800], explanation: wheel };
const figureZones = [{page: 81, zones: [onlyFigure]}];
const figureParts = bookReadParts(pages, bookSheets(pages), zoneBlocks(pages, figureZones, 'math'), 'math');
assert.equal(figureParts[0].info.guide?.id, '游戏');
assert.equal(figureParts[0].info.guide?.page, 81);
assert.equal(figureParts[0].info.box?.[3], 520.8);
assert.ok(explanationProblems(wheel, [], [100, 400, 900, 800]).some(s => s.includes('下沿')));
assert.equal(scripts[2].methods[1].forHit, '右图');
assert.equal([...guided.values()].filter(g => g.methods.some(m => m.steps.some(s => s.hintSteps))).length, 5);
assert.equal([...guided.values()].flatMap(g => g.methods.flatMap(m => m.steps.filter(s => s.hintSteps))).length, 26);
check('十一页共三十四处可点，原页连线、花瓣、树间距、两种坐法与纯图游戏都有对应讲稿', true);
done();
