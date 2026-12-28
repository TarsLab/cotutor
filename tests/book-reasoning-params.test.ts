/**
 * 用换号、换数后的接口诀、弯手指和摆盆花题核对动态加载。
 * 开放问答用合成转录，同时检查识图请求和讲评，避免按原题号找条件。
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { withBookActivities } from '../src/memory/textbook-activities.ts';
import { compileActivity } from '../src/memory/textbook-activity-index.ts';
import { parseZonePack } from '../src/memory/textbook-pack.ts';
import { squareContext } from '../src/runtime/context/book-teaching.ts';
import { practiceSummary, squareRule } from '../src/runtime/journal/book-grade-rules.ts';
import { openFormat, readOpenPaper } from '../src/runtime/journal/book-open-grade.ts';
import { checkReasoning } from '../src/runtime/journal/book-reasoning-grade.ts';
import { followFrames } from '../src/schema/book-follow.ts';
import { fingerTip, posterLayout } from '../src/schema/book-reasoning-steps.ts';
import { pageParts } from '../src/schema/book-squares.ts';
import type { Zone } from '../src/schema/index.ts';
import { addStage } from './_book-layout.ts';

const file = new URL('../grades/grade-2/textbooks/人教数学二上-7至9的表内乘除法-73至83页.zones.json', import.meta.url);
const pack = parseZonePack(readFileSync(file, 'utf8'));
const zones = pack.content.pages.flatMap(p => p.zones.flatMap(q => [q, ...q.children ?? []]));
for (const source of ['78-1.1', '78-2', '80-1.2']) {
  const { label, children, say, ...data } = structuredClone(zones.find(q => q.id === source)!);
  const a = data.teacher!.activity!;
  assert.ok(a.layout === 'reasoning');
  const id = '同构题.' + a.task;
  const q: Zone = { ...data, id, label: id }, sheet = { page: 115, zones: [q] };
  const script = q.explanation!;
  const change = (i: number, ...lines: string[]) => {
    const entry = script.follow!.entries[i];
    assert.ok(entry.kind === 'lesson');
    entry.frames.at(-1)!.demo = lines;
  };
  if (a.relay) {
    a.relay = { factor: 8, rows: 5, targets: [6, 3] };
    change(0, '四八三十二', '4×8=32');
    change(1, '五八四十', '5×8=40');
  } else if (a.fingers) {
    a.fingers = { examples: [2, 3, 4, 5], target: 7 };
    change(0, '二九十八', '2×9=18');
    change(1, '三九二十七', '3×9=27');
    change(2, '4×9=36', '5×9=45');
  } else {
    a.poster = { rows: 3, cols: 8, newRows: 4,
      words: { item: '盆花', action: '摆', mark: '花', units: ['盆'], rows: ['排', '列'] } };
    const board = script.methods[0].steps.filter(s => s.paper);
    board[0].write![0].text = '合起来有几盆';
    board[1].write![0].text = '平均每排摆几盆';
    board[0].paper = '8×3＝24（盆）'; board[1].paper = '24÷4＝6（盆）';
    change(0, board[0].paper, '一共24盆。');
    change(1, board[1].paper, '平均每排摆6盆。');
  }
  // 换过数量后必须同时换编排，不能用原图的动作为新题示范。
  assert.deepEqual(practiceSummary([sheet]).practiceZones, []);
  for (const entry of script.follow!.entries) delete entry.stage;
  addStage({ ...pack.content, pages: [{ ...pack.content.pages[0], ...sheet }] });
  const { activities } = practiceSummary([sheet]);
  const p = activities[id];
  assert.ok(p?.layout === 'reasoning');
  await withBookActivities(activities, async () => {
    const rule = squareRule(sheet, id)!;
    const answers = [...rule.answers.values()];
    const [part] = pageParts(id);
    const context = squareContext({ base: '课本', key: part.key, revision: '0'.repeat(16),
      square: { cell: part.cells[0], phase: 'write' } }, [sheet])!;
    const first = followFrames(id, part.start, script.follow)[0];
    if (p.task === 'relay') {
      assert.deepEqual(answers, ['48', '24']);
      assert.match(context.teacher.join(''), /独立接的是六八.*示范的五八/);
      assert.ok(first.picture.kind === 'reasoning' && first.picture.task === 'relay' && first.picture.relay.factor === 8);
    } else if (p.task === 'fingers') {
      assert.deepEqual(answers, ['7', '63']);
      assert.match(context.teacher.join(''), /独立任务换成七九/);
      assert.deepEqual(first.action?.from, fingerTip(2));
      assert.equal(checkReasoning(p, 0, part.cells, ['6', '54']).verdict, 'retry');
      assert.equal(checkReasoning(p, 0, part.cells, answers).verdict, 'correct');
    } else {
      assert.ok(p.task === 'pose');
      assert.equal(openFormat(id), 'number');
      assert.deepEqual(answers, ['合起来有几盆', '24', '平均每排摆几盆', '6']);
      const grid = posterLayout(p.poster, 1);
      assert.deepEqual([grid.rows, grid.cols], [4, 6]);
      const question = '如果平均每排摆4盆，可以摆几排？';
      const read = (expression: string) => readOpenPaper(id, [{ index: 0, cells: part.cells, question }], '本机替身', async request => {
        assert.match(request.prompt, /盆花.*8盆.*3排/);
        assert.doesNotMatch(request.prompt, /书法|张贴|作品/);
        return { ok: true, ms: 1, text: JSON.stringify({ rows: [
          { index: 0, question, expression, written: '6', unit: '排', verdict: 'correct' },
        ] }) };
      }, { image: { data: Buffer.from('合成'), mime: 'image/jpeg' },
        fields: part.cells.map((cell, i) => ({ cell, box: [0, 100 * i, 900, 100 * i + 90] })) });
      const [accepted] = await read('8×3÷4');
      assert.equal(accepted.verdict, 'correct');
      assert.match(accepted.reason!, /24盆.*4盆.*6排/);
      assert.notEqual((await read('36÷6'))[0].verdict, 'correct');
    }
  });
  change(0, '旧示范', '9×4=36');
  assert.throws(() => compileActivity(sheet.page, q));
  assert.deepEqual(practiceSummary([sheet]).practiceZones, []);
}
