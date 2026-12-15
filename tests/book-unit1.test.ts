/** 统一检查二上第一单元的课内选题和邀请。原文由 PDF 引用，测试只用样包里的题号和备课，不读取家庭资料。 */
import './_check.ts';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fitSection, sectionActs, type LessonSource } from '../src/board/lesson-fit.ts';
import { lessonInit, lessonStep } from '../src/board/lesson.ts';
import { parseBoard } from '../src/board/parse.ts';
import { compileGuideUnit, guideAnchor } from '../src/memory/textbook-guide-pack.ts';
import { checkCoverage, jsonDigest, parseZonePack } from '../src/memory/textbook-pack.ts';
import { gardenOffer } from '../src/runtime/context/book-explanation.ts';
import { walkZones, zonesKidPage, zonesReviewPage, type PackedZone, type Zone, type ZonePage } from '../src/schema/index.ts';

const file = new URL('../grades/grade-2/textbooks/统编语文二上-第一单元.zones.json', import.meta.url);
const pack = parseZonePack(readFileSync(file, 'utf8'));
const { content } = pack;
checkCoverage(content);
assert.deepEqual(content.pages.map(p => p.printed), Array.from({ length: 15 }, (_, i) => i + 1));
assert.ok(content.pages.every(p => !p.fallback));
const decode = ({ label: _label, say: _say, children, ...z }: PackedZone): Zone =>
  ({ ...z, label: z.id, children: children?.map(decode) });
const zones = content.pages.map(p => ({ page: p.page, zones: p.zones.map(decode) }));
const all = new Map<string, Zone>();
for (const p of zones) {
  walkZones(p.zones, z => all.set(z.id, z));
  walkZones(zonesKidPage(p).zones, z => assert.equal(z.teacher, undefined));
  walkZones(zonesReviewPage(p).zones, z => {
    const t = all.get(z.id)?.teacher;
    if (t?.prep) assert.deepEqual(z.teacher?.prep, t.prep);
    else if (t?.cues) {
      assert.equal(z.teacher?.note, t.note);
      assert.deepEqual(z.teacher?.cues, t.cues);
    }
  });
}
assert.equal(all.get('12-1.1')?.cont, '11-3.2');
const scripts = [...all.values()].filter(z => z.explanation);
const oral = [...all.values()].filter(z => z.teacher?.cues && !z.explanation);
assert.deepEqual(scripts.map(z => z.id), ['4-3', '4-4', '7-7', '10-4', '11-3.1', '12-2.1']);
assert.equal(oral.length, 19);
for (const z of scripts) assert.deepEqual(z.explanation!.methods.map(m => m.id).sort(), z.teacher?.prep?.map(p => p.method).sort());
const methods = scripts.flatMap(z => z.explanation!.methods);
assert.equal(methods.length, 12);
assert.equal(methods.flatMap(m => m.steps).length, 62);
assert.equal(methods.filter(m => m.steps[0].peekSteps).length, 10);
assert.ok(methods.every(m => m.steps[0].hintSteps));
const ask = (course: number, words: string, pointed: string[] = []) => {
  const [a, b] = content.lessons[course - 1].pages;
  const pages: ZonePage[] = zones.filter(p => p.page >= a && p.page <= b);
  return gardenOffer(words, pages, new Set([b]), undefined, new Set(pointed));
};
assert.equal(ask(1, '第二题')?.zone, '4-3');
assert.equal(ask(2, '第２题')?.zone, '7-7');
assert.equal(ask(2, '我是什么的加点字，想看看提示')?.zone, '7-7');
assert.equal(ask(1, '第二题，只看开头，别告诉我答案')?.options[0].shortOnly, 'peek');
assert.deepEqual(ask(1, '第二题，我只想看一眼，不要示范')?.options[0].actions, ['给点提示']);
assert.equal(ask(1, '第二题，不要示范')?.options.length, 0);
assert.equal(ask(1, '第二题，别告诉我答案')?.options.length, 0);
assert.equal(ask(1, '第二题，我不想只看开头，想听完整示范')?.options[0].shortOnly, undefined);
assert.equal(ask(3, '第 2 题')?.zone, '10-4');
assert.equal(ask(1, '第三题', ['4-2'])?.zone, '4-2');
assert.equal(ask(1, '这道不会')?.zone, undefined);
assert.equal(ask(1, '第二题还是第三题')?.zone, undefined);
assert.equal(ask(1, '第二题我自己来')?.options.length, 0);
assert.equal(ask(4, '有时候我还想接着说')?.options.length, 0);
assert.match(ask(1, '第四题我想自己挡着口袋这个词试一下。')!.notes.join(''), /我等你/);
assert.equal(ask(5, '看看封面')?.zone, '15-3');
assert.equal(ask(5, '看看封面')?.options.length, 0);

const base = '语文.pdf#小蝌蚪找妈妈';
const lesson = lessonStep(lessonInit(), { t: 'act', act: { k: '翻', page: {
  kind: 'book', id: base, src: '语文.pdf', title: '小蝌蚪找妈妈', pages: [6, 7, 8, 9], layout: 'prose', cut: 40, pick: true,
} } });
const hint = ask(1, '第二题给我一点提示就停。')!;
const peek = ask(1, '第二题可以先看一眼开头吗？')!;
const fit = (speech: string, menu = hint, partial = false) => {
  const src: LessonSource = { book: null, bookSubject: '语文', garden: { base, choices: menu.choices }, guideOptions: menu.options };
  return fitSection({ ...parseBoard(speech).section, partial }, lesson, src).section;
};
const start = '好，给你一点提示。', stop = hint.options[1].hintStop!;
const speech = start + '\n\n' + stop;
const button = '[[气泡 给点提示 讲法2]]';
const choice = (s: string, menu = hint) => {
  const acts = sectionActs(fit(s, menu));
  assert.ok(acts.length === 1 && acts[0].k === '气泡');
  return acts[0].target;
};
assert.deepEqual(fit(speech + '\n\n' + button).lines.map(l => l.text), [start]);
assert.deepEqual(fit(start + stop + button).lines.map(l => [l.text, l.ask]), [[start, false]]);
assert.equal(fit(start + stop).lines[0].text, start + stop);
assert.equal(fit(stop + button).lines[0].text, stop);
assert.equal(choice(speech + button)?.method, 'tail');
assert.equal(choice(speech + button, peek)?.peek, true);
assert.equal(choice(start + '[[气泡 给点提示 观察2]]')?.peek, undefined);
assert.equal(fit(start + button + '\n\n' + stop).lines.length, 1);
assert.equal(fit(speech.slice(0, -3), hint, true).lines.length, 1);
assert.equal(fit(speech).lines.length, 2, '没有邀请时保留口头提示');
assert.equal(fit(speech + '[[气泡 给点提示 讲法9]]').lines.length, 2);
assert.equal(fit(speech + '[[气泡 给点提示 讲法1]]').lines.length, 2);
assert.equal(fit(speech + '[[看 第一题]]' + button).lines.length, 2);

const strip = (z: PackedZone) => { delete z.teacher; delete z.explanation; z.children?.forEach(strip); };
for (const p of content.pages) p.zones.forEach(strip);
pack.sha256 = jsonDigest(content);
const page = content.pages[0], zone = page.zones.find(z => z.id === '1-3')!;
const plan = { page: page.page, zone: zone.id, anchor: guideAnchor(page, zone), cues: ['鲤鱼阿姨'],
  coaching: { mode: 'read', goal: '读对话', when: '角色混淆', needs: '找引号', hint: '谁问谁答', stop: '轮流说一句' } };
const compile = (...sources: unknown[]) => compileGuideUnit(JSON.stringify(pack), sources.map((q, i) => ({ name: i + '.json', text: JSON.stringify(q) })));
const built = compile(plan);
const item = parseZonePack(JSON.stringify(built)).content.pages[0].zones.find(z => z.id === zone.id)!;
assert.equal(item.explanation, undefined);
assert.match(item.teacher!.note!, /轮流说一句/);
assert.throws(() => compile(plan, plan), /两份源文件/);
assert.throws(() => compile({ ...plan, anchor: '0'.repeat(64) }), /题区已改变/);
assert.throws(() => compile({ ...plan, explanation: scripts[0].explanation }));
assert.throws(() => compile({ ...plan, cues: [] }));
