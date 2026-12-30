/**
 * 给拼图表格、花瓣整式、染花和口诀留空各编一道新题。底稿、跟学板书和孩子交卷分别手填，
 * 避免拿生成的答案验证同一段算法。用临时家庭检查换数后的判题和重进。
 */
import { handwritingPaper } from './_book-independent.ts';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { compileActivity } from '../src/memory/textbook-activity-index.ts';
import { logicalCells } from '../src/schema/book-activity.ts';
import { withBookActivities } from '../src/memory/textbook-activities.ts';
import { squareRule } from '../src/runtime/journal/book-grade-rules.ts';
import { type MultiplesPlan } from '../src/schema/book-activity.ts';
import { GuideActivitySchema } from '../src/schema/book-activity-source.ts';
import { lessonDrawing } from '../src/schema/book-lesson-steps.ts';
import { drawingFollow } from './_book-layout.ts';
import { mathLesson, mathPaper } from './_book-math-paper.ts';

type Example = {
  motif: MultiplesPlan['motif']; factor: number; material?: MultiplesPlan['material']; gaps?: string[];
  rows: string[]; demos: string[]; answers: string; old: string;
};
const examples: Example[] = [
  {
    motif: 'tangram', factor: 4, material: { unit: '幅', item: '拼画', table: ['拼画数', '色块数'] },
    rows: ['8 8 8 得八', '12 12 3 12 十二', '16 16 十六'],
    demos: ['一四得四 4×1=4 1×4=4', '二四得八 4×2=8 2×4=8', '三四十二 4×3=12 3×4=12', '四四十六 4×4=16'],
    answers: '8 8 8 得八 12 12 3 12 十二 16 16 十六', old: '14',
  },
  {
    motif: 'petals', factor: 5, material: { unit: '朵', item: '桃花' },
    rows: ['10 10 一十', '15 5 × 3 15 3 × 5 15 三五十五', '20 5 × 4 20 4 × 5 20 四五二十', '25 5 × 5 25 五五二十五'],
    demos: ['一五得五 5×1=5 1×5=5', '二五一十 5×2=10 2×5=10', '三五十五 5×3=15 3×5=15', '四五二十 5×4=20 4×5=20', '五五二十五 5×5=25'],
    answers: '10 10 一十 15 5×3=15 3×5=15 三五十五 20 5×4=20 4×5=20 四五二十 25 5×5=25 五五二十五', old: '16',
  },
  {
    motif: 'plum', factor: 3, material: { unit: '朵', item: '小花' },
    rows: ['2 6 2 6 得六', '9 3 9 得九'],
    demos: ['一三得三 3×1=3 1×3=3', '二三得六 3×2=6 2×3=6', '三三得九 3×3=9'],
    answers: '2 6 2 6 得六 9 3 9 得九', old: '9',
  },
  {
    motif: 'recall', factor: 6, gaps: ['四六_', '_六十八', '一六_'], rows: ['二十四 三 得六'],
    demos: ['四六（二十四） 4×6=24', '（三）六十八 3×6=18', '一六（得六） 1×6=6'],
    answers: '二十四 三 得六', old: '四十',
  },
];

const root = await mkdtemp(join(tmpdir(), 'cotutor-multiples-'));
try {
  for (const [index, { motif, factor, material, gaps, rows, demos, answers, old }] of examples.entries()) {
    const zone = '新口诀' + index, values = rows.map(row => row.split(' '));
    const groups = values.map((row, i) => row.map((_, j) => zone + '第' + i + '行' + j));
    const ids = groups.flat(), starts = demos.map((_, i) => i);
    const plan: MultiplesPlan = {
      layout: 'multiples', page: 141 + index, kind: 'example', method: '看图读口诀', heading: '看图编口诀。', badge: '练',
      motif, factor, groups, starts, fields: starts.map(i => gaps ? [i] : groups[Math.max(i - 1, 0)].map(k => ids.indexOf(k))),
      ...(gaps ? { gaps } : { material, picture: ['一排实物', 60, 70, 850, 260] }),
      ...(motif === 'petals' && { lines: [groups[1].slice(1, 5), groups[1].slice(5, 9), groups[2].slice(1, 5),
        groups[2].slice(5, 9), groups[3].slice(1, 5)] }),
    };
    plan.paper = handwritingPaper(groups.map(g => logicalCells(plan, g)));
    await withBookActivities({ [zone]: plan }, async () => {
      const writes = values.flat().map((text, i) => ({ at: ids[i], text }));
      const sheet = mathLesson(zone, plan, writes), [q] = sheet.zones;
      q.teacher!.activity = GuideActivitySchema.parse(q.teacher!.activity);
      const script = q.explanation!;
      script.follow = drawingFollow(zone, starts.map(i => '入口' + i), demos.map(d => d.split(' ')));
      assert.deepEqual(compileActivity(sheet.page, q), plan);
      for (const start of starts) {
        const picture = lessonDrawing(zone, start)?.picture;
        assert.ok(picture?.kind === 'multiples' && picture.factor === factor);
      }
      const rule = squareRule(sheet, zone);
      assert.ok(rule, zone);
      const current = answers.split(' ');
      assert.deepEqual([...rule.answers.values()], current);
      const page = mathPaper(root, rule);
      await page.save();
      const submit = (read: string[]) => page.submit(async () => ({ ok: true, text: read.join('\n'), ms: 1 }));
      const first = await submit([old, ...current.slice(1)]);
      assert.equal(first.medal, false);
      assert.deepEqual(first.passed, page.ids.slice(1));
      assert.equal((await submit([current[0]])).medal, true);
      assert.equal((await page.status()).medal, true);
      writes[0].text = old;
      assert.equal(squareRule(sheet, zone), undefined);
      writes[0].text = values[0][0];
      const firstEntry = script.follow.entries[0];
      assert.ok(firstEntry.kind === 'lesson');
      firstEntry.frames.at(-1)!.demo![0] = '七七四十九';
      assert.throws(() => compileActivity(sheet.page, q), /图示口诀/);
    });
  }
} finally {
  await rm(root, { recursive: true, force: true });
}
