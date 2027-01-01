/**
 * 内联进 kid-page。首页右下角的「我的」翻出一张小纸，改使用习惯。只读写本机 kidPrefs，不随首页轮询重画，恢复默认也不动老师。
 * 老师的样子和站哪边在点老师的气泡里换(home-view.ts)，存法在这里：先照选的画，再按点的先后一个个存
 * (PUT /api/kid/mine，src/app/http/kid-mine.ts)，没存上就回到存好的那份，不出字。
 * 存的时候 5 秒一次的轮询可能带回换之前的首页，loadHome 照 MINE.jobs / MINE.turn 丢掉。
 * 入口不放在左上的名字上，那是招牌(2026-12-13 家长定)。
 * 连不上家庭电脑、录像和家长端的预览里，「我的」灰着(homeAccess → mineAccess)。
 */
export const MINE_CSS = `
  #mine-btn { position:absolute; right:calc(env(safe-area-inset-right) + var(--hx) - 6px); bottom:env(safe-area-inset-bottom); height:44px; display:flex; align-items:center; gap:6px; padding:0 6px; color:#5f5646; font-size:16px; font-weight:650; line-height:1; letter-spacing:.08em; pointer-events:auto; touch-action:manipulation; }
  #mine-btn[hidden], #mine[hidden], #mine-scrim[hidden], #mine [hidden] { display:none; }
  #mine-btn:disabled { opacity:.4; filter:grayscale(1); }
  #mine-scrim { position:absolute; inset:0; z-index:4; background:#213c372b; }
  #mine { position:absolute; right:calc(env(safe-area-inset-right) + var(--hx)); bottom:calc(100% + 6px); width:740px; max-width:calc(100% - 2 * var(--hx) - env(safe-area-inset-left) - env(safe-area-inset-right)); pointer-events:auto; outline:0; border-radius:20px; background:var(--ctl-paper); box-shadow:var(--ctl-edge),0 17px 44px #46321442; transform-origin:calc(100% - 32px) 100%; animation:mine-up .18s ease-out; }
  #mine::after { content:""; position:absolute; right:22px; bottom:-10px; width:20px; height:20px; border-radius:0 0 4px; background:var(--ctl-paper); transform:rotate(45deg); box-shadow:2px 2px #dacdac,3px 3px #fffefa,4px 4px #dacdac; }
  @keyframes mine-up { from { opacity:0; transform:translateY(12px) scale(.97); } }
  .mine-in { position:relative; z-index:1; display:flex; padding:16px 24px 24px; border-radius:inherit; background:var(--ctl-paper); max-height:calc(100vh - 64px - env(safe-area-inset-top) - env(safe-area-inset-bottom)); max-height:calc(100svh - 64px - env(safe-area-inset-top) - env(safe-area-inset-bottom)); overflow-y:auto; overscroll-behavior:contain; scrollbar-width:none; }
  .mine-in::-webkit-scrollbar { display:none; }
  .mine-in h2 { margin:0; height:44px; display:flex; align-items:center; color:var(--ctl-ink); font-size:17px; font-weight:650; letter-spacing:.06em; }
  #mine-x { position:absolute; z-index:2; right:10px; top:10px; width:44px; height:44px; display:grid; place-items:center; border-radius:50%; color:var(--ctl-pine); background:var(--ctl-paper); box-shadow:var(--ctl-stack); }
  #mine button { transition:transform .12s ease,filter .12s ease; touch-action:manipulation; }
  #mine button:active { transform:scale(.96); filter:brightness(.95); }
  #home[data-dev=portrait] #mine, #home[data-dev=phone] #mine { width:512px; }
  #home[data-dev=phone] #mine-x { top:10px; right:8px; }
  /* 标题和 × 始终留在上沿，窄屏只滚下面的选项。 */
  #home #mine-prefs { flex-direction:column; gap:0; padding:0; color:var(--ctl-ink); overflow:hidden; }
  #mine-prefs header { flex:none; display:flex; align-items:center; height:64px; padding:0 24px;
    background:linear-gradient(105deg,#d2eee1,#eaf6ec); border-bottom:1px solid var(--ctl-rule); }
  #mine-prefs h2 { font-size:19px; gap:12px; }
  #mine-prefs h2 svg { flex:none; filter:drop-shadow(0 2px 1px #16453835); }
  #mine-pref-scroll { overflow-y:auto; overscroll-behavior:contain; padding:18px 24px 10px; }
  #mine-pref-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:20px 44px; }
  #mine-pref-grid h3 { margin:0 0 10px; display:flex; align-items:center; gap:9px; font-size:17px; letter-spacing:.05em; font-weight:650; }
  #home[data-dev=landscape] #mine-pref-grid {
    background:linear-gradient(90deg,transparent,#9075350e 45%,#cfbf9a77 50%,#9075350e 55%,transparent) center/24px 100% no-repeat;
  }
  #mine-pref-grid h3 svg {
    color:var(--ctl-pine); background:var(--ctl-mint); border-radius:8px; box-shadow:0 2px #b9d5c7;
    box-sizing:content-box; padding:4px;
  }
  #mine-pref-grid :is(#mine-effects,#mine-rates) h3 svg { color:#89511b; background:var(--ctl-cream); box-shadow:0 2px #eac481; }
  .mine-row { display:flex; justify-content:space-between; gap:8px; align-items:center; min-height:48px; font-size:16px; font-weight:550; }
  .mine-row + .mine-row { margin-top:6px; }
  .mine-opts { display:flex; flex:1; max-width:78%; border-radius:14px; padding:3px; color:#48645e; background:#ecf2ec; box-shadow:inset 0 2px 3px #20453c18; }
  .mine-opts button { flex:1; min-width:44px; height:44px; border-radius:11px; font-size:15px; font-weight:600; font-variant-numeric:tabular-nums; }
  .mine-opts button[aria-pressed=true] { color:white; background:var(--ctl-pine); box-shadow:inset 0 1px 0 #ffffff59,0 2px 0 #11463e,0 3px 5px #224d3e25; }
  #mine-prefs button[role=switch] { width:100%; }
  .mine-switch { width:54px; padding:3px; border-radius:18px; background:#bbcac3; box-shadow:inset 0 2px 3px #1c372e35; }
  .mine-switch::before { content:""; display:block; width:26px; height:26px; border-radius:50%; background:var(--ctl-paper); box-shadow:0 2px 0 #908d7c88,0 3px 5px #223f3938; }
  [aria-checked=true] .mine-switch { background:var(--ctl-pine); }
  [aria-checked=true] .mine-switch::before { margin-left:auto; }
  #mine-prefs p, #mine-prefs footer { color:#746956; font-size:15px; }
  #mine-prefs p { margin:6px 0 0; line-height:1.6; }
  #mine-prefs footer { display:flex; align-items:center; justify-content:space-between; margin-top:18px; border-top:1px dashed #ccbda2; padding-top:8px; }
  #mine-prefs footer button { color:var(--ctl-pine); font-size:16px; font-weight:600; min-width:78px; height:44px; border-radius:14px; }
  #mine-prefs footer #mine-reset-yes { background:var(--ctl-cream); color:#764719; box-shadow:0 2px #deaf63; }
  #home:not([data-dev=landscape]) #mine-pref-grid { grid-template-columns:minmax(0,1fr); gap:16px; }
  #home[data-dev=phone] #mine-pref-scroll { padding:14px 16px 10px; }
  #home[data-dev=phone] #mine-prefs header { padding:0 16px; }
  @media (max-width:360px) {
    .mine-opts button { font-size:14px; padding:0; }
    #mine-prefs footer { font-size:13px; }
    #mine-prefs footer button { min-width:64px; padding:0 4px; font-size:15px; }
  }
  @media (prefers-reduced-motion:reduce) { #mine { animation:none; } }
`;

const ME = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="8" r="4.2"></circle><path d="M4 20.5c1-4.4 4.2-6.2 8-6.2s7 1.8 8 6.2"></path></svg>';
const CLOSE = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"></path></svg>';

const mineIcon = (d: string, size = 22) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"></path></svg>`;

// 封面露一截黄书签。图是装饰，标题仍由原来的文字朗读。
const PREFERENCE_BOOK = `<svg width="38" height="40" viewBox="0 0 38 40" aria-hidden="true">
  <g transform="rotate(-8 19 20)">
    <rect x="4" y="3" width="29" height="34" rx="4" fill="#16574f"/>
    <rect x="6" y="5" width="26" height="30" rx="3" fill="#fff4cf"/>
    <path fill="#eeb740" d="M21 26h7v13l-3.5-3-3.5 3z"/>
    <rect x="4" y="2" width="29" height="30" rx="4" fill="#359685"/>
    <path d="M10 2v30" stroke="#236b64" stroke-width="2"/>
    <rect x="14" y="8" width="15" height="12" rx="2" fill="#fffefa"/>
    <path d="M17 12h9m-9 4h6" stroke="#719785" stroke-width="1.5" stroke-linecap="round"/>
  </g></svg>`;

/** 放进首页最底下、翻页小点那一行 */
export const MINE_HTML = `<button type="button" id="mine-btn" aria-expanded="false" aria-controls="mine" hidden>${ME}我的</button>
    <div id="mine" role="dialog" aria-label="使用习惯" tabindex="-1" hidden><div class="mine-in" id="mine-prefs">
      <header><h2>${PREFERENCE_BOOK}使用习惯</h2></header>
      <div id="mine-pref-scroll">
        <div id="mine-pref-grid">
          <section id="mine-homework"><h3>${mineIcon('M5 3h14v18H5zM9 8h6M9 12h6M9 16h3')}检查作业</h3></section>
          <section id="mine-effects"><h3>${mineIcon('M2 5h20v14H2zM2 16l6-7 6 7 3-3 5 5M16 9h.1')}课文画面与声音</h3></section>
          <section id="mine-rates"><h3>${mineIcon('M2 9h4l5-5v16l-5-5H2zM15 8q4 4 0 8M18 5q7 7 0 14')}朗读速度</h3></section>
          <section id="mine-dict"><h3>${mineIcon('M4 15L16 3l4 4L8 19l-5 1 1-5zM13 6l4 4M13 20h8')}听写</h3></section>
        </div>
        <footer id="mine-defaults">只记在这个浏览器里<button type="button" id="mine-reset">恢复默认</button></footer>
        <footer id="mine-confirm" role="group" aria-labelledby="mine-question" hidden><button type="button" id="mine-reset-yes">恢复</button><span id="mine-question">恢复默认习惯？</span><button type="button" id="mine-reset-no">取消</button></footer>
      </div>
    </div><button type="button" id="mine-x" aria-label="收起">${CLOSE}</button></div>`;

export const MINE_JS = `
  /** saved = 服务端存着的首页,S.home 可能先走了几步;jobs = 还没存完几个;turn 一变,之前发出去的首页请求就作废;figshot = 它的地址,没开着是空的 */
  const MINE = { saved: null, jobs: 0, turn: 0, queue: Promise.resolve(), figshot: '' };
  const mineBtn = $('#mine-btn'), mineEl = $('#mine'), mineScrim = $('#mine-scrim');
  const mineHand = () => document.body.classList.toggle('hand-left', S.home.hand === 'left');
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
  const mineFace = (name, f) => {
    if (S.home.tutors.find((t) => t.name === name).avatar === f.shown) return;
    mineSave({ tutor: name, avatar: f.value }, (home) => ({ ...home, tutors: home.tutors.map((t) => t.name !== name ? t : { ...t, avatar: f.shown, faces: t.faces.map((x) => ({ ...x, on: x.shown === f.shown })) }) }));
  };
  const mineSide = (hand) => { if (S.home.hand !== hand) mineSave({ hand }, (home) => ({ ...home, hand })); };
  // figshot 在同一台电脑、用同一张证书,协议和主机跟着本页走,只换端口。没开着时点过去是 Safari 的「无法连接」,孩子不该看到,先探一下;no-cors 只看连不连得上
  const mineBuild = $('#hb-build');
  const mineFigshot = (name) => {
    const f = S.home.figshot, url = f && location.protocol + '//' + location.hostname + ':' + f.port + '/';
    const show = (on) => {
      MINE.figshot = on;
      mineBuild.hidden = !on;
      if (on) { mineBuild.href = on + '#/build/' + name; mineBuild.dataset.who = name; }
      homeBubbleAt();
    };
    if (!url) { show(''); return; }
    if (MINE.figshot === url) show(url);
    fetch(url + 'api/health', { mode: 'no-cors', cache: 'no-store' }).then(() => show(url), () => show(''));
  };
  mineBuild.addEventListener('click', () => { fetch('/api/kid/mine/build', { method: 'POST', keepalive: true, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ tutor: mineBuild.dataset.who }) }).catch(() => {}); });
  const minePrefs = $('#mine-prefs'), mineConfirm = $('#mine-confirm');
  // 第二次点同一个位置只会取消。换别的习惯、返回或收起，也会撤回这次确认。
  const mineAskReset = (on, focus = false) => {
    $('#mine-defaults').hidden = on;
    mineConfirm.hidden = !on;
    if (focus) $(on ? '#mine-reset-no' : '#mine-reset').focus({ preventScroll: true });
  };
  const mineReadPrefs = () => {
    for (const row of minePrefs.querySelectorAll('[data-pref]')) {
      const value = String(kidPrefs.get(row.dataset.pref));
      if (row.matches('[role=switch]')) row.setAttribute('aria-checked', value);
      else for (const b of row.children) b.setAttribute('aria-pressed', String(b.dataset.value === value));
    }
  };
  const mineSetPref = (key, value) => {
    mineAskReset(false);
    kidPrefs.set(key, value);
    mineReadPrefs();
  };
  const minePrefSwitch = (key, label) => h('button', {
    type: 'button', class: 'mine-row', role: 'switch', 'data-pref': key,
    on: { click: () => mineSetPref(key, !kidPrefs.get(key)) },
  }, label, h('span', { class: 'mine-switch' }));
  const minePrefChoices = (key, label, name, options) => h('div', { class: 'mine-row' }, label,
    h('div', { class: 'mine-opts', role: 'group', 'data-pref': key, 'aria-label': name },
      options.map(([value, text]) => h('button', {
        type: 'button', 'data-value': String(value), on: { click: () => mineSetPref(key, value) },
      }, text))));
  const mineBuildPrefs = () => {
    $('#mine-homework').append(minePrefSwitch('directAnswers', '直接给答案'), h('p', {}, '拍照或选图后，发送前还能改。'));
    $('#mine-effects').append(minePrefSwitch('animation', '动画'),
      minePrefChoices('sound', '环境声', '课文环境声', [[null, '跟课文'], [true, '开'], [false, '关']]));
    const rates = kidPrefs.rates.map(n => [n, n + '×']);
    for (const [key, subject] of [['zhRate', '语文'], ['enRate', '英语'], ['scienceRate', '科学']])
      $('#mine-rates').append(minePrefChoices(key, subject, subject + '朗读速度', rates));
    const repeat = [1, 2, 3].map(n => [n, n + ' 遍']);
    $('#mine-dict').append(
      minePrefChoices('dictTable', '课本', '语文听写选表', [['ci', '词语表'], ['zi', '写字表']]),
      minePrefChoices('zhRepeat', '语文', '语文听写遍数', repeat),
      minePrefChoices('enRepeat', '英语', '英语听写遍数', repeat));
  };
  $('#mine-reset').addEventListener('click', () => mineAskReset(true, true));
  $('#mine-reset-no').addEventListener('click', () => mineAskReset(false, true));
  $('#mine-reset-yes').addEventListener('click', () => {
    kidPrefs.reset();
    mineReadPrefs();
    mineAskReset(false, true);
  });
  const mineToggle = (on) => {
    if (on === !mineEl.hidden) return;
    const inside = mineEl.contains(document.activeElement);
    mineEl.hidden = mineScrim.hidden = !on;
    $('#home-head').inert = $('#deck').inert = on;
    mineBtn.setAttribute('aria-expanded', String(on));
    mineAskReset(false);
    if (on) {
      homeBubble(null);
      if (!$('[data-pref]', minePrefs)) mineBuildPrefs();
      mineReadPrefs();
      $('#mine-pref-scroll').scrollTop = 0;
      mineEl.focus({ preventScroll: true });
    } else if (inside) mineBtn.focus({ preventScroll: true });
  };
  const mineAccess = () => {
    mineBtn.hidden = !K.names.length;
    mineBtn.disabled = Boolean(REEL || PREVIEW || S.offline);
    if (mineBtn.hidden || mineBtn.disabled) mineToggle(false);
  };
  mineBtn.addEventListener('click', () => mineToggle(mineEl.hidden));
  mineScrim.addEventListener('click', () => mineToggle(false));
  $('#mine-x').addEventListener('click', () => mineToggle(false));
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || mineEl.hidden) return;
    if (!mineConfirm.hidden) mineAskReset(false, true);
    else mineToggle(false);
  });
`;
