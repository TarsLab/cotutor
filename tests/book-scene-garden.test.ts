/** 园地末页自造两道题。同一题里读题名和正文，只有绑定到小篇的第一截能打开动景，不改变原录音的分句。 */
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
import { landscapeTime, legacyLandscape } from '../src/ui/kid/landscape-clock.ts';

const sha256 = '0d1f2132731d53ff3ded1d3c1faee325f527dca1a081b9e18a6256a8d8924b9a';
const row = (text: string, y: number) => ({
  text, x1: 100, y1: y, x2: 100 + text.length * 20, y2: y + 20, z: 20, f: 'test',
  chars: [...text].map((c, i) => ({ c, x1: 100 + i * 20, x2: 120 + i * 20 })),
});
const unit = (id: string, y: number): Zone => ({
  id, kind: 'problem', role: 'exercise', rows: [], label: '我爱阅读第 ' + id + ' 题', box: [100,y,500,y+120],
  children: [
    { id: id + '.1', kind: 'title', label: '题名', box: [100,y,180,y+20], rows: [[100,y,180,y+20]] },
    { id: id + '.2', kind: 'group', label: '故事', box: [100,y+100,280,y+120], rows: [[100,y+100,280,y+120]] },
  ],
});
const clock = { ...legacyLandscape.clock, marks: [0, 1, 4, 7], end: 8, moves: [] };
const root = await mkdtemp(join(tmpdir(), 'cotutor-garden-'));
try {
  const folder = join(root, '.cotutor', 'book-films', sha256);
  await mkdir(folder, { recursive: true });
  for (const [garden, n, title, renderer, art] of [
    ['语文园地五', 71, '刻舟求剑', 'sword', { width:1536, height:1024, skyBottom:512, drop:[4.24,5.05], mark:[5.28,5.92] }],
    ['语文园地八', 112, '狐假虎威', 'forest', { width:1536, height:1024, skyBottom:477, splitX:625 }],
  ] as const) {
    const entry: BookLesson = { title:garden, no:null, unit:null, kind:'garden', from:n-8, to:n-5, pages:[n-3,n] };
    const page: BookPage = { n, printed:n-5, w:1000, h:1000,
      lines:[row('我爱阅读', 50), row('一棵小树', 100), row('看见风，看见小鸟。', 200), row(title, 300), row('小小船，顺水前行。', 400)] };
    const index: BookIndex = { sha256, v:BOOK_INDEX_VERSION, layout:'prose', title:'语文', file:'test.pdf', problems:[], sha:'test', toc:[], lessons:[entry], pages:[page] };
    const q = unit('2', 300), col: Zone = { id:'column', kind:'column', label:'我爱阅读', rows:[[100,50,180,70]], box:[100,50,500,420], children:[unit('1', 100),q] };
    const packed: PackedPage = { name:String(n-5), kind:'正文', page:n, printed:n-5, zones:[col], base:jsonDigest(page) };
    const content: ZonePack['content'] = { layout:'prose', revision:1, source:{ sha256, bytes:1, pages:n },
      extractor:BOOK_INDEX_VERSION, lessons:[entry], toc:[], pages:[packed] };
    const scene = BookSceneSchema.parse({ v:1, page:n, entry:bookLessonKey(entry), zone:q.id, anchor:guideAnchor(packed,q),
      assets:{ink:sha256, far:sha256, near:sha256}, design:{...legacyLandscape, clock, renderer, art} });
    checkScene(content, packed, scene);
    const missing = structuredClone(packed);
    missing.zones[0].children![1].children!.shift();
    assert.throws(() => checkScene(content, missing, scene), /本园地/);
    assert.throws(() => checkScene(content, packed, { ...scene, zone:col.id, anchor:guideAnchor(packed,col) }), /本园地/);
    assert.throws(() => checkScene(content, { ...packed, page:n+1 }, { ...scene, page:n+1 }), /本园地/);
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
    const offer = (k: number, z = zones) => bookFilm(root, index, entry, [page], [z], k);
    assert.deepEqual(await offer(1), { canvas, scene });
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
