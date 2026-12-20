/** 验人教数学二上的随书讲解。直接读可导入的资源包，核对覆盖范围、示范格、原图分组和孩子提问时的上下文。 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseZonePack } from '../src/memory/textbook-pack.ts';
import { kidBookLines } from '../src/memory/textbook-zones.ts';
import { bookGuideContext, guideMenu, guideVisitNote, oralRowNote, playbackOffer, practiceContext, practiceOffer } from '../src/runtime/context/book-explanation.ts';
import { BookExplanationSchema, BookGuidePositionSchema, explanationProblems, guideEnd, guideLinks, guidePracticeRows, teachingProblems, zonesKidPage, type BookGuidePosition, type PackedZone, type Zone } from '../src/schema/index.ts';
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

{
  const script = BookExplanationSchema.parse({
    targets: { 题干: [[100, 120, 800, 230]], 追问: [[130, 650, 760, 680]] },
    practiceBottom: 250, practiceRows: { 追问: [646, 693] },
    methods: [
      { id: 'a', name: '按份分', steps: [{ say: '分一分。', hit: '题干' }, { say: '再想一想。', hit: '追问' }] },
      { id: 'b', name: '画图', forHit: '追问', steps: [{ say: '画个圈。' }] },
      { id: 'c', name: '想口诀', startsByHit: true, steps: [{ say: '换成乘法。', hit: '追问' }] },
    ],
  });
  const [main, alternate, linked] = script.methods;
  assert.equal(guidePracticeRows(script, main, 0), undefined);
  for (const [m, i] of [[main, 1], [alternate, 0], [linked, 0]] as const)
    assert.deepEqual(guidePracticeRows(script, m, i), [646, 693]);
  const problems = (practiceRows: typeof script.practiceRows) =>
    explanationProblems({ ...script, practiceRows }, [], [60, 100, 950, 700]);
  assert.deepEqual(problems(script.practiceRows), []);
  assert.match(problems({ 别题: [600, 680] }).join(), /主讲法触点/);
  for (const rows of [[90, 300], [650, 650], [680, 610], [650, 701]] as [number, number][])
    assert.match(problems({ 追问: rows }).join(), /试做范围/);
  check('印刷解答下方的追问单独取题面，换法沿用，错触点与越界拒绝', true);
}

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
const teaching = q.teacher!.teaching!;
assert.deepEqual(teachingProblems(teaching, scripts[2]), []);
assert.deepEqual(teaching.parts.map(p => p.hit), ['左图', '中图', '右图']);
const [rowsPrep, slidePrep, stairsPrep] = teaching.parts;
assert.match(rowsPrep.focus, /乘法意义/u);
assert.match(rowsPrep.facts.join(''), /8、16、24、32.*8×4＝32/u);
assert.match(slidePrep.focus, /数量守恒/u);
assert.match(slidePrep.facts.join(''), /向右移1格.*原图也能直接按排乘/u);
assert.match(stairsPrep.focus, /转化思想/u);
assert.deepEqual(stairsPrep.approaches.map(a => [a.name, a.method]), [['切拼', '切拼'], ['逐排相加', undefined], ['配十', '配十']]);
assert.match(stairsPrep.facts.join(''), /1、3、5、7、9.*5×5＝25.*1＋9.*3＋7.*5＋7＝12/u);
check('三幅图各有重点和数学依据，右图可沿用孩子的逐排加法', true);

const privateExercise: Zone = {
  id: q.id, kind: q.kind, label: '第 3 题', box: q.box, explanation: scripts[2], regions: q.regions,
  teacher: { goal: '观察小正方形', answers: [{ at: [q.regions![0].id], ok: ['老师私用答案'] }] },
};
const projected = zonesKidPage({ page: 81, zones: [privateExercise] }).zones[0];
assert.deepEqual(projected.explanation, scripts[2]);
assert.deepEqual(zonesKidPage({ page: 81, zones: [{ ...privateExercise, teacher: q.teacher }] }).zones[0], projected);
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
assert.deepEqual(hint.choices, ['讲一讲', '换个讲法', '再听一遍']);
const peek = context({ clip: 'peek', step: cutAt, done: true })!;
assert.match(peek.progress.join(''), /只播放观察段.*已画出切线/u);
assert.match(peek.progress.join(''), /本段共 1 步，整份讲法共 9 步/u);
assert.match(hint.progress.join(''), /本段共 2 步，整份讲法共 9 步/u);
assert.equal(playbackOffer('我自己试试。', hint).options, undefined);
assert.equal(playbackOffer('我只想看转一下，别给我讲答案。', peek).options, peek.options);
const [playing, ...numbered] = playbackOffer('再听一遍。', hint).notes;
assert.match(playing, /再听一遍.*不写编号/u);
assert.doesNotMatch(numbered.join(''), /再听一遍/u);
assert.doesNotMatch(peek.progress.join(''), /转动|转到|二十五|25/u);
assert.equal(context({ clip: 'peek' }), undefined);
assert.equal(context({ origin: 0 }), undefined);
assert.deepEqual(peek.options.map(o => [o.target.method, o.target.origin, o.target.from, o.peek]),
  [['切拼', cutAt, cutAt, true], ['配十', cutAt, 0, false]]);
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
assert.match(focused.prep.join(''), /切拼.*配十/u);
assert.match(focused.prep.join(''), /逐排相加/u);
assert.doesNotMatch(focused.where, /独立|对|错|掌握/u);
assert.equal(focused.hint, true);
assert.match(guideMenu(focused.options)[0], /「讲法1」「观察1」「讲法2」/u);
const noPeek = focused.options.map(o => ({ ...o, peek: false, peekStop: undefined }));
assert.match(guideMenu(noPeek)[0], /仅可指定「讲法1」「讲法2」。本小问没有观察段/u);
const paired = { method: '配十', clip: 'hint', done: true } as const;
const lastStop = scripts[2].methods[1].steps[0].say;
const note = guideVisitNote(focused.options, [paired]).join('');
assert.ok(note.includes(lastStop));
assert.match(note, /最近一次用的是讲法2.*未指定编号.*讲法1/u);
const cutSeen = { method: '切拼', clip: 'peek', done: true } as const;
assert.ok(guideVisitNote(focused.options, [paired, cutSeen]).join('').includes(shapes[cutAt].say));
for (const last of [{ ...cutSeen, done: false }, { ...paired, clip: 'peek' }, { ...paired, clip: 'example' }] as const) {
  assert.doesNotMatch(guideVisitNote(focused.options, [paired, last]).join(''), /片段停在/u);
}
assert.deepEqual(guideVisitNote(focused.options, [{ ...paired, clip: 'peek' }]), []);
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
const legacyPrep = selected(0, { ...privateExercise, teacher: { prep: q.teacher!.prep } })!;
assert.match(legacyPrep.prep.join(''), /先看原图每排是否一样多/u);
assert.doesNotMatch(selected(0, { ...privateExercise, teacher: q.teacher })!.prep.join(''), /配十|右图|25/u);
assert.doesNotMatch(selected(2, { ...privateExercise, teacher: q.teacher })!.prep.join(''), /配十|左图|右图|25/u);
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
for (const words of ['刚看过书上那道，这道口头题，给点提示吧。', '口头那道题，讲一讲。', '换道口头题，我卡住了。']) {
  assert.deepEqual(practiceOffer(words, true, 'hint', 'hint'), { next: null, automatic: false, holdHelp: true, oral: true });
}
assert.match(oralRowNote('五排从上到下分别有4、2、8、6、7朵花。')!, /第3排（中间）有8.*第5排（最后）有7/u);
assert.match(oralRowNote('三排书，从上到下有十、十二、十八本')!, /第2排（中间）有十二/u);
assert.doesNotMatch(oralRowNote('４排小树从上到下有２，２，５，６棵。')!, /中间/u);
for (const text of [
  '五排小旗从上到下有一、二、三面', '三排从下到上有1、2、3个', '十三排从上到下有1、2、3个', '第三排从上到下有一、二、三',
  '三排从上到下有1、2、3个。三排从上到下有4、5、6个。', '三排从上到下有1、2、3.5米', '三排从上到下有一、二、三百本',
]) {
  assert.equal(oralRowNote(text), undefined, text);
}
for (const words of [
  '我自己试了，还是不会。', '我自己算不出来。', '我想自己试，给点提示吧', '我自己试了，不会做。',
  '我自己想了半天，不知道从哪儿开始。', '我刚才不要提示，现在还是不会。',
]) {
  assert.deepEqual(practiceOffer(words, true), { next: 'hint', automatic: true }, words);
}
assert.equal(practiceOffer('自己算出来了，能换个讲法吗？', true).holdHelp, undefined);
assert.equal(practiceOffer('我不想自己做。', true).holdHelp, undefined);
assert.equal(practiceOffer('想看看这段的提示，先别讲完。', true).holdHelp, undefined);
assert.equal(practiceOffer('只看第一步，别告诉我答案。', true).holdHelp, undefined);
assert.equal(practiceOffer('只听前面，别给我说出结果。', true).holdHelp, undefined);
assert.ok(practiceOffer('不想听了，别给我讲答案。', true).holdHelp);
assert.ok(practiceOffer('我刚才想看，现在不用给我提示。', true).holdHelp);
assert.deepEqual(practiceOffer('口头题我想通了，回到书上，给点提示吧。', true), { next: 'hint', automatic: true });
assert.deepEqual(practiceOffer('口算题，给点提示。', true), { next: 'hint', automatic: true });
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
const lotus = guided.get('74-1.3')!.methods[0].steps;
for (let i = 0; i < lotus.length; i += 2) {
  assert.deepEqual(guideLinks(lotus, i, i, 'hint'), [], '从荷叶点入，提示不带旧连线');
  assert.deepEqual(guideLinks(lotus, i, i + 1, 'part'), [links[i / 2]]);
}
const reverse = [...lotus, { hit: links[0][1], say: '从花往回找。', links: [links[0]] }];
assert.deepEqual(guideLinks(reverse, lotus.length, lotus.length, 'part'), [links[0]]);
const divided = [
  { hit: '左图', say: '分两份。', links: [['甲', '乙'] as [string, string]] },
  { hit: '右图', say: '连两边的点。', links: [['甲', '乙'], ['上', '下'], ['左', '右']] as [string, string][] },
];
assert.deepEqual(guideLinks(divided, 1, 1, 'part'), [['上', '下'], ['左', '右']]);
assert.equal(guideLinks(divided, 1, 1)?.length, 3, '连续讲解保留累积连线');
const plum = guided.get('77-1')!;
const mixed = structuredClone(plum);
mixed.methods[1].steps[0].hit = '第一朵的九瓣';
delete mixed.methods[1].steps[0].partSteps;
assert.ok(explanationProblems(mixed, []).some(s => s.includes('串到下一小问')));
delete mixed.methods[1].startsByHit;
assert.ok(!explanationProblems(mixed, []).some(s => s.includes('串到下一小问')), '旧稿多讲法各有自己的触点');
const tooLong = structuredClone(scripts[2]);
tooLong.methods[0].steps[cutAt].peekSteps = 2;
assert.ok(explanationProblems(tooLong, []).some(s => s.includes('观察段须比提示短')));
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
const legacy = structuredClone(scripts[1]);
assert.equal(selected(0, { ...water, explanation: legacy })!.hint, true);
for (const s of legacy.methods[0].steps) { delete s.hintSteps; delete s.partSteps; delete s.peekSteps; }
const keys = selected(0, { ...water, explanation: legacy })!;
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
const methods = [...guided.values()].flatMap(g => g.methods);
assert.equal(methods.length, 39);
let entrances = 0;
for (const m of methods) for (const [i, s] of m.steps.entries()) {
  if (i && !s.hit) continue;
  entrances++;
  const end = guideEnd(m.steps, i, 'hint'), example = guideEnd(m.steps, i, 'part');
  assert.ok(end && example && end < example, m.id + ' ' + i);
  assert.ok(!m.steps.slice(i, end).some(step => step.write || step.paper), '提示不能显示题下答案');
}
assert.equal(entrances, 181);
check('十一页共三十四处可点，原页连线、花瓣、树间距、两种坐法与纯图游戏都有对应讲稿', true);
done();
