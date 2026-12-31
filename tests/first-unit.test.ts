/**
 * 在临时 workspace 跑语文首课挑战和家庭记录。题卡每次都会重排，按拿到的卡片作答，
 * 验证换单篇、换设备和重玩时，已保存的作答、提示及完成方式都归到同一册的同一课。
 */
import './_check.ts';
import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { firstUnits, type FirstUnit } from '../src/runtime/journal/first-unit-lessons.ts';
import { firstUnitAvailable, firstUnitEntries, firstUnitPlay, firstUnitSummary, noteFirstUnit } from '../src/runtime/journal/first-unit.ts';

const root = mkdtempSync(join(tmpdir(), 'cotutor-first-unit-'));
let time = Date.UTC(2026, 11, 31);
const now = () => new Date(++time);
const unit = (term: string) => firstUnits.find(u => u.term === term)!;
const summary = async (u: FirstUnit) => {
  const value = await firstUnitSummary(root, u.source);
  assert.ok(value);
  return value;
};
const play = (u: FirstUnit, body: unknown, entry = u.lessons[0].entry) => firstUnitPlay(root, u.source, entry, body, now());

async function open(u: FirstUnit, entry?: string) {
  const result = await play(u, { op: 'open' }, entry);
  assert.ok(result?.game);
  const { game: { cards }, deal, saved } = result;
  const { kind, title, prompt, targets, answer } = u.game;
  assert.deepEqual(result, { deal, saved, game: { kind, title, prompt, targets, cards } }, '不带答案、提示、备课、完成方式或原始卡片下标');
  assert.deepEqual(new Set(cards), new Set(u.game.cards));
  const ids = cards.map(c => c.id);
  const picks = kind === 'order' ? answer : ids.map(id => answer[u.game.cards.findIndex(c => c.id === id)]);
  if (kind !== 'group') assert.notDeepEqual(picks, kind === 'order' ? ids : targets, u.term + ' 不可顺次点选或按行平连就解出');
  return { deal, ids, picks, saved };
}

async function challenge(u: FirstUnit) {
  const [lesson, second] = u.lessons;
  assert.ok(firstUnitAvailable(u.source));
  assert.deepEqual(firstUnitEntries(u.source), u.lessons.map(l => [l.entry, ...l.parts ?? []]));
  const blank = await summary(u);
  assert.equal(blank.term, u.term);
  assert.deepEqual(blank.lessons.map(l => [l.entry, l.ask]), u.lessons.map(l => [l.entry, l.ask]));
  assert.equal(blank.challenge.status, 'new');
  assert.equal(blank.challenge.recall, u.game.recall);
  assert.equal(blank.next, blank.lessons[0].title);
  assert.equal(await play(u, { op: 'open' }, second.entry), null, '只开放首课');
  const first = await open(u, lesson.parts?.[0]);
  const { deal, picks } = first;
  assert.deepEqual(first.saved, []);
  const submit = { op: 'check', deal, picks };
  const partial = picks.map((p, i) => i === 1 ? p : '');
  const invalid: unknown[] = [
    null, { op: 'done' }, { op: 'open', solved: true }, { ...submit, best: 'independent' },
    { ...submit, deal: '旧局' }, { ...submit, picks: partial }, { ...submit, picks: [null] },
    { ...submit, picks: ['不存在', ...picks.slice(1)] }, { ...submit, picks: [...picks, ''] },
  ];
  if (u.game.kind !== 'group') invalid.push({ ...submit, picks: picks.map(() => picks[0]) });
  if (u.game.kind !== 'order') invalid.push({ op: 'save', deal, picks: [picks[0]] });
  for (const body of invalid) assert.equal(await play(u, body), null, u.term + JSON.stringify(body));
  assert.deepEqual(await summary(u), blank, '只打开或无效提交不算做过');
  assert.deepEqual(await play(u, { op: 'save', deal, picks: partial }), { state: 'saved' });
  for (const entry of [lesson.entry, ...lesson.parts ?? []])
    assert.deepEqual(await open(u, entry), { ...first, saved: partial }, '整课、任一单篇都可续做');
  assert.deepEqual(await play(u, { ...submit, op: 'save' }), { state: 'saved' });
  const started = await summary(u);
  assert.equal(started.challenge.status, 'started', '保存全部答案也不能代替交卷');
  assert.equal(started.next, started.lessons[1].title);
  assert.equal(started.lessons[0].last, started.challenge.last);

  const wrong = [...picks.slice(1), picks[0]];
  assert.deepEqual(await play(u, { ...submit, picks: wrong }), { state: 'again', hint: u.game.hint });
  assert.deepEqual(await open(u), { ...first, saved: wrong });
  assert.deepEqual(await play(u, submit), { state: 'done' });
  const helped = await summary(u);
  assert.equal(helped.challenge.status, 'assisted', '重进不抹去本局拿过的提示');
  assert.equal(helped.lessons[0].assisted, 1);
  assert.equal(helped.lessons[0].independent, 0);
  assert.equal(await play(u, { ...submit, op: 'save' }), null, '迟到的保存不能重开已完成的一局');
  assert.equal(await play(u, { ...submit, picks: wrong }), null);
  assert.deepEqual(await play(u, submit), { state: 'done' });
  assert.deepEqual(await summary(u), helped, '重复提交不能改写完成方式或刷新完成时间');

  const replay = await open(u);
  assert.notEqual(replay.deal, deal);
  assert.notDeepEqual(replay.ids, first.ids, '重玩重新洗牌');
  assert.deepEqual(replay.saved, []);
  assert.equal(await play(u, submit), null, '新局不收旧局的答案');
  assert.deepEqual(await summary(u), helped);
  assert.deepEqual(await play(u, { op: 'check', deal: replay.deal, picks: replay.picks }), { state: 'done' });
  const done = await summary(u);
  assert.equal(done.challenge.status, 'independent');
  assert.equal(done.lessons[0].independent, 1);
  assert.ok(done.lessons.every(l => !l.assisted && !l.viewed && !l.guided), '独立挑战不代记看过、跟学或重复计算提示后完成');
}

try {
  const unknown = 'f'.repeat(64);
  assert.equal(firstUnitAvailable(unknown), false);
  assert.equal(firstUnitEntries(unknown), undefined);
  assert.equal(await firstUnitSummary(root, unknown), null);
  assert.equal(await firstUnitPlay(root, unknown, '天地人@13', { op: 'open' }, now()), null);
  assert.equal(await noteFirstUnit(root, unknown, '天地人@13', 'view', now()), false);
  assert.equal(await noteFirstUnit(root, unit('一上').source, '天地人@14', 'view', now()), false);
  assert.deepEqual(readdirSync(root), []);

  // 三下和五下同名同页，先完整做过三下，再检查五下的初始状态。
  assert.equal(unit('三下').lessons[0].entry, unit('五下').lessons[0].entry);
  for (const u of firstUnits) await challenge(u);
  const other = unit('五下'), blank = await summary(other);
  const third = await open(unit('三下'));
  assert.equal(await play(other, { op: 'check', deal: third.deal, picks: third.picks }), null);
  assert.deepEqual(await summary(other), blank);
  for (const u of firstUnits) {
    for (const l of u.lessons) {
      const names = [l.entry, ...l.parts ?? []];
      const writes = await Promise.all(names.flatMap((entry, i) => [
        noteFirstUnit(root, u.source, entry, 'view', now()),
        noteFirstUnit(root, u.source, entry, { guide: '7.1' }, now()),
        noteFirstUnit(root, u.source, entry, { guide: '7.' + (i + 2) }, now()),
        noteFirstUnit(root, u.source, entry, { guide: '7.1' }, now()),
      ]));
      assert.ok(writes.every(Boolean));
    }
    const all = await summary(u);
    assert.ok(all.lessons.every((l, i) => l.viewed && l.guided === 2 + (u.lessons[i].parts?.length ?? 0)),
      '合并单篇上各自的题，同一题反复跟学只算一次');
    assert.equal(all.next, undefined);
    assert.equal(all.challenge.status, 'independent');
  }

  const u = unit('二上'), old = await open(u);
  const retry = { op: 'check', deal: old.deal, picks: old.picks };
  assert.deepEqual(await play(u, { ...retry, picks: old.ids }), { state: 'again', hint: u.game.hint });
  assert.deepEqual(await play(u, retry), { state: 'done' });
  const before = await summary(u);
  assert.equal(before.challenge.status, 'independent', '重玩时借助提示不抹去之前独立完成的记录');
  const { prompt } = u.game;
  try {
    u.game.prompt += '题面已换。';
    const changed = await summary(u);
    assert.deepEqual(changed.lessons.map(l => l.guided), before.lessons.map(l => l.guided));
    assert.equal(changed.challenge.status, 'new', '换题后保留课内进度，旧挑战不继续计入');
    assert.equal(await play(u, retry), null);
    assert.notEqual((await open(u)).deal, old.deal);
  } finally {
    u.game.prompt = prompt;
  }
} finally {
  rmSync(root, { recursive: true, force: true });
}
