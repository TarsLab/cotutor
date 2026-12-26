/** 用同页两首诗验动景的单篇定位。通过改动分镜、滑杆与水声，防止新稿被本机旧包默认值遮住。 */
import './_check.ts';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildGuideUnit, combineGuideUnits, compileGuideUnit, guideAnchor } from '../src/memory/textbook-guide-pack.ts';
import { materializePack, parseZonePack } from '../src/memory/textbook-pack.ts';
import { buildBookIndex } from '../src/memory/textbook-index.ts';
import { zonesKidPage, zonesReviewPage, type BookScene } from '../src/schema/index.ts';
import { landscapeDepth, landscapeGain, landscapeTime, legacyLandscape } from '../src/ui/kid/landscape-clock.ts';
import { readLandscape } from '../src/app/http/book-film.ts';
import { tongbianPages } from './_book.ts';

const dir = await mkdtemp(join(tmpdir(), 'cotutor-scene-'));
try {
  const raw = await readFile(new URL('fixtures/anthology.zones.json', import.meta.url), 'utf8');
  const { content } = parseZonePack(raw);
  const page = content.pages[1], zone = page.zones[3].children![1];
  const digest = (s: string) => createHash('sha256').update(s).digest('hex');
  const scene: BookScene = {
    v:1, page:2, entry:'春雨@2', zone:zone.id, anchor:guideAnchor(page, zone),
    assets:{ ink:digest('a'), far:digest('b'), near:digest('c') }, design:structuredClone(legacyLandscape),
  };
  const design = scene.design;
  design.clock = { initial:0.3, marks:[0, 1, 2.5, 5], moves:[[0, 2, 0.4]], end:6 };
  design.slider.right = '近看';
  design.sound.far.gain = 0.25;
  const file = (data: unknown) => ({ name:'春雨.json', text:JSON.stringify(data) });
  const source = file(scene);
  await mkdir(join(dir, 'questions'));
  await writeFile(join(dir, 'base.zones.json'), raw);
  const before = await buildGuideUnit(dir);
  await mkdir(join(dir, 'scenes'));
  await writeFile(join(dir, 'scenes', source.name), source.text);
  const unit = await buildGuideUnit(dir);
  assert.notEqual(unit.sha256, before.sha256);
  assert.deepEqual(unit, compileGuideUnit(raw, [], [source]));
  const combine = () => combineGuideUnits([parseZonePack(JSON.stringify(unit))], content.source.sha256, content.extractor, content.revision);
  const combined = combine();
  const index = buildBookIndex(tongbianPages(), {title:'语文四年级下册-部编版',sha:'test',file:'book.pdf'});
  const installed = materializePack(combined, index).pages[1];
  assert.deepEqual(installed.scene, scene);
  assert.equal(zonesKidPage(installed).scene, undefined);
  assert.equal(zonesReviewPage(installed).scene, undefined);
  assert.throws(() => compileGuideUnit(raw, [], [source, source]), /两份动景/);
  assert.throws(() => compileGuideUnit(JSON.stringify(unit), []), /底页夹带/);
  for (const bad of [
    { page:1 }, { entry:'古诗两首@2' }, { entry:'山路@2' }, { anchor:digest('changed') }, { zone:'missing' },
    { design:{ ...design, script:'x' } }, { design:{ ...design, clock:{ ...design.clock, marks:[0,2,1] } } },
    { assets:{ ...scene.assets, far:'file:///bad' } },
  ]) assert.throws(() => compileGuideUnit(raw, [], [file({ ...scene, ...bad })]), /春雨.json/);
  combined.content.pages[1].scene!.anchor = digest('changed');
  assert.throws(() => materializePack(combined, index), /核对定位/);

  const path = join(dir, 'test.canvas.json');
  const ink = 'data:image/png;base64,YQ==', far = 'data:audio/mpeg;base64,Yg==', near = 'data:audio/mpeg;base64,Yw==';
  await writeFile(path, JSON.stringify({ version:1, ink, far, near, sheet:ink, voice:near }));
  assert.deepEqual(await readLandscape(path), { version:1, ink, far, near });
  assert.deepEqual(await readLandscape(path, installed.scene), { version:1, ink, far, near, design });
  assert.equal(await readLandscape(path, { ...scene, assets:{ ...scene.assets, far:digest('wrong') } }), null);
  assert.equal(landscapeTime([[0],[1000,2000]], 0, 4000, 2000, design.clock), 2.5);
  assert.equal(landscapeDepth(1, design.clock), 0.5);
  assert.equal(landscapeGain(0, design.sound.far), 0.25);
  assert.equal(landscapeGain(1, legacyLandscape.sound.near), 0.585);
  console.log('动景单篇定位、随稿切换、原页素材与旧包兼容通过');
} finally {
  await rm(dir, {recursive:true, force:true});
}
