/**
 * 逐项练习换稿测试。截取原题的若干道小题，连同格名、逐问备课、主讲和跟学一起保留。
 * 只给临时副本用。列长不等时保留每列的开头，避免把第一列的末尾当作第二列的开头。
 */
import assert from 'node:assert/strict';
import { handwritingPaper } from './_book-independent.ts';
import { lessonLayout } from '../src/schema/book-activity-source.ts';
import type { PackedZone } from '../src/schema/index.ts';

export function shortenExercises(q: PackedZone, lengths: number[]) {
  const a = q.teacher!.activity!, e = q.explanation!, parts = q.teacher!.teaching!.parts;
  const ids = a.groups.flat(), entries = e.follow!.entries, steps = e.methods[0].steps;
  const starts = steps.flatMap((s, i) => !i || s.hit ? [i] : []);
  assert.equal(e.methods.length, 1);
  assert.ok(lengths.length && lengths.every(n => n > 0));
  const count = lengths.reduce((n, k) => n + k, 0);
  const list = lessonLayout(a)?.list;
  const offset = list && list.intro ? 1 : 0;
  // 末尾的自拟问题用一个入口同时收提问和答数。截短时只从前面的计算中取题。
  const pose = a.layout === 'practice' && a.task === 'factsLife';
  assert.ok(count <= ids.length - (pose ? 2 : 0));
  assert.equal(ids.length + offset + (list?.revisit ? 1 : 0) - Number(pose), starts.length);
  let indices = ids.map((_, i) => i).slice(0, count);
  if (list && (a.layout === 'timesLesson' || a.layout === 'sharingLesson' || a.layout === 'lengthLesson')) {
    const data = a.material![list.key];
    assert.ok(Array.isArray(data));
    data.length = count;
    if (a.layout === 'lengthLesson' && a.distanceKey) a.distanceKey.length = count;
  } else if (a.layout === 'machine') {
    let offset = 0;
    indices = [];
    a.machines = a.machines!.slice(0, lengths.length);
    for (const [i, m] of a.machines.entries()) {
      const size = m.inputs.length;
      m.inputs = m.inputs.slice(0, lengths[i]);
      indices.push(...m.inputs.map((_, j) => offset + j));
      offset += size;
    }
    assert.equal(indices.length, count);
  } else if (a.layout === 'family') {
    assert.equal(count % 3, 0);
    a.facts.length = count / 3;
  } else if (a.layout === 'missing') a.equations!.length = count;
  else if (a.layout === 'arithmetic') {
    a.expressions.length = count;
    a.sequence.length = count;
  } else if (a.layout === 'practice' && a.material) {
    if (a.task === 'symbols' && 'pairs' in a.material) a.material.pairs.length = count;
    else if (a.task === 'mixed' && 'expressions' in a.material) a.material.expressions.length = count;
    else if (a.task === 'factsLife' && 'instructions' in a.material) {
      const m = a.material;
      m.expressions.length = count;
      if (m.models) m.models.length = count;
      m.instructions = [...m.instructions.slice(0, lengths.length), m.instructions.at(-1)!];
    } else if (a.task === 'lengthUnits' && 'scenes' in a.material) {
      const m = a.material;
      m.scenes.length = count;
      a.measureUnits!.length = count;
      m.words!.icons.length = lengths.length;
      const lines = m.words!.lines;
      const last = lines.findIndex((_, i) => lines.slice(0, i + 1).join('').split('_').length === count + 1);
      assert.ok(last >= 0, '在整句结束处截断');
      lines.length = last + 1;
    } else throw Error('只能取逐项练习');
    a.sequence.length = count;
  } else throw Error('只能从支持逐项换稿的练习取题');
  const selected = indices.map(i => ids[i]);
  const remaining = selected.slice();
  a.groups = list || a.layout === 'arithmetic' || a.layout === 'practice' ? lengths.map(n => remaining.splice(0, n)) : [selected];
  a.fields = indices.map((_, i) => [i]);
  if (list && 'sequence' in a) {
    // 打乱组内的存档顺序，按题稿入口反查格子。保留观察和最后回看第一项的讲解。
    a.groups.forEach(row => row.reverse());
    const slots = a.groups.flat();
    a.fields = selected.map(id => [slots.indexOf(id)]);
    indices = indices.map(i => i + offset);
    if (list.intro) { a.fields.unshift([]); indices.unshift(0); }
    if (list.revisit) { a.fields.push([]); indices.push(starts.length - 1); }
    a.sequence = indices.map((_, i) => i);
  }
  if (pose && a.layout === 'practice') {
    a.groups.push(ids.slice(-2));
    a.fields.push([count, count + 1]);
    indices.push(starts.length - 1);
    a.sequence.push(count);
  }
  if (q.teacher!.paper) q.teacher!.paper = handwritingPaper(a.groups);
  if (q.regions) q.regions = q.regions.filter(r => selected.includes(r.id));
  e.methods[0].steps = indices.flatMap(i => steps.slice(starts[i], starts[i + 1]));
  e.follow!.entries = indices.map(i => entries[i]);
  q.teacher!.teaching!.parts = indices.map(i => parts[i]);
}
