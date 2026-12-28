/**
 * 每道数量关系和两问应用题都换题号、格名与材料。临时家庭里先交原题的答案，再改笔重交。
 * 只用手算的转写和模拟的识图回包，开放题刻意另提一个问题，不照抄讲解示例。
 */
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { withBookActivities } from '../src/memory/textbook-activities.ts';
import { compileActivity } from '../src/memory/textbook-activity-index.ts';
import { checkRelation } from '../src/runtime/journal/book-relation-grade.ts';
import { checkWord } from '../src/runtime/journal/book-word-grade.ts';
import { guideOnly, squareRule } from '../src/runtime/journal/book-grade-rules.ts';
import type { RelationPlan, WordPlan } from '../src/schema/book-activity.ts';
import { activityProblems, GuideActivitySchema } from '../src/schema/book-activity-source.ts';
import { publicActivity } from '../src/schema/book-illustration-source.ts';
import { printedCells } from '../src/schema/book-reasoning.ts';
import type { RelationModel } from '../src/schema/book-relations.ts';
import { relationLayoutSteps } from '../src/schema/book-relation-steps.ts';
import { wordLayoutSteps, wordWork } from '../src/schema/book-word-steps.ts';
import type { Look } from '../src/scenes/look.ts';
import { mathLesson, mathPaper } from './_book-math-paper.ts';
import { shop, samePrice } from './_book-shop.ts';
import { activities, guides } from './_book-current.ts';

type Plan = RelationPlan | WordPlan;
const question = (index: number, question: string, expression: string, written = '', unit = '元') =>
  ({ index, question, expression, written, unit, verdict: 'correct' });
type Reply = { fixed: string; open?: ReturnType<typeof question>[] };
type Example = { model: RelationModel; before?: Reply; after?: Reply; printed?: string[] };
const examples: Record<string, Example> = {
  '43-1': {
    model: { kind: 'divide', mode: 'price', item: '拖把', total: 24, parts: 4, units: ['把'] },
    printed: ['24', '4', '24', '6'],
    before: { fixed: '15 3 15÷3=5元 5 15 5 15÷5=3个 3' },
    after: { fixed: '24 4把 24÷4=6元 6 24 6元 24÷6=4把 4把' },
  },
  '44-1': { model: { kind: 'contrast', item: '彩笔', total: 32, parts: 4, unit: '支' } },
  '44-2': {
    model: { kind: 'compare', item: '图画本', units: ['本'], packs: [[3, 18], [4, 20]] },
    before: { fixed: '4 5 5双' }, after: { fixed: '6元 5元 4本' },
  },
  '44-4': { model: { kind: 'brushes', item: '画笔', each: 3, groups: 8, unit: '支', groupUnit: '盒' } },
  '44-5': {
    model: { kind: 'rules', expressions: ['4÷4', '7÷1', '3÷3', '2÷1', '6÷6', '8÷1'], examples: [4, 5] },
    printed: ['1', '7', '1', '2', '1', '8'],
    before: { fixed: '1 2 1 3 1 6 2÷2=1 2÷1=2 3÷3=1 3÷1=3' },
    after: { fixed: '1 7 1 2 1 8 6÷6=1 6÷1=6 9÷9=1 9÷1=9' },
  },
  '45-1': {
    model: { kind: 'family', item: '花', each: 4, groups: 3, unit: '朵', groupUnit: '束', picture: ['鲜花', 20, 30, 480, 240] },
    printed: '4 3 12 12 4 3 12 3 4'.split(' '),
    before: { fixed: '5 4 20 20 5 4 20 4 5' }, after: { fixed: '3 4 12 12 3 4 12 4 3' },
  },
  '45-2': {
    model: { kind: 'divide', mode: 'share', item: '水杯', total: 42, parts: 7, units: ['个', '只'], group: '组', groupUnits: ['组', '个组'] },
    before: { fixed: '15÷3=5个班 5 15÷5=3个 3' }, after: { fixed: '42÷7=6组 6组 42÷6=7只 7个' },
  },
  '45-3': {
    model: { kind: 'split', total: 30, parts: 6, token: '糖', units: ['颗', '粒'], picture: ['糖果', 10, 10, 400, 500] },
    printed: ['30', '÷', '6', '5', '颗'],
    before: { fixed: '12 ÷ 3 4 元' }, after: { fixed: '30 ÷ 6 5 粒' },
  },
  '45-4': {
    model: { ...shop, items: [{ ...shop.items[0], price: 7 }, shop.items[1], shop.items[2]],
      questions: [shop.questions[0], { kind: 'quantity', item: 1, budget: 21, form: 'equation' }, shop.questions[2]] },
    before: { fixed: '5×6=30 30 24÷4=6 6', open: [question(2, '24元可以买几顶帽子', '24÷6', '4顶', '顶')] },
    after: { fixed: '3×7=21元 21 21÷3=7枝 7支', open: [question(2, '20元能买几本练习本', '20÷4', '5本', '本')] },
  },
  '45-5': { model: { kind: 'draw', cols: 6, rows: 5 } },
  '99-1': {
    model: { kind: 'compare', item: '纸杯', units: ['只', '个'], packs: [[3, 15], [1, 4], [2, 6]], buy: 6 },
    before: { fixed: '20 12 16 1' }, after: { fixed: '30 24 18 2个' },
  },
  '99-2': {
    model: { kind: 'ask', item: '彩笔', buyer: '小兰', unit: '支', total: 28, count: 4, more: 6 },
    printed: ['一支彩笔多少钱', '买六支这样的彩笔要多少钱'],
    before: { fixed: '', open: [question(0, '每个蛋糕多少元', '24÷3'), question(1, '买9个蛋糕多少钱', '8×9')] },
    after: { fixed: '', open: [question(0, '一支彩笔要多少元', '28÷4'), question(1, '买6支彩笔多少钱', '6×7')] },
  },
  '99-3': {
    model: { ...samePrice, items: [{ name: '水杯', price: 6, units: ['个'] }, { name: '铅笔', price: 3, units: ['支'] }, shop.items[2]],
      questions: [samePrice.questions[0],
        { kind: 'cost', item: 1, count: 8, form: 'equation', observe: true, equivalent: { name: '书包', units: ['只'] } },
        samePrice.questions[2],
        { kind: 'pose', prompt: '再提一个用乘法解决的问题。', operation: 'multiply', example: { item: 2, count: 5 }, observe: true }] },
    printed: ['24元'],
    before: { fixed: '8×5=40 40 5×9=45 45 45', open: [question(3, '买4个羽毛球多少钱', '3×4', '12元')] },
    after: { fixed: '6×3=18 18 8×3=24 24 24元', open: [question(3, '买3本练习本多少钱', '3×4', '12元')] },
  },
};

const words: Record<WordPlan['model'], [WordPlan['numbers'], WordPlan['material'], string, string]> = {
  pencils: [[4, 3, 6], { item: '牛奶', units: ['瓶'], target: '小朋友', targetUnit: '位', container: '箱', labels: ['共有', '每人得到'], icon: 'dot' },
    '6×4=24支 24÷8=3支 24 3', '3×4=12瓶 4÷2=2瓶 12 2'],
  caps: [[24, 4, 3], { item: '珠子', units: ['颗', '粒'], target: '手链', targetUnit: '串', labels: ['可以串', '每串用'], icon: 'dot' },
    '36÷6=6条 36÷4=9个 6 9', '24÷4=6串 24÷3=8粒 6 8'],
  prices: [[30, 6, 4], { item: '本子', units: ['本'], target: '字典', targetUnit: '本', labels: ['一本本子', '一本字典'], icon: 'dot' },
    '27÷9=3元 3+3=6元 3 6', '30÷6=5元 4+30÷6=9元 5 9'],
  pots: [[42, 7, 5], { item: '彩旗', units: ['面'], target: '方阵', targetUnit: '个', labels: ['要摆', '用了'], icon: 'dot' },
    '63÷9=7个 8×7=56盆 7 56', '42÷7=6个方阵 42-6×2=30面 6 30'],
};

function replace(zone: string, plan: Plan): Omit<Example, 'model'> {
  if (plan.layout === 'word') {
    const [numbers, material, before, after] = words[plan.model];
    Object.assign(plan, { numbers, material });
    return { before: { fixed: before }, after: { fixed: after }, printed: [] };
  }
  if (plan.model.kind === 'reflection') {
    const m = plan.model;
    m.opening = '想想昨天';
    m.rows[0] = { label: '我能数清楚', y: m.rows[0].y - 4, thought: '我数了……' };
    return {};
  }
  const variant = examples[zone];
  plan.model = variant.model;
  return variant;
}

function board(plan: Plan, i: number) {
  const layout = plan.layout === 'relations' ? relationLayoutSteps(plan, i) : wordLayoutSteps(plan, i);
  for (const { action } of layout.frames) if (action) {
    for (const [x, y] of action.gesture === 'tap' ? [action.from] : [action.from, action.to])
      assert.ok(x > 0 && x < 800 && y > 0 && y < 340);
  }
  return layout.picture;
}

const look = ({ fixed, open }: Reply): Look => async ({ prompt }) => ({
  ok: true, ms: 1, text: prompt.includes('开放题') ? JSON.stringify({ rows: open }) : fixed.split(' ').join('\n'),
});
const root = await mkdtemp(join(tmpdir(), 'book-replace-'));
let total = 0, papers = 0, fields = 0, entries = 0;
try {
  for (const [zone, original] of Object.entries(activities)) {
    if (original.layout !== 'word' && original.layout !== 'relations') continue;
    const p = structuredClone(original), id = '另编' + (++total);
    const { printed = [], before, after } = replace(zone, p);
    p.groups = p.groups.map((row, i) => row.map((_, j) => id + '格' + i + '-' + j));
    p.page += 200;
    const onPage = printedCells(p);
    assert.equal(onPage.length, printed.length, zone);
    const sheet = mathLesson(id, p, onPage.map((at, i) => ({ at, text: printed[i] })));
    const q = sheet.zones[0], a = q.teacher!.activity!, script = q.explanation!;
    assert.deepEqual(GuideActivitySchema.parse(a), a);
    assert.deepEqual(activityProblems(q), [], zone);
    assert.deepEqual(publicActivity(a, script), a);
    assert.equal(GuideActivitySchema.safeParse({ ...a, answer: 3 }).success, false);
    const pictures = p.starts.map((_, i) => board(p, i));
    entries += pictures.length;
    fields += p.groups.flat().length;
    assert.notDeepEqual(pictures, original.starts.map((_, i) => board(original, i)), zone);
    if (p.layout === 'relations' && p.model.kind === 'reflection') {
      // 有的册把涂花自评单独编成题组，仍按每行一个入口播放，不给个人感受配答案。
      const group = mathLesson(zone, original, []).zones[0];
      assert.ok(group.explanation!.follow?.entries.every(e => e.stage));
      const compiled = compileActivity(original.page, { ...group, kind:'group' }, null, 'a'.repeat(64));
      assert.deepEqual(compiled.starts, original.starts);
      assert.deepEqual(compiled.groups, []);
      assert.throws(() => compileActivity(original.page, { ...group, kind:'figure' }, null, 'a'.repeat(64)), /无效的互动题/);
      const first = pictures[1];
      assert.ok(first.kind === 'relations' && first.display === 'memory' && first.thought === '我数了……');
    } else {
      const follow = structuredClone(guides[zone]);
      assert.equal(publicActivity(a, { ...script, follow }), undefined, zone + ' 旧示范不能沿用');
    }
    // 只换量词，数字保持正确。示范、卷面和批改必须同时跟着新单位走。
    if (zone === '44-2' || zone === '99-2') {
      const old = mathLesson(zone, original, []).zones[0], activity = old.teacher!.activity!;
      assert.ok(activity.layout === 'relations');
      const script = old.explanation!;
      assert.ok(publicActivity(activity, script));
      const m = activity.model;
      if (m.kind === 'ask') m.unit = '支';
      else if (m.kind === 'compare' && 'units' in m) m.units = ['本'];
      assert.equal(publicActivity(activity, script), undefined);
    }
    if (p.layout === 'relations' && p.model.kind === 'compare') {
      const price = p.model.packs.length;
      const best = price === 2 ? '4' : '2';
      assert.equal(checkRelation(p.model, price, ['格'], [best + '双'], [best]).verdict, 'unit');
    }
    if (p.layout === 'word') {
      if (p.model === 'caps') {
        const written = after!.fixed.replace('8粒', '8个').split(' ');
        assert.deepEqual(checkWord(p, p.groups.flat(), written), { verdict: 'unit', corrections: [p.groups[0][1]] });
      }
      assert.deepEqual(wordWork(p).map(r => r.label), p.material.labels);
      assert.ok(a.layout === 'word');
      const missing = { ...a, material: undefined };
      assert.equal(publicActivity(missing, script), undefined);
      assert.equal(GuideActivitySchema.safeParse({ ...a, material: { ...p.material, units: ['支|本'] } }).success, false);
    }
    await withBookActivities({ [id]: p }, async () => {
      const rule = squareRule(sheet, id);
      assert.equal(guideOnly(sheet, id), !after, zone);
      if (!before || !after) return assert.equal(rule, undefined);
      papers++;
      assert.ok(rule?.edition, zone);
      const page = mathPaper(root, rule);
      await page.save();
      const old = await page.submit(look(before));
      assert.equal(old.medal, false, zone);
      // 模拟识图仍把旧商品、旧算式判对时，服务不能采信这次回包。
      if (before.open) {
        assert.equal(old.verdict, 'unavailable', zone);
        assert.deepEqual(old.passed, [], zone);
      } else assert.ok(old.corrections?.length, zone + ' 旧答案须实际判为待修改 ' + JSON.stringify(old));
      for (const item of page.items) item.strokes[0][0][0] += 35;
      await page.save();
      const result = await page.submit(look(after));
      assert.equal(result.medal, true, zone + JSON.stringify(result));
      assert.equal((await page.status()).medal, true, zone);
    });
  }
} finally {
  await rm(root, { recursive: true, force: true });
}
assert.deepEqual([total, papers], [20, 14]);
console.log('换题', { total, entries, papers, fields });
