#!/usr/bin/env node
/** 针对一批数学源稿复测选法与迁移。开发者传 --pack <编译包> --cases <合成用例.json> --out <空目录>。
 * 默认只生成材料。--live-brain 每条选法线索调用一次老师，每道新题三个独立学生会话。
 * 不发送原件、家庭资料或整份源稿。选法试验只观察老师的文字建议，不替代孩子端点播和真实试学。 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { z } from 'zod';
import { parseZonePack } from '../src/memory/textbook-pack.ts';
import { parseActivity, renderTutorSection } from '../src/runtime/activity.ts';
import { guideEnd, walkZones } from '../src/schema/index.ts';
import { askStudent } from './_book-student.mjs';

const { values } = parseArgs({ options: {
  pack: { type: 'string' }, cases: { type: 'string' }, out: { type: 'string' }, 'live-brain': { type: 'boolean' },
} });
const { pack, cases, out } = values;
assert(pack && cases && out, '需要 --pack、--cases 和 --out');
const read = path => readFileSync(path, 'utf8');
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const text = z.string().trim().min(1);
const input = z.strictObject({
  source: z.string().regex(/^[0-9a-f]{64}$/),
  transfer: z.array(z.strictObject({
    zone: text, method: text, hit: text.optional(), original: text, first: text,
    fresh: text, expected: z.int().nonnegative(), check: text,
  })),
  choice: z.array(z.strictObject({ zone: text, original: text, first: text, check: text })),
}).parse(JSON.parse(read(cases)));
const unit = parseZonePack(read(pack));
assert.equal(input.source, unit.content.source.sha256, '教材版本不匹配');
const zones = new Map();
for (const p of unit.content.pages) walkZones(p.zones, z => { if (z.explanation) zones.set(z.id, z); });
const student = '模拟小学二年级孩子的第一答。根据自己已经会的内容，用一两句说出新题怎么想、结果表示什么。拿不准可以说不知道。最后一行单独写阿拉伯数字结果或“不知道”。';
const teacher = renderTutorSection(parseActivity(read(new URL('../grades/grade-2/agents/math-tutor/activities/课本.md', import.meta.url))).activity);
assert(teacher);
const trials = [];
for (const t of input.choice) {
  const prep = zones.get(t.zone)?.teacher?.prep;
  assert(prep?.length, '缺少备课 ' + t.zone);
  const prompt = ['只做文字选法试验。题目是「' + t.original + '」', '备课见下。', JSON.stringify(prep),
    '孩子说「' + t.first + '」', '先写建议的讲法编号，或写「不播放」。再写此时对孩子说的一句话。'].join('\n');
  trials.push({ zone: t.zone, group: 'choice', system: teacher, prompt, check: t.check });
}
for (const t of input.transfer) {
  const m = zones.get(t.zone)?.explanation.methods.find(x => x.id === t.method);
  assert(m, '找不到讲法 ' + t.zone + ' ' + t.method);
  const from = t.hit ? m.steps.findIndex(s => s.hit === t.hit) : 0;
  const hint = guideEnd(m.steps, from, 'hint'), full = guideEnd(m.steps, from, 'part');
  assert(from >= 0 && hint && full && hint < full, '小问未分段 ' + t.zone);
  for (const [group, end] of [['alone', from], ['hint', hint], ['full', full]]) {
    const speech = m.steps.slice(from, end).map(s => s.say).join('');
    const prompt = ['原题是「' + t.original + '」', '你刚才说「' + t.first + '」',
      ...(speech ? ['老师说「' + speech + '」'] : []), '现在换一道新题，自己试。「' + t.fresh + '」'].join('\n');
    trials.push({ zone: t.zone, method: m.id, from, end, group, system: student, prompt, expected: t.expected, check: t.check });
  }
}
assert(trials.length, '请至少给一条用例');
mkdirSync(out, { recursive: true });
assert.equal(readdirSync(out).length, 0, '请用新的空目录');
const save = (name, data) => writeFileSync(join(out, name + '.json'), JSON.stringify(data, null, 2) + '\n');
const digest = sha(JSON.stringify(trials));
save('materials', { digest, pack: unit.sha256, trials });
console.log('共', trials.length, '条，材料摘要', digest);
if (values['live-brain']) {
  const results = [];
  for (const [index, t] of trials.entries()) {
    const { model, speech } = await askStudent(t.system, t.prompt);
    const last = speech.split('\n').at(-1).normalize('NFKC').trim();
    const numberMatches = t.expected === undefined || !/^\d+$/.test(last) ? null : Number(last) === t.expected;
    results.push({ index, zone: t.zone, group: t.group, model, speech, numberMatches });
    save('results', { digest, results });
    console.log(t.zone, t.group, model, speech);
  }
}
