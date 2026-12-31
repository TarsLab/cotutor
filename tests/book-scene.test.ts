/** 用合篇古诗和多段课文验动景的单篇定位、图集与随读时钟。录音与分镜的句长不同，不能直接套用秒数。 */
import './_check.ts';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildGuideUnit, combineGuideUnits, compileGuideUnit, guideAnchor } from '../src/memory/textbook-guide-pack.ts';
import { resourceTargets } from '../src/memory/textbook-guide-resources.ts';
import { materializePack, parseZonePack } from '../src/memory/textbook-pack.ts';
import { wholeBasic } from '../src/memory/textbook-update.ts';
import { buildBookIndex } from '../src/memory/textbook-index.ts';
import { BookSceneSchema, ZoneFileSchema, ZonePackSchema, pageScenes, pickBookZones, zonesKidPage, zonesReviewPage, type BookLesson, type BookScene, type LandscapeDesign } from '../src/schema/index.ts';
import { checkGuideRelease } from '../src/runtime/journal/book-guide-check.ts';
import { landscapeDepth, landscapeGain, landscapeTime } from '../src/ui/kid/landscape-clock.ts';
import { readLandscape, sceneResource, waterfallDesign } from './_landscape.ts';
import { bookFilm, readFilmCanvas } from '../src/app/http/book-film.ts';
import { tongbianPages } from './_book.ts';

const dir = await mkdtemp(join(tmpdir(), 'cotutor-scene-'));
try {
  const raw = await readFile(new URL('fixtures/anthology.zones.json', import.meta.url), 'utf8');
  const { content } = parseZonePack(raw);
  const page = content.pages[1], zone = page.zones[3].children![1];
  const digest = (s: string) => createHash('sha256').update(s).digest('hex');
  const scene: BookScene = {
    v:1, page:2, entry:'春雨@2', zone:zone.id, anchor:guideAnchor(page, zone),
    assets:{ ink:digest('a'), far:digest('b'), near:digest('c') }, design:structuredClone(waterfallDesign),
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
  assert.deepEqual(await readLandscape(path, installed.scene!), { version:1, ink, far, near, design, page:2 });
  assert.equal(await readLandscape(path, { ...scene, assets:{ ...scene.assets, far:digest('wrong') } }), null);
  // 第二种画笔只装无字图和两路环境声。旧稿、全屏片和缺少素材校验的包都不能代用。
  const edge = 'M1 1L3 2L3 5Z';
  const tower: BookScene = { ...scene, design: {
    renderer: 'tower', slider: design.slider, clock: { ...design.clock, frame: { at: 1, top: 500, bottom: 1050 } },
    sound: { ...design.sound, label: '环境声', far: { ...design.sound.far, ramps: [[0,1,-.2]] } },
    art: {
      width:745, height:586, paper:{w:730,h:1032,top:460}, intro:[0,1], look:[2,3],
      tower:{edge,origin:[1,1],shift:[3,5],lean:1,approach:.1,zoom:.1},
      ridge:{edge,rise:2,lean:1,stretch:.2}, sun:{from:[1,1],to:[1,2],set:[1,2],afterglow:[2,3]},
      river:{bend:edge,broad:edge,spit:edge,sail:[10,10],gleams:5,course:[[0,1],[100,3]],light:[1,2,3,4],travel:[2,3]},
    },
  }};
  const sourceTower = () => compileGuideUnit(raw, [], [file(tower)]).content.pages[1].scene;
  assert.deepEqual(sourceTower(), tower);

  // 同页上、下各有一首。按相反顺序交稿，合读与单读都应按目录键回到本篇。
  const upper = page.zones[1].children![1];
  const road = { ...tower, entry:'山路@2', zone:upper.id, anchor:guideAnchor(page, upper) };
  const paired = compileGuideUnit(raw, [], [source, file(road)]);
  const downloaded = parseZonePack(JSON.stringify(paired));
  const merged = combineGuideUnits([downloaded], content.source.sha256, content.extractor, content.revision);
  assert.equal(wholeBasic(content), true);
  assert.equal(wholeBasic(unit.content), false);
  assert.equal(wholeBasic(merged.content), false);
  assert.equal(checkGuideRelease(merged), '0.6.38');
  assert.throws(() => checkGuideRelease(merged, '0.6.37'), /播放器版本/);
  const sheet = materializePack(merged, index).pages[1];
  assert.equal(sheet.scene, undefined);
  assert.deepEqual(ZoneFileSchema.parse(sheet).scenes, [scene, road]);
  assert.deepEqual(pageScenes(), []);
  assert.deepEqual(pageScenes(zonesKidPage(sheet)), []);
  assert.deepEqual(pageScenes(zonesReviewPage(sheet)), []);
  for (const s of [scene, road]) {
    const { entry, zone, anchor } = s;
    const lesson = content.lessons.find(l => l.title + '@2' === entry)!;
    const selected = pickBookZones({ lessons:content.lessons }, { vault:{ 2:sheet }, rules:{} }, [2], lesson).pages[0];
    assert.deepEqual(pageScenes(selected), [s]);
    assert.deepEqual(resourceTargets(s.design.renderer, [{ id:'poems' }], [downloaded]),
      { scene:s, targets:[{ unit:'poems', page:2, entry, zone, anchor }] });
  }
  assert.throws(() => compileGuideUnit(JSON.stringify(paired), []), /底页夹带/);
  assert.throws(() => combineGuideUnits([paired, unit], content.source.sha256, content.extractor, content.revision), /重复交付/);
  for (const bad of [
    { scene }, { scenes:[] }, { scenes:[scene] }, { scenes:[scene, scene] },
    ...[{ page:3 }, { entry:scene.entry }, { zone:scene.zone }, { design:scene.design }]
      .map(change => ({ scenes:[scene, { ...road, ...change }] })),
  ]) {
    assert.equal(ZoneFileSchema.safeParse({ ...sheet, ...bad }).success, false);
    const broken = structuredClone(paired);
    Object.assign(broken.content.pages[1], bad);
    assert.equal(ZonePackSchema.safeParse(broken).success, false);
    assert.throws(() => materializePack(broken, index), /同页动景/);
  }
  // 同一页内对调题区时，每份定位摘要各自合法，但越过了单篇边界。
  const crossed = structuredClone(merged);
  crossed.content.pages[1].scenes!.forEach((s, i) => { s.entry = i ? scene.entry : road.entry; });
  assert.throws(() => materializePack(crossed, index), /超出单篇/);
  merged.content.pages[1].scenes![1].anchor = digest('changed');
  assert.throws(() => materializePack(merged, index), /核对定位/);
  const assets = {version:1, ink, far, near};
  await writeFile(path, JSON.stringify(assets));
  assert.equal(await readFilmCanvas(path), null);
  assert.deepEqual(await readLandscape(path, tower), {...assets, page:2, design:tower.design});

  // 三篇课文只用原画和两路环境声。用简化的轮廓和分镜，保留各自图集尺寸、支点和操作区间。
  const clock: LandscapeDesign['clock'] = {
    marks: [0, 1, 3, 4, 6, 8, 10], end: 11, initial: 0,
    moves: [[1, 3, .25], [3, 4, .25], [4, 6, .5], [8, 10, -1]],
  };
  const controls = { clock, slider: design.slider, sound: tower.design.sound };
  const peaks: LandscapeDesign = { ...controls, renderer: 'peaks', art: {
    width: 746, height: 2514, monkey: { origin: [135, 214], zoom: 1.08 }, ridge: { origin: [274, 285], zoom: .23 },
    island: { origin: [273, 327], zoom: .39 }, wall: { origin: [571, 536], zoom: .55 },
    clouds: { speed: 9, swell: 6 }, sun: { rise: [4, 6], fade: [8, 10], x: 134, y: 87, radius: 24 },
  }};
  const well: LandscapeDesign = { ...controls, renderer: 'well', art: {
    width: 1507, height: 956, center: [135, 750], radius: 48, rows: 8, bricks: 18,
    frog: edge, bird: edge, look: [1, 3], tilt: [.2, .8],
  }};
  const haze: LandscapeDesign = { ...controls, renderer: 'haze', art: {
    width: 744, height: 1051, hide: [.25, .5, .9], leave: [6, 8], reveal: [8.5, 9, 9.3, 9.6, 10], drift: 12, sun: [605, 106],
    boat: { edge, travel: 34, pitch: 1.7 }, cat: { edge, tail: edge, wag: .24 },
  }};
  for (const [page, entry, design] of [[47, '黄山奇石@47', peaks], [59, '坐井观天@59', well], [89, '雾在哪里@89', haze]] as const) {
    const prose = BookSceneSchema.parse({ ...scene, page, entry, design });
    assert.deepEqual(await readLandscape(path, prose), { ...assets, page, design });
    assert.equal(BookSceneSchema.safeParse({ ...prose, design: { ...design, art: { ...design.art, width: 1 } } }).success, false);
  }
  const rejectArt = (design: LandscapeDesign, patch: object) => {
    const bad = { ...design, art: { ...design.art, ...patch } };
    assert.equal(BookSceneSchema.safeParse({ ...scene, design: bad }).success, false, JSON.stringify(patch));
  };
  rejectArt(peaks, { monkey: { ...peaks.art.monkey, origin: [207, 214] } });
  rejectArt(peaks, { sun: { ...peaks.art.sun, fade: [5, 8] } });
  rejectArt(well, { center: [135, 791] });
  rejectArt(well, { tilt: [.7, .2] });
  rejectArt(haze, { hide: [.5, .5, .9] });
  rejectArt(haze, { leave: [8, 8] });
  rejectArt(haze, { reveal: [8, 9, 9.3, 9.6, 10] });
  rejectArt(haze, { reveal: [8.5, 9, 9.3, 10, 9.6] });
  rejectArt(haze, { cat: { ...haze.art.cat, tail: 'draw()' } });

  const grass: LandscapeDesign = { ...controls, renderer:'grass', art:{
    width:747, height:1577, rows:5, blades:165, gust:1, intro:[0,1],
  }};
  const stars: LandscapeDesign = { ...controls, renderer:'stars', art:{
    width:1024, height:1536, pole:[216,229], turn:61, connect:[3,4], point:[5,6],
  }};
  const gifts: LandscapeDesign = { ...controls, renderer:'gifts', art:{
    width:2172, height:724, boat:[1,2], kite:[2,3], quarrel:4, letter:7, reunion:8,
  }};
  const pond: LandscapeDesign = { ...controls, renderer:'pond', art:{ width:1512, height:1232 } };
  const seeds: LandscapeDesign = { ...controls, renderer:'seeds', art:{ width:1490, height:1344, bur:2, fruit:4, pod:8 } };
  const rain: LandscapeDesign['sound']['near'] = { ...controls.sound.near, gain:0, ramps:[[.5,.6,.25],[.78,.9,-.25]] };
  const weather: LandscapeDesign = { ...controls, renderer:'weather', art:{ width:746, height:1848 },
    sound:{ ...controls.sound, near:rain } };
  const vine: LandscapeDesign = { ...controls, renderer:'vine', art:{
    width:1540, height:1180, fruit:1, aphids:2, spread:4, yellow:5, fall:6,
  }};
  const river: LandscapeDesign = { ...controls, renderer:'river', art:{ width:746, height:1060, bend:.23, spring:.48, falls:.73 } };
  const snow: LandscapeDesign = { ...controls, renderer:'snow', art:{ width:747, height:2074, flakes:130, approach:4 } };
  const ducks: LandscapeDesign = { ...controls, renderer:'ducks', art:{ width:743, height:1058, shatter:.72 } };
  const fields: LandscapeDesign = { ...controls, renderer:'fields', art:{ width:716, height:199, dusk:3 },
    sound:{ ...controls.sound, far:{ ...controls.sound.far, loop:[0,2] }, near:{ ...controls.sound.near, loop:[0,2] },
      second:{ far:{ ...controls.sound.far, loop:[2,4] }, near:{ ...controls.sound.near, loop:[3,5] } } } };
  const lakeRain: LandscapeDesign['sound']['near'] = {
    ...controls.sound.near, gain:.25, ramps:[[0,1,.5]], cues:[[0,0],[4,0],[6,1],[8,.5]],
  };
  const lake: LandscapeDesign = { ...controls, renderer:'lake', sound:{ ...controls.sound, near:lakeRain },
    art:{ width:745, height:349, dawn:1, noon:3, rain:4, clear:8 } };
  const homes: LandscapeDesign = { ...controls, renderer:'homes', art:{
    width:746, height:979, build:1, winter:3, thaw:4, blizzard:6, dawn:8,
  }};
  const temple: LandscapeDesign = { ...controls, renderer:'temple', art:{ width:743, height:799, stars:213, rise:.56 } };
  const grove: LandscapeDesign = { ...controls, renderer:'grove', art:{ width:920, height:466, breeze:.65 } };
  const grapes: LandscapeDesign = { ...controls, renderer:'grapes', art:{
    width:1440, height:1120, colors:1, guests:3, drying:4, raisins:8,
  }};
  const thaw: LandscapeDesign = { ...controls, renderer:'thaw', art:{
    width:745, height:2097, flakes:120, melt:3, vapor:4, cloud:6,
  }};
  const fishing: LandscapeDesign = { ...controls, renderer:'fishing', art:{ width:323, height:415, shoal:5, wave:.6 } };
  const counters: LandscapeDesign = { ...controls, renderer:'counters', sound:fields.sound,
    art:{ width:746, height:566, paddy:2, bridge:4, team:7 } };
  const clap: LandscapeDesign = { ...controls, renderer:'clap', art:{width:1536,height:1664,tiger:4,panda:8} };
  const praise: LandscapeDesign = { ...controls, renderer:'praise', art:{width:1080,height:990,dusk:2,chair:4,apples:6} };
  const lamplight: LandscapeDesign = { ...controls, renderer:'lamplight', art:{width:485,height:357,light:2,wick:4,bright:5} };
  const festival: LandscapeDesign = { ...controls, renderer:'festival', sound:fields.sound,
    art:{width:572,height:492,petals:2,boats:3,bowl:5,splash:7} };
  const blossoms: LandscapeDesign = { ...controls, renderer:'blossoms',
    art:{width:705,height:872,flowers:Array.from({length:12},(_,i)=>[20+i,100])} };
  const hillside: LandscapeDesign = { ...controls, renderer:'hillside',
    art:{ width:747, height:926, fruit:.26, woods:.48, perch:.75, bloom:.96 } };
  const nines: LandscapeDesign = { ...controls, renderer:'nines',
    art:{ width:485, height:335, willow:.29, open:.49, geese:.67, plow:.83 } };
  const hometown: LandscapeDesign = { ...controls, renderer:'hometown', sound:fields.sound,
    art:{ width:1440, height:1600, mountain:2, plain:4, steppe:6, city:8 } };
  const rainbow: LandscapeDesign = { ...controls, renderer:'rainbow', sound:fields.sound,
    clock:{ ...clock, marks:Array.from({length:27}, (_, i) => i), end:27 },
    art:{ width:804, height:1622, water:7, mirror:12, moon:15, swing:21, cloud:23 } };
  for (const [page, entry, design] of [
    [87, '敕勒歌@87', grass], [37, '数星星的孩子@37', stars], [103, '纸船和风筝@103', gifts],
    [6, '小蝌蚪找妈妈@6', pond], [10, '我是什么@10', weather], [13, '植物妈妈有办法@13', seeds],
    [65, '我要的是葫芦@65', vine], [106, '快乐的小河@106', river], [86, '江雪@86', snow], [99, '语文园地七@96', ducks],
    [28, '田家四季歌@28', fields], [50, '日月潭@50', lake], [61, '寒号鸟@61', homes], [98, '语文园地七@96', temple],
    [42, '语文园地三@40', fishing], [31, '语文园地二@30', nines], [57, '语文园地四@55', hometown],
  ] as const) {
    const prose = BookSceneSchema.parse({ ...scene, page, entry, design });
    assert.deepEqual(await readLandscape(path, prose), { ...assets, page, design });
    rejectArt(design, { width: 1 });
  }
  // 借《春雨》的题名和正文行框造单篇。即使同名的素材包存在，错页或换了画笔也不能打开。
  const sha256 = '0d1f2132731d53ff3ded1d3c1faee325f527dca1a081b9e18a6256a8d8924b9a';
  const folder = join(dir, '.cotutor', 'book-films', sha256);
  await mkdir(folder, { recursive:true });
  for (const [n, title, design, other] of [
    [21, '场景歌', counters, nines], [35, '去外婆家', hillside, hometown],
    [25, '拍手歌', clap, counters], [100, '称赞', praise, clap],
    [72, '八角楼上', lamplight, praise], [77, '难忘的泼水节', festival, lamplight],
    [23, '树之歌', grove, grapes], [33, '彩虹', rainbow, fields], [52, '葡萄沟', grapes, thaw], [92, '雪孩子', thaw, snow],
  ] as const) {
    const lesson: BookLesson = { title, kind:'lesson', no:null, unit:null, from:n-5, to:n-5, pages:[n,n] };
    const sheet = { ...index.pages[1], n, printed:n-5, lines:index.pages[1].lines.map(l => l.text === '春雨' ? { ...l, text:title } : l) };
    const prose = BookSceneSchema.parse({ ...scene, page:n, entry:title + '@' + n, design });
    const canvas = join(folder, prose.entry + '.canvas.json');
    await writeFile(canvas, JSON.stringify(assets));
    const resource = sceneResource(prose);
    const offer = (s: BookScene) => bookFilm(dir, { ...index, sha256, lessons:[lesson] }, lesson, [sheet],
      [{ page:n, zones:installed.zones[3].children!, scene:s }], 0, [resource]);
    assert.deepEqual(await offer(prose), { resource, scene:prose });
    assert.deepEqual(await readLandscape(canvas, prose), { ...assets, page:n, design });
    assert.equal(await offer({ ...prose, page:n+1 }), null);
    assert.equal(await offer({ ...prose, design:other }), null);
    rejectArt(design, { width:1 });
  }
  // 上下册第 77 张各有一篇。即使手工把同名文件复制到另一本书，也只能由本册题名上的稿打开。
  const secondSha = '86f5a17b3d3703e7a49c1f44aab3612d58590070753fbe80b6dd09953cf0fa19';
  const secondFolder = join(dir, '.cotutor', 'book-films', secondSha);
  await mkdir(secondFolder, { recursive:true });
  const storm: LandscapeDesign = { ...controls, renderer:'storm', sound:fields.sound,
    slider:{ ...controls.slider, middle:'雨中' },
    art:{ width:716, height:699, wind:.1, drop:.2, rain:.33, clear:.75, rainbow:.83, return:.91 } };
  const starfruit: LandscapeDesign = { ...controls, renderer:'starfruit',
    art:{ width:582, height:314, angle:82, drawing:[1,3] } };
  const ford: LandscapeDesign = { ...controls, renderer:'ford', slider:{ ...controls.slider, middle:'小马' },
    art:{ width:1074, height:656, eyes:[.095,.46,.82], crossing:[7,8] } };
  const marsh: LandscapeDesign = { ...controls, renderer:'marsh', sound:fields.sound,
    art:{ width:1429, height:1017, sign:[2,3], grass:.11, water:.33, trees:.56, flowers:.65, path:.72, house:.8, stay:.92 } };
  const kite: LandscapeDesign = { ...controls, renderer:'kite',
    art:{ width:715, height:911, hand:[502,704], wings:214 } };
  const sprouts: LandscapeDesign = { ...controls, renderer:'sprouts', sound:fields.sound,
    art:{ width:539, height:703, grass:.16, flowers:.32, buds:.49, brook:.66 } };
  const trail: LandscapeDesign = { ...controls, renderer:'trail', sound:fields.sound,
    art:{ width:1434, height:1017, spill:.16, spring:.43, bloom:.78 } };
  const crayons: LandscapeDesign = { ...controls, renderer:'crayons', sound:fields.sound,
    art:{ width:1432, height:1017, green:.08, red:.21, blue:.34, sun:.68 } };
  const nest: LandscapeDesign = { ...controls, renderer:'nest',
    art:{ width:717, height:1276, chicks:.48, sunrise:.78, calls:[[1,2],[3,4],[6,7],[8,10]] } };
  const orioles: LandscapeDesign = { ...controls, renderer:'orioles',
    art:{ width:716, height:900, flight:.22, window:.53, boats:.77 } };
  const lotus: LandscapeDesign = { ...controls, renderer:'lotus',
    art:{ width:718, height:1020, rows:9, horizon:812 } };
  const cocoon: LandscapeDesign = { ...controls, renderer:'cocoon', slider:{...controls.slider,middle:'茧中'},
    art:{ width:1432, height:1165, weave:.26, rest:.48, hatch:.58, flight:.82, fade:[8,10] } };
  const thirdSha = '35169d6d9646a87be2ea84ea5b01de38a92774e26338d43810e8d8f22a558ac3';
  const thirdFolder = join(dir, '.cotutor', 'book-films', thirdSha);
  await mkdir(thirdFolder, { recursive:true });
  const meadow: LandscapeDesign = { ...controls, renderer:'meadow',
    art:{ width:758, height:956, blows:[1,2], observe:[4,5], open:.09, close:.9 } };
  const kingfisher: LandscapeDesign = { ...controls, renderer:'kingfisher',
    sound:{ ...fields.sound, splash:{ clip:[4.2,5], gain:.2 } },
    art:{ width:1492, height:1057, rain:[1,3], splash:6, takeoff:.23, dive:.395, rise:.55, land:.78, swallow:.89 } };
  const tianmen: LandscapeDesign = { ...controls, renderer:'tianmen',
    art:{ width:746, height:1046, bend:.25, pass:.57, sail:.765 } };
  const cricket: LandscapeDesign = { ...controls, renderer:'cricket', sound:fields.sound,
    art:{ width:661, height:283, hide:.119, mouth:.272, first:.438, second:.62, return:.798, release:.908 } };
  const dongting: LandscapeDesign = { ...controls, renderer:'dongting',
    art:{ width:744, height:545, reflection:.263, island:.746 } };
  const westlake: LandscapeDesign = { ...controls, renderer:'westlake',
    art:{ width:746, height:1046, shower:.345, veil:.864 } };
  const avenue: LandscapeDesign = { ...controls, renderer:'avenue',
    art:{ width:746, height:710, pool:.386, leaf:.82, boots:[4,7] } };
  const palette: LandscapeDesign = { ...controls, renderer:'palette',
    art:{ width:745, height:966, maple:.223, field:.416, fruit:.591, flowers:.795 } };
  const geese: LandscapeDesign = { ...controls, renderer:'geese', sound:fields.sound,
    art:{ width:1490, height:1057, field:.382, sky:.717, quiet:[8,10] } };
  const reef: LandscapeDesign = { ...controls, renderer:'reef', sound:fields.sound,
    art:{ width:1492, height:867, surface:.306, coral:.592, school:.758, shore:[6,8] } };
  const birch: LandscapeDesign = { ...controls, renderer:'birch', sound:fields.sound,
    art:{ width:746, height:832, summer:.333, autumn:.667, snow:.852, mist:[3,4] } };
  const concert: LandscapeDesign = { ...controls, renderer:'concert', sound:{ ...fields.sound, woods:{
    wind:{ ...fields.sound.far, loop:[4,6] }, birds:{ ...fields.sound.far, loop:[6,9] },
    insects:{ ...fields.sound.near, loop:[5,8] }, frogs:{ ...fields.sound.near, loop:[8,10] },
  } }, art:{ width:1490, height:325, brook:.316, sea:.777, gust:[1,2], water:[3,8] } };
  const springSha = 'af911d41b10c46908fd82610ecb0ec0f2c62fa8f609947b9748d00ab0d58e141';
  const springFolder = join(dir, '.cotutor', 'book-films', springSha);
  await mkdir(springFolder, { recursive:true });
  const zhaozhou: LandscapeDesign = { ...controls, renderer:'zhaozhou',
    art:{ width:717, height:399, low:218, high:117, relief:[5,6,8] } };
  const lotuspond: LandscapeDesign = { ...controls, renderer:'lotuspond',
    art:{ width:1434, height:1006, pads:.24, among:.84, wind:[3,5], wings:[5.3,7], fish:[7,8] } };
  const deepsea: LandscapeDesign = { ...controls, renderer:'deepsea', sound:fields.sound,
    art:{ width:1434, height:1016, surface:.21, dark:.76, crawl:[2,3], dart:[3,4], jet:[4,5],
      ride:[5,6], kelp:[6,7], bed:[7,9] } };
  const sunset: LandscapeDesign = { ...controls, renderer:'sunset',
    art:{ width:1460, height:794, red:.221, horse:.472, rise:.572, dog:.698, lion:.806, dusk:.899 } };
  const firstHit = { at:3, clip:[50,51] as [number,number], gain:.12 };
  const secondHit = { at:5, clip:[51,52] as [number,number], gain:.1 };
  const sanqu: LandscapeDesign = { ...controls, renderer:'sanqu', sound:{...controls.sound, accents:[firstHit]},
    art:{ width:727, height:406, landing:.43, shade:.68, bird:.85 } };
  const swallows: LandscapeDesign = { ...controls, renderer:'swallows', sound:{...fields.sound, accents:[firstHit,secondHit]},
    art:{ width:1434, height:1019, field:.2, lake:.41, skim:.6, wire:.84 } };
  const millpond: LandscapeDesign = { ...controls, renderer:'millpond',
    art:{ width:2150, height:1015, leaf:.21, silt:.43, moss:.61, reeds:.77, dry:.95 } };
  const prawns: LandscapeDesign = { ...controls, renderer:'prawns', sound:sanqu.sound,
    art:{ width:1432, height:441, rim:.33, rest:.67, leaf:.87, jump:[2,4], eggs:[5,7] } };
  const whisker: LandscapeDesign = { ...controls, renderer:'whisker', sound:{...controls.sound, accents:[firstHit,secondHit]},
    art:{ width:1432, height:939, kite:.33, branch:.55, shop:.74, tie:.86, slip:.96 } };
  const soap: LandscapeDesign = { ...controls, renderer:'soap', sound:whisker.sound,
    art:{ width:1400, height:747, lift:.22, small:.45, stretch:.75, burst:.96, dream:[6,10] } };
  const gust: LandscapeDesign = { ...controls, renderer:'gust', sound:sanqu.sound,
    art:{ width:727, height:346, hush:.27, breeze:.44, gale:.72, calm:.9, flash:[1,2] } };
  const wonders: LandscapeDesign = { ...controls, renderer:'wonders', sound:fields.sound,
    art:{ width:1432, height:1015, shower:.17, pool:.25, dusk:.34, night:.45, sprout:.55, summer:.71, fall:.8, frost:.89, thaw:.96 } };
  const fourthSha = 'a79c9ef08600c799c5fe455c27cf5c79437cbc668a86aec2cce6b15fdf9f7981';
  const fourthFolder = join(dir, '.cotutor', 'book-films', fourthSha);
  await mkdir(fourthFolder, { recursive:true });
  const tide: LandscapeDesign = { ...controls, renderer:'tide', sound:fields.sound,
    art:{ width:1496, height:349, line:.336, across:.508, crest:.703, pass:.844 } };
  const xilin: LandscapeDesign = { ...controls, renderer:'xilin',
    art:{ width:565, height:287, side:.472, high:.66, enter:.773 } };
  const creeper: LandscapeDesign = { ...controls, renderer:'creeper',
    art:{ width:1492, height:1080, buds:.118, threads:.362, touch:.458, pads:.525, bend:.61, close:.753, wilt:.872 } };
  const yihe: LandscapeDesign = { ...controls, renderer:'yihe', sound:fields.sound,
    art:{ width:1491, height:1035, gallery:.216, hill:.375, overlook:.536, shore:.694, arches:.83, lion:.947 } };
  const stargaze: LandscapeDesign = { ...controls, renderer:'stargaze', sound:fields.sound,
    art:{ width:743, height:526, gate:.295, garden:.423, deck:.612, rock:.76, dream:.862 } };
  const egrets: LandscapeDesign = { ...controls, renderer:'egrets', sound:sanqu.sound,
    art:{ width:747, height:888, carry:.36, turn:.49, water:.669, blush:.849 } };
  const echo: LandscapeDesign = { ...controls, renderer:'echo', sound:whisker.sound,
    art:{ width:748, height:900, wire:.199, eyes:.305, ears:.447, mouth:.556, pulse:.643, bounce:.729, radar:.823, screen:.944 } };
  const burrow: LandscapeDesign = { ...controls, renderer:'burrow', sound:fields.sound,
    art:{ width:374, height:283, door:.234, terrace:.384, bend:.587, chamber:.677, dig:.748, push:.836, look:.957 } };
  const thirdHit = { at:8, clip:[52,54] as [number,number], gain:.22 };
  const pangu: LandscapeDesign = { ...controls, renderer:'pangu', sound:{...controls.sound, accents:[firstHit,secondHit,thirdHit]},
    art:{ width:1490, height:243, crack:.163, axe:.254, sky:.355, earth:.423, hold:.519, fall:.681, cloud:.772, sun:.824, moon:.874, hill:.911 } };
  const jingwei: LandscapeDesign = { ...controls, renderer:'jingwei', sound:sanqu.sound,
    art:{ width:747, height:1154, branch:.106, drop:.357, back:.552, stone:.627, splash:.865 } };
  const sparrow: LandscapeDesign = { ...controls, renderer:'sparrow', sound:sanqu.sound,
    art:{ width:1492, height:1237, slow:.151, chick:.258, close:.446, dive:.476, land:.566, guard:.663, retreat:.817 } };
  const rampart: LandscapeDesign = { ...controls, renderer:'rampart', sound:whisker.sound,
    art:{ width:743, height:505, climb:.195, bricks:.327, hole:.437, look:.54, tower:.655, stone:.78, ridge:.928 } };
  const lowerSha = 'b5fd20a972e18a63c6e1f76ab03f9f189d25b8326ed1b5650358e2cab3e8dac1';
  const lowerFolder = join(dir, '.cotutor', 'book-films', lowerSha);
  await mkdir(lowerFolder, { recursive:true });
  const cave: LandscapeDesign = { ...controls, renderer:'cave', sound:fields.sound, art:{
    width:714, height:420, mouth:.238, hall:.344, rope:.447, recline:.531, narrow:.648, dark:.73,
    lamp:.783, roof:.843, spring:.955, leave:[8,10] } };
  const skylight: LandscapeDesign = { ...controls, renderer:'skylight', sound:sanqu.sound, art:{
    width:729, height:1361, shut:.151, rain:.301, flash:.373, storm:.458, night:.557, star:.643, cloud:.738, shadow:.82 } };
  const sunrise: LandscapeDesign = { ...controls, renderer:'sunrise', art:{
    width:1454, height:1017, blush:.114, edge:.239, lift:.34, jump:.451, shine:.541, veil:.638, overcast:.764, gold:.853, clear:.937 } };
  const amber: LandscapeDesign = { ...controls, renderer:'amber', art:{
    width:1454, height:1016, land:.181, stalk:.212, leap:.306, drop:.377, still:.461, coats:.54, flood:.602, bury:.718, shore:.804, lens:.927 } };
  const porter: LandscapeDesign = { ...controls, renderer:'porter', sound:fields.sound, art:{
    width:1200, height:820, bend:.129, compare:.276, pause:.354, pass:.403,
    meet:.475, rest:.558, setOff:.637, pine:.747, vest:.781, explain:.871, continueUp:.948 } };
  const butterfly: LandscapeDesign = { ...controls, renderer:'butterfly', art:{
    width:582, height:205, path:.177, fresh:.357, chase:.579, flowers:.818, lost:.948 } };
  const afterrain: LandscapeDesign = { ...controls, renderer:'afterrain', sound:{ ...controls.sound, accents:[firstHit,secondHit] }, art:{
    width:1456, height:1017, mud:.102, grass:.179, head:.279, flower:.385,
    wing:.428, spread:.534, barefoot:.647, ford:.766, cloud:.879 } };
  const goose: LandscapeDesign = { ...controls, renderer:'goose', sound:pangu.sound, art:{
    width:668, height:313, neck:.068, duck:.148, walk:.208, meal:.276, water:.391,
    bank:.482, dog:.577, bite:.641, empty:.749, returning:.798, move:.891, away:.977 } };
  const farm: LandscapeDesign = { ...controls, renderer:'farm', sound:fields.sound, art:{
    width:1457, height:1016, gourd:.132, flower:.225, bamboo:.332, sprout:.405,
    chicks:.478, bridge:.578, meal:.715, dusk:.79, moon:.913 } };
  const springwater: LandscapeDesign = { ...controls, renderer:'springwater', art:{
    width:715, height:703, petal:.238, eddy:.339, stone:.451, mirror:.584, swallow:.676, willow:.742, scoop:.84 } };
  const emerald: LandscapeDesign = { ...controls, renderer:'emerald', art:{
    width:1456, height:1019, tones:.173, ink:.329, rain:.442, water:.516, sun:.58, still:.733, gust:.805, sway:.884 } };
  const frostbirch: LandscapeDesign = { ...controls, renderer:'frostbirch', art:{
    width:727, height:940, window:.152, snow:.31, tassel:.547, quiet:.662, shine:.748, dawn:.863 } };
  const fifthSha = '86303735a78bed9df039cfb2183c354642d93a5bd6faa2366d94e4196a95b438';
  const fifthFolder = join(dir, '.cotutor', 'book-films', fifthSha);
  await mkdir(fifthFolder, { recursive:true });
  const earlygrass: LandscapeDesign = { ...controls, renderer:'earlygrass', art:{
    width:742, height:429, eaves:.112, drizzle:.203, green:.284, bend:.506, blade:.933 } };
  const firstsnow: LandscapeDesign = { ...controls, renderer:'firstsnow', sound:{ ...controls.sound, accents:[firstHit,secondHit] }, art:{
    width:1492, height:1057, gale:.152, calm:.206, flakes:.244, night:.331, crack:.384, sun:.488,
    willow:.582, pine:.659, gust:.706, spray:.762, bow:.793, corn:.929 } };
  const finch: LandscapeDesign = { ...controls, renderer:'finch', sound:{ ...controls.sound, accents:[firstHit,secondHit] }, art:{
    width:252, height:150, cover:.141, peek:.269, out:.327, fly:.405, desk:.506, cup:.583,
    sip:.618, paper:.669, nib:.731, home:.801, shoulder:.888, still:.903, sleep:.951, write:.983 } };
  const pyramid: LandscapeDesign = { ...controls, renderer:'pyramid', art:{
    width:746, height:378, side:.161, measure:.335, high:.492, turn:.628, base:.806, returning:.888 } };
  const pinebrook: LandscapeDesign = { ...controls, renderer:'pinebrook', sound:{ ...controls.sound, accents:[firstHit,secondHit] }, art:{
    width:745, height:483, dusk:.131, moon:.276, rocks:.445, rustle:.539, returning:.627, lotus:.693,
    bow:.791, rest:.895 } };
  const egret: LandscapeDesign = { ...controls, renderer:'egret', sound:{ ...controls.sound, accents:[firstHit] }, art:{
    width:767, height:354, quill:.153, field:.298, frame:.39, dawn:.491, perch:.555, evening:.673,
    skim:.814, quiet:.886 } };
  const osmanthus: LandscapeDesign = { ...controls, renderer:'osmanthus', sound:{ ...controls.sound, accents:[firstHit] }, art:{
    width:1492, height:1059, leaf:.106, hidden:.184, bloom:.24, yard:.342, grip:.46, shake:.522,
    fall:.569, shower:.649, earth:.705, tin:.774, tea:.822, home:.954 } };
  const peanut: LandscapeDesign = { ...controls, renderer:'peanut', sound:{ ...controls.sound, accents:[firstHit] }, art:{
    width:746, height:645, plant:.14, moon:.253, fruit:.419, high:.532, low:.625, wait:.686,
    dig:.735, pods:.815, still:.893 } };
  const tunnel: LandscapeDesign = { ...controls, renderer:'tunnel', art:{
    width:320, height:269, plain:.095, earth:.231, bend:.345, field:.401, room:.487, lamp:.557,
    light:.63, wheel:.722, back:.894 } };
  const speed: LandscapeDesign = { ...controls, renderer:'speed', art:{
    width:745, height:948, ready:.117, start:.187, half:.433, finish:.679, sky:.766, dive:.853,
    far:.956 } };
  const solar: LandscapeDesign = { ...controls, renderer:'solar', art:{
    width:230, height:205, fire:.165, shore:.321, heat:.412, vapour:.478, cool:.56, cloud:.658,
    rain:.725, wind:.796, clear:.888 } };
  const sewing: LandscapeDesign = { ...controls, renderer:'sewing', art:{
    width:735, height:1059, door:.09, rows:.183, lamp:.26, call:.352, back:.405, turn:.463,
    eyes:.527, roll:.643, palm:.749, sit:.786, bend:.818, lean:.853, sew:.891, book:.973 } };
  const fifthSpringSha = '8fb0db8d5364c8118eefada554b90182ec7f6de923e43779eaa7c98efca20f47';
  const fifthSpringFolder = join(dir, '.cotutor', 'book-films', fifthSpringSha);
  await mkdir(fifthSpringFolder, { recursive:true });
  const gondola: LandscapeDesign = { ...controls, renderer:'gondola', art:{
    width:714, height:744, skiff:.113, seat:.216, arch:.29, clear:.369, traffic:.442, turn:.568, port:.664, show:.738, disperse:.82, reflection:.904, sleep:.987 } };
  const honeybee: LandscapeDesign = { ...controls, renderer:'honeybee', sound:{ ...controls.sound, accents:[firstHit,secondHit] }, art:{
    width:1454, height:1017, hover:.102, rest:.157, tree:.226, breeze:.267, light:.319, hats:.397, weeds:.468, ears:.529, dragonfly:.616, water:.689, drops:.75, growth:.839, cloud:.921, nap:.982 } };
  const racehorse: LandscapeDesign = { ...controls, renderer:'racehorse', art:{
    width:265, height:343, line:.105, ready:.204, pair:.249, first:.389, reset:.456, second:.615, swap:.695, third:.858, after:.952 } };
  const oxbow: LandscapeDesign = { ...controls, renderer:'oxbow', art:{
    width:717, height:861, pond:.176, sink:.32, lip:.421, mirror:.572, rider:.726, reed:.856, home:.976 } };
  // 《祖父的园子》184 截须保留题名到收镜的全部位置。短诗仍服从原先的上限。
  const longClock = (n:number) => ({ ...controls.clock, end:n, marks:Array.from({ length:n+1 }, (_,i) => i) });
  assert.ok(BookSceneSchema.safeParse({ ...scene, design:{ ...honeybee, clock:longClock(184) } }).success);
  for (const [sample,n] of [[honeybee,320],[oxbow,128]] as const)
    assert.ok(!BookSceneSchema.safeParse({ ...scene, design:{ ...sample, clock:longClock(n) } }).success);
  const icedisc: LandscapeDesign = { ...controls, renderer:'icedisc', sound:{ ...controls.sound, accents:[firstHit,secondHit] }, art:{
    width:715, height:250, basin:.139, lift:.304, thread:.437, bell:.575, tap:.671, ripples:.755, slip:.796, breakage:.883, shards:.965 } };
  const reedmoon: LandscapeDesign = { ...controls, renderer:'reedmoon', art:{
    width:1454, height:1015, plain:.131, pond:.219, stars:.307, willow:.347, moon:.411, reflected:.497, dream:.536, lake:.608, desert:.652, sea:.701, alpine:.751, home:.82, garden:.912, memory:.971 } };
  const mistfleet: LandscapeDesign = { ...controls, renderer:'mistfleet', art:{
    width:337, height:480, quay:.082, cover:.219, straw:.286, night:.368, tied:.433, mist:.473, west:.529, line:.576, first:.66, turn:.724, east:.772, both:.848, clear:.904, return:.976 } };
  const curtainfall: LandscapeDesign = { ...controls, renderer:'curtainfall', art:{
    width:1132, height:899, peak:.092, spring:.185, source:.285, sheet:.356, crouch:.397, leap:.438, through:.481, bridge:.531, back:.573, cave:.638, out:.704, again:.812, crowd:.879, rest:.971 } };
  const silkites: LandscapeDesign = { ...controls, renderer:'silkites', sound:{ ...controls.sound, accents:[firstHit,secondHit,thirdHit] }, art:{
    width:553, height:402, bamboo:.087, snag:.151, yard:.237, figures:.368, kite:.43, lift:.495, roof:.529, down:.604, wind:.682, spool:.741, snip:.812, speck:.89, gone:.945, quiet:.982 } };
  const mast: LandscapeDesign = { ...controls, renderer:'mast', sound:{ ...controls.sound, accents:[firstHit] }, art:{
    width:714, height:1012, deck:.082, brim:.136, pole:.227, rope:.341, high:.446, end:.513, gap:.597, still:.669, wait:.766, water:.856, rings:.914, safe:.982 } };
  const polder: LandscapeDesign = { ...controls, renderer:'polder', sound:{ ...controls.sound, second:{ far:{...controls.sound.far,loop:[60,71]}, near:{...controls.sound.near,loop:[60,71]} } }, art:{
    width:1432, height:826, canal:.08, cattle:.168, calf:.225, far:.299, herd:.376, run:.437, field:.514, milk:.585, evening:.645, boat:.728, gone:.81, twilight:.876, beacon:.967 } };
  const nile: LandscapeDesign = { ...controls, renderer:'nile', art:{
    width:716, height:1017, field:.127, river:.201, float:.285, source:.378, road:.475, foot:.601, face:.714, name:.793, evening:.892, last:.978 } };
  const sixthAutumnSha = 'e148a13518a9f081d1faa296c88f349ebceb81d426aa3d357958e93cbe752bd4';
  const sixthAutumnFolder = join(dir, '.cotutor', 'book-films', sixthAutumnSha);
  await mkdir(sixthAutumnFolder, { recursive:true });
  const grassland: LandscapeDesign = { ...controls, renderer:'grassland', sound:{ ...controls.sound, second:{ far:{...controls.sound.far,loop:[60,71]}, near:{...controls.sound.near,loop:[60,71]} } }, art:{
    width:1492, height:894, plain:.083, flock:.154, crest:.193, dip:.232, past:.288, hush:.342, bird:.376, ribbon:.412, herd:.451, welcome:.491, approach:.562, turn:.622, lead:.673, camp:.736, tea:.807, dance:.866, sunset:.949, part:.983 } };
  const lakesquall: LandscapeDesign = { ...controls, renderer:'lakesquall', art:{
    width:744, height:344, cloud:.154, ink:.266, shore:.332, pearl:.402, rain:.488, wind:.61, split:.715, clear:.821, glass:.953 } };
  const bamboodoll: LandscapeDesign = { ...controls, renderer:'bamboodoll', sound:{ ...controls.sound, accents:[firstHit,secondHit,thirdHit] }, art:{
    width:786, height:509, poles:.055, torso:.112, arms:.179, string:.231, desk:.268, slit:.314, pull:.36, pose:.405, swing:.472, pair:.532, jam:.575, gear:.627, shell:.67, loose:.708, ring:.748, screen:.79, down:.834, empty:.858, glass:.911, teacher:.96, quiet:.987 } };
  const draftmark: LandscapeDesign = { ...controls, renderer:'draftmark', sound:{ ...controls.sound, accents:[firstHit] }, art:{
    width:746, height:341, empty:.099, elephant:.183, board:.287, deep:.391, mark:.471, back:.546, rise:.627, load:.721, line:.848, equal:.931, repeat:.973 } };
  const lilac: LandscapeDesign = { ...controls, renderer:'lilac', sound:{ ...controls.sound, accents:[firstHit] }, art:{
    width:506, height:393, street:.064, rows:.119, wall:.169, school:.219, moon:.277, sill:.35, white:.409, green:.445, red:.479, single:.526, many:.568, shower:.631, bead:.676, wet:.722, question:.782, stem:.833, bud:.883, knot:.938, after:.987 } };
  const nightpath: LandscapeDesign = { ...controls, renderer:'nightpath', sound:{ ...controls.sound, second:{ far:{...controls.sound.far,loop:[60,71]}, near:{...controls.sound.near,loop:[60,71]} } }, art:{
    width:745, height:949, moon:.106, wake:.18, flight:.236, breeze:.299, rice:.384, pond:.477, stars:.552, drops:.638, grove:.733, bend:.837, inn:.926, calm:.978 } };
  const palace: LandscapeDesign = { ...controls, renderer:'palace', sound:{ ...controls.sound, second:{ far:{...controls.sound.far,loop:[60,71]}, near:{...controls.sound.near,loop:[60,71]} } }, art:{
    width:571, height:311, city:.062, corner:.104, gate:.157, bridge:.203, arch:.244, trio:.291, terrace:.322, throne:.372, detail:.416, axis:.463, court:.496, central:.55, last:.592, split:.625, inner:.687, kin:.721, garden:.776, north:.819, reverse:.856, view:.902, history:.938, shed:.98 } };
  const planet: LandscapeDesign = { ...controls, renderer:'planet', art:{
    width:1492, height:997, cloud:.068, full:.153, veil:.214, retreat:.281, mote:.338, orbit:.396, stone:.457, strata:.518, living:.574, thin:.632, vast:.692, reach:.75, wait:.806, return:.858, fragile:.896, garden:.957, end:.985 } };
  const fieldgate: LandscapeDesign = { ...controls, renderer:'fieldgate', sound:{ ...controls.sound, accents:[firstHit] }, art:{
    width:598, height:430, hedge:.121, roof:.199, row:.315, bloom:.428, bank:.541, bend:.668, latch:.764, open:.855, peaks:.934, near:.982 } };
  const gears: LandscapeDesign = { ...controls, renderer:'gears', sound:{ ...controls.sound, accents:[firstHit,secondHit,thirdHit] }, art:{
    width:600, height:600, sound:.058, pocket:.127, hear:.198, closer:.253, refuse:.306, guess:.373, ask:.434, knife:.488, crack:.529, open:.576, jewels:.607, wheels:.649, tail:.686, glass:.716, shut:.769, wait:.806, again:.853, caution:.893, story:.952, wonder:.986 } };
  const melon: LandscapeDesign = { ...controls, renderer:'melon', sound:{ ...controls.sound, second:{ far:{...controls.sound.far,loop:[60,71]}, near:{...controls.sound.near,loop:[60,71]} } }, art:{
    width:744, height:492, moon:.062, fruit:.107, boy:.159, dodge:.196, year:.257, visit:.336, silver:.381, talk:.418, snow:.464, patch:.502, birds:.549, shore:.605, shell:.653, night:.691, rustle:.735, pass:.795, tide:.844, jump:.874, walls:.926, leave:.964, gift:.988 } };
  const reflections: LandscapeDesign = { ...controls, renderer:'reflections', sound:{ ...controls.sound, accents:[firstHit,secondHit,thirdHit] }, art:{
    width:1490, height:1039, light:.069, dim:.126, dream:.188, shore:.247, pagoda:.305, mirror:.389, paddle:.449, wide:.48, blend:.525, restore:.563, float:.612, flower:.659, shred:.701, ribbon:.742, weave:.791, clear:.823, again:.854, shake:.897, shard:.929, room:.966, recall:.988 } };
  const sixthSpringSha = '878f8d7fba64b1f1277be9a5729952ecccbe1cb2c4ba135f9eb668724d20a683';
  const sixthSpringFolder = join(dir, '.cotutor', 'book-films', sixthSpringSha);
  await mkdir(sixthSpringFolder, { recursive:true });
  const gander: LandscapeDesign = { ...controls, renderer:'gander', sound:{ ...controls.sound, accents:[firstHit,secondHit,thirdHit] }, art:{
    width:1432, height:1783, mirror:.052, small:.096, latch:.132, yard:.186, chicken:.243, surround:.287, feline:.321, crouch:.371, bristle:.407, leap:.438, calm:.479, cattle:.525, close:.561, leave:.595, wall:.638, garden:.674, flock:.714, call:.752, attempt:.803, fall:.827, return:.847, boy:.872, jump:.897, hold:.916, up:.949, high:.969, ride:.989 } };
  const dayflow: LandscapeDesign = { ...controls, renderer:'dayflow', art:{
    width:1432, height:1009, gone:.052, return:.098, bare:.142, willow:.176, petals:.209, pink:.241, ask:.273, palm:.302, bead:.343, goneDrop:.374, light:.401, slant:.436, basin:.484, rice:.546, gaze:.591, hand:.639, night:.718, foot:.757, morning:.798, shadow:.847, smoke:.891, mist:.939, again:.981 } };
  const springnight: LandscapeDesign = { ...controls, renderer:'springnight', art:{
    width:675, height:914, arrival:.122, rain:.202, dark:.309, night:.397, damp:.474, path:.552, lamp:.653, reflect:.713, morning:.811, wet:.877, heavy:.955 } };
  const distantgrass: LandscapeDesign = { ...controls, renderer:'distantgrass', art:{
    width:631, height:545, roof:.146, drops:.224, green:.338, lane:.433, close:.551, stems:.667, back:.761, spring:.866, willow:.961 } };
  const newyear: LandscapeDesign = { ...controls, renderer:'newyear', sound:{ ...controls.sound, second:{ far:{...controls.sound.far,loop:[60,71]}, near:{...controls.sound.near,loop:[60,71]} } }, art:{
    width:1430, height:1090, cold:.051, grain:.107, steam:.145, garlic:.204, market:.253, shop:.31, nuts:.354, year:.393, sugar:.428, sweep:.478, eve:.55, reunion:.593, board:.644, temple:.702, busy:.752, moon:.799, lamps:.845, street:.898, round:.929, quiet:.964, work:.986 } };
  const porridge: LandscapeDesign = { ...controls, renderer:'porridge', sound:{ ...controls.sound, accents:[firstHit,secondHit,thirdHit] }, art:{
    width:717, height:293, dry:.083, inPot:.13, steam:.191, shelf:.244, late:.297, sigh:.352, hungry:.392, bowl:.455, split:.512, puff:.551, think:.595, bean:.664, lift:.716, look:.77, change:.824, brown:.887, dinner:.931, chopsticks:.978 } };
  const shipwreck: LandscapeDesign = { ...controls, renderer:'shipwreck', sound:{ ...controls.sound, second:{ far:{...controls.sound.far,loop:[60,71]}, near:{...controls.sound.near,loop:[60,71]} } }, art:{
    width:1435, height:884, sail:.044, storm:.084, tide:.139, raft:.172, tent:.217, hills:.253, sprout:.283, ear:.309, print:.33, stockade:.354, grow:.392, leave:.425, island:.467, calendar:.529, weeks:.555, saved:.59, dog:.623, ink:.67, fence:.724, post:.772, ledger:.811, both:.898, balance:.949, live:.988 } };
  const sunday: LandscapeDesign = { ...controls, renderer:'sunday', art:{
    width:716, height:956, day:.044, gate:.141, hide:.197, basket:.244, bricks:.287, sky:.315, ants:.371, book:.415, empty:.459, busy:.492, noon:.541, nap:.59, washing:.626, wait:.706, sun:.759, foam:.795, cool:.839, fast:.864, embrace:.929, dusk:.978 } };
  const rockbamboo: LandscapeDesign = { ...controls, renderer:'rockbamboo', art:{
    width:560, height:752, ridge:.146, grip:.281, stone:.411, root:.492, sharp:.578, gust:.669, resist:.761, other:.859, wind:.946 } };
  const homeward: LandscapeDesign = { ...controls, renderer:'homeward', sound:{ ...controls.sound, second:{ far:{...controls.sound.far,loop:[60,71]}, near:{...controls.sound.near,loop:[60,71]} } }, art:{
    width:612, height:815, path:.115, march:.211, willow:.306, bend:.389, turn:.439, home:.526, falling:.596, snow:.666, pace:.765, wear:.868, empty:.949 } };
  const fishers: LandscapeDesign = { ...controls, renderer:'fishers', art:{
    width:610, height:603, shore:.138, crowd:.231, catch:.336, out:.461, farther:.554, boat:.652, roll:.733, tip:.788, hidden:.853, clear:.932, last:.977 } };
  const apricot: LandscapeDesign = { ...controls, renderer:'apricot', sound:{ ...controls.sound, accents:[firstHit] }, art:{
    width:668, height:478, step:.117, print:.216, moss:.281, door:.398, tap:.447, wait:.553, roof:.687, edge:.776, twig:.841, flower:.932, still:.977 } };
  const firstAutumnSha = 'f8a9bba537d1925c16eced2ff79c6a2ae28804a12caf3ea362c5bbe51062013b';
  const firstAutumnFolder = join(dir, '.cotutor', 'book-films', firstAutumnSha);
  await mkdir(firstAutumnFolder, { recursive:true });
  const pebbles: LandscapeDesign = { ...controls, renderer:'pebbles', sound:{ ...controls.sound, accents:[firstHit,secondHit,thirdHit] }, art:{
    width:322, height:498, find:.107, reach:.215, short:.345, think:.421, choose:.493, lift:.541, first:.626, second:.718, third:.81, high:.869, drink:.956 } };
  const lotusfish: LandscapeDesign = { ...controls, renderer:'lotusfish', art:{
    width:746, height:1001, inlet:.111, cluster:.216, under:.338, east:.442, west:.606, south:.743, north:.904, rest:.978 } };
  const sunshadow: LandscapeDesign = { ...controls, renderer:'sunshadow', art:{
    width:336, height:691, sun:.077, front:.154, back:.332, follow:.429, left:.613, right:.775, walk:.878, rest:.962 } };
  const gooseline: LandscapeDesign = { ...controls, renderer:'gooseline', art:{
    width:747, height:842, chill:.095, yellow:.169, fall:.251, look:.363, sky:.446, south:.55, wedge:.647, row:.808, far:.949 } };
  const moonboat: LandscapeDesign = { ...controls, renderer:'moonboat', art:{
    width:746, height:2014, dusk:.101, arc:.259, tips:.461, aboard:.646, stars:.824, deep:.965 } };
  const snowprints: LandscapeDesign = { ...controls, renderer:'snowprints', art:{
    width:746, height:2120, flakes:.093, white:.169, arrive:.238, chick:.326, pup:.423, duck:.513, foal:.609, trail:.724, burrow:.848, sleep:.956 } };
  const rainpair: LandscapeDesign = { ...controls, renderer:'rainpair', art:{
    width:745, height:1059, cloud:.067, fall:.156, speak:.247, meadow:.382, dry:.53, land:.613, richer:.739, shoot:.827, bloom:.915, green:.976 } };
  const seasonwheel: LandscapeDesign = { ...controls, renderer:'seasonwheel', sound:{ ...controls.sound, second:{ far:{...controls.sound.far,loop:[60,71]}, near:{...controls.sound.near,loop:[60,71]} } }, art:{
    width:981, height:702, soil:.057, bud:.14, bird:.215, lily:.322, frog:.413, rice:.533, bow:.626, frost:.745, belly:.829, winter:.958 } };
  const tails: LandscapeDesign = { ...controls, renderer:'tails', art:{
    width:651, height:568, first:.055, ask:.221, long:.319, short:.411, umbrella:.508, next:.604, choice:.711, curve:.783, flat:.861, fan:.961 } };
  const couplets: LandscapeDesign = { ...controls, renderer:'couplets', art:{
    width:746, height:364, mist:.059, rain:.208, wind:.344, flower:.466, voice:.618, lake:.769, willow:.928 } };
  const groves: LandscapeDesign = { ...controls, renderer:'groves', art:{
    width:747, height:805, light:.083, field:.172, one:.281, two:.374, three:.462, pair:.552, grove:.642, alone:.778, together:.884, gold:.953 } };
  const dayarc: LandscapeDesign = { ...controls, renderer:'dayarc', art:{
    width:746, height:1060, sky:.091, count:.242, five:.373, earth:.558, sun:.707, moon:.932 } };
  const firstSpringSha = 'a503884e543a48d0a9763a42c37425665b7893897662b3f029f368ddb1b92269';
  const firstSpringFolder = join(dir, '.cotutor', 'book-films', firstSpringSha);
  await mkdir(firstSpringFolder, { recursive:true });
  const lotusleaf: LandscapeDesign = { ...controls, renderer:'lotusleaf', sound:{ ...fields.sound, accents:[firstHit,secondHit] }, art:{
    width:715, height:1436, pond:.047, green:.103, cradle:.194, pearl:.269, landing:.39, wings:.493, stage:.626, song:.692, umbrella:.8, dive:.894, splash:.965 } };
  const stormsigns: LandscapeDesign = { ...controls, renderer:'stormsigns', sound:{ ...fields.sound, accents:[firstHit,secondHit] }, art:{
    width:1364, height:1486, dark:.055, bend:.102, skim:.155, low:.207, wet:.281, catch:.346, pool:.386, surface:.446, air:.538, leave:.6, ant:.655, carry:.748, run:.829, thunder:.884, rain:.949, downpour:.982 } };
  const duckweed: LandscapeDesign = { ...controls, renderer:'duckweed', sound:{ ...controls.sound, accents:[firstHit] }, art:{
    width:726, height:643, bank:.089, pole:.25, white:.443, turn:.58, reveal:.729, parted:.911, wake:.984 } };
  const magpies: LandscapeDesign = { ...controls, renderer:'magpies', sound:{ ...controls.sound, second:{ far:{...controls.sound.far,loop:[60,71]}, near:{...controls.sound.near,loop:[60,71]} } }, art:{
    width:609, height:571, tree:.093, nest:.153, solo:.203, lone:.276, grow:.38, branch:.462, answer:.536, day:.642, fly:.731, dusk:.788, home:.874, sleep:.934, happy:.975 } };
  const budtip: LandscapeDesign = { ...controls, renderer:'budtip', art:{
    width:718, height:672, pool:.086, spring:.234, ripple:.312, shade:.451, tube:.587, tip:.703, hover:.773, feet:.871, rest:.946 } };
  const sandfoam: LandscapeDesign = { ...controls, renderer:'sandfoam', sound:{ ...controls.sound, accents:[firstHit,secondHit] }, art:{
    width:1434, height:1017, shore:.044, tiptoe:.179, tickle:.265, laugh:.348, retreat:.424, again:.552, shell:.659, shrimp:.722, basket:.808, out:.879, back:.968 } };
  const insectyard: LandscapeDesign = { ...controls, renderer:'insectyard', sound:{ ...controls.sound, second:{ far:{...controls.sound.far,loop:[60,71]}, near:{...controls.sound.near,loop:[60,71]} } }, art:{
    width:716, height:1016, high:.066, skim:.183, flowers:.328, dig:.437, burrow:.492, row:.649, pond:.752, tail:.811, thread:.877, web:.966 } };
  const fireflywalk: LandscapeDesign = { ...controls, renderer:'fireflywalk', sound:{ ...controls.sound, accents:[firstHit] }, art:{
    width:960, height:738, room:.059, hush:.214, window:.386, path:.537, field:.666, smile:.723, night:.807, nest:.929, sleep:.972 } };
  const moonlight: LandscapeDesign = { ...controls, renderer:'moonlight', art:{
    width:469, height:586, room:.074, light:.268, frost:.457, raise:.557, moon:.694, lower:.797, home:.961 } };
  const monkeytrail: LandscapeDesign = { ...controls, renderer:'monkeytrail', sound:{ ...controls.sound, accents:[firstHit,secondHit,thirdHit] }, art:{
    width:965, height:668, path:.043, corn:.117, break:.184, shoulder:.234, peach:.304, toss:.396, pick:.453, melon:.556, drop:.61, hold:.688, hop:.751, smash:.789, chase:.838, gone:.9, empty:.967 } };
  const papaya: LandscapeDesign = { ...controls, renderer:'papaya', sound:{ ...controls.sound, accents:[firstHit,secondHit] }, art:{
    width:1003, height:928, ripe:.059, fall:.094, plop:.113, startle:.149, run:.185, monkey:.269, others:.393, herd:.464, elephant:.522, stop:.557, ask:.648, listen:.742, lake:.815, again:.876, splash:.889, smile:.97 } };
  const gecko: LandscapeDesign = { ...controls, renderer:'gecko', sound:{ ...controls.sound, second:{ far:{...controls.sound.far,loop:[60,71]}, near:{...controls.sound.near,loop:[60,71]} } }, art:{
    width:1091, height:1290, wall:.04, bite:.071, break:.108, lost:.147, bank:.216, fish:.264, paddle:.353, tree:.402, ox:.447, fly:.551, roof:.597, swallow:.645, steer:.742, sad:.791, mother:.855, turn:.914, tail:.966 } };
  const shelves = [[secondFolder,secondSha],[thirdFolder,thirdSha],[springFolder,springSha],
    [fourthFolder,fourthSha],[lowerFolder,lowerSha],[fifthFolder,fifthSha],
    [fifthSpringFolder,fifthSpringSha],
    [sixthAutumnFolder,sixthAutumnSha],
    [sixthSpringFolder,sixthSpringSha],
    [firstAutumnFolder,firstAutumnSha],
    [firstSpringFolder,firstSpringSha]] as const;
  for (const [n, title, design] of [
    [77,'雷雨',storm], [63,'画杨桃',starfruit], [66,'小马过河',ford], [95,'青蛙卖泥塘',marsh],
    [7,'村居',kite], [9,'找春天',sprouts], [11,'开满鲜花的小路',trail], [47,'彩色的梦',crayons],
    [53,'枫树上的喜鹊',nest], [74,'绝句',orioles], [75,'晓出净慈寺送林子方',lotus], [99,'小毛虫',cocoon],
    [54,'在牛肚子里旅行',cricket], [65,'搭船的鸟',kingfisher], [67,'金色的草地',meadow], [89,'望天门山',tianmen],
    [19,'望洞庭',dongting], [21,'铺满金色巴掌的水泥道',avenue], [24,'秋天的雨',palette], [27,'听听，秋的声音',geese],
    [75,'富饶的西沙群岛',reef], [80,'美丽的小兴安岭',birch], [90,'饮湖上初晴后雨',westlake], [91,'大自然的声音',concert],
    [8,'三衢道中',sanqu], [9,'燕子',swallows], [28,'池子与河流',millpond], [43,'小虾',prawns],
    [63,'胡萝卜先生的长胡子',whisker], [77,'肥皂泡',soap], [92,'暴风雨来临之前',gust], [94,'我们奇妙的世界',wonders],
    [55,'赵州桥',zhaozhou], [11,'荷花',lotuspond], [39,'海底世界',deepsea], [89,'火烧云',sunset],
    [7,'观潮',tide], [39,'题西林壁',xilin], [41,'爬山虎的脚',creeper], [82,'颐和园',yihe],
    [10,'繁星',stargaze], [12,'秋晚的江上',egrets], [24,'夜间飞行的秘密',echo], [44,'蟋蟀的住宅',burrow],
    [53,'盘古开天地',pangu], [55,'精卫填海',jingwei], [67,'麻雀',sparrow], [79,'长城',rampart],
    [12,'天窗',skylight], [21,'琥珀',amber], [69,'海上日出',sunrise], [71,'记金华的双龙洞',cave],
    [7,'宿新市徐公店',butterfly], [9,'乡下人家',farm], [15,'三月桃花水',springwater], [43,'绿',emerald],
    [45,'白桦',frostbirch], [47,'在天晴了的时候',afterrain], [59,'白鹅',goose], [119,'挑山工',porter],
    [98,'早春呈水部张十八员外',earlygrass], [99,'第一场雪',firstsnow], [12,'珍珠鸟',finch], [73,'金字塔',pyramid],
    [99,'威尼斯的小艇',gondola],
    [9,'祖父的园子',honeybee],
    [90,'田忌赛马',racehorse],
    [8,'村晚',oxbow],
    [7,'稚子弄冰',icedisc],
    [13,'月是故乡明',reedmoon],
    [23,'草船借箭',mistfleet],
    [33,'猴王出世',curtainfall],
    [36,'红楼春趣',silkites],
    [92,'跳水',mast],
    [102,'牧场之国',polder],
    [104,'金字塔夕照',nile],
    [7,'草原',grassland],
    [13,'六月二十七日望湖楼醉书',lakesquall],
    [37,'竹节人',bamboodoll],
    [104,'曹冲称象',draftmark],
    [10,'丁香结',lilac],
    [14,'西江月·夜行黄沙道中',nightpath],
    [45,'故宫博物院',palace],
    [87,'只有一个地球',planet],
    [97,'书湖阴先生壁',fieldgate],
    [105,'表里的生物',gears],
    [115,'少年闰土',melon],
    [119,'好的故事',reflections],
    [32,'骑鹅旅行记（节选）',gander],
    [49,'匆匆',dayflow],
    [118,'春夜喜雨',springnight],
    [119,'早春呈水部张十八员外',distantgrass],
    [7,'北京的春节',newyear],
    [13,'腊八粥',porridge],
    [25,'鲁滨逊漂流记（节选）',shipwreck],
    [51,'那个星期天',sunday],
    [64,'竹石',rockbamboo],
    [116,'采薇（节选）',homeward],
    [120,'江上渔者',fishers],
    [122,'游园不值',apricot],
    [102,'乌鸦喝水',pebbles],
    [67,'江南',lotusfish],
    [91,'影子',sunshadow],
    [65,'秋天',gooseline],
    [89,'小小的船',moonboat],
    [69,'雪地里的小画家',snowprints],
    [104,'雨点儿',rainpair],
    [71,'四季',seasonwheel],
    [100,'比尾巴',tails],
    [78,'对韵歌',couplets],
    [79,'日月明',groves],
    [14,'金木水火土',dayarc],
    [71,'荷叶圆圆',lotusleaf],
    [74,'要下雨了',stormsigns],
    [66,'池上',duckweed],
    [34,'树和喜鹊',magpies],
    [67,'小池',budtip],
    [69,'浪花',sandfoam],
    [53,'动物儿歌',insectyard],
    [45,'夜色',fireflywalk],
    [44,'静夜思',moonlight],
    [95,'小猴子下山',monkeytrail],
    [107,'咕咚',papaya],
    [110,'小壁虎借尾巴',gecko],
    [97,'山居秋暝',pinebrook], [101,'白鹭',egret], [7,'桂花雨',osmanthus], [10,'落花生',peanut],
    [19,'冀中的地道战',tunnel], [27,'什么比猎豹的速度更快',speed], [71,'太阳',solar], [81,'慈母情深',sewing],
  ] as const) {
    const lesson: BookLesson = { title, kind:'lesson', no:null, unit:null, from:n-5, to:n-5, pages:[n,n] };
    const sheet = { ...index.pages[1], n, printed:n-5, lines:index.pages[1].lines.map(l => l.text === '春雨' ? { ...l, text:title } : l) };
    const prose = BookSceneSchema.parse({ ...scene, page:n, entry:title + '@' + n, design });
    const filename = prose.entry + '.canvas.json';
    const third = ['meadow','kingfisher','tianmen','cricket','dongting','avenue','palette','geese',
      'reef','birch','westlake','concert'].includes(design.renderer);
    const spring = ['zhaozhou','lotuspond','deepsea','sunset',
      'sanqu','swallows','millpond','prawns','whisker','soap','gust','wonders'].includes(design.renderer);
    const fourth = ['tide','xilin','creeper','yihe',
      'stargaze','egrets','echo','burrow','pangu','jingwei','sparrow','rampart'].includes(design.renderer);
    const lower = ['skylight','amber','sunrise','cave',
      'porter','butterfly','afterrain','goose','farm','springwater','emerald','frostbirch'].includes(design.renderer);
    const fifth = ['earlygrass','firstsnow','finch','pyramid',
      'pinebrook','egret','osmanthus','peanut','tunnel','speed','solar','sewing'].includes(design.renderer);
    const fifthSpring = ['icedisc','reedmoon','mistfleet','curtainfall','silkites','mast','polder','nile',
      'gondola','honeybee','racehorse','oxbow'].includes(design.renderer);
    const sixthAutumn = ['lilac','nightpath','palace','planet','fieldgate','gears','melon','reflections',
      'grassland','lakesquall','bamboodoll','draftmark'].includes(design.renderer);
    const sixthSpring = ['newyear','porridge','shipwreck','sunday','rockbamboo','homeward','fishers','apricot',
      'gander','dayflow','springnight','distantgrass'].includes(design.renderer);
    const firstAutumn = ['moonboat','snowprints','rainpair','seasonwheel','tails','couplets','groves','dayarc',
      'pebbles','lotusfish','sunshadow','gooseline'].includes(design.renderer);
    const firstSpring = ['budtip','sandfoam','insectyard','fireflywalk','moonlight','monkeytrail','papaya','gecko',
      'lotusleaf','stormsigns','duckweed','magpies'].includes(design.renderer);
    const [shelf, edition] = shelves[firstSpring ? 10 : firstAutumn ? 9 : sixthSpring ? 8 : sixthAutumn ? 7 : fifthSpring ? 6 : fifth ? 5 : lower ? 4 : fourth ? 3 : spring ? 2 : third ? 1 : 0];
    const canvas = join(shelf, filename);
    const resource = sceneResource(prose);
    const offer = (scene?: BookScene, book: string = edition, resources = [resource]) => bookFilm(dir, { ...index, sha256:book, lessons:[lesson] },
      lesson, [sheet], [{ page:n, zones:installed.zones[3].children!, scene }], 0, resources);
    assert.deepEqual(await offer(prose), { resource, scene:prose });
    for (const [dir] of shelves) await writeFile(join(dir, filename), JSON.stringify(assets));
    await writeFile(join(folder, filename), JSON.stringify(assets));
    assert.equal(await offer(prose, edition, []), null);
    assert.deepEqual(await offer(prose), { resource, scene:prose });
    if (design.renderer === 'budtip') {
      const video = join(shelf, prose.entry + '.mp4');
      await writeFile(video, 'film');
      const bundled = await bookFilm(dir, { ...index, sha256:edition, lessons:[lesson] },
        lesson, [sheet], [{ page:n, zones:installed.zones[3].children!, scene:prose }], 0, [resource]);
      assert.deepEqual(bundled, { video, canvas, scene:prose, resource });
      await rm(video);
    }
    assert.deepEqual(await readLandscape(canvas, prose), { ...assets, page:n, design });
    assert.equal(await offer(), null);
    assert.equal(await offer(prose, sha256), null);
    for (const [, other] of shelves) if (other !== edition) assert.equal(await offer(prose, other), null);
    assert.equal(await offer({ ...prose, page:n+1 }), null);
    assert.equal(await offer({ ...prose, design:festival }), null);
    assert.equal(await offer({ ...prose, entry:title + '@' + (n+1) }), null);
    rejectArt(design, { height:1 });
  }
  for (const design of [storm, marsh, sprouts, trail, crayons, cricket, kingfisher, reef, birch, geese, concert, deepsea,
    sanqu, swallows, prawns, whisker, soap, gust, wonders, tide, yihe,
    stargaze, egrets, echo, burrow, pangu, jingwei, sparrow, rampart, cave, skylight, porter, afterrain, goose, farm]) {
    assert.equal(BookSceneSchema.safeParse({ ...scene, design:{ ...design, sound:controls.sound } }).success, false);
  }
  rejectArt(dongting, { reflection:.72 });
  rejectArt(zhaozhou, { high:188 });
  rejectArt(zhaozhou, { relief:[5,4,8] });
  rejectArt(lotuspond, { pads:.77 });
  rejectArt(lotuspond, { wind:[3,5.5] });
  rejectArt(lotuspond, { fish:[6.9,9] });
  rejectArt(deepsea, { surface:.91 });
  rejectArt(deepsea, { jet:[2,3] });
  rejectArt(deepsea, { bed:[7,11] });
  rejectArt(sunset, { horse:.54 });
  rejectArt(sunset, { dog:.83 });
  rejectArt(sunset, { dusk:1 });
  rejectArt(tide, { line:.51 });
  rejectArt(tide, { pass:.703 });
  rejectArt(xilin, { high:.891 });
  rejectArt(xilin, { side:.61 });
  rejectArt(creeper, { touch:.55 });
  rejectArt(creeper, { bend:.516 });
  rejectArt(creeper, { wilt:.753 });
  rejectArt(yihe, { overlook:.33 });
  rejectArt(yihe, { lion:.83 });
  rejectArt(stargaze, { rock:.55 });
  rejectArt(egrets, { turn:.32 });
  rejectArt(echo, { ears:.305 });
  rejectArt(echo, { bounce:.631 });
  rejectArt(burrow, { bend:.37 });
  rejectArt(burrow, { push:.747 });
  rejectArt(pangu, { axe:.15 });
  rejectArt(pangu, { cloud:.68 });
  rejectArt(jingwei, { stone:.505 });
  rejectArt(sparrow, { dive:.441 });
  rejectArt(sparrow, { retreat:.656 });
  rejectArt(rampart, { hole:.55 });
  rejectArt(cave, { recline:.678 });
  rejectArt(cave, { lamp:.701 });
  rejectArt(cave, { leave:[8,10.5] });
  rejectArt(skylight, { flash:.525 });
  rejectArt(skylight, { shadow:.72 });
  rejectArt(sunrise, { shine:.43 });
  rejectArt(sunrise, { gold:.681 });
  rejectArt(amber, { drop:.3 });
  rejectArt(amber, { bury:.551 });
  rejectArt(amber, { lens:.79 });
  rejectArt(porter, { pause:.44 });
  rejectArt(porter, { explain:.75 });
  rejectArt(butterfly, { flowers:.96 });
  rejectArt(butterfly, { path:.37 });
  rejectArt(afterrain, { flower:.43 });
  rejectArt(afterrain, { ford:.882 });
  rejectArt(goose, { dog:.38 });
  rejectArt(goose, { returning:.742 });
  rejectArt(farm, { bridge:.47 });
  rejectArt(farm, { dusk:.92 });
  rejectArt(springwater, { mirror:.69 });
  rejectArt(springwater, { eddy:.22 });
  rejectArt(emerald, { gust:.71 });
  rejectArt(emerald, { rain:.54 });
  rejectArt(frostbirch, { snow:.56 });
  rejectArt(frostbirch, { shine:.892 });
  rejectArt(earlygrass, { bend:.26 });
  rejectArt(earlygrass, { width:746 });
  rejectArt(firstsnow, { flakes:.177 });
  rejectArt(firstsnow, { spray:.649 });
  rejectArt(finch, { still:.883 });
  rejectArt(finch, { home:.941 });
  rejectArt(pyramid, { base:.61 });
  rejectArt(pyramid, { high:.611 });
  rejectArt(pinebrook, { bow:.627 });
  rejectArt(pinebrook, { returning:.528 });
  rejectArt(egret, { perch:.46 });
  rejectArt(osmanthus, { fall:.51 });
  rejectArt(osmanthus, { tin:.693 });
  rejectArt(peanut, { pods:.717 });
  rejectArt(tunnel, { wheel:.58 });
  rejectArt(speed, { start:.551 });
  rejectArt(speed, { dive:.67 });
  rejectArt(solar, { cloud:.471 });
  rejectArt(solar, { rain:.625 });
  rejectArt(gondola, { sleep:.904 });
  rejectArt(honeybee, { nap:.921 });
  rejectArt(racehorse, { after:.858 });
  rejectArt(oxbow, { home:.856 });
  rejectArt(icedisc, { shards:.883 });
  rejectArt(reedmoon, { memory:.912 });
  rejectArt(mistfleet, { return:.904 });
  rejectArt(curtainfall, { rest:.879 });
  rejectArt(silkites, { quiet:.945 });
  rejectArt(mast, { safe:.914 });
  rejectArt(polder, { beacon:.876 });
  rejectArt(nile, { last:.892 });
  rejectArt(grassland, { part:.949 });
  rejectArt(lakesquall, { glass:.821 });
  rejectArt(bamboodoll, { quiet:.96 });
  rejectArt(draftmark, { repeat:.931 });
  rejectArt(lilac, { after:.938 });
  rejectArt(nightpath, { calm:.926 });
  rejectArt(palace, { shed:.938 });
  rejectArt(planet, { end:.957 });
  rejectArt(fieldgate, { near:.934 });
  rejectArt(gears, { wonder:.952 });
  rejectArt(melon, { gift:.964 });
  rejectArt(reflections, { recall:.966 });
  rejectArt(gander, { ride:.969 });
  rejectArt(dayflow, { again:.939 });
  rejectArt(springnight, { heavy:.877 });
  rejectArt(distantgrass, { willow:.866 });
  rejectArt(newyear, { work:.964 });
  rejectArt(porridge, { chopsticks:.931 });
  rejectArt(shipwreck, { live:.949 });
  rejectArt(sunday, { dusk:.929 });
  rejectArt(rockbamboo, { wind:.859 });
  rejectArt(homeward, { empty:.868 });
  rejectArt(fishers, { last:.932 });
  rejectArt(apricot, { still:.932 });
  rejectArt(pebbles, { drink:.869 });
  rejectArt(lotusfish, { rest:.904 });
  rejectArt(sunshadow, { rest:.878 });
  rejectArt(gooseline, { far:.808 });
  rejectArt(moonboat, { deep:.824 });
  rejectArt(snowprints, { sleep:.848 });
  rejectArt(rainpair, { green:.915 });
  rejectArt(seasonwheel, { winter:.829 });
  rejectArt(tails, { fan:.861 });
  rejectArt(couplets, { willow:.769 });
  rejectArt(groves, { gold:.884 });
  rejectArt(dayarc, { moon:.707 });
  rejectArt(lotusleaf, { splash:.894 });
  rejectArt(stormsigns, { downpour:.949 });
  rejectArt(duckweed, { wake:.911 });
  rejectArt(magpies, { happy:.934 });
  rejectArt(budtip, { rest:.871 });
  rejectArt(sandfoam, { back:.879 });
  rejectArt(insectyard, { web:.877 });
  rejectArt(fireflywalk, { sleep:.929 });
  rejectArt(moonlight, { home:.797 });
  rejectArt(monkeytrail, { empty:.9 });
  rejectArt(papaya, { smile:.889 });
  rejectArt(gecko, { tail:.914 });
  rejectArt(sewing, { palm:.634 });
  rejectArt(sewing, { sew:.834 });
  rejectArt(sanqu, { shade:.38 });
  rejectArt(swallows, { wire:.53 });
  rejectArt(millpond, { reeds:.97 });
  rejectArt(prawns, { eggs:[3,5] });
  rejectArt(prawns, { jump:[1,2] });
  rejectArt(whisker, { slip:.77 });
  rejectArt(soap, { stretch:.99 });
  rejectArt(soap, { dream:[4,8] });
  rejectArt(gust, { flash:[3,4] });
  rejectArt(gust, { calm:.55 });
  rejectArt(wonders, { night:.61 });
  rejectArt(wonders, { frost:.97 });
  rejectArt(westlake, { veil:.24 });
  rejectArt(avenue, { boots:[3,11] });
  rejectArt(palette, { field:.16 });
  rejectArt(geese, { quiet:[9,11] });
  rejectArt(reef, { school:.52 });
  rejectArt(reef, { shore:[6,11] });
  rejectArt(birch, { snow:.65 });
  rejectArt(birch, { mist:[4,11] });
  rejectArt(concert, { water:[2,7] });
  rejectArt(concert, { brook:.77 });
  for (const k of ['wind','birds','insects','frogs'] as const) {
    const woods: typeof concert.sound.woods = structuredClone(concert.sound.woods);
    woods[k].loop = [3,8];
    assert.equal(BookSceneSchema.safeParse({ ...scene, design:{ ...concert, sound:{ ...concert.sound, woods } } }).success, false);
  }
  rejectArt(storm, { return:.81 });
  rejectArt(storm, { rain:.5 });
  rejectArt(storm, { clear:.54 });
  rejectArt(starfruit, { angle:91 });
  rejectArt(starfruit, { drawing:[2,10] });
  rejectArt(ford, { eyes:[.1,.8,.7] });
  rejectArt(ford, { crossing:[7,10] });
  rejectArt(marsh, { trees:.68 });
  rejectArt(marsh, { sign:[1,10] });
  rejectArt(marsh, { stay:.8 });
  rejectArt(kite, { hand:[356,704] });
  rejectArt(kite, { wings:450 });
  rejectArt(sprouts, { buds:.68 });
  rejectArt(trail, { spill:.44 });
  rejectArt(crayons, { red:.36 });
  rejectArt(nest, { calls:[[1,3],[2,4],[6,7],[8,10]] });
  rejectArt(nest, { calls:[[1,3],[3,4],[6,7],[8,11]] });
  rejectArt(nest, { chicks:.87 });
  rejectArt(orioles, { boats:.33 });
  rejectArt(lotus, { rows:19 });
  rejectArt(lotus, { horizon:620 });
  rejectArt(cocoon, { rest:.53 });
  rejectArt(cocoon, { hatch:.45 });
  rejectArt(cocoon, { fade:[8,11] });
  rejectArt(meadow, { open:.51 });
  rejectArt(meadow, { observe:[2,4] });
  rejectArt(meadow, { observe:[5,11] });
  rejectArt(kingfisher, { rain:[3,6] });
  rejectArt(kingfisher, { rise:.48 });
  rejectArt(kingfisher, { land:.9 });
  rejectArt(kingfisher, { splash:10 });
  assert.equal(BookSceneSchema.safeParse({ ...scene, design:{ ...kingfisher,
    sound:{ ...fields.sound, splash:{ clip:[3,5],gain:.2 } } } }).success, false);
  rejectArt(tianmen, { sail:.56 });
  rejectArt(cricket, { first:.51 });
  rejectArt(cricket, { second:.44 });
  rejectArt(cricket, { return:.93 });
  rejectArt(grass, { blades: 3000 });
  rejectArt(grass, { intro: [4,4] });
  rejectArt(stars, { pole: [500,150] });
  rejectArt(stars, { connect: [4,6] });
  rejectArt(gifts, { kite: [1,3] });
  rejectArt(gifts, { letter: 3 });
  rejectArt(gifts, { reunion: 7 });
  rejectArt(seeds, { fruit:2 });
  rejectArt(seeds, { pod:clock.end });
  rejectArt(vine, { spread:5 });
  rejectArt(vine, { fall:clock.marks.at(-1) });
  rejectArt(river, { spring:.75 });
  rejectArt(snow, { flakes:1000 });
  rejectArt(ducks, { shatter:1 });
  rejectArt(fields, { dusk:0 });
  rejectArt(fields, { dusk:clock.marks.at(-1) });
  rejectArt(lake, { rain:3 });
  rejectArt(lake, { clear:clock.end });
  rejectArt(homes, { thaw:7 });
  rejectArt(homes, { dawn:clock.marks.at(-1) });
  rejectArt(temple, { stars:321 });
  rejectArt(temple, { rise:.8 });
  rejectArt(grove, { breeze:1.01 });
  rejectArt(grapes, { colors:3 });
  rejectArt(grapes, { drying:2 });
  rejectArt(grapes, { raisins:4 });
  rejectArt(grapes, { raisins:clock.marks.at(-1) });
  rejectArt(thaw, { flakes:29 });
  rejectArt(thaw, { flakes:241 });
  rejectArt(thaw, { vapor:3 });
  rejectArt(thaw, { cloud:4 });
  rejectArt(thaw, { cloud:clock.marks.at(-1) });
  rejectArt(counters, { team:10 });
  rejectArt(clap, { panda:4 });
  rejectArt(blossoms,{flowers:blossoms.art.flowers.slice(1)});
  rejectArt(blossoms,{flowers:Array(12).fill([71,86])});
  rejectArt(blossoms,{flowers:[[705,30],...blossoms.art.flowers.slice(1)]});
  rejectArt(lamplight, { bright:3 });
  rejectArt(praise, { apples:4 });
  rejectArt(festival, { boats:5 });
  rejectArt(counters, { bridge:2 });
  rejectArt(hillside, { woods:.8 });
  rejectArt(hillside, { bloom:1 });
  rejectArt(nines, { geese:.49 });
  rejectArt(nines, { willow:0 });
  rejectArt(hometown, { city:6 });
  rejectArt(hometown, { plain:8 });
  rejectArt(fishing, { shoal:0 });
  rejectArt(fishing, { shoal:11 });
  rejectArt(fishing, { wave:1.01 });
  assert.ok(BookSceneSchema.safeParse({ ...scene, design:{ ...rainbow, art:{ ...rainbow.art, water:0 } } }).success);
  rejectArt(rainbow, { height:811 });
  rejectArt(rainbow, { water:-1 });
  rejectArt(rainbow, { mirror:7 });
  rejectArt(rainbow, { moon:11 });
  rejectArt(rainbow, { swing:15 });
  rejectArt(rainbow, { cloud:21 });
  rejectArt(rainbow, { cloud:rainbow.clock.marks.at(-1) });
  // 春秋共用一份远声，夏冬共用一份近声。同一文件中的循环可以首尾相接，不能重叠。
  const rejectSound = (design: LandscapeDesign, sound: object) => {
    assert.equal(BookSceneSchema.safeParse({ ...scene, design:{ ...design, sound } }).success, false, JSON.stringify(sound));
  };
  // 同一个远声文件先排一或两组循环，之后才是按句播放的短音。两声可以首尾相接。
  rejectSound(swallows, { ...fields.sound, accents:[{ ...firstHit,clip:[3,4] },secondHit] });
  rejectSound(swallows, { ...fields.sound, accents:[firstHit] });
  rejectSound(echo, { ...controls.sound, accents:[firstHit] });
  rejectSound(afterrain, { ...controls.sound, accents:[firstHit,{ ...secondHit, at:2 }] });
  rejectSound(goose, { ...controls.sound, accents:[firstHit,secondHit] });
  rejectSound(goose, { ...controls.sound, accents:[firstHit,secondHit,{ ...thirdHit,at:10 }] });
  rejectSound(pangu, { ...controls.sound, accents:[firstHit,secondHit] });
  rejectSound(pangu, { ...controls.sound, accents:[firstHit,secondHit,{ ...thirdHit,clip:[51,54] }] });
  rejectSound(pangu, { ...controls.sound, accents:[firstHit,secondHit,{ ...thirdHit,at:10 }] });
  rejectSound(whisker, { ...controls.sound, accents:[firstHit,{ ...secondHit,at:3 }] });
  rejectSound(whisker, { ...controls.sound, accents:[firstHit,{ ...secondHit,clip:[50.8,52] }] });
  rejectSound(whisker, { ...controls.sound, accents:[firstHit,{ ...secondHit,at:10 }] });
  rejectSound(gust, { ...controls.sound, accents:[{ ...firstHit,clip:[50,59] }] });
  rejectSound(fields, controls.sound);
  rejectSound(rainbow, controls.sound);
  rejectSound(counters, controls.sound);
  rejectSound(hometown, controls.sound);
  rejectSound(festival, controls.sound);
  rejectSound(lake, fields.sound);
  const { second } = fields.sound;
  for (const key of ['far','near'] as const) {
    const overlap = { ...fields.sound, second:{ ...second, [key]:{ ...second[key], loop:[1.99,4] } } };
    rejectSound(fields, overlap);
    rejectSound(rainbow, overlap);
  }
  for (const cues of [[[1,0],[4,1]], [[0,0],[4,1],[4,0]], [[0,0],[6,1],[4,0]], [[0,0],[4,1.1]]]) {
    rejectSound(lake, { ...lake.sound, near:{ ...lakeRain, cues } });
  }
  // 同一镜头读到细雨才渐响，回拖恢复时标对应的强度。没有时标的旧轨道只随远近变化。
  assert.deepEqual([0,4,5,6,8,11,5].map(t => landscapeGain(.5,lakeRain,t)), [0,0,.25,.5,.25,.25,.25]);
  assert.deepEqual([0,.5,1].map(x => landscapeGain(x,lakeRain,5)), [.125,.25,.375]);
  assert.deepEqual([0,4,8,11].map(t => landscapeGain(.65,rain,t)), [.25,.25,.25,.25]);
  assert.deepEqual([0,.65,1].map(x => landscapeGain(x,rain)),[0,.25,0]);
  // 《稚子弄冰》从近处收回到静音，三项十进制增益直接相加会略小于零。
  assert.equal(landscapeGain(1, { ...rain, gain:.009, ramps:[[.12,.38,.019],[.45,.67,-.028]] }), 0);
  for (const ramps of [[[.4,.5,-.25],[.6,.9,.25]], [[.2,.6,.7],[.4,.7,.45]]]) {
    rejectSound(weather, { ...weather.sound, near:{ ...rain, ramps } });
  }

  // 题名后两段共五句。段间照样插值，最后从浓雾回到雾散，回拖录音能恢复原来的浓度。
  const times = [[200], [1200, 2200], [3800, 4800, 6400]];
  const at = (ms: number) => landscapeTime(times, 0, 8000, ms, clock);
  assert.deepEqual([0, 200, 1700, 3000, 3800, 7200, 9000].map(at), [0, 0, 2, 3.5, 4, 9, 10]);
  assert.deepEqual([2200, 3800, 4800, 7200, 8000, 3800].map(ms => landscapeDepth(at(ms), clock)), [.25, .5, 1, .5, 0, .5]);
  assert.equal(landscapeTime(times.slice(0, 2), 0, 8000, 4800, clock), 0, '录音缺段不得套用不完整的时标');

  await writeFile(path, JSON.stringify({ ...assets, script: 'draw()' }));
  assert.equal(await readLandscape(path, tower), null);
  assert.ok(landscapeGain(1, tower.design.sound.far) < landscapeGain(0, tower.design.sound.far));
  tower.design.sound.far.ramps[0][2] = -.26;
  assert.throws(sourceTower, /音量越界/);
  tower.design.sound.far.ramps[0][2] = -.2;
  assert.equal(tower.design.renderer, 'tower');
  tower.design.art.river.course.reverse();
  assert.throws(sourceTower, /水路横坐标/);
  assert.equal(landscapeTime([[0],[1000,2000]], 0, 4000, 2000, design.clock), 2.5);
  assert.equal(landscapeDepth(1, design.clock), 0.5);
  assert.equal(landscapeGain(0, design.sound.far), 0.25);
  assert.equal(landscapeGain(1, waterfallDesign.sound.near), 0.585);
  console.log('动景单篇定位、课文图集与随读时钟、原页和全屏素材隔离通过');
} finally {
  await rm(dir, {recursive:true, force:true});
}
