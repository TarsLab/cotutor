/** 原课本动画控制器用真正内联的脚本。模拟素材迟到、开关、老师打断，确保不写点读状态或另播人声。 */
import './_check.ts';
import assert from 'node:assert/strict';
import { LANDSCAPE_JS } from '../src/ui/kid/book-landscape.ts';
import { landscapeTime, landscapeDepth } from '../src/ui/kid/landscape-clock.ts';
import { KID_PREFERENCES_JS } from '../src/ui/shared/kid-preferences.ts';
import { waterfallDesign } from './_landscape.ts';

const read = Object.freeze({ menu: { filmTitle: 0, landscape: '/local' }, k: 1, mode: 'playing', nos: [0, 1], info: [{}, {}],
  times: [[80, 1680], [4000, 7040, 10160, 12880]], end: 15.84 });
const recording = Object.freeze({ currentTime: 11.52 });
const requests: Array<() => void> = [];
const frames: { session: number; time: number; distance: number; ink?: string; off?: boolean }[] = [];
const run = new Function('RD', 'audioEl', 'requests', 'postStage', 'landscapeDepth', 'landscapeTime', 'waterfallDesign', `
  const nodes = {}, $ = id => nodes[id] ??= { children:[], setAttribute() {}, removeAttribute() {}, toggleAttribute() {} }, readerTapOk = () => true;
  const document = { addEventListener() {} }, S = { stage:true }, LS = { on:true, l:{ at:'page' } };
  let REEL = false, PREVIEW = false, available = true;
  const film = null, readKind = () => '', zrOn = () => false;
  const lessonPage = () => ({ id:'page',kind:'book',layout:'prose',entry:'课文@45' }), bookQuery = () => 'p=45-45';
  const api = async () => ({ canvas:available });
  const prefs = new Map(), localStorage = {getItem:k=>prefs.get(k)??null,setItem:(k,v)=>prefs.set(k,v),removeItem:k=>prefs.delete(k)};
  ${KID_PREFERENCES_JS}
  const LV = { model:{ status:'reading' } };
  let tick, count = 0, now = 0;
  const performance = { now:() => now }, requestAnimationFrame = fn => { tick = fn; }, cancelAnimationFrame = () => {};
  const bookAudioContext = () => ({ state:'running', currentTime:0, resume:async () => {}, decodeAudioData:async () => ({ duration:20 }) });
  const startLushanWater = (_, water) => {
    count++;
    water.push({source:{ stop:() => count--, disconnect(){} },gain:{gain:{setTargetAtTime(){}},disconnect(){}}});
  };
  let cue;
  const mixLushanWater = (_,water,distance,gain,at) => { cue = at; };
  const fetch = () => new Promise(resolve => requests.push(() => resolve({
    ok:true, json:async () => ({version:1, page:45, design:waterfallDesign, layers:{v:1,renderer:'waterfall'}, ink:'data:image/png;base64,AA==', far:'data:audio/mpeg;base64,AA==', near:'data:audio/mpeg;base64,AA=='})
  })));
  ${LANDSCAPE_JS}
  return { advance:(k,byButton=true) => {
      const before = RD.k;
      RD = Object.freeze({...RD, nos:[0,0,1,0,1,0,1], k, byButton, one:false});
      return landscapeAdvance(before);
    }, title:()=>landscape?.title, toggle:landscapeToggle, close:landscapeClose, water:landscapeWater, follow:followButton.onclick,
    get:kidPrefs.get, read:(mode='normal') => {
      REEL=mode==='reel'; PREVIEW=mode==='preview'; available=mode!=='absent';
      RD=Object.freeze({...RD,one:mode==='single'});
      return landscapeRead();
    },
    sounds:(bird=false) => {
      const starts = [];
      const ctx = { ...landscape.ctx, createBufferSource:() => ({
        connect(){}, disconnect(){}, start(...a){ starts.push(a); }, stop(){ this.onended(); }
      }), createGain:() => ({ gain:{},connect(){},disconnect(){} }) };
      const p = { ...landscape,ctx,manual:1,title:RD.k, design:{
        renderer:'courtyard',art:{ calls:[10,20], rain:[19,21] },
        sound:{ gain:.8,crow:{ clip:[19,23],gain:.25 } }
      }};
      if (bird === 'whisker' || bird === 'pangu') {
        p.design = { renderer:bird,art:{},sound:{ gain:.8,accents:[
          { at:6,clip:[10,10.5],gain:.15 }, { at:9,clip:[11,11.75],gain:.14 }
        ] } };
        if (bird==='pangu') p.design.sound.accents.push({at:12,clip:[13,16],gain:.19});
        // 同一个字随进度回摆两次经过，相距 220 ms。读者稍后主动重读应再响。
        for (const [manual,limit] of [[1,2],[null,1],[null,2]]) {
          p.manual=manual;
          p.limit=limit;
          // 跳过两句后倒回原处读。模拟回摆、暂停和继续，第二次剪线的声音与第一次不同。
          for (const t of [0,6.2,9.1,5.9,6.01,5.99,6.03,6.03,8.9,9.01,8.84,9.01,9.2,11.91,12.02,12.02]) {
            ctx.currentTime += .11;
            p.time=t;
            landscapeMix(p);
          }
          if (bird==='pangu') {
            ctx.currentTime += 2;
            for (const t of [11.8,12.02]) { p.time=t; landscapeMix(p); }
          }
        }
        return [starts,cue];
      }
      if (bird) {
        p.design = { renderer:'kingfisher',art:{ splash:6 },sound:{ gain:.8,splash:{ clip:[19,20.5],gain:.12 } } };
        for (const [manual,limit] of [[1,2],[null,1],[null,2]]) {
          p.manual=manual;
          p.limit=limit;
          for (const t of [0,6.1,5.9,6.008,5.99,6.01,6.08,6.08,6.3]) {
            p.time=t;
            landscapeMix(p);
          }
        }
        return [starts,cue];
      }
      for (const t of [9.9,10,10,10.1,19.9,20,9.9,10.1,0,20.1]) {
        p.time = t;
        landscapeMix(p);
      }
      return [starts,cue];
    },
    event:(session, type) => landscapeMessage({session, page:'page', type, ok:true, distance:.1}),
    preview:(renderer,distance,time) => {
      const design = { ...landscape.design, renderer, art:{ paddy:5, bridge:9, team:13, splash:27, water:[21,44], quiet:[26,30] },
        clock:{ marks:[0,1,5,9,13,17] } };
      const p = { ...landscape, design, distance, manual:distance, time };
      landscapeMix(p);
      if (p.time !== time) throw Error('预览音效改动了分镜时间');
      return cue;
    },
    frame:(status='reading') => { LV.model.status=status; tick(now+=50); return count; } };
`)(read, recording, requests, (m: typeof frames[number]) => frames.push(m), landscapeDepth, landscapeTime, waterfallDesign) as {
  advance(k: number, byButton?: boolean): Promise<void>; title(): number | undefined;
  toggle(): void; close(): void; event(session: number, type: string): void;
  get(name: string): boolean | null; read(mode?: string): Promise<void>;
  sounds(bird?: boolean | 'whisker' | 'pangu'): [number[][],number];
  preview(renderer:'counters' | 'festival' | 'concert' | 'geese' | 'reef' | 'avenue' |
    'deepsea' | 'lotuspond' | 'zhaozhou' | 'sunset' | 'swallows' | 'gust' | 'millpond' | 'soap' | 'wonders' |
    'tide' | 'xilin' | 'creeper' | 'yihe' | 'burrow' | 'sparrow' | 'echo' | 'pangu' |
    'cave' | 'skylight' | 'sunrise' | 'amber' |
    'porter' | 'butterfly' | 'afterrain' | 'goose' | 'farm' | 'springwater' | 'emerald' | 'frostbirch' |
    'earlygrass' | 'firstsnow' | 'finch' | 'pyramid' |
    'gondola' | 'honeybee' | 'racehorse' | 'oxbow' |
    'icedisc' | 'reedmoon' | 'mistfleet' | 'curtainfall' | 'silkites' | 'mast' | 'polder' | 'nile' |
    'grassland' | 'lakesquall' | 'bamboodoll' | 'draftmark' |
    'lilac' | 'nightpath' | 'palace' | 'planet' | 'fieldgate' | 'gears' | 'melon' | 'reflections' |
    'gander' | 'dayflow' | 'springnight' | 'distantgrass' |
    'newyear' | 'porridge' | 'shipwreck' | 'sunday' | 'rockbamboo' | 'homeward' | 'fishers' | 'apricot' |
    'pebbles' | 'lotusfish' | 'sunshadow' | 'gooseline' |
    'moonboat' | 'snowprints' | 'rainpair' | 'seasonwheel' | 'tails' | 'couplets' | 'groves' | 'dayarc' |
    'lotusleaf' | 'stormsigns' | 'duckweed' | 'magpies' |
    'budtip' | 'sandfoam' | 'insectyard' | 'fireflywalk' | 'moonlight' | 'monkeytrail' | 'papaya' | 'gecko' |
    'pinebrook' | 'egret' | 'osmanthus' | 'peanut' | 'tunnel' | 'speed' | 'solar' | 'sewing', distance:number, time:number): number;
  frame(status?: string): number; water(): void; follow(): void;
};

try {
  await run.read();
  assert.equal(requests.length, 0);
  assert.equal(run.get('animation'), false);
  assert.equal(run.get('sound'), null);
  run.toggle();
  run.toggle();
  run.toggle();
  requests[1]();
  requests[0]();
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(frames.filter(f => f.ink).map(f => f.session), [2]);
  run.event(1, 'landscapeReady');
  assert.equal(run.frame(), 0);
  run.event(2, 'landscapeReady');
  assert.equal(run.frame(), 1);
  assert.equal(frames.at(-1)?.time, 11.52);
  // 预览音效跟着四节走，开读后则留在所读的一节，不能让横滑改变读音和高亮。
  assert.deepEqual([0,.25,.5,.75,1].map(d=>run.preview('counters',d,0)), [1,5,9,13,17]);
  assert.equal(run.preview('counters',.85,6.3), 6.3);
  assert.deepEqual([0,.5,1].map(d=>run.preview('festival',d,0)), [1,18,35]);
  assert.equal(run.preview('festival',1,12.5), 12.5);
  // 暂停在其他段落也能听所选的水声、雁声。拖动不把课文里的脚步和海鸟带回来。
  assert.deepEqual([0,.5,1].map(d=>run.preview('concert',d,46)), [32.5,32.5,32.5]);
  assert.equal(run.preview('geese',.82,4),25.5);
  assert.equal(run.preview('reef',.08,45),0);
  assert.equal(run.preview('avenue',.67,34),0);
  // 手动追深水鱼时不重放听音器，进花丛不反复触发“一阵微风”。水位和傍晚直接调原声层。
  assert.equal(run.preview('deepsea',1,19),0);
  assert.equal(run.preview('lotuspond',.83,26),0);
  assert.equal(run.preview('zhaozhou',.99,19),19);
  assert.equal(run.preview('sunset',.47,42),42);
  for (const r of ['swallows','gust','millpond','soap'] as const) assert.equal(run.preview(r,.7,27),0);
  assert.equal(run.preview('wonders',.48,21),21);
  // 手动看细丝时不重复触发朗读中的阵风。其余三篇的远近直接随视点走。
  assert.equal(run.preview('creeper',.61,17.5),0);
  for (const r of ['tide','xilin','yihe'] as const) assert.equal(run.preview(r,.31,3),3);
  // 停在洞内也能手动回到平台听鸣声。短促的动作声只跟随正在读的那一篇。
  assert.equal(run.preview('burrow',.38,52),0);
  assert.equal(run.preview('sparrow',.22,31),0);
  for (const r of ['echo','pangu'] as const) assert.equal(run.preview(r,.32,27),27);
  // 拖回外洞、菜花和饭罐时不改动朗读时标，也不补放短雷声、鹅叫或水声。
  for (const r of ['cave','skylight','sunrise','amber',
    'porter','butterfly','afterrain','goose','farm','springwater','emerald','frostbirch',
    'earlygrass','firstsnow','finch','pyramid',
    'gondola','honeybee','racehorse','oxbow',
    'icedisc','reedmoon','mistfleet','curtainfall','silkites','mast','polder','nile',
    'grassland','lakesquall','bamboodoll','draftmark',
    'lilac','nightpath','palace','planet','fieldgate','gears','melon','reflections',
    'gander','dayflow','springnight','distantgrass',
    'newyear','porridge','shipwreck','sunday','rockbamboo','homeward','fishers','apricot',
    'pebbles','lotusfish','sunshadow','gooseline',
    'moonboat','snowprints','rainpair','seasonwheel','tails','couplets','groves','dayarc',
    'lotusleaf','stormsigns','duckweed','magpies',
    'budtip','sandfoam','insectyard','fireflywalk','moonlight','monkeytrail','papaya','gecko',
    'pinebrook','egret','osmanthus','peanut','tunnel','speed','solar','sewing'] as const) {
    assert.equal(run.preview(r,.14,38),38);
    assert.equal(run.preview(r,.93,6),6);
  }
  assert.deepEqual(run.sounds('whisker'), [[[0,10,.5],[0,11,.75]],12.02]);
  assert.deepEqual(run.sounds('pangu'), [[[0,10,.5],[0,11,.75],[0,13,3],[0,13,3]],12.02]);
  // 两次闻鸡，回读一次。停留、跳过均不多响，手动状态的风声和虫鸣按季节混合。
  assert.deepEqual(run.sounds(), [Array(3).fill([0,19,4]),21]);
  // 翠鸟只在读到本篇入水处响一次。手动拖过、读到别篇、直接跳过和停留不能补响。
  assert.deepEqual(run.sounds(true), [[[0,19,1.5]],6.3]);
  run.event(2, 'landscapeSlide');
  assert.equal(run.frame(), 1);
  assert.equal(frames.at(-1)?.distance, .1);
  run.water();
  assert.equal(run.frame(), 0);
  run.follow();
  run.frame();
  assert.ok(frames.at(-1)!.distance > .1);
  run.water();
  assert.equal(run.frame('holding'), 0);
  assert.equal(run.frame('mouth'), 0);
  assert.equal(run.frame('quiet'), 1);
  run.event(2, 'landscapeOff');
  assert.equal(run.frame(), 0);
  assert.equal(frames.at(-1)?.off, true);
  assert.equal(run.get('animation'), true);
  assert.equal(run.get('sound'), true);
  // 自动收镜、后台和不带动景的课，不影响这台设备上下一次主动朗读。
  for (const mode of ['reel','preview','single','absent']) await run.read(mode);
  const interrupted = run.read();
  run.close();
  await interrupted;
  assert.equal(requests.length, 2);
  await run.read();
  requests[2]();
  await new Promise(resolve => setImmediate(resolve));
  run.event(3, 'landscapeReady');
  assert.equal(run.frame(), 1);
  assert.equal(frames.at(-1)?.time, 11.52);
  run.water();
  run.close();
  assert.equal(run.get('sound'), false);
  await run.read();
  requests[3]();
  await new Promise(resolve => setImmediate(resolve));
  run.event(4, 'landscapeReady');
  assert.equal(run.frame(), 0);
  assert.equal(frames.at(-1)?.time, 11.52);
  run.toggle();
  assert.equal(run.get('animation'), false);
  await run.read();
  assert.equal(requests.length, 4);
  assert.equal(run.get('sound'), false);
  // 总题起读，同页换诗，跳过题名，上一首的迟到画面不能覆盖后一首。
  await run.advance(0);
  await run.advance(1);
  assert.equal(requests.length, 4);
  run.toggle();
  await run.advance(0);
  await run.advance(1);
  assert.equal(run.title(), 1);
  await run.advance(2);
  assert.equal(requests.length, 6);
  await run.advance(4);
  assert.equal(run.title(), 3);
  requests[6](); requests[5](); requests[4]();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(frames.filter(f => f.ink).at(-1)?.session, 7);
  run.close();
  await run.advance(5, false);
  assert.equal(requests.length, 7);
  console.log('原页动景素材迟到、远近、水声、打断和退出通过');
} finally { run.close(); }
