/**
 * 口算与口诀题换稿测试。截取原题的若干道小题，连同格名、逐问备课、主讲和跟学一起保留。
 * 只给临时副本用。列长不等时保留每列的开头，避免把第一列的末尾当作第二列的开头。
 */
import assert from 'node:assert/strict';
import type { PackedZone } from '../src/schema/index.ts';

export function shortenExercises(q: PackedZone, lengths: number[]) {
  const a = q.teacher!.activity!, e = q.explanation!, parts = q.teacher!.teaching!.parts;
  const ids = a.groups.flat(), entries = e.follow!.entries, steps = e.methods[0].steps;
  const starts = steps.flatMap((s, i) => !i || s.hit ? [i] : []);
  assert.equal(e.methods.length, 1);
  assert.ok(lengths.length && lengths.every(n => n > 0));
  const count = lengths.reduce((n, k) => n + k, 0);
  assert.ok(count <= ids.length && ids.length === starts.length);
  let indices = ids.map((_, i) => i).slice(0, count);
  if (a.layout === 'machine') {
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
    else throw Error('只能取单格算式');
    a.sequence.length = count;
  } else throw Error('只能从单格口算和口诀练习取题');
  const selected = indices.map(i => ids[i]);
  const remaining = selected.slice();
  a.groups = a.layout === 'arithmetic' || a.layout === 'practice' ? lengths.map(n => remaining.splice(0, n)) : [selected];
  a.fields = indices.map((_, i) => [i]);
  q.regions = q.regions!.filter(r => selected.includes(r.id));
  e.methods[0].steps = indices.flatMap(i => steps.slice(starts[i], starts[i + 1]));
  e.follow!.entries = indices.map(i => entries[i]);
  q.teacher!.teaching!.parts = indices.map(i => parts[i]);
}
