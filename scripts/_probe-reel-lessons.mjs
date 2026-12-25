/**
 * probe-play 的两段实况对照，用孩子端的按钮、笔和发照片入口操作，再按同一墙钟跳回。
 * 所有教材、照片、老师和配音均来自本次探针的临时 workspace。
 */
import assert from 'node:assert/strict';
import { appendFileSync, existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { inlineScript } from '../src/ui/shared/inline-lib.ts';

export async function checkLessonPlayback({ base, send, tap, evaluate, until, ok, tmp }) {
  const wait = async (expr, n = 60) => {
    if (await until('Boolean(' + expr + ')', n)) return;
    assert.fail(expr + ' ' + await evaluate('JSON.stringify({url:location.pathname, title:document.querySelector("#st-ttl")?.textContent, stage:document.querySelector("#stage")?.className, read: document.querySelector("#cv-hold")?.dataset.reader, phase:document.querySelector("#st-frame")?.contentDocument?.querySelector(".bk-board")?.dataset.phase, button:document.querySelector("#reader-play")?.textContent, audio:window.__playingAudio?.currentSrc, notes:window.__stageNotes?.slice(-3), requests:performance.getEntriesByType("resource").filter(e=>e.name.includes("/read?")).map(e=>e.responseStatus), body:document.body.className})'));
  };
  const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
  const tutor = 'chinese-tutor', today = '/api/kid/conversations/' + tutor + '/today';
  const day = () => fetch(base + today).then(r => r.json());
  const book = '.pc[data-tutor="chinese-tutor"] [data-tile="textbook"]';
  const stage = "document.querySelector('#st-frame')?.contentDocument";
  const here = (doc = 'document') => '(() => {const d = ' + doc + ', g = d.querySelector("#st-frame")?.contentDocument?.querySelector(".bk-say g:not(.bk-gone)"); return [d.querySelector("#st-reader").hidden, d.querySelector("#reader-speeds [aria-pressed=true]")?.dataset.r, d.querySelector("#reader-play")?.textContent.trim(), g?.dataset.say, !!g?.classList.contains("bk-soft")];})()';
  const inspect = async (label, get) => { await sleep(90); const value = await evaluate(get); const at = await evaluate('Date.now()'); await sleep(180); return { label, value, at, get }; };
  const navigate = url => send('Page.navigate', { url: base + url });
  const goBook = async () => {
    await wait('document.querySelector(' + JSON.stringify(book) + ')');
    await evaluate('document.querySelector(' + JSON.stringify(book) + ').click()');
    await wait("document.querySelector('#st-ttl').textContent === '小鱼吹泡泡' && document.querySelector('#cv-hold[data-reader]') && " + stage + "?.querySelector('.bk-board[data-phase=ready]')");
    await wait("window.__stageNotes.some(n => n.type === 'readParts')");
    await sleep(180);
  };
  const listen = async () => {
    await tap('#cv-hold');
    await wait("!document.querySelector('#st-reader').hidden && document.querySelector('#reader-play')?.textContent.trim() === '朗读'");
    await tap('#reader-play');
    await wait("document.querySelector('#st-reader').hidden && document.querySelector('#cv-hold').dataset.reader === '朗读中' && " + stage + "?.querySelector('.bk-say g:not(.bk-gone)')");
  };
  const getReel = async (th, date = 'today') => (await fetch(base + '/api/conversations/' + tutor + '/' + date + '/threads/' + th + '/reel')).json();
  const paperRows = (r, when) => r.reel?.papers?.filter(p => p.when === when) || [];
  const persisted = async (thread, pred) => {
    for (let k = 0; k < 80; k++) { const r = await getReel(thread); if (pred(r)) return r; await sleep(180); }
    throw new Error('等待录像落盘超时 ' + thread);
  };
  const replay = async (thread, checks) => {
    await navigate('/reel?tutor=' + tutor + '&thread=' + thread + '&date=today&bare=1');
    await wait('window.cotutorReel');
    for (const c of checks) {
      await evaluate('window.cotutorReel.seekWall(' + c.at + ')');
      const expr = 'JSON.stringify(' + c.get + ') === ' + JSON.stringify(JSON.stringify(c.value));
      const match = await until(expr, 25);
      ok(c.label, match, match ? '' : JSON.stringify({ live: c.value, reel: await evaluate(c.get) }));
    }
  };
  const teacherMarks = 'Array.from(' + stage + '?.querySelectorAll(".bk-mark") || [], x => x.dataset.text)';
  const give = "(!document.querySelector('#st-act').hidden && !document.querySelector('#st-go').disabled)";
  const stroke = async (onPhoto = false) => {
    const point = onPhoto ? await evaluate('(() => {const f=document.querySelector("#st-frame"), a=f.getBoundingClientRect(), b=f.contentDocument.querySelector(".bk-mark").getBoundingClientRect();return {x:a.left+b.left+b.width/2,y:a.top+b.top+b.height/2};})()') : await evaluate('(() => {const r = document.querySelector("#st-frame").getBoundingClientRect();return {x: r.x + r.width * .48,y: r.y + r.height * .46};})()');
    // 通过真实的笔输入画一圈，包含起笔、移动、抬笔。
    for (let i = 0; i <= 30; i++) {
      const a = 2 * Math.PI * i / 29;
      const type = i === 0 ? 'mousePressed' : i === 30 ? 'mouseReleased' : 'mouseMoved';
      await send('Input.dispatchMouseEvent', { type, x: point.x + 60 * Math.cos(a), y: point.y + 22 * Math.sin(a), pointerType: 'pen', button: 'left', buttons: i === 30 ? 0 : 1, clickCount: 1 });
    }
  };

  await send('Emulation.setTouchEmulationEnabled', { enabled: false });
  await send('Emulation.setDeviceMetricsOverride', { width: 1180, height: 820, deviceScaleFactor: 1, mobile: false });
  await evaluate("sessionStorage.removeItem('kid-resume')");
  await navigate('/');
  await goBook(); await listen();
  const solo = await day();
  const dir = join(tmp, 'service', '.sandbox', 'ws', 'conversations', tutor);
  await evaluate("document.dispatchEvent(new Event('visibilitychange')); window.dispatchEvent(new Event('pagehide'))");
  const soloReel = await getReel(solo.thread);
  const liveDir = join(dir, solo.date + '.live');
  const soundCount = () => existsSync(liveDir) ? readdirSync(liveDir).length : 0;
  const sounds = soundCount();
  await tap('#st-x'); await sleep(500);
  const soloCheck = { posted: await evaluate('window.__play.filter(b => b.thread === ' + JSON.stringify(solo.thread) + ').length'), listed: Boolean(soloReel.reel), disk: readdirSync(dir).filter(n => n.startsWith(solo.date + '.' + solo.thread + '.play')), newSounds: soundCount() - sounds, left: !(await day()).messages.some(m => m.thread === solo.thread) };
  ok('单独打开课本听读后离开，设备不发送录像，服务不留画面、通话段或家长录像',
    !soloCheck.posted && !soloCheck.listed && !soloCheck.disk.length && !soloCheck.newSounds && soloCheck.left, JSON.stringify(soloCheck));

  await goBook(); await listen();
  await tap('#cv-hold');
  await wait("!document.querySelector('#st-reader').hidden && document.querySelector('#reader-play')?.textContent.trim() === '停一下'");
  const playing = await inspect('课本朗读气泡显示「停一下」，正在读的句子与实况一致', here());
  await tap('#reader-speeds button[data-r="0.75"]');
  await wait("!document.querySelector('#st-reader').hidden && document.querySelector('#reader-speeds [aria-pressed=true]')?.dataset.r === '0.75'");
  await tap('#reader-play');
  await wait("!document.querySelector('#st-reader').hidden && document.querySelector('#reader-play')?.textContent.trim() === '接着读' && " + stage + "?.querySelector('.bk-say .bk-soft')");
  const reading = await inspect('课本朗读停在同一截，倍速、按钮和高亮与实况一致', here());
  await stroke(); await wait(give);
  await wait("document.querySelector('#st-reader').hidden");
  const hand = await inspect('课本圈画后的笔迹和「给老师看」都留在提交前', '[' + give + ',' + stage + '?.querySelector(".bk-ink")?.childElementCount]');
  await tap('#st-go'); await wait("document.querySelector('#cv-cap.on') && document.body.classList.contains('speaking')");
  await tap('#cv-hold');
  const th = (await day()).thread;
  const rl = await persisted(th, r => paperRows(r, 'sent').length && paperRows(r, 'reply').length);
  const originals = await evaluate('window.__paper');
  const samePapers = async () => (await Promise.all(rl.reel.papers.map(async p => {
    const r = await fetch(base + '/api/conversations/' + tutor + '/' + rl.date + '/threads/' + th + '/paper/' + p.job + '/' + p.when);
    const data = originals[p.when === 'sent' ? 'sent' : p.job];
    if (!data || r.status !== 200 || !r.headers.get('content-type')?.includes('image/jpeg')) return false;
    return Buffer.from(await r.arrayBuffer()).equals(Buffer.from(data.split(',')[1], 'base64'));
  }))).every(Boolean);
  ok('课本提交和回应的两张原图与孩子端当时交出的 JPEG 逐字节相同', await samePapers());
  ok('打断老师时记录了字幕的淡出和老师签', rl.reel.captions?.some(c => c.cut) && rl.reel.signs?.some(s => s.v.key === 'stop'));
  await replay(th, [reading, playing, hand]);
  const audible = rl.reel.readers.find(r => r.audio);
  await evaluate('window.cotutorReel.seekWall(' + (audible.at + 60) + '); window.cotutorReel.play(true)');
  ok('听读声音从当时的音频缓存播放', await until("window.__playingAudio?.currentSrc.includes('/api/kid/reading/') && window.__playingAudio.currentTime > 0", 15));

  const root = join(tmp, 'service', '.sandbox', 'ws');
  const theme = (await (await fetch(base + '/kid/theme.json')).json()).theme;
  const css = join(root, 'themes', theme, 'kid.css'), oldCss = readFileSync(css, 'utf8');
  const fresh = !await evaluate('window.cotutorReel.get().stale');
  appendFileSync(css, '\n.bk-probe-theme { color: navy; }\n');
  try {
    await send('Page.reload'); await wait('window.cotutorReel?.get()?.stale');
    ok('更新主题后提示画法已更新，经过里仍可打开当时的两张原图', fresh && await samePapers() &&
      await evaluate('window.cotutorReel.events().filter(e => e.image?.includes("/paper/")).length === 2'));
  } finally { writeFileSync(css, oldCss); }

  await navigate('/');
  const hwTile = '.pc[data-tutor="chinese-tutor"] [data-tile="check"]';
  await wait('document.querySelector(' + JSON.stringify(hwTile) + ')');
  await evaluate('document.querySelector(' + JSON.stringify(hwTile) + ').click()');
  await wait(stage + '?.querySelector(".bk-blank [data-go=album]")');
  // 系统相册选中的文件进入孩子端原有的 file input，之后的编辑、上传、铺页和认图都走正式入口。
  await evaluate('(async () => { const cv = document.createElement("canvas"); cv.width = 600; cv.height = 800; const g = cv.getContext("2d"); g.fillStyle="white"; g.fillRect(0,0,600,800); g.fillStyle="black"; g.font="24px sans-serif"; g.fillText("3.心理辅导室的东面有两间教室。",60,460); const b = await new Promise(r=>cv.toBlob(r,"image/jpeg")); const dt = new DataTransfer(); dt.items.add(new File([b],"作业.jpg",{type:"image/jpeg"})); const el = document.querySelector("#sheet input[type=file]"); el.files=dt.files; el.dispatchEvent(new Event("change")); })()');
  await wait("document.querySelector('#ps.on') && !document.querySelector('#ps-go').disabled");
  await tap('#ps-t-pen');
  await wait('!document.querySelector("#ps-pen-bar").hidden');
  const editing = await inspect('编辑作业照片时，回放显示孩子用的圈画工具栏', '[document.querySelector("#ps").classList.contains("ps-drawing"),!document.querySelector("#ps-pen-bar").hidden,document.querySelector("#ps-foot").hidden]');
  await tap('#ps-p-ok');
  await tap('#ps-go');
  await wait(stage + '?.querySelector(".bk-blank b")?.textContent === "接着拍下一页"');
  const hw = (await day()).thread;
  const sentPhoto = await inspect('照片发出后，作业本在相同时刻显示「接着拍下一页」', stage + '?.querySelector(".bk-blank b")?.textContent');
  await wait("!document.body.classList.contains('pending') && !document.body.classList.contains('speaking')");
  await tap('#cv-type'); await send('Input.insertText', { text: '讲题' }); await tap('#go');
  await wait(teacherMarks + '.includes("心理辅导室")');
  const markup = await inspect('老师在照片上圈回题目，回放保留当时的记号', teacherMarks);
  await wait('document.querySelector("#st-frame").contentWindow.__lastSheet?.pages.some(p => p.kind === "photo" && p.open.includes("圈"))');
  await sleep(600);
  await stroke(true);
  await wait(stage + '?.querySelector(".bk-ink path")');
  const ink = await inspect('作业照片上孩子画的圈在回放同样可见', stage + '?.querySelector(".bk-ink path")?.getAttribute("d")');
  await evaluate("window.dispatchEvent(new Event('pagehide'))");
  await persisted(hw, r => r.reel?.photoScreens?.some(s => s.sent && s.photo) && r.reel?.lessons?.some(x => x.l.pages.some(p => p.kind === 'photo' && p.kid.ink?.length)));
  await replay(hw, [editing, sentPhoto, markup, ink]);

  // 同一台浏览器给已形成第一轮的课交一批超过 keepalive 上限的笔迹。服务已收到，故意吞掉确认，再刷新。
  await navigate('/'); await wait('document.querySelector("#tabs .tab")');
  const batchCode = inlineScript(new URL('../src/ui/kid/play-outbox.ts', import.meta.url));
  const last = rl.reel.lessons.at(-1).l;
  const large = structuredClone(last), pg = large.pages.find(p => p.id === large.at);
  pg.kid.ink = Array.from({ length: 80 }, () => Array.from({ length: 120 }, (_, n) => [n * 4.2, n * 3.3]));
  const reelId = (await day()).messages.find(m => m.job === th)?.reelId;
  const unique = '大快照重送只留一次', at = Date.now();
  await evaluate('(async () => {' + batchCode + '; const pending = playOutbox(); const real = window.fetch; window.fetch = async (u, o) => { const r = await real(u,o); if (String(u).endsWith("/play")) {window.lostAck = r.ok; throw new Error("lost ack");} return r; }; pending.queue(' +
    [tutor, rl.date, th, [{ at, k: 'lesson', l: large }, { at, k: 'caption', text: unique }], reelId].map(value => JSON.stringify(value)).join(',') + '); pending.flush(false); })()');
  await wait('window.lostAck === true');
  await send('Page.reload'); await wait('document.querySelector("#tabs .tab")');
  await evaluate("window.dispatchEvent(new Event('online'))");
  await wait('window.__play.length && window.__play.some(b => b.records.some(x => x.k === "lesson"))');
  const recovered = await getReel(th);
  ok('浏览器收到过的大快照丢确认再刷新，只落一份并且笔迹完整', Buffer.byteLength(JSON.stringify(large)) > 65_536 && recovered.reel.captions.filter(c => c.text === unique).length === 1 &&
    recovered.reel.lessons.filter(l => l.at === at && l.l.pages.find(p => p.id === large.at)?.kid.ink.length === 80).length === 1);
}
