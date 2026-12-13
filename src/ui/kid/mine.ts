/**
 * 内联进 kid-page。首页右下角的「我的」:往上翻出一张小纸,换老师的样子、换老师站哪边。点了就换,没有保存。
 * 先照选的画,再按点的先后一个个存(PUT /api/kid/mine,src/app/http/kid-mine.ts);没存上就回到存好的那份,不出字。
 * 存的时候 5 秒一次的轮询可能带回换之前的首页,loadHome 照 MINE.jobs / MINE.turn 丢掉。
 * 入口不放在左上的名字上:那是招牌(2026-12-13 家长定)。小纸往上翻,页签露着,换了脸马上看得见。
 * 老师们没到、连不上电脑、录像和家长端的预览里,「我的」灰着(homeAccess → mineAccess)。
 */
export const MINE_CSS = `
  /* 「我的」高 44:从纸的下沿(这一行上面 7)到桌面底(下面至少 8) */
  #home-foot { position:relative; flex:none; width:var(--paper-width); height:clamp(29px,2.4vw,32px); }
  #home-dots { height:100%; }
  #mine-btn { position:absolute; right:0; top:-7px; z-index:6; isolation:isolate; width:90px; height:44px; display:flex; align-items:center; justify-content:center; gap:6px; color:#5f5646; font-size:16px; font-weight:650; line-height:1; letter-spacing:.08em; touch-action:manipulation; }
  #mine-btn::before { content:""; position:absolute; z-index:-1; inset:0 0 calc(0px - max(0px, env(safe-area-inset-bottom) - 8px)); border-radius:14px 14px 0 0; background:transparent; }
  #mine-btn[aria-expanded=true]::before { background:#fbf5e7; }
  #mine-btn[hidden], #mine[hidden], #mine-scrim[hidden], #mine-build[hidden] { display:none; }
  #mine-btn:disabled { opacity:.4; filter:grayscale(1); }
  #mine-scrim { position:absolute; inset:0; z-index:4; background:#3c301e1c; }
  #mine { --w:188px; position:absolute; z-index:5; right:0; bottom:calc(100% + 15px); width:740px; max-width:100%; outline:0; border-radius:20px; background:#fffefa; box-shadow:0 0 0 1px #5242281f,0 14px 44px #46321447; transform-origin:calc(100% - 45px) 100%; animation:mine-up .18s ease-out; }
  #mine::after { content:""; position:absolute; right:35px; bottom:-9px; width:20px; height:20px; border-radius:0 0 4px; background:#fffefa; transform:rotate(45deg); box-shadow:1px 1px #5242281f; }
  @keyframes mine-up { from { opacity:0; transform:translateY(12px) scale(.97); } }
  .mine-in { position:relative; z-index:1; display:flex; gap:26px; padding:16px 24px 24px; border-radius:inherit; background:#fffefa; max-height:calc(100vh - 64px - env(safe-area-inset-top) - env(safe-area-inset-bottom)); max-height:calc(100svh - 64px - env(safe-area-inset-top) - env(safe-area-inset-bottom)); overflow-y:auto; overscroll-behavior:contain; scrollbar-width:none; }
  .mine-in::-webkit-scrollbar { display:none; }
  .mine-in > section { min-width:0; }
  .mine-in > section:first-child { flex:1; display:flex; flex-direction:column; }
  .mine-in h2 { margin:0; height:44px; display:flex; align-items:center; color:#4b4438; font-size:17px; font-weight:650; letter-spacing:.06em; }
  #mine-x { position:absolute; z-index:2; right:10px; top:10px; width:44px; height:44px; display:grid; place-items:center; border-radius:50%; color:#857a67; }
  /* 上排是老师,选中的那位和下面那一盘脸连成一片 */
  #mine-who { display:flex; gap:6px; }
  #mine-who button { flex:1 1 0; min-width:0; display:flex; flex-direction:column; align-items:center; gap:8px; padding:8px 2px 10px; border-radius:16px 16px 0 0; color:color-mix(in srgb,var(--sc) 70%,#25362a); font-size:16px; font-weight:650; line-height:1.1; letter-spacing:.08em; }
  #mine-who.few button { flex:0 0 25%; }
  #mine-who button > span:last-child { max-width:100%; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
  #mine-who [aria-pressed=true], #mine-tray { background:#f3ecdc; }
  #mine-tray { flex:1; padding:16px; border-radius:16px; display:flex; flex-direction:column; gap:14px; }
  #mine-tray.first { border-top-left-radius:0; }
  #mine-tray.last { border-top-right-radius:0; }
  #mine-faces { display:grid; grid-template-columns:repeat(5,minmax(0,1fr)); gap:12px; justify-items:center; }
  /* 小纸里的头像不画环,圆里铺满 */
  #mine .av { width:58px; height:58px; border-radius:50%; box-shadow:0 0 0 1px #52422824; font-size:38px; }
  #mine .av .ring { display:none; }
  #mine .av .face { inset:0; width:100%; height:100%; background:#fff; color:color-mix(in srgb,currentColor 70%,#25362a); }
  #mine #mine-who .av { width:66px; height:66px; font-size:46px; }
  #mine .side-face .av { width:100%; height:100%; box-shadow:none; font-size:inherit; }
  #mine .side-face .av .face { font-size:1em; }
  #mine-faces button { border-radius:50%; }
  #mine-faces [aria-pressed=true] .av { box-shadow:0 0 0 3px #fffefa,0 0 0 6px var(--sc); }
  #mine-build { height:48px; display:flex; align-items:center; justify-content:center; gap:10px; border-radius:24px; background:#fffdf6; box-shadow:inset 0 0 0 1.5px #dccfb2; color:#5a4a33; font-size:16px; font-weight:650; letter-spacing:.06em; text-decoration:none; -webkit-touch-callout:none; }
  #mine-side { display:flex; flex-direction:column; gap:14px; }
  #mine-side button { position:relative; display:flex; flex-direction:column; align-items:center; gap:6px; padding:9px 9px 7px; border-radius:16px; background:#f8f5ec; box-shadow:inset 0 0 0 1px #52422824; color:#4b4438; font-size:15px; font-weight:600; line-height:1.2; letter-spacing:.06em; }
  #mine-side [aria-pressed=true] { background:#f9efe2; box-shadow:inset 0 0 0 3px #a44f31; }
  #mine-side .ck { position:absolute; right:-7px; top:-7px; width:26px; height:26px; display:none; place-items:center; border-radius:50%; background:#a44f31; color:#fff; }
  #mine-side [aria-pressed=true] .ck { display:grid; }
  #mine button, #mine a { transition:transform .12s ease,filter .12s ease; touch-action:manipulation; }
  #mine button:active, #mine a:active { transform:scale(.96); filter:brightness(.95); }
  #home[data-dev=portrait] #mine, #home[data-dev=phone] #mine { width:512px; }
  #home:not([data-dev=landscape]) .mine-in { flex-direction:column; gap:14px; }
  #home:not([data-dev=landscape]) .mine-in > section { flex:none; }
  #home:not([data-dev=landscape]) #mine-side { flex-direction:row; justify-content:center; }
  #home[data-dev=portrait] #mine { --w:196px; }
  #home[data-dev=phone] #mine { --w:min(142px,34vw); }
  #home[data-dev=phone] .mine-in { padding:10px 16px 20px; gap:8px; }
  #home[data-dev=phone] #mine-x { top:10px; right:8px; }
  #home[data-dev=phone] #mine-tray { padding:14px; }
  #home[data-dev=phone] #mine .av { width:48px; height:48px; font-size:32px; }
  #home[data-dev=phone] #mine #mine-who .av { width:56px; height:56px; font-size:38px; }
  #home[data-dev=phone] #mine .side-face .av { width:100%; height:100%; font-size:inherit; }
  @media (prefers-reduced-motion:reduce) { #mine { animation:none; } }
`;

const BRICK = '<svg width="26" height="22" viewBox="0 0 26 22" aria-hidden="true"><rect x="4" y="1" width="6" height="5" rx="1.5" fill="#d9822b"></rect><rect x="16" y="1" width="6" height="5" rx="1.5" fill="#d9822b"></rect><rect x="1" y="5" width="24" height="15" rx="2.5" fill="#e8963f"></rect><rect x="1" y="15" width="24" height="5" rx="2.5" fill="#c87422"></rect></svg>';
const ME = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="8" r="4.2"></circle><path d="M4 20.5c1-4.4 4.2-6.2 8-6.2s7 1.8 8 6.2"></path></svg>';
const CLOSE = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"></path></svg>';

/** 放进首页最底下、翻页小点那一行 */
export const MINE_HTML = `<button type="button" id="mine-btn" aria-expanded="false" aria-controls="mine" hidden>${ME}我的</button>
    <div id="mine" role="dialog" aria-label="我的" tabindex="-1" hidden><div class="mine-in">
      <section><h2>老师的样子</h2><div id="mine-who" role="group" aria-label="哪位老师"></div><div id="mine-tray"><div id="mine-faces" role="group" aria-label="挑一张脸"></div><a id="mine-build" hidden>${BRICK}自己搭一个</a></div></section>
      <section><h2>老师站哪边</h2><div id="mine-side" role="group" aria-label="老师站哪边"></div></section>
    </div><button type="button" id="mine-x" aria-label="收起">${CLOSE}</button></div>`;

export const MINE_JS = `
  /** who = 正给哪位老师换;saved = 服务端存着的首页,S.home 可能先走了几步;jobs = 还没存完几个;turn 一变,之前发出去的首页请求就作废;figshot = 它的地址,没开着是空的 */
  const MINE = { who: null, saved: null, jobs: 0, turn: 0, queue: Promise.resolve(), figshot: '' };
  const mineBtn = $('#mine-btn'), mineEl = $('#mine'), mineScrim = $('#mine-scrim');
  /** 和页签同一个顺序 */
  const mineTutors = () => K.names.map((n) => S.home.tutors.find((t) => t.name === n)).filter(Boolean);
  const mineTutor = () => { const all = mineTutors(); return all.find((t) => t.name === MINE.who) || all[0]; };
  const mineHand = () => document.body.classList.toggle('hand-left', S.home.hand === 'left');
  /** 内容变了才重建,别的时候只换选中的那个:图不闪,键盘的焦点也还在 */
  const minePart = (el, sig, make) => { if (el.dataset.sig !== sig) { el.dataset.sig = sig; el.replaceChildren(...make()); } };
  const mineDraw = () => {
    if (mineEl.hidden) return;
    const all = mineTutors(), t = mineTutor(), at = all.indexOf(t);
    MINE.who = t.name;
    const who = $('#mine-who');
    who.classList.toggle('few', all.length < 4);
    minePart(who, JSON.stringify(all.map((x) => [x.name, x.display, x.subject, x.color])), () => all.map((x) => h('button', { type: 'button', 'data-who': x.name, 'aria-label': x.display, style: '--sc:' + colorOf(x), on: { click: () => { MINE.who = x.name; mineDraw(); } } }, h('span'), h('span', {}, x.subject || x.display))));
    for (const [i, b] of [...who.children].entries()) {
      minePart(b.firstChild, String(all[i].avatar), () => [avatarEl(all[i])]);
      b.setAttribute('aria-pressed', String(i === at));
    }
    const tray = $('#mine-tray');
    tray.style.setProperty('--sc', colorOf(t));
    tray.classList.toggle('first', at === 0);
    tray.classList.toggle('last', all.length >= 4 && at === all.length - 1);
    const faces = $('#mine-faces');
    minePart(faces, JSON.stringify([t.name, t.color, t.faces.map((f) => f.shown)]), () => t.faces.map((f) => h('button', { type: 'button', 'data-face': f.shown, 'aria-label': f.label || f.shown, on: { click: () => mineFace(f) } }, avatarEl({ ...t, avatar: f.shown }))));
    for (const [i, b] of [...faces.children].entries()) b.setAttribute('aria-pressed', String(t.faces[i].on));
    const side = $('#mine-side');
    minePart(side, JSON.stringify([t.name, t.avatar, t.color]), () => [['right', 'left', '左边'], ['left', 'right', '右边']].map(([hand, where, label]) => h('button', { type: 'button', 'data-hand': hand, on: { click: () => mineSide(hand) } }, sideArt(where, avatarEl(t)), label, h('span', { class: 'ck', html: ICON.check }))));
    for (const b of side.children) b.setAttribute('aria-pressed', String(b.dataset.hand === S.home.hand));
    const build = $('#mine-build');
    build.hidden = !MINE.figshot;
    if (MINE.figshot) build.href = MINE.figshot + '#/build/' + t.name;
  };
  /** 换一样:change 把首页改成换好以后的样子 */
  const mineSave = (body, change) => {
    S.home = change(S.home); MINE.jobs++; MINE.turn++;
    mineHand(); renderHome();
    MINE.queue = MINE.queue.then(() => api('PUT', '/api/kid/mine', body)).then(() => { MINE.saved = change(MINE.saved); }, () => {}).then(() => {
      MINE.turn++;
      if (--MINE.jobs) return;
      S.home = MINE.saved;
      mineHand(); renderHome();
      if (!S.tutor) loadHome();
    });
  };
  const mineFace = (f) => {
    const name = mineTutor().name;
    if (mineTutor().avatar === f.shown) return;
    mineSave({ tutor: name, avatar: f.value }, (home) => ({ ...home, tutors: home.tutors.map((t) => t.name !== name ? t : { ...t, avatar: f.shown, faces: t.faces.map((x) => ({ ...x, on: x.shown === f.shown })) }) }));
  };
  const mineSide = (hand) => { if (S.home.hand !== hand) mineSave({ hand }, (home) => ({ ...home, hand })); };
  // figshot 在同一台电脑、用同一张证书,协议和主机跟着本页走,只换端口。没开着时点过去是 Safari 的「无法连接」,孩子不该看到,先探一下;no-cors 只看连不连得上
  const mineFigshot = () => {
    const f = S.home.figshot, url = f && location.protocol + '//' + location.hostname + ':' + f.port + '/';
    if (!url) { MINE.figshot = ''; return; }
    fetch(url + 'api/health', { mode: 'no-cors', cache: 'no-store' }).then(() => { MINE.figshot = url; }, () => { MINE.figshot = ''; }).then(mineDraw);
  };
  $('#mine-build').addEventListener('click', () => { fetch('/api/kid/mine/build', { method: 'POST', keepalive: true, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ tutor: MINE.who }) }).catch(() => {}); });
  const mineToggle = (on) => {
    if (on === !mineEl.hidden) return;
    const inside = mineEl.contains(document.activeElement);
    mineEl.hidden = mineScrim.hidden = !on;
    $('#home-head').inert = $('#deck').inert = on;
    mineBtn.setAttribute('aria-expanded', String(on));
    if (on) { MINE.who = K.front; mineDraw(); mineFigshot(); mineEl.focus({ preventScroll: true }); }
    else if (inside) mineBtn.focus({ preventScroll: true });
  };
  const mineAccess = () => {
    mineBtn.hidden = !K.names.length;
    mineBtn.disabled = Boolean(REEL || PREVIEW || S.offline || S.gated);
    if (mineBtn.hidden || mineBtn.disabled) mineToggle(false); else mineDraw();
  };
  mineBtn.addEventListener('click', () => mineToggle(mineEl.hidden));
  mineScrim.addEventListener('click', () => mineToggle(false));
  $('#mine-x').addEventListener('click', () => mineToggle(false));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !mineEl.hidden) mineToggle(false); });
`;
