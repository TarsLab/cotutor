#!/usr/bin/env node
/** 数学分段讲稿离线复核。用 --pack <单元或整册编译包> 检查老师菜单、提示停点与示范格。
 * 审稿反查格心会忽略写字卡。另扣除所有可写格，区分能从纸面点到的小问和仅在制作端可选的片段。 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { bookGuideAreas, guideHit } from '../src/chalk/kit/book-guide.ts';
import { parseZonePack } from '../src/memory/textbook-pack.ts';
import { practiceContext } from '../src/runtime/context/book-explanation.ts';
import { guideEnd, guideLinks, walkZones } from '../src/schema/index.ts';

const { values: { pack } } = parseArgs({ options: { pack: { type: 'string' } } });
assert(pack, '需要 --pack');
const { content, sha256 } = parseZonePack(readFileSync(pack, 'utf8'));
const counts = { questions: 0, entries: 0, multiple: 0, options: 0, cells: 0 };
const errors = [], covered = [], outside = [], inspect = [];
const center = ([x, y, r, b]) => [(x + r) / 2, (y + b) / 2];
function clip([l, t, r, b], [x, y, u, v]) {
  const box = [Math.max(l, x), Math.max(t, y), Math.min(r, u), Math.min(b, v)];
  if (box[0] < box[2] && box[1] < box[3]) return box;
}
function subtract(box, block) {
  const intersection = clip(box, block);
  if (!intersection) return [box];
  const [l, t, r, b] = box, [x, y, u, v] = intersection;
  return [[l, t, x, b], [u, t, r, b], [x, t, u, y], [x, v, u, b]].filter(([a, c, d, e]) => a < d && c < e);
}

for (const page of content.pages) {
  const guides = bookGuideAreas(page), regions = [...page.regions ?? []];
  walkZones(page.zones, z => regions.push(...z.regions ?? []));
  const blocks = regions.filter(r => r.kind === 'write').map(r => r.box);
  for (const { id, script, box, regions } of guides) {
    counts.questions++;
    const main = script.methods[0], reached = new Set(), earlier = [];
    for (const [start, step] of main.steps.entries()) {
      if (start && !step.hit) continue;
      counts.entries++;
      const q = { page: page.page, zone: id, start, box };
      const ctx = practiceContext(q, [page], 0);
      if (!ctx?.hint || !ctx.options.length || ctx.options.length !== ctx.prep.length) {
        errors.push([id, start + 1, '缺提示、讲法或备课']);
        continue;
      }
      if (ctx.options.length > 1) counts.multiple++;
      for (const { slot, target } of ctx.options) {
        counts.options++;
        reached.add(slot + '/' + target.from);
        const { steps } = script.methods[slot - 1], { from } = target;
        const hint = guideEnd(steps, from, 'hint'), end = guideEnd(steps, from, 'part');
        if (!hint || !end || hint >= end || steps.slice(from, hint).some(s => s.write?.length))
          errors.push([id, slot, from + 1, '提示停点越界或提前填格']);
        // 等分图的辅助线有时正是提示。单列给人看是否把最后一步也画了。
        for (let i = from; i < hint; i++) {
          if (steps[i].paper || guideLinks(steps, from, i, 'hint')?.length)
            inspect.push([id, slot, i + 1, '复核提示中的纸条或连线']);
        }
      }
      if (!step.hit) continue;
      const targets = script.targets[step.hit];
      let free = targets.map(b => clip(box, b)).filter(Boolean);
      for (const b of [...blocks, ...earlier]) free = free.flatMap(rect => subtract(rect, b));
      if (!free.some(rect => {
        const hit = guideHit(guides, ...center(rect));
        return hit?.id === id && hit.start === start;
      })) covered.push([id, step.hit]);
      earlier.push(...targets);
    }
    blocks.push(box);
    for (const [index, m] of script.methods.entries()) for (const [from, s] of m.steps.entries()) {
      if ((s.hit || !from) && !reached.has((index + 1) + '/' + from)) outside.push([id, m.id, from + 1]);
    }
    const fills = new Set(main.steps.flatMap(s => (s.write ?? []).map(w => w.at)));
    for (const at of fills) {
      counts.cells++;
      const region = regions.find(r => r.id === at);
      const hit = region && guideHit(guides, ...center(region.box));
      const end = hit?.id === id && guideEnd(main.steps, hit.start, 'part');
      if (!end || !main.steps.slice(hit.start, end).some(s => s.write?.some(w => w.at === at)))
        errors.push([id, at, '格心没有对应示范']);
    }
  }
}
console.log(JSON.stringify({ sha256, counts, covered, outside, inspect, errors }, null, 2));
if (!counts.questions || errors.length) process.exitCode = 1;
