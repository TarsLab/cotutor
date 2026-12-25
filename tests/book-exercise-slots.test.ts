/**
 * 逐项练习跨单元换题。原笔顺序故意和讲解顺序不同，手列预期值，防止画面、识图和批改一起错行。
 * 第一个讲解入口可以只是观察，最后一个也可以回看第一项，二者都不占新格。
 */
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { withBookActivities } from '../src/memory/textbook-activities.ts';
import { squareRule } from '../src/runtime/journal/book-grade-rules.ts';
import type { LengthLessonPlan, SharingLessonPlan, TimesLessonPlan } from '../src/schema/book-activity.ts';
import { activityProblems, GuideActivitySchema, lessonLayout } from '../src/schema/book-activity-source.ts';
import { distanceLayoutSteps, distanceReveal } from '../src/schema/book-distance-steps.ts';
import { itemRows, orderValues } from '../src/schema/book-exercise-slots.ts';
import { publicActivity } from '../src/schema/book-illustration-source.ts';
import { printedCells } from '../src/schema/book-reasoning.ts';
import { pageParts } from '../src/schema/book-squares.ts';
import { mathLesson, mathPaper } from './_book-math-paper.ts';

function sheet(page: number, intro = false, revisit = false) {
  const fields = [[3], [0], [4], [2], [1]];
  if (intro) fields.unshift([]);
  if (revisit) fields.push([]);
  const starts = fields.map((_, i) => i);
  return { page, kind: 'problem' as const, method: '比较', starts, fields, sequence: starts,
    heading: '写一写。', badge: '二', groups: [['甲'], ['乙', '丙'], ['丁', '戊']] };
}

const root = await mkdtemp(join(tmpdir(), 'book-items-'));
type Plan = LengthLessonPlan | SharingLessonPlan | TimesLessonPlan;
async function exercise(p: Plan, expected: string[], promptOrder: RegExp, wrong: string, units?: string[]) {
  const zone = '新练习' + p.page;
  await withBookActivities({ [zone]: p }, async () => {
    const ids = p.groups.flat();
    const writes = printedCells(p).map(at => ({ at, text: expected[ids.indexOf(at)] }));
    const lesson = mathLesson(zone, p, writes), q = lesson.zones[0], a = q.teacher!.activity!;
    const visible = structuredClone(a);
    if (units && a.layout === 'lengthLesson') {
      a.distanceKey = units;
      assert.ok(!GuideActivitySchema.safeParse({ ...a, distanceKey: units.slice(1) }).success);
    }
    assert.deepEqual(GuideActivitySchema.parse(a), a);
    assert.deepEqual(activityProblems(q), []);
    assert.deepEqual(publicActivity(a, q.explanation!), visible);
    assert.deepEqual(itemRows(p).map(row => row.map(s => s.item)), [[1], [4, 3], [0, 2]]);
    const rule = squareRule(lesson, zone);
    assert.ok(rule?.edition, p.task);
    assert.deepEqual([...rule.answers.values()], expected);
    const paper = mathPaper(root, rule);
    assert.deepEqual(pageParts(zone).map(part => part.cells), p.fields.map(row => row.map(j => paper.ids[j])));
    if (p.layout === 'lengthLesson' && p.task === 'units') {
      const i = p.fields.length - 1;
      assert.deepEqual(distanceReveal(p, i, distanceLayoutSteps(p, i).frames.length - 1), [paper.ids[3]]);
    }
    const seen = (text: string) => ({ ok: true as const, ms: 1, text });
    await paper.save();
    const result = await paper.submit(async ({ prompt }) => {
      assert.match(prompt, promptOrder);
      const texts = expected.slice();
      texts[3] = wrong;
      return seen(texts.join('\n'));
    });
    assert.deepEqual(result.corrections, [paper.ids[3]], p.task + JSON.stringify(result));
    const retry = paper.items[3];
    retry.strokes[0][0][0] += 40;
    await paper.save([retry]);
    assert.equal((await paper.submit(async () => seen(expected[3]), [retry])).medal, true);
    assert.equal((await paper.status()).medal, true);

    const bad = structuredClone(q), fields = bad.teacher!.activity!.fields;
    [fields[0], fields[1]] = [fields[1], fields[0]];
    if (!units) fields[0] = fields[1];
    assert.ok(activityProblems(bad).length);
    const stale = structuredClone(q), activity = stale.teacher!.activity!;
    const list = lessonLayout(activity)?.list;
    assert.ok(list && (activity.layout === 'timesLesson' || activity.layout === 'sharingLesson' || activity.layout === 'lengthLesson'));
    const material = activity.material![list.key];
    assert.ok(Array.isArray(material));
    material.pop();
    if (activity.layout === 'lengthLesson') activity.distanceKey?.pop();
    assert.ok(activityProblems(stale).length);
  });
}

try {
  await exercise({ ...sheet(128), layout: 'timesLesson', task: 'repeated',
    material: { rows: [[7, 2], [5, 3], [14, 2], [3, 8], [3, 12]] } },
  ['15', '36', '24', '14', '28'], /5×3.*3×12.*3×8.*7×2.*14×2/s, '9');
  await exercise({ ...sheet(129), layout: 'timesLesson', task: 'mixed',
    material: { expressions: ['6×7-18', '3×6', '5×4-20', '3×8+16', '5×1'] } },
  ['18', '5', '40', '24', '0'], /3×6.*5×1.*3×8\+16.*6×7-18.*5×4-20/s, '23');
  await exercise({ ...sheet(130), layout: 'timesLesson', task: 'chains',
    material: { expressions: ['2×3+5', '7×6−9', '2×9-4', '4×4+6', '3×5+5'] } },
  ['33', '20', '22', '11', '14'], /7×6−9.*3×5\+5.*4×4\+6.*2×3\+5.*2×9-4/s, '9');
  await exercise({ ...sheet(131), layout: 'timesLesson', task: 'signs',
    material: { rows: [[3, 3, 6], [3, 3, 9], [4, 3, 12], [2, 6, 12], [6, 4, 2]] } },
  [...'×−×+×'], /3○3=9.*6○4=2.*2○6=12.*3○3=6.*4○3=12/s, '×');
  await exercise({ ...sheet(132), layout: 'sharingLesson', task: 'operators',
    material: { rows: [[12, 4, 3], [18, 6, 3], [24, 6, 18], [25, 5, 30], [6, 4, 24]] } },
  [...'÷×+÷−'], /18○6=3.*6○4=24.*25○5=30.*12○4=3.*24○6=18/s, '×');
  await exercise({ ...sheet(133), layout: 'sharingLesson', task: 'covered', extra: true, pencil: 500,
    material: { expressions: ['12÷□=3', '□÷3=6', '16÷4=□', '□×5=20', '6×□=36'] } },
  ['18', '6', '4', '4', '4'], /□÷3=6.*6×□=36.*□×5=20.*12÷□=3.*16÷4=□/s, '6');
  await exercise({ ...sheet(134), layout: 'lengthLesson', task: 'compare', material: { pairs: [
    [2, '米', 10, '厘米'], [100, '厘米', 1, '米'], [4, '米', 7, '米'], [6, '厘米', 8, '厘米'], [4, '米', 9, '厘米'],
  ] } }, [...'＝＞＜＞＜'], /100厘米和1米.*4米和9厘米.*6厘米和8厘米.*2米和10厘米.*4米和7米/s, '＜');
  const labels = ['课桌高70', '大树高5', '铅笔长14', '门高2', '水瓶高20'];
  const icons = ['课桌', '大树', '铅笔', '门', '水瓶'] as const;
  const examples = icons.map((icon, i) => ({ icon, label: labels[i], width: 210, height: 132, vertical: i !== 2 }));
  for (const [i, task] of (['units', 'objects', 'chooseUnit'] as const).entries()) {
    await exercise({ ...sheet(135 + i, true, task === 'units'), layout: 'lengthLesson', task, material: { examples } },
      ['米', '厘米', '米', '厘米', '厘米'], /大树高5.*水瓶高20.*门高2.*课桌高70.*铅笔长14/s, '米', ['厘米', '米', '厘米', '米', '厘米']);
  }
} finally {
  await rm(root, { recursive: true, force: true });
}

assert.deepEqual(orderValues([0, 0], ['甲', '乙']), []);
assert.deepEqual(orderValues([1, 2], ['甲', '乙']), []);
