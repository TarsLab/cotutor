/** 随书动景的 179 个连页入口和三份逐笔图层必须覆盖全部分镜，清单与实际编排的格式一致。 */
import './_check.ts';
import assert from 'node:assert/strict';
import { animationRenderers, openingRenderers } from '../src/schema/scene-renderers.ts';
import { SceneLayersSchema } from '../src/schema/scene-layers.ts';
import { GuideReleaseSchema, resourceMinimum } from '../src/schema/textbook-guides.ts';
import { LandscapeDesignSchema } from '../src/schema/book-scene.ts';

const names = Object.keys(animationRenderers);
assert.equal(names.length, 179);
assert.deepEqual([...names, 'budtip', 'waterfall', 'tower'].sort(),
  LandscapeDesignSchema.options.map(s => s.shape.renderer.value).sort());
const hash = 'b'.repeat(64), file = { sha256: hash, bytes: 29 };
const resource = (kind: string) => ({ kind, ...file, assets: { ink: file, far: file, near: file },
  targets: [{ unit:'x', page:1, zone:'z', entry:'题名@1', anchor:hash }] });
const animated = (kind: string, page = 1) => ({ ...resource(kind), animation: 3 as const,
  targets: [{ unit:'x', page:page+1, zone:'z'+page, entry:'题名@'+(page+1), anchor:hash }] });
const release = { v:1, source:hash, extractor:20, revision:1, title:'动景', commit:'a'.repeat(40),
  minCotutor:'0.6.12', delivery:'batch', units:[{ id:'x', title:'第一单元', ...file }],
  resources:names.slice(0, 38).map(animated), programSignature:'A'.repeat(86) + '==' };
assert.equal(resourceMinimum([resource('tower')]), '0.6.10');
assert.equal(resourceMinimum(release.resources), '0.6.12');
assert(GuideReleaseSchema.safeParse(release).success);
assert(!GuideReleaseSchema.safeParse({ ...release, minCotutor:'0.6.11' }).success);
assert(!GuideReleaseSchema.safeParse({ ...release, resources:names.slice(0, 39).map(animated) }).success);
for (const kind of Object.keys(openingRenderers)) {
  const resources = [animated(kind)];
  assert.equal(resourceMinimum(resources), '0.6.38');
  assert(!GuideReleaseSchema.safeParse({ ...release, resources, minCotutor:'0.6.37' }).success);
  assert(GuideReleaseSchema.safeParse({ ...release, resources, minCotutor:'0.6.38' }).success);
}
const [first, second] = release.resources;
const samePage = { ...second, targets:[{ ...second.targets[0], page:1, entry:'次篇@1' }] };
const paired = { ...release, resources:[first, samePage], minCotutor:'0.6.38' };
assert.equal(resourceMinimum(paired.resources), '0.6.38');
assert(GuideReleaseSchema.safeParse(paired).success);
assert(!GuideReleaseSchema.safeParse({ ...paired, minCotutor:'0.6.37' }).success);
for (const repeat of [{ entry:first.targets[0].entry }, { zone:first.targets[0].zone }]) {
  const other = { ...samePage, targets:[{ ...samePage.targets[0], ...repeat }] };
  assert(!GuideReleaseSchema.safeParse({ ...paired, resources:[first, other] }).success);
}
for (const unsupported of [resource('unknown'), resource('pebbles'), animated('tower')])
  assert(!GuideReleaseSchema.safeParse({ ...release, resources:[unsupported] }).success);
assert(!SceneLayersSchema.safeParse({ v:2, renderer:'pebbles', speed:1, palette:[], paths:[], marks:[] }).success);
