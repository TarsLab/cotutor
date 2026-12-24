/** 同构题换编号、条件和跟学示范，验证教具与批改取到同一份题面。 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { compileActivity } from '../src/memory/textbook-activity-index.ts';
import { parseZonePack } from '../src/memory/textbook-pack.ts';
import { checkReasoning, reasoningAnswers } from '../src/runtime/journal/book-reasoning-grade.ts';
import { checkTrackDemos, trackMaterial } from '../src/schema/book-exercise-material.ts';
import { reasoningLayoutSteps } from '../src/schema/book-reasoning-steps.ts';
import { bookPlan } from '../src/schema/book-activity.ts';
import { trackLayoutSteps, trackValues } from '../src/schema/book-track-steps.ts';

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
  const writes = q.explanation!.methods[0].steps.flatMap(s => s.write ?? []);
  const update = (...values: string[]) => writes.forEach((w, i) => w.text = values[i]);
  if (a.task === 'pairs') {
    a.material = { factor: 8, factors: [3, 8, 4, 7, 5, 6, 2, 9] };
    const lines = a.material.factors.map(n => n + '×8=' + n * 8);
    demos.forEach((d, i) => d.splice(0, d.length, ...lines.slice(i - i % 2, i + 1)));
    update(...a.material.factors.map(n => String(n * 8)));
  } else if (a.task === 'intervals') {
    a.material = { trees: 10, gap: 4, picture: ['树', 1, 10, 400, 300] };
    demos[0][0] = '4×9=36（米）';
    update('4', '9', '36', '米');
  } else if (a.task === 'patterns' && 'sides' in a.material) {
    a.material.sides[1] = 9;
    demos[1].splice(0, 2, '9×9=81', '64+17=81');
  } else if (a.task === 'compare') {
    a.material = { students: 4, each: 8, more: 5 };
    demos[0].splice(0, 2, '8×4=32（棵）', '32棵');
    demos[1].splice(0, 3, '8×4=32（棵）', '32+5=37（棵）', '32棵，37棵');
  } else if (a.task === 'transfer') {
    a.material = { cabins: 3, seats: 4, perCar: 3 };
    for (const d of demos.slice(2)) d.splice(1, 2, '12÷3=4（辆）', '12人，4辆');
    for (const e of q.explanation!.follow!.entries.slice(2, 3)) {
      if (e.kind === 'lesson') e.frames[1].counts = ['二', '三', '四'];
    }
  } else if (a.task === 'price') {
    a.material = { cups: 8, price: 6 };
    demos[0].splice(0, 2, '6×7+6=48（元）', '48元');
  }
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
    if (p.task === 'transfer')
      assert.equal(checkReasoning(p, 0, row, ['4×3=12', '8÷2=4', '12', '4']).verdict, 'equation');
  }
  demos[0][0] = '0×0=0';
  assert.throws(() => compileActivity(105, q), /示范/);
}

const p = bookPlan('84-3');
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
