/** 看图识字的四组录音共用一幅画，合篇的多幅画共用一条录音。用孩子页播放器测试连读和跳读。 */
import './_check.ts';
import assert from 'node:assert/strict';
import { bookFilm } from '../src/app/http/book-film.ts';
import { bookReadTexts, bookSheets, readClauseAt, readPartsOf, readTitleAt, zoneBlocks } from '../src/chalk/index.ts';
import { BOOK_INDEX_VERSION, BookSceneSchema, zonesKidPage, zonesReviewPage,
  type BookIndex, type BookLesson, type BookPage, type ZonePage } from '../src/schema/index.ts';
import { KID_PAGE } from '../src/ui/kid/kid-page.ts';
import { pictureLandscapeTime } from '../src/ui/kid/landscape-clock.ts';
import { sceneResource, waterfallDesign } from './_landscape.ts';

const words = ['春风 夏雨 秋霜 冬雪', '春风吹 夏雨落 秋霜降 冬雪飘', '青草 红花 游鱼 飞鸟', '池草青 山花红 鱼出水 鸟入林'];
const pages: BookPage[] = [], zones: ZonePage[] = [];
for (const n of [7, 8]) {
  const page: BookPage = { n, printed:n-5, w:1000, h:1000, lines:[] }, sheet: ZonePage = { page:n, zones:[] };
  pages.push(page); zones.push(sheet);
  function group(label: string, items: string[], y: number, title = false) {
    const rows = items.map((text,i): [number,number,number,number] => {
      const x1 = 100, y1 = y+i*40, x2 = x1+text.length*20, y2 = y1+20;
      page.lines.push({ text,x1,y1,x2,y2,z:20,f:'test',chars:[...text].map((c,j)=>({ c,x1:x1+20*j,x2:x1+20*j+20 })) });
      return [x1,y1,x2,y2];
    });
    sheet.zones.push({ id:label,label,kind:title?'title':'problem',...(!title && {role:'exercise'}),
      rows,box:[100,y,300,rows.at(-1)![3]] });
  }
  if (n===7) group('题名',['春夏秋冬'],100,true);
  for (const i of n===7 ? [0,1] : [2,3]) group('词组'+i,words[i].split(' '),i%2 ? 600 : 300);
}
const sha256 = 'a503884e543a48d0a9763a42c37425665b7893897662b3f029f368ddb1b92269';
const clock = { ...waterfallDesign.clock, marks:Array.from({length:17},(_,i)=>i),end:17,moves:[] };
const scene = BookSceneSchema.parse({ v:1, page:7, entry:'春夏秋冬@7', zone:'题名', anchor:sha256,
  assets:{ink:sha256,far:sha256,near:sha256},
  design:{...waterfallDesign,renderer:'seasons',art:{width:504,height:874},clock} });
zones[0].scene = scene;
const kid = zones.map(zonesKidPage);
assert.equal(kid[0].scene,undefined);
assert.equal(kid[0].zones[0].pictureTitle,true);
assert.doesNotMatch(JSON.stringify(zones.map(zonesReviewPage)),/pictureTitle/);
const read = (z:ZonePage[]) => bookReadTexts(pages,zoneBlocks(pages,z));
const plain = read(zones), actual = read(kid);
assert.deepEqual(actual,[{...plain[0],pictureTitle:{n:7,i:0}},...plain.slice(1)]);
assert.deepEqual(actual.map(t=>t.sents.length),[4,4,4,4]);
assert.deepEqual(read(kid.slice(0,1)),plain.slice(0,2),'缺页仍按普通题读');
const sheets = bookSheets(pages), parts = readPartsOf(pages,sheets,actual);
assert.equal(readTitleAt(parts,900,110),0);
assert.equal(readTitleAt(readPartsOf(pages,sheets,plain),110,110),null);
assert.equal(readTitleAt(parts,110,310),null);
assert.deepEqual(readClauseAt(parts,110,310),{ k:0,s:0 });
assert.deepEqual(readClauseAt(parts,110,sheets[1].top+730),{ k:3,s:3 });

const entry: BookLesson = {title:'春夏秋冬',no:'1',unit:'第一单元',kind:'lesson',from:2,to:3,pages:[7,8]};
const index: BookIndex = {sha256,v:BOOK_INDEX_VERSION,layout:'prose',title:'语文',file:'test.pdf',problems:[],sha:'test',toc:[],lessons:[entry],pages};
const resource = sceneResource(scene);
const offer = (k:number,z=zones) => bookFilm('',index,entry,pages,z,k,[resource]);
assert.deepEqual(await offer(0),{scene,resource});
assert.equal(await offer(2),null,'跨页共用第一组的入口');
assert.equal(await offer(0,kid),null,'没有原页绑定不能借用题名');

const times = [200,1200,2200,4200];
for (let group=0;group<4;group++) {
  const at = (ms:number)=>pictureLandscapeTime(times,group,5200,ms,clock);
  assert.deepEqual([0,200,700,1200,2200,3200,4200,5200,5500,700].map(at),
    [0,0,.5,1,2,2.5,3,4,4,.5].map(x=>x+4*group));
}
assert.equal(pictureLandscapeTime(times.slice(1),1,5200,2000,clock),0);

// 一组八字没有单独题名音轨，直接按八个独立起点走到收尾。
const eight = {...clock, marks:Array.from({length:9},(_,i)=>i),end:9};
const cues = [170,480,770,1100,1520,2030,2410,2820];
assert.equal(pictureLandscapeTime(cues,0,3264,2615,eight),6.5);
assert.equal(pictureLandscapeTime(cues,0,3264,3264,eight),8);
assert.equal(pictureLandscapeTime(cues,1,3264,2410,eight),0);
assert.equal(pictureLandscapeTime(cues,0,3264,2410,clock),0);
assert.equal(pictureLandscapeTime(cues.slice(1),0,3264,2410,eight),0);

// 取孩子页的播放器和朗读气泡，替换浏览器的声音和网络，让每次自然结束由测试触发。
const fixture = new Function('parts','design','times','joined',`
  const noop = () => {}, setInterval = noop, setTimeout = noop, requestAnimationFrame = noop, cancelAnimationFrame = noop;
  const document = { addEventListener:noop, querySelectorAll:()=>[] }, location = {href:'http://localhost/'};
  const $ = () => ({ children:[], removeAttribute:noop, dataset:{}, classList:{contains:()=>false,toggle:noop}, addEventListener:noop, setAttribute:noop, toggleAttribute:noop, append:noop });
  const S = { tutor:{name:'老师',hasVoice:true} }, LV = {on:false,model:{status:'quiet'}}, LS = { on:true, l:{at:'课'} };
  const title = joined ? '古诗三首' : '春夏秋冬';
  const lessonPage = () => ({kind:'book',layout:'prose',id:'课',title,pages:[7,8],entry:title+'@7'});
  const PLAY = {}, BP = {}, REEL = false, PREVIEW = false, press = false, VB_CLOUD = '';
  const deviceMedia = () => ({playback:true}), kidPrefs = { get:()=>true, rateKey:()=>null, rates:[] };
  const choiceClear = noop, clearVoiceHint = noop, cvGhost = noop, tcOpen = noop, unlock = noop, lsShow = noop;
  const bookAudioContext = noop, postStage = noop, units = [], pictures = [];
  const views = [], unitViewed = page => views.push(page);
  const audioEl = { pause:noop, play() {
    units.push(Number(new URL(this.src).searchParams.get('unit')));
    this.currentTime = 0; this.onplaying?.();
  }};
  const api = async (_,url) => {
    if (url.includes('/film?')) {
      const k = Number(new URL(url,location.href).searchParams.get('k'));
      pictures.push(k);
      return {canvas:!joined || k!==5};
    }
    return joined ? { times, end:19000 } : { times:[times], end:5200 };
  };
  const fetch = async () => ({ok:true,json:async()=>({version:1,page:7,ink:'data:image/png;base64,AA==',design,layers:{renderer:design.renderer,v:3}})});
  const liveDispatch = ({type}) => {
    LV.model.status = type==='read' ? 'reading' : 'quiet';
    if (type==='read') readPlay();
    if (type==='readStop') readStop();
  };
  ${KID_PAGE.slice(KID_PAGE.indexOf('  const READ_TICK_MS ='),KID_PAGE.indexOf('  const readForget ='))}
  ${KID_PAGE.slice(KID_PAGE.indexOf('  const filmBox ='),KID_PAGE.indexOf("  $('#local-play').addEventListener"))}
  const m = { parts:parts.map(t=>t.sents.length), nos:parts.map(t=>t.no), info:parts.map(t=>t.info) };
  readPartsSet(m);
  return { open:readerOpen, action:readerAction, state:readerState, filmTitle, units, pictures, views, document, RD,
    tap:(k,s)=>readTap({...m,k,s}), finish:()=>{ RD.seen = audioEl.currentTime = RD.end; audioEl.onended(); },
    tick:ms=>{ audioEl.currentTime=ms/1000; readTick(); }, picture:()=>landscape?.title,
    position:sec=>{ audioEl.currentTime=sec; return landscapePosition(landscape); } };
`);
const settle = () => new Promise(resolve=>setImmediate(resolve));
const lesson = fixture(parts,scene.design,times);
lesson.open(0);
assert.equal(lesson.state(),'title');
lesson.action('reader-play');
for (let k=0;k<4;k++) {
  await settle();
  assert.equal(lesson.RD.k,k);
  assert.equal(lesson.filmTitle(),0);
  assert.equal(lesson.state(),'reading');
  assert.equal(lesson.position(3.2),4*k+2.5);
  lesson.finish();
}
assert.deepEqual(lesson.units,[0,1,2,3]);
assert.deepEqual(lesson.views,['课'],'整组播完只报一次看过');
assert.deepEqual(lesson.pictures,[0],'整课只拉起一次动景');
assert.equal(lesson.state(),'done');
lesson.action('reader-again');
await settle();
assert.equal(lesson.RD.k,0);
lesson.document.hidden = true;
lesson.finish();
await settle();
assert.deepEqual(lesson.units,[0,1,2,3,0],'切到后台不接下一组');
const single = fixture(parts,scene.design,times);
single.tap(1,3);
await settle();
single.finish();
await settle();
assert.deepEqual(single.units,[1],'单点组末只读一截');
assert.deepEqual(single.pictures,[]);
assert.deepEqual(single.views,[],'点读一截不算听过课文');
const normal = fixture(readPartsOf(pages,sheets,plain),scene.design,times);
normal.open(0);
assert.equal(normal.RD.menu,null);
normal.open(); normal.action('reader-play');
await settle();
normal.finish();
await settle();
assert.deepEqual(normal.units,[0],'普通练习仍逐题停');
assert.deepEqual(normal.pictures,[]);
assert.deepEqual(normal.views,[],'单题不记整课');

const groups = fixture(parts,scene.design,times);
groups.open(0);
groups.action('reader-play');
await settle();
groups.tap(2,1);
await settle();
groups.finish();
await settle();
assert.deepEqual(groups.units,[0,2,3],'看图识字跳读再自然换组');
assert.deepEqual(groups.pictures,[0]);

// 总题、第一首题名和正文、第二首题名和正文、无动景的第三首。换首时可能已读过题名。
const poemTimes = [[0],[1000,2200],[3000,4000,5000,6000],[7000,8000],[9000,10000,11000,12000],
  [13000,14000],[15000,16000,17000,18000]];
const poems = () => fixture(poemTimes.map((sents,k)=>({sents,no:[0,0,1,0,1,0,1][k],info:{}})),waterfallDesign,poemTimes,true);
const joined = poems();
joined.open(1);
joined.action('reader-play');
await settle();
joined.tap(2,1);
await settle();
assert.equal(joined.picture(),1);
assert.deepEqual(joined.pictures,[1],'同一首内跳读不重开画');
joined.tick(9300);
await settle();
assert.equal(joined.picture(),3,'跳读后连读到下一首仍换画');
joined.tap(2,0);
await settle();
assert.equal(joined.picture(),1,'跳回上一首的诗句时换回那一首');
joined.tap(4,1);
await settle();
assert.equal(joined.picture(),3,'直接跳到下一首正文时跟着换画');
joined.tap(6,0);
await settle();
assert.equal(joined.picture(),undefined,'跳到没有动景的一首收画');
assert.equal(joined.state(),'reading');
assert.deepEqual(joined.pictures,[1,3,1,3,5]);
const verse = poems();
verse.tap(4,1);
await settle();
assert.equal(verse.RD.one,true,'停着轻点仍只读一句');
assert.deepEqual(verse.pictures,[]);
