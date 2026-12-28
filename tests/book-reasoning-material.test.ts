/** 同构题换编号、条件和跟学示范，验证教具与批改取到同一份题面。 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { compileActivity } from '../src/memory/textbook-activity-index.ts';
import { parseZonePack } from '../src/memory/textbook-pack.ts';
import { checkReasoning, reasoningAnswers } from '../src/runtime/journal/book-reasoning-grade.ts';
import { checkTrackDemos, trackMaterial } from '../src/schema/book-exercise-material.ts';
import { reasoningWork } from '../src/schema/book-reasoning.ts';
import { reasoningLayoutSteps } from '../src/schema/book-reasoning-steps.ts';
import { trackLayoutSteps, trackValues } from '../src/schema/book-track-steps.ts';
import { activities } from './_book-current.ts';
import { addStage } from './_book-layout.ts';

const sample = new URL('../grades/grade-2/textbooks/人教数学二上-7至9的表内乘除法-73至83页.zones.json', import.meta.url);
const { content } = parseZonePack(readFileSync(sample, 'utf8'));
const items = content.pages.flatMap(p => p.zones.flatMap(q => [q, ...q.children ?? []]));
for (const q of items) {
  const a = q.teacher?.activity;
  if (a?.layout !== 'reasoning' || !a.material) continue;
  q.id = '独立题-' + a.task;
  const demos = q.explanation!.follow!.entries.map(e => {
    assert.ok(e.kind === 'lesson');
    return e.frames.at(-1)!.demo!;
  });
  const { methods } = q.explanation!;
  const { steps } = methods[0];
  const rejectOldTool = () => assert.throws(() => compileActivity(105, q), /主讲教具/);
  const writes = steps.flatMap(s => s.write ?? []);
  const update = (...values: string[]) => writes.forEach((w, i) => w.text = values[i]);
  if (a.task === 'pairs') {
    a.material = { factor: 8, factors: [3, 8, 4, 7, 5, 6, 2, 9] };
    const lines = a.material.factors.map(n => n + '×8=' + n * 8);
    demos.forEach((d, i) => d.splice(0, d.length, ...lines.slice(i - i % 2, i + 1)));
    update(...a.material.factors.map(n => String(n * 8)));
  } else if (a.task === 'intervals') {
    a.material = { words: { unit: '厘米', icon: 'dots' }, trees: 10, gap: 4, picture: ['圆点', 1, 10, 400, 300] };
    demos[0][0] = '4×9=36（厘米）';
    update('4', '9', '36', '厘米');
    const tool = steps[0].tool;
    assert.ok(tool?.kind === 'mark');
    const ninth = tool.items.pop()!;
    rejectOldTool();
    tool.items.push(ninth);
  } else if (a.task === 'patterns' && 'sides' in a.material) {
    a.material.words = { units: ['枚', '块'], icon: 'dots' };
    a.material.sides[1] = 9;
    demos[1].splice(0, 2, '9×9=81', '64+17=81');
    rejectOldTool();
    const tool = steps[2].tool;
    assert.ok(tool?.kind === 'work' && tool.board.mode === 'cards' && tool.board.layout.kind === 'layer');
    tool.board.layout.side = 8;
    steps[3].paper = demos[1].join('　');
  } else if (a.task === 'compare') {
    a.material = { words: { teams: ['一班', '二班'], item: '花', unit: '朵', action: '折', icon: 'dots' },
      students: 4, each: 8, more: 5 };
    demos[0].splice(0, 2, '8×4=32（朵）', '32朵');
    demos[1].splice(0, 3, '8×4=32（朵）', '32+5=37（朵）', '32朵，37朵');
    rejectOldTool();
    for (const step of steps) if (step.groups) {
      step.groups.each = 8;
      if (step.groups.to === 7) step.groups.to = 4;
    }
    steps.filter(s => s.paper).forEach((s, i) => s.paper = demos[1][i]);
  } else if (a.task === 'transfer') {
    a.material = { words: { from: '缆车', cabin: '车厢', cabinUnit: '节', to: '小船',
      passengers: '游客', unit: '位', vehicleUnit: '艘', icon: 'dots' }, cabins: 3, seats: 4, perCar: 3 };
    for (const [i, d] of demos.entries()) {
      d.splice(0, d.length, '4×3=12（位）', ...(i < 2 ? ['12位'] : ['12÷3=4（艘）', '12位，4艘']));
    }
    rejectOldTool();
    const tool = steps[0].tool;
    assert.ok(tool?.kind === 'ride');
    tool.seats = 3;
    for (const e of q.explanation!.follow!.entries.slice(2, 3)) {
      if (e.kind === 'lesson') e.frames[1].counts = ['二', '三', '四'];
    }
  } else if (a.task === 'price') {
    a.material = { words: { item: '信封', unit: '角', icon: 'dots' }, cups: 8, price: 6 };
    demos[0].splice(0, 2, '6×7+6=48（角）', '48角');
    rejectOldTool();
    for (const method of methods) for (const step of method.steps) {
      if (!step.share) continue;
      step.share.item = 'counter';
      step.share.total = 8;
      step.share.piles = step.share.piles.map(n => Math.min(4, n));
    }
  }
  // 换题面和页码后，原图和揭晓的格号都不能沿用。
  assert.throws(() => compileActivity(105, q), /教具编排/);
  for (const entry of q.explanation!.follow!.entries) delete entry.stage;
  addStage({ ...content, pages: [{ page: 105, printed: 100, name: '100', kind: '正文', base: 'a'.repeat(64), zones: [q] }] });
  const p = compileActivity(105, q);
  assert.ok(p.layout === 'reasoning');
  const pic = reasoningLayoutSteps(p, 0).picture;
  assert.ok(pic.kind === 'reasoning' && 'material' in pic);
  assert.deepEqual(pic.material, a.material);
  const answers = reasoningAnswers(p, writes)!;
  assert.ok(answers);
  if (p.task !== 'pairs') {
    const row = p.groups[0], values = row.map(id => answers.get(p.page + '.' + id)!);
    assert.equal(checkReasoning(p, 0, row, values).verdict, 'correct');
    const withUnit = (unit: string, i = 0) => checkReasoning(p, 0, row,
      values.map((s, j) => j === i ? i === 3 ? unit : s + '（' + unit + '）' : s)).verdict;
    if (p.task === 'intervals') {
      assert.equal(withUnit('cm', 3), 'correct');
      assert.equal(withUnit('米', 3), 'unit');
    }
    if (p.task === 'patterns') {
      assert.equal(withUnit('块', 1), 'correct');
      assert.equal(withUnit('颗'), 'unit');
    }
    if (p.task === 'compare' || p.task === 'price' || p.task === 'transfer') {
      const { stem, answers } = reasoningWork(p);
      assert.equal(withUnit(p.material.words.unit), 'correct');
      assert.equal(withUnit({ compare: '棵', price: '元', transfer: '人' }[p.task]), 'unit');
      if (p.task === 'compare') {
        assert.match(stem, /一班.*折了 8 朵花.*二班比一班多折了 5 朵花/);
        assert.deepEqual(answers[1], { label: '二班折了', unit: '朵' });
      } else if (p.task === 'transfer') {
        assert.match(stem, /缆车每节车厢可坐 4 位.*小船 3 位一艘/);
        assert.equal(answers[1].unit, '艘小船');
        assert.equal(withUnit('辆', 1), 'unit');
        assert.equal(withUnit('艘', 1), 'correct');
      } else assert.equal(answers[0].unit, '角');
    }
    if (p.task === 'transfer')
      assert.equal(checkReasoning(p, 0, row, ['4×3=12', '8÷2=4', '12', '4']).verdict, 'equation');
  }
  demos[0][0] = '0×0=0';
  assert.throws(() => compileActivity(105, q), /示范/);
}

const p = activities['84-3'];
assert.ok(p?.layout === 'tracks');
const track = structuredClone(p.material);
track.finish = track.scale = 12;
track.printedFirst = false;
track.runners.forEach((r, i) => r.stride = [2, 4, 6][i]);
track.comparisons = [{ first: 2, row: 0, end: 6 }];
track.measures = [{ row: 1, end: 12 }];
const material = trackMaterial.parse(track);
// 直接编译单题也要先核对图尺。没有跟学板书、步长和格数没变，都不能放行错尺。
assert.equal(checkTrackDemos(material, {}), true);
assert.equal(checkTrackDemos({ ...material, scale: 10 }, {}), false);
const unknown = { ...material, extraStep: 1 };
assert.equal(checkTrackDemos(unknown, {}), false);
assert.deepEqual(trackValues(material), [2, 4, 6, 8, 10, 12, 4, 8, 12, 6, 12, 3, 3]);
assert.deepEqual(trackLayoutSteps({ ...p, material }, 5).frames[0].action, { gesture: 'swipe', from: [655, 68], to: [763, 68] });
track.comparisons[0].end = 5;
assert.equal(trackMaterial.safeParse(track).success, false);
