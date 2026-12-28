/**
 * 第二版连页画笔用旧数据槽。用冻结快照验证签名所绑定的格式。
 * 这套检查在没有讲稿仓、课本和浏览器的干净检出上也必须能运行。
 */
import './_check.ts';
import assert from 'node:assert/strict';
import { checkBrushes, type SceneBrushes } from '../src/schema/scene-brush-data.ts';
import { brushSlots } from '../src/schema/scene-brush-slots.ts';
import { SceneLayersSchema } from '../src/schema/scene-layers.ts';
import { GuideReleaseSchema, resourceMinimum } from '../src/schema/textbook-guides.ts';
import { LandscapeDesignSchema } from '../src/schema/book-scene.ts';

import { readdirSync, readFileSync } from 'node:fs';
import { restoreScore, type Snapshot } from '../src/ui/stage/scene-legacy.ts';
const dir = new URL('../assets/scene-v2/',import.meta.url);
const names = readdirSync(dir).filter(f=>f.endsWith('.json')).map(f=>f.slice(0,-5)) as SceneBrushes['renderer'][];
assert.deepEqual(names.sort(),Object.keys(brushSlots).sort());
assert.deepEqual([...names,'budtip','waterfall','tower'].sort(),
  LandscapeDesignSchema.options.map(s=>s.shape.renderer.value).sort());
let sample: SceneBrushes | undefined;
for (const renderer of names) {
  const snapshot:Snapshot=JSON.parse(readFileSync(new URL(renderer+'.json',dir),'utf8'));
  const {spec,defaults}=snapshot;
  assert.deepEqual(spec,brushSlots[renderer],renderer);
  const data: SceneBrushes = {v:2,renderer,template:spec[0],speed:1,...defaults};
  checkBrushes(data, renderer,spec);
  assert.deepEqual(restoreScore(renderer,snapshot,data),restoreScore(renderer,snapshot));
  SceneLayersSchema.parse(restoreScore(renderer,snapshot,data));
  assert.equal(SceneLayersSchema.safeParse(data).success,true);
  if (data.paths.length && data.marks.length) sample=data;
}
assert.ok(sample);
const b=sample;
function valid(patch:object) {
  return SceneLayersSchema.safeParse({...b,...patch}).success;
}
assert(valid({speed:.5}));
assert(valid({paths:b.paths.map(()=>'M0 1L1 1Z')}));
assert(valid({palette:b.palette.map(s=>'#'+'a'.repeat(s.length-1))}));
for (const patch of [
  {v:1},{template:'unknown'},{renderer:'tower'},{renderer:'constructor'},{renderer:'not-a-book'},
  {speed:0},{speed:Infinity},{speed:2.001},{code:'draw()'},{palette:b.palette.slice(1)},
  {palette:b.palette.map(()=>'url(https://invalid)')},{paths:b.paths.map(()=>'M1 2L3')},
  {paths:b.paths.map(()=>'M0 0L1 10000Z')},{marks:b.marks.slice(1)},
  {marks:b.marks.map(()=>['scale',1,2])},{marks:b.marks.map(([op,...v])=>[op,5000,...v.slice(1)])},
]) assert(!valid(patch),JSON.stringify(patch));
assert.throws(()=>checkBrushes(b,'tower',brushSlots[b.renderer]));
const hash='b'.repeat(64), file={sha256:hash,bytes:29};
const resource=(kind:string)=>({kind,...file,assets:{ink:file,far:file,near:file},
  targets:[{unit:'x',page:1,zone:'z',entry:'题名@1',anchor:hash}]});
const release = {v:1,source:hash,extractor:20,revision:1,title:'动景',commit:'a'.repeat(40),
  minCotutor:'0.6.11',delivery:'batch',units:[{id:'x',title:'第一单元',...file}],
  resources:names.slice(0,38).map(resource),programSignature:'A'.repeat(86)+'=='};
assert.equal(resourceMinimum([resource('tower')]),'0.6.10');
assert.equal(resourceMinimum(release.resources),'0.6.11');
assert(GuideReleaseSchema.safeParse(release).success);
assert(!GuideReleaseSchema.safeParse({...release,minCotutor:'0.6.10'}).success);
assert(!GuideReleaseSchema.safeParse({...release,resources:names.slice(0,39).map(resource)}).success);
assert(!GuideReleaseSchema.safeParse({...release,resources:[resource('unknown')]}).success);
