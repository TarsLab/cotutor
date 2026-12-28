/** 园地页自造两道题。同一题里读题名和正文，只有绑定到小篇的第一截能打开动景，不改变原录音的分句。 */
import './_check.ts';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { bookFilm } from '../src/app/http/book-film.ts';
import { bookReadTexts, bookSheets, readClauseAt, readLessonText, readPartsOf, readTitleAt, zoneBlocks } from '../src/chalk/index.ts';
import { checkScene, guideAnchor, jsonDigest } from '../src/memory/textbook-pack.ts';
import { BOOK_INDEX_VERSION, BookSceneSchema, bookLessonKey, zonesKidPage, zonesReviewPage,
  type BookIndex, type BookLesson, type BookPage, type PackedPage, type Zone, type ZonePack, type ZonePage } from '../src/schema/index.ts';
import { landscapeTime } from '../src/ui/kid/landscape-clock.ts';
import { sceneResource, waterfallDesign } from './_landscape.ts';

const sha256 = '0d1f2132731d53ff3ded1d3c1faee325f527dca1a081b9e18a6256a8d8924b9a';
const row = (text: string, y: number) => ({
  text, x1: 100, y1: y, x2: 100 + text.length * 20, y2: y + 20, z: 20, f: 'test',
  chars: [...text].map((c, i) => ({ c, x1: 100 + i * 20, x2: 120 + i * 20 })),
});
const unit = (column: string, id: string, y: number): Zone => ({
  id, kind: 'problem', role: 'exercise', rows: [], label: column + '第 ' + id + ' 题', box: [100,y,500,y+120],
  children: [
    { id: id + '.1', kind: 'title', label: '题名', box: [100,y,180,y+20], rows: [[100,y,180,y+20]] },
    { id: id + '.2', kind: 'group', label: '故事', box: [100,y+100,280,y+120], rows: [[100,y+100,280,y+120]] },
  ],
});
const clock = { ...waterfallDesign.clock, marks: [0, 1, 4, 7], end: 8, moves: [] };
const root = await mkdtemp(join(tmpdir(), 'cotutor-garden-'));
try {
  const folder = join(root, '.cotutor', 'book-films', sha256);
  await mkdir(folder, { recursive: true });
  for (const [garden, n, title, renderer, art] of [
    ['语文园地一', 17, '梅花', 'plum', { width:421, height:413, flakes:83, approach:.6 }],
    ['语文园地一', 19, '企鹅寄冰', 'parcel', { width:498, height:241, mail:1, ship:2, plane:3, back:5 }],
    ['语文园地二', 31, '数九歌', 'nines', { width:485, height:335, willow:.29, open:.49, geese:.67, plow:.83 }],
    ['语文园地二', 32, '十二月花名歌', 'blossoms', { width:705, height:872, flowers:Array.from({length:12},(_,i)=>[80,i*60]) }],
    ['语文园地三', 42, '小儿垂钓', 'fishing', { width:323, height:415, shoal:5, wave:.6 }],
    ['语文园地三', 43, '闻鸡起舞', 'courtyard', { width:745, height:816, calls:[1,5], yard:2, rain:[4,6] }],
    ['语文园地四', 57, '画家乡', 'hometown', { width:1440, height:1600, mountain:1, plain:2, steppe:3, city:5 }],
    ['语文园地五', 71, '刻舟求剑', 'sword', { width:1536, height:1024, skyBottom:512, drop:[4.24,5.05], mark:[5.28,5.92] }],
    ['语文园地七', 98, '夜宿山寺', 'temple', { width:743, height:799, stars:213, rise:.56 }],
    ['语文园地七', 99, '分不清是鸭还是霞', 'ducks', { width:743, height:1058, shatter:.72 }],
    ['语文园地八', 112, '狐假虎威', 'forest', { width:1536, height:1024, skyBottom:477, splitX:625 }],
  ] as const) {
    const last = { 语文园地一:19, 语文园地二:32, 语文园地三:43, 语文园地四:58, 语文园地五:71, 语文园地七:99, 语文园地八:112 }[garden];
    const column = ['plum','nines','fishing','temple'].includes(renderer) ? '日积月累' : '我爱阅读';
    const first = last - (garden === '语文园地二' ? 2 : 3);
    const entry: BookLesson = { title:garden, no:null, unit:null, kind:'garden', from:first-5, to:last-5, pages:[first,last] };
    const page: BookPage = { n, printed:n-5, w:1000, h:1000,
      lines:[row(column, 50), row('一棵小树', 100), row('看见风，看见小鸟。', 200), row(title, 300), row('小小船，顺水前行。', 400)] };
    const index: BookIndex = { sha256, v:BOOK_INDEX_VERSION, layout:'prose', title:'语文', file:'test.pdf', problems:[], sha:'test', toc:[], lessons:[entry], pages:[page] };
    const q = unit(column, '2', 300), col: Zone = { id:'column', kind:'column', label:column, rows:[[100,50,180,70]], box:[100,50,500,420], children:[unit(column, '1', 100),q] };
    // 两字诗名比故事题名短，题名行框按实际字宽标注。
    const heading = q.children![0];
    heading.box[2] = heading.rows![0][2] = page.lines[3].x2;
    const packed: PackedPage = { name:String(n-5), kind:'正文', page:n, printed:n-5, zones:[col], base:jsonDigest(page) };
    const content: ZonePack['content'] = { layout:'prose', revision:1, source:{ sha256, bytes:1, pages:last },
      extractor:BOOK_INDEX_VERSION, lessons:[entry], toc:[], pages:[packed] };
    const base = waterfallDesign.sound;
    const sound = renderer === 'hometown' || renderer === 'courtyard' ? { ...base, second:{
      far:{ ...base.far, loop:[17,22] }, near:{ ...base.near, loop:[7,12] },
    }, ...(renderer === 'courtyard' && { crow:{clip:[23,25],gain:.18} }) } : base;
    const scene = BookSceneSchema.parse({ v:1, page:n, entry:bookLessonKey(entry), zone:q.id, anchor:guideAnchor(packed,q),
      assets:{ink:sha256, far:sha256, near:sha256}, design:{...waterfallDesign, clock, sound, renderer, art} });
    checkScene(content, packed, scene);
    if (scene.design.renderer === 'courtyard') {
      const { design } = scene;
      assert.throws(() => BookSceneSchema.parse({ ...scene, design:{ ...design, art:{ ...art, yard:.5 } } }));
      assert.throws(() => BookSceneSchema.parse({ ...scene, design:{ ...design,
        sound:{ ...sound, crow:{clip:[21,25],gain:.18} } } }));
    }
    const missing = structuredClone(packed);
    missing.zones[0].children![1].children!.shift();
    assert.throws(() => checkScene(content, missing, scene), /本园地/);
    assert.throws(() => checkScene(content, packed, { ...scene, zone:col.id, anchor:guideAnchor(packed,col) }), /本园地/);
    assert.throws(() => checkScene(content, { ...packed, page:last+1 }, { ...scene, page:last+1 }), /本园地/);
    const zones: ZonePage = { page:n, zones:[col], scene };
    const kid = zonesKidPage(zones);
    assert.equal(kid.scene, undefined);
    assert.doesNotMatch(JSON.stringify(zonesReviewPage(zones)), /storyTitle/);
    const reads = (z: ZonePage) => bookReadTexts([page], zoneBlocks([page], [z]));
    const plain = reads(zones), actual = reads(kid);
    assert.deepEqual(actual, [plain[0], { ...plain[1], storyTitle:true }]);
    assert.equal(readLessonText(actual), readLessonText(plain));
    assert.deepEqual(actual[1].sents, [title + '。', '小小船，', '顺水前行。']);
    const parts = readPartsOf([page], bookSheets([page]), actual);
    assert.equal(readTitleAt(parts, 110, 110), null);
    assert.equal(readTitleAt(parts, 110, 310), 1);
    assert.equal(readTitleAt(parts, 110, 410), null);
    assert.deepEqual(readClauseAt(parts, 110, 410), { k:1, s:1 });
    assert.equal(readTitleAt(readPartsOf([page], bookSheets([page]), plain), 110, 310), null);
    const canvas = join(folder, title + '@' + n + '.canvas.json');
    await writeFile(canvas, '{}');
    const resource = sceneResource(scene);
    assert.equal(await bookFilm(root, index, entry, [page], [zones], 1), null);
    const offer = (k: number, z = zones) => bookFilm(root, index, entry, [page], [z], k, [resource]);
    assert.deepEqual(await offer(1), { resource, scene });
    if (renderer === 'fishing') {
      assert.equal(scene.entry, '语文园地三@40');
      assert.equal(await offer(1, { ...zones, scene:{ ...scene, entry:'小儿垂钓@42' } }), null, '单题的素材键不能代替园地目录键');
      assert.equal(await offer(1, { ...zones, scene:{ ...scene, page:40 } }), null, '园地起页不能代替诗所在的原页');
    }
    if (renderer === 'parcel') {
      assert.equal(await offer(1, { ...zones, scene:{ ...scene, design:{ ...scene.design, renderer:'plum',
        art:{ width:421, height:413, flakes:83, approach:.6 } } } }), null, '同一园地的诗和故事不能共用素材');
    }
    if (renderer === 'ducks') {
      assert.equal(await offer(1, { ...zones, scene:{ ...scene, design:{ ...scene.design, renderer:'temple',
        art:{ width:743, height:799, stars:213, rise:.56 } } } }), null, '园地七的绕口令不能借用前页的山寺');
    }
    assert.equal(await offer(0), null);
    assert.equal(await offer(1, { ...zones, scene:undefined }), null);
    assert.equal(await offer(1, { ...zones, scene:{ ...scene, entry:'其它园地@1' } }), null);
    assert.equal(await offer(1, { ...zones, scene:{ ...scene, zone:'1' } }), null);
    page.lines[3].text = '另外一篇';
    assert.equal(await offer(1), null);
  }
  // 单题配音在原课中的编号大于零，标题和正文在同一组，前面的题没有时标。
  const times = [[],[200,1200,4200]];
  const at = (ms:number) => landscapeTime(times, 1, 7200, ms, clock, true);
  assert.deepEqual([0,200,700,1200,2200,4200,5200,7200,1200].map(at), [0,0,.5,1,2,4,5,7,1]);
  assert.equal(landscapeTime([[200,1200]], 0, 7200, 4200, clock, true), 0);
  console.log('园地动景绑定、独立题名、单题原音和随读时标通过');
} finally {
  await rm(root, {recursive:true, force:true});
}
