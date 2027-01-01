/**
 * 内联进 kid-page 的首页外观：一页课本页，上面是纸雕小景，下面的纸从屏底盖上来，书和入口立在纸边上，老师站在一边。
 * 排法在 home-panels.ts 的 homeSheet，景在 home-scene.ts，入口的格子和角签在 assets/home.css。规矩见 docs/dev/首页与听写.md#首页的样子。
 *
 * 叠放次序：页(0) < 告示(1) < 招牌和页签(3) < 「我的」的遮罩(4) < 屏底那条纸和「我的」(5) < 老师气泡(6、7) < 天黑(9)。
 * 页里面：景(0) < 纸(1) < 入口(2) < 老师(5)。景用 sticky 钉住，老师用 sticky 停在页签下面，所以往上推是原生滚动，脚本只挪景的错位。
 */
import { HOME_SAYS } from './bubble-actions.ts';

export const HOME_CSS = `
  #home { --sheet:#fdfaf1; --song:"Songti SC","STSong","Noto Serif CJK SC",serif; --hx:24px; --head:15px; --foot:calc(52px + env(safe-area-inset-bottom)); position:fixed; inset:0 0 auto; height:100vh; height:100svh; overflow:clip; background:var(--sheet); color:#2f2a25; }
  body:has(#home) { background:#fdfaf1; }
  #home[data-dev=portrait] { --hx:20px; }
  #home[data-dev=phone] { --hx:14px; }
  /* 量刘海用，不画东西 */
  #home-safe { position:absolute; visibility:hidden; padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left); }

  /* 招牌和页签是贴在景上的两张纸条，纸推上来从它们后面过 */
  #home-head { position:absolute; z-index:3; inset:0 0 auto; display:flex; align-items:flex-start; justify-content:space-between; gap:16px; padding:calc(env(safe-area-inset-top) + var(--head)) calc(env(safe-area-inset-right) + var(--hx)) 0 calc(env(safe-area-inset-left) + var(--hx)); pointer-events:none; }
  #home-head > * { pointer-events:auto; background:var(--sheet); box-shadow:0 2px 5px #34281838; }
  #home #ttl { box-sizing:border-box; display:flex; align-items:center; gap:9px; min-width:0; height:40px; margin:7px 0 0; padding:0 16px 0 12px; border-radius:4px 12px 12px 4px; color:#5f5646; }
  #ttl h1 { min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; color:inherit; font:600 19px/1.2 var(--song); letter-spacing:.05em; }
  #home #ct-mark { flex:none; color:#a44f31; }
  #ttl .ct-logo { width:22px; height:auto; }
  #tabs { flex:none; display:flex; gap:4px; max-width:calc(100% - 116px); min-width:0; padding:5px; border-radius:18px; overflow-x:auto; scrollbar-width:none; }
  #tabs .tab { flex:none; min-width:92px; height:44px; padding:0 14px; border-radius:13px; color:color-mix(in srgb,var(--sc) 72%,#25362a); font-size:18px; font-weight:650; line-height:1; letter-spacing:.1em; white-space:nowrap; transition:background .2s,color .2s; touch-action:manipulation; }
  #tabs .tab.front { background:var(--sc); color:#fff; }
  #tabs .tab:focus-visible { outline-offset:-4px; }
  #home[data-dev=portrait] #tabs .tab { min-width:84px; }
  #home[data-dev=portrait] #ttl h1 { font-size:18px; }
  /* 手机竖着放不下一行：招牌在上，页签在下面靠右 */
  @media (orientation:portrait) {
    #home[data-dev=phone] { --head:14px; }
    #home[data-dev=phone] #home-head { flex-direction:column; gap:8px; }
    #home[data-dev=phone] #ttl { margin:0; max-width:100%; }
    #home[data-dev=phone] #tabs { align-self:flex-end; max-width:100%; }
    #home[data-dev=phone] #tabs .tab { min-width:74px; }
  }
  #home[data-dev=phone] #ttl h1 { font-size:16px; }

  #deck { position:absolute; inset:0; }
  #deck[hidden], #home-dots[hidden] { display:none; }
  #pages { position:absolute; inset:0; display:flex; gap:14px; overflow-x:auto; overflow-y:hidden; scroll-snap-type:x mandatory; overscroll-behavior-x:contain; scrollbar-width:none; }
  #tabs::-webkit-scrollbar, #pages::-webkit-scrollbar, #deck .pc::-webkit-scrollbar { display:none; }
  /* 上半截天色、下半截纸色：推过头弹回来的那一下，露出来的也接得上 */
  #deck .pc { position:relative; isolation:isolate; display:block; flex:0 0 100%; min-width:0; height:100%; padding:0; overflow-x:hidden; overflow-y:auto; overscroll-behavior-y:contain; overflow-anchor:none; scrollbar-width:none; scroll-snap-align:start; scroll-snap-stop:always; border:0; border-radius:0; box-shadow:none; background:linear-gradient(#c4e3ea 50%,var(--sheet) 50%); }
  .home-long { position:relative; }
  .home-scene { position:sticky; z-index:0; top:0; overflow:hidden; }
  .home-scene > * { position:absolute; max-width:none; opacity:0; transition:opacity .25s; pointer-events:none; will-change:transform; -webkit-user-drag:none; }
  .home-scene > div { overflow:hidden; }
  .home-scene > div img { position:absolute; left:0; top:0; width:900%; height:100%; max-width:none; }
  .home-scene.compact > img { mask-image:linear-gradient(to right,transparent,#000 18%,#000 85%,transparent); }
  .home-scene.ready > * { opacity:1; }
  .home-scene.lesson { cursor:pointer; }
  .home-paper { position:absolute; z-index:1; left:0; right:0; background:var(--sheet); }
  .home-paper > svg { position:absolute; left:0; width:100%; height:60px; pointer-events:none; clip-path:inset(-20px 0 0); }
  .home-paper .tint { top:-43px; color:color-mix(in srgb,var(--sc) 34%,#fff9f0); filter:drop-shadow(0 -4px 5px #34281842); }
  .home-paper .rim { top:-30px; color:var(--sheet); filter:drop-shadow(0 -3px 4px #3428183d); }
  .home-empty { position:absolute; left:16%; right:16%; top:38%; margin:0; text-align:center; color:#696559; font:500 clamp(16px,2vw,21px)/1.6 var(--song); }
  .home-empty[hidden] { display:none; }

  /* 老师占一条和整页一样高的竖道，自己在里面 sticky：纸推上去跟着走，到页签下面停住 */
  .home-who { position:absolute; z-index:5; left:0; top:0; height:100%; width:var(--av); pointer-events:none; }
  .home-who button { position:sticky; top:var(--stop); display:block; width:var(--av); height:var(--av); margin-top:var(--mid); border-radius:50%; perspective:600px; pointer-events:auto; touch-action:manipulation; -webkit-touch-callout:none; }
  .home-who .av { width:100%; height:100%; font-size:calc(var(--av) * .56); }
  .home-who .ring { filter:drop-shadow(0 2px 2px #3c281440); }
  .home-who .av .face { left:12%; top:12%; width:76%; height:76%; background:#fffefa; box-shadow:0 5px 12px #3c281447, inset 0 0 0 2px color-mix(in srgb,currentColor 16%,#fff); }
  .home-who button:active { transform:scale(.97); }

  /* 屏底留一条纸，入口从它后面过 */
  #home-foot { position:absolute; z-index:5; inset:auto 0 0; height:var(--foot); background:linear-gradient(#fdfaf100,var(--sheet) 15px); pointer-events:none; }
  #home-dots { position:absolute; left:0; right:0; bottom:calc(env(safe-area-inset-bottom) + 21px); display:flex; justify-content:center; gap:6px; }
  #home-dots i { width:6px; height:6px; border-radius:6px; background:#b8af9b; transition:width .2s; }
  #home-dots .on { width:18px; background:var(--sc); }

  /* 老师气泡：样式和课页共用(book-reader.ts)，位置由脚本照着老师定 */
  #home-scrim { position:absolute; z-index:6; inset:0; }
  #home #home-bubble { z-index:7; outline:0; }
  #hb-side svg { transition:none; }
  body.hand-left #hb-side svg { transform:scaleX(-1); }
  #home-bubble .faces { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:11px; }
  #home-bubble .faces button { aspect-ratio:1; border-radius:50%; }
  #home-bubble .faces .av { width:100%; height:100%; border-radius:50%; box-shadow:0 0 0 1px #52422829; font:700 38px/1 system-ui,sans-serif; }
  #home-bubble .faces .ring { display:none; }
  #home-bubble .faces .face { inset:0; width:100%; height:100%; background:#f6f3ea; }
  #home-bubble .faces [aria-pressed=true] .av { box-shadow:0 0 0 3px #fff,0 0 0 6px var(--bk); }
  #hb-build { box-sizing:border-box; margin-top:14px; color:inherit; text-decoration:none; -webkit-touch-callout:none; }
  @media (width < 600px) { #home-bubble .faces .av { font-size:32px; } }

  /* 老师没配好：告示贴在景上，跟着纸一起推走。课本照常，别的入口变灰，点老师照样出气泡 */
  #gate { display:none; position:absolute; z-index:1; left:50%; top:var(--note); margin:0; translate:-50% 0; box-sizing:border-box; width:max-content; max-width:calc(100% - 36px); text-align:center; pointer-events:none; font:600 clamp(20px,2.3vw,27px)/1.5 var(--song); letter-spacing:.06em; }
  #gate small, #rest small { display:block; margin-top:4px; font-size:.67em; font-weight:500; line-height:1.6; }
  #gate small:empty { display:none; }
  #rest small span { display:inline-block; }
  body.gated #gate { display:block; color:#5f5646; }
  body.gated.local-books #gate, #rest { padding:15px 32px 17px; border-radius:6px 14px 14px 6px; background:#fdfaf1; color:#4f4738; box-shadow:0 3px 8px #1e1c2852; }
  body.gated:not(.local-books) #gate { top:var(--blank); }
  body.gated:not(.local-books) :is(.home-panels,.home-empty) { visibility:hidden; }
  /* 变灰的件不能透，不然看得见后面的纸边 */
  .home-panels > [inert] { filter:grayscale(1); pointer-events:none; }
  .home-panels > [inert]::after { content:""; position:absolute; z-index:4; inset:0; background:#faf8f299; }

  /* 家里那台电脑没开：天黑，一层深蓝压在整屏上 */
  #home-night, #rest { display:none; }
  body.offline #home-night { display:block; position:absolute; z-index:9; inset:0; background:linear-gradient(#3f4f8c,#6c7bb2 52%,#a3adcb 61%); mix-blend-mode:multiply; }
  body.offline #home-stars { display:block; }
  #home-stars { display:none; position:absolute; z-index:9; left:0; top:0; width:100%; height:var(--dusk); pointer-events:none; }
  body.offline #deck { filter:saturate(.62); }
  body.offline #gate { display:none; }
  body.offline #rest { display:block; position:absolute; z-index:10; left:50%; top:var(--note); translate:-50% 0; margin:0; box-sizing:border-box; width:max-content; max-width:calc(100% - 36px); text-align:center; font:600 clamp(20px,2.3vw,27px)/1.45 var(--song); letter-spacing:.06em; }
  body.offline .home-who .ring { rotate:90deg; }
  body.offline.hand-left .home-who .ring { rotate:-90deg; }
  body.offline #ct-mark :is(.ct-go,.ct-gi) { transform:rotate(90deg); }
  /* 矮横屏没地方贴告示，收到招牌和页签中间一行 */
  @media (orientation:landscape) and (max-height:519px) {
    body.gated.local-books #gate { top:calc(env(safe-area-inset-top) + 17px); padding:8px 18px; font-size:16px; }
    body.offline #rest { padding:8px 20px 10px; font-size:18px; }
  }
`;

const RIM = 'M0 60V24C120 24 120 42 240 42S360 22 480 22 600 40 720 40 840 21 960 21 1080 38 1200 38V60Z';
const TINT = 'M0 60V38C120 38 120 20 240 20S360 41 480 41 600 19 720 19 840 40 960 40 1080 22 1200 22V60Z';
const STARS = [[31, 12, 2.4], [38, 60, 1.8], [46, 22, 1.6], [55, 88, 1.8], [60, 8, 2.6], [7, 56, 1.8], [24, 98, 1.6], [71, 46, 1.8], [90, 64, 2.2]];

export const HOME_BUBBLE_HTML = `<div id="home-scrim" hidden></div>
  <div id="home-bubble" class="book-bubble action-bubble" role="group" tabindex="-1" hidden>
    <div class="bubble-say" aria-live="polite"></div>
    <div class="bubble-row column" id="hb-menu"><button class="bubble-action primary" id="hb-go" type="button"></button><button class="bubble-action" id="hb-side" type="button"></button><button class="bubble-action" id="hb-look" type="button"></button></div>
    <div id="hb-faces" hidden><div class="faces" role="group" aria-label="挑一张脸"></div><a class="bubble-action" id="hb-build" hidden>${HOME_SAYS.build}</a></div>
  </div>`;
export const HOME_NIGHT_HTML = `<div id="home-night" aria-hidden="true"></div>
  <svg id="home-stars" aria-hidden="true">${STARS.map(([x, y, r]) => `<circle cx="${x}%" cy="${y}%" r="${r}" fill="#fff3cf"></circle>`).join('')}</svg>
  <p id="rest">老师们休息中<small><span>叫爸爸妈妈来看一下：</span><span>家里那台电脑是不是关了、睡着了</span></small></p>`;

export const HOME_VIEW_JS = String.raw`
  const HOME_SAYS = ${JSON.stringify(HOME_SAYS)};
  const homePaperEdge = '<svg class="tint" viewBox="0 0 1200 60" preserveAspectRatio="none" aria-hidden="true"><path fill="currentColor" d="${TINT}"></path></svg><svg class="rim" viewBox="0 0 1200 60" preserveAspectRatio="none" aria-hidden="true"><path fill="currentColor" d="${RIM}"></path></svg>';
  /** cam、turn：老师的位置和脸，0 左 1 右；hop 是蹦起来多高；walk 是正在走的那一趟 */
  const HV = { cam: 0, turn: 0, hop: 0, walk: null, frame: null, open: null };
  const homeRight = () => S.home?.hand === 'left' ? 1 : 0;
  const homeView = () => ({ landscape: 0, portrait: 1, phone: 2 })[$('#home').dataset.dev];
  /** 屏一变就重量一次，几位老师的页共用 */
  const homeMeasure = () => {
    const home = $('#home'), pad = getComputedStyle($('#home-safe')), px = k => parseFloat(pad['padding' + k]) || 0;
    const width = home.clientWidth, height = home.clientHeight, kind = home.dataset.dev;
    HV.frame = { width, height, kind, top: px('Top') + (kind === 'phone' && height > width ? 124 : 76), foot: 52 + px('Bottom'), left: px('Left'), right: px('Right') };
  };
  const homeFrame = () => ({ ...HV.frame, side: homeRight() ? 'right' : 'left' });
  /** 每位老师一页的景和老师。lesson 是续着的那一课，画过就用它的景 */
  const homeDress = (paper, t, page) => {
    if (!paper.scene) {
      paper.scene = new HomeScene();
      paper.long.prepend(paper.scene.el);
      paper.paper.insertAdjacentHTML('afterbegin', homePaperEdge);
      paper.scene.el.addEventListener('click', () => homeSceneTap(t.name));
      paper.who = h('button', { type: 'button', on: { click: () => homeBubble(HV.open ? null : 'menu') } });
      paper.rail = h('div', { class: 'home-who' }, paper.who);
      paper.long.append(paper.rail);
    }
    const place = homeBookPlace(page), scene = homeScene(t.mark, place?.lesson, place?.book, place?.sheet);
    const previous = paper.scene.name;
    const dress = force => {
      paper.lesson = !PREVIEW && scene.lesson && scene.name === paper.scene.name ? place : null;
      paper.scene.el.classList.toggle('lesson', Boolean(paper.lesson));
      if (paper.size && (force || previous !== paper.scene.name)) homeFit(paper);
    };
    paper.scene.set(scene.name, scene.fallback, () => { dress(true); homePlace(); if (!S.tutor && t.name === K.front) pageTheme(true); });
    dress();
    const sig = JSON.stringify([t.avatar, t.display, t.subject, t.color]);
    if (paper.who.dataset.sig !== sig) {
      paper.who.dataset.sig = sig;
      paper.who.setAttribute('aria-label', t.display);
      paper.who.replaceChildren(avatarEl(t, 'stand'));
    }
  };
  const homeFit = paper => {
    const { width, height, kind, top } = paper.size, { edge, av } = paper.sheet, el = paper.rail;
    paper.scene.size(width, height, edge, homeView(), kind === 'phone' && height > width ? 78 : 0, top);
    paper.fitted = paper.sheet;
    el.style.setProperty('--av', av + 'px'); el.style.setProperty('--stop', top + 'px'); el.style.setProperty('--mid', (height - av) / 2 + 'px');
  };
  /** 手指和老师的位置落到每一层上，只改位移。看不见的页先不动，露头的那一下会补上 */
  const homePlace = () => {
    const step = K.step || pageStep();
    if (!step || !HV.frame) return;
    const at = $('#pages').scrollLeft / step, cam = HV.cam * HV.cam * (3 - 2 * HV.cam), still = reduced();
    const { width, left, right, kind } = HV.frame, tx = kind === 'phone' ? 5 : kind === 'portrait' ? 12 : 14;
    K.names.forEach((n, i) => {
      const paper = K.papers.get(n), away = i - at;
      if (!paper?.scene || !paper.size || Math.abs(away) >= 1) return;
      if (paper.fitted !== paper.sheet) homeFit(paper);
      paper.scene.move(away, Math.max(0, paper.page.scrollTop), cam, still);
      const from = left + tx, to = width - right - tx - paper.sheet.av;
      // 减少动态效果时，按下的东西连同外层 transform 都清掉（kid-page 的 *:active），站位要写在 translate 上
      paper.rail.style.translate = from + (to - from) * cam + 'px ' + -HV.hop + 'px';
      if (HV.walk) { paper.rail.style.setProperty('--turn', HV.turn); paper.rail.style.setProperty('--face-turn', Math.round(HV.turn * 8) / 8); }
      else { paper.rail.style.removeProperty('--turn'); paper.rail.style.removeProperty('--face-turn'); }
      if (n !== K.front) return;
      const home = $('#home').style, { edge } = paper.sheet, { height, foot } = HV.frame;
      home.setProperty('--note', edge * (kind !== 'phone' ? .465 : S.offline ? .47 : .56) + 'px');
      home.setProperty('--blank', edge + (height - edge - foot) / 2 - 48 + 'px');
      home.setProperty('--dusk', edge * .42 + 60 + 'px');
      $('#gate').style.translate = '-50% ' + -paper.page.scrollTop + 'px';
    });
  };

  // ---- 点老师：一句话，三个动作 ----
  const homeBook = b => b.base === 'textbook' && b.cover?.kind === 'book' && b.kind !== 'lecture';
  /** 接着学点哪一件：今天续着的课本、在学的课本、别的续着的 */
  const homeNext = page => {
    const all = [...page.tiles.map(b => ({ ...b, key: 'tile/' + b.id })), ...page.buttons.map(b => ({ ...b, key: 'button/' + b.id }))];
    return all.find(b => b.live && homeBook(b)) || all.find(b => homeBook(b) && b.key.startsWith('tile/')) || all.find(b => b.live) || null;
  };
  const homeBookPlace = (page, next = homeNext(page)) =>
    next && homeBook(next) ? homePlaceOf(next.cover.book, next.live, page.last) : null;
  const homeFront = () => homeTutorsOf(S.home).find(x => x.t.name === K.front);
  const homeCard = () => {
    const at = homeFront(), next = at && homeNext(at.page), card = next && K.papers.get(K.front).cards.get(next.key);
    return card && !card.inert ? card : null;
  };
  const homeLine = ({ t, page }) => {
    const next = homeNext(page), place = homeBookPlace(page, next);
    if (!hasTeacher(t)) return next && homeBook(next) ? HOME_SAYS.solo : HOME_SAYS.ask;
    const lesson = place?.lesson || next?.live?.lesson;
    if (!lesson) return HOME_SAYS.new;
    // 英文单元号已能对上目录。长标题留在书上，气泡里不借用另一课的进度。
    const short = lesson.match(/^Unit \d+\b/)?.[0] || lesson;
    return [...short].length <= 8 ? HOME_SAYS.last + short : HOME_SAYS.new;
  };
  const homeBubble = open => {
    const box = $('#home-bubble'), at = open && !S.offline && !PREVIEW && homeFront();
    if (!at) {
      if (!HV.open) return;
      HV.open = null;
      const inside = box.contains(document.activeElement);
      box.hidden = $('#home-scrim').hidden = true;
      if (inside) K.papers.get(K.front)?.who.focus({ preventScroll: true });
      return;
    }
    const was = HV.open, { t } = at;
    HV.open = open;
    box.setAttribute('aria-label', t.display);
    box.style.setProperty('--bk', colorOf(t));
    bubbleButton($('#hb-go'), '接着学'); bubbleButton($('#hb-side'), '站到那边'); bubbleButton($('#hb-look'), '换个样子');
    $('#hb-menu').hidden = open !== 'menu'; $('#hb-faces').hidden = open !== 'faces';
    $('#hb-go').hidden = !homeCard();
    bubbleSay(box, open === 'faces' ? HOME_SAYS.look : homeLine(at));
    if (open === 'faces') homeFaces(t);
    if (open === 'faces' && was !== open) mineFigshot(t.name);
    box.hidden = $('#home-scrim').hidden = false;
    homeBubbleAt();
    if (!was) box.focus({ preventScroll: true });
  };
  /** 尖角对着老师，气泡不出屏 */
  const homeBubbleAt = () => {
    const box = $('#home-bubble'), who = K.papers.get(K.front)?.who.getBoundingClientRect();
    if (!HV.open || !who) return;
    const { height, kind } = HV.frame, mid = who.top + who.height / 2 - $('#home').getBoundingClientRect().top, half = box.offsetHeight / 2;
    box.style.setProperty('--anchor', mid + 'px');
    box.style.setProperty('--edge', (kind === 'phone' ? 5 : kind === 'portrait' ? 12 : 14) + who.width + 22 + 'px');
    box.style.setProperty('--shift', Math.max(12 + half, Math.min(height - 12 - half, mid)) - mid + 'px');
  };
  const homeFaces = t => {
    const faces = $('#home-bubble .faces'), sig = JSON.stringify([t.name, t.color, t.faces.map(f => [f.shown, f.on])]);
    if (faces.dataset.sig === sig) return;
    faces.dataset.sig = sig;
    const at = faces.contains(document.activeElement) ? document.activeElement.dataset.face : null;
    faces.replaceChildren(...t.faces.map(f => h('button', { type: 'button', 'data-face': f.shown, 'aria-label': f.label || f.shown, 'aria-pressed': String(f.on),
      on: { click: () => mineFace(t.name, f) } }, avatarEl({ ...t, avatar: f.shown }, 'stand'))));
    if (at) [...faces.children].find(b => b.dataset.face === at)?.focus({ preventScroll: true });
  };
  $('#home-scrim').addEventListener('click', () => homeBubble(null));
  $('#hb-look').addEventListener('click', () => homeBubble('faces'));
  $('#hb-side').addEventListener('click', () => homeCross());
  $('#hb-go').addEventListener('click', () => { const card = homeCard(); homeBubble(null); card?.click(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') homeBubble(null); });
  /** 老师先朝要去的那边蹦过去，站定了再转身看回书页。入口跟着横移，景反着让 */
  const homeCross = () => {
    homeBubble(null);
    const from = HV.cam, to = homeRight() ? 0 : 1, old = new Map();
    for (const [n, paper] of K.papers) old.set(n, new Map(paper.sheet.cells.map(c => [c.id, c.rect.x])));
    const walk = HV.walk = reduced() ? null : {};
    mineSide(to ? 'left' : 'right');
    if (!walk) return;
    for (const [n, paper] of K.papers) for (const { id, rect } of paper.sheet.cells) {
      const dx = old.get(n).get(id) - rect.x;
      if (Math.abs(dx) > .5) paper.cards.get(id).animate([{ transform: 'translateX(' + dx + 'px)' }, { transform: 'none' }], { duration: 960, easing: 'cubic-bezier(.37,0,.63,1)' });
    }
    const t0 = performance.now(), tick = now => {
      if (HV.walk !== walk) return;
      const k = Math.min(1, Math.max(0, (now - t0) / 1500)), w = Math.min(1, k / .64), u = Math.max(0, (k - .62) / .38);
      HV.cam = from + (to - from) * w;
      HV.hop = w < 1 ? Math.abs(Math.sin(w * Math.PI * 4)) * (K.papers.get(K.front)?.sheet.av || 0) * .2 : 0;
      HV.turn = from + (to - from) * u * u * (3 - 2 * u);
      // 换边没存上时，书架可能已经退回原侧。站定时和书架对齐。
      if (k === 1) { HV.walk = null; HV.cam = HV.turn = homeRight(); }
      homePlace();
      if (k < 1) requestAnimationFrame(tick);
    };
    HV.turn = from;
    homePlace();
    requestAnimationFrame(tick);
  };
  /** 点景和点课本走同一扇门。只有《坐井观天》原有的点景播放，绑定当次话题和篇目。 */
  const homeSceneTap = n => {
    const paper = K.papers.get(n), place = paper?.lesson;
    if (PREVIEW || S.offline || S.tutor || n !== K.front || !place) return;
    const card = homeCard();
    if (!card) return;
    card.click();
    if (paper.scene.name === 'well' && place.thread && place.entry && S.tutor?.name === n) motionHome = place;
  };
`;
