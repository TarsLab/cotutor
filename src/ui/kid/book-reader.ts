/**
 * 内联进 kid-page。朗读、选择和孩子的查字卡共用老师签旁的位置。声音、断点、倍速仍归 RD。
 * 纸面手势在舞台分辨，不能拿一块透明遮罩挡住翻页、查字和写画。
 */
import { BUBBLE_ACTIONS, READ_DONE } from './bubble-actions.ts';
import { BUBBLE_CHARS } from './bubble-font.ts';

export const READER_CSS = String.raw`
  #stage .book-bubble, #stage #st-pick.book-bubble {
    --shift:0px; --anchor:50%; --edge:106px; position:absolute; z-index:5;
    left:calc(env(safe-area-inset-left) + var(--edge)); right:auto; top:var(--anchor);
    translate:0 calc(-50% + var(--shift)); background:#fff; color:#1f1f1f; box-sizing:border-box;
    border:3.5px solid #1f1f1f; border-radius:30px; box-shadow:4px 5px 0 #1f1f1f24;
    transform-origin:0 50%; animation:book-pop .22s ease-out;
  }
  body.hand-left #stage .book-bubble, body.hand-left #stage #st-pick.book-bubble {
    left:auto; right:calc(env(safe-area-inset-right) + var(--edge)); transform-origin:100% 50%;
  }
  .book-bubble > .bubble-tail {
    position:absolute; overflow:visible; pointer-events:none; right:100%;
    top:clamp(14px, calc(50% - var(--shift) - 22px), calc(100% - 48px));
  }
  body.hand-left .book-bubble > .bubble-tail { right:auto; left:100%; transform:scaleX(-1); }
  @keyframes book-pop { from { transform:scale(.88); } 70% { transform:scale(1.03); } to { transform:scale(1); } }
  @media (prefers-reduced-motion:reduce) { #stage .book-bubble, #stage #st-pick.book-bubble { animation:none; } }
  #stage:has(.book-bubble:not([hidden])) #cv-hold .vb-av .face { opacity:1; }
  #stage:has(.book-bubble:not([hidden])) #cv-hold .vb-av .ring { opacity:0; }
  body.live:not(.gated) #stage.cv:has(.book-bubble:not([hidden])) :is(.vb-say,.vb-think) { display:none !important; }
  #stage:has(#st-reader:not([hidden])) #st-pick { visibility:hidden; }
  #stage:not(.book-cell, :has(.book-bubble:not([hidden]))) #cv-hold[data-reader].vb-rest::after {
    content:attr(data-reader); position:absolute; bottom:-4px; font:400 17px/22px 'CotutorBubble','PingFang SC',sans-serif;
    color:#1f1f1f; white-space:nowrap;
  }
  #stage .action-bubble {
    --size:58px; --icon:28px; --gap:14px; --action-font:22px; --say-font:26px; --rate-font:19px;
    display:flex; flex-direction:column; gap:14px; padding:18px; width:340px;
    max-width:calc(100% - var(--edge) - 10px - env(safe-area-inset-left) - env(safe-area-inset-right));
    font-family:'CotutorBubble','PingFang SC',sans-serif; font-weight:400;
  }
  #stage .action-bubble[hidden], #stage .action-bubble [hidden] { display:none; }
  .bubble-say { font-size:var(--say-font); line-height:36px; padding:0 4px; overflow-wrap:anywhere; }
  .bubble-say.system { font-family:system-ui,sans-serif; }
  .bubble-row { display:flex; gap:var(--gap); }
  .bubble-row.column { flex-direction:column; gap:12px; }
  .action-bubble button {
    margin:0; border:0; padding:0; min-width:0; cursor:pointer; font:inherit; line-height:1;
    touch-action:manipulation; white-space:nowrap; color:inherit; -webkit-tap-highlight-color:transparent;
  }
  .action-bubble .bubble-action {
    display:flex; align-items:center; justify-content:center; gap:6px; height:var(--size);
    border-radius:20px; font-size:var(--action-font); background:#eeebe3;
  }
  .bubble-action svg { width:var(--icon); height:var(--icon); flex:none; }
  .bubble-row:not(.column) .bubble-action { flex:1 1 0; }
  .bubble-row:not(.column) .bubble-action.arrow { flex:none; width:var(--size); }
  .action-bubble .primary { color:#fff; background:var(--bk,var(--accent)); }
  .action-bubble button:disabled { cursor:default; color:#bcb6aa; opacity:1; }
  /* 等配音时用老师在想的云朵。圆点从头像旁边冒出来，取消只占一个小按钮。 */
  .reader-cloud, #st-reader[data-content=waiting] .bubble-tail { display:none; }
  #stage #st-reader[data-content=waiting] {
    --edge:84px; --shift:max(-108px, 130px - 50vh); height:136px;
    padding:0; border:0; box-shadow:none; background:transparent;
    align-items:center; justify-content:center; gap:4px;
  }
  #st-reader[data-content=waiting] .reader-cloud {
    display:block; position:absolute; inset:0; pointer-events:none; z-index:-1;
  }
  .reader-cloud svg { width:100%; height:100%; overflow:visible; filter:drop-shadow(4px 5px 0 #1f1f1f24); }
  body.hand-left .reader-cloud { transform:scaleX(-1); }
  #st-reader[data-content=waiting] .bubble-say { line-height:30px; }
  #st-reader #reader-stop { flex:none; width:88px; height:44px; font-size:18px; --icon:20px; gap:3px; }
  #reader-speeds { display:flex; gap:4px; padding:5px; background:#eeebe3; border-radius:20px; }
  #reader-speeds button {
    flex:1 1 0; height:44px; border-radius:15px; background:transparent;
    font:600 var(--rate-font) ui-rounded,'SF Pro Rounded','PingFang SC',system-ui,sans-serif;
  }
  #reader-speeds button[aria-pressed=true] { color:var(--bk,var(--accent)); background:white; box-shadow:0 1px 6px #0003; }
  @media (width < 600px) {
    #stage .book-bubble, #stage #st-pick.book-bubble { --edge:98px; }
    #stage .action-bubble {
      width:280px; padding:15px; --size:52px; --icon:24px; --gap:10px;
      --action-font:20px; --say-font:23px; --rate-font:17px;
    }
    .bubble-row.pair { --action-font:18px; }
    .bubble-row.column { gap:10px; }
    #stage #st-reader[data-content=waiting] { --shift:max(-96px, 120px - 50vh); height:112px; gap:2px; }
    /* 窄屏保留取消的点按高度，只把云朵撑高，三个圆点仍是圆的。 */
    .reader-cloud path { transform-origin:50% 50%; transform:scaleY(1.24); }
    #st-reader[data-content=waiting] .bubble-say { line-height:26px; }
  }
`;

export const READER_HTML = `
  <div id="st-reader" class="book-bubble action-bubble" role="group" aria-label="朗读" hidden>
    <div class="reader-cloud" aria-hidden="true"></div>
    <div class="bubble-say" aria-live="polite" hidden></div>
    <div class="bubble-row">
      <button class="bubble-action arrow" id="reader-prev" type="button"></button>
      <button class="bubble-action primary" id="reader-play" type="button"></button>
      <button class="bubble-action" id="reader-stop" type="button" hidden></button>
      <button class="bubble-action" id="reader-again" type="button" hidden></button>
      <button class="bubble-action arrow" id="reader-next" type="button"></button>
    </div>
    <div id="reader-speeds" role="group" aria-label="读得快慢"></div>
    <div id="reader-effects" hidden>
      <button type="button" id="reader-animation" aria-pressed="false">动画</button>
      <button type="button" id="reader-water" aria-pressed="false" hidden>水声</button>
    </div>
    <button class="bubble-action" id="reader-film" type="button" hidden></button>
  </div>
  <div id="st-choice" class="book-bubble action-bubble" role="group" aria-label="老师给的选择" hidden>
    <div class="bubble-say" aria-live="polite"></div><div class="bubble-row"></div>
  </div>`;

export const READER_JS = String.raw`
  const bubbleActions = ${JSON.stringify(BUBBLE_ACTIONS)};
  const bubbleChars = new Set(${JSON.stringify(BUBBLE_CHARS)});
  const bubbleSay = (box, text) => {
    const line = box.querySelector('.bubble-say');
    if (line.textContent !== text) line.textContent = text;
    line.hidden = !text;
    line.classList.toggle('system', [...text].some(c => c.trim() && !bubbleChars.has(c)));
  };
  const bubbleTail = box => box.insertAdjacentHTML('afterbegin',
    '<svg class="bubble-tail" aria-hidden="true" width="28" height="40" viewBox="0 0 28 40">' +
    '<path d="M22.7 8.5h7.2v19.5h-7.2z" fill="#fff"/>' +
    '<path d="M26.25 6.75C17 8 9 16 3 33C10 27.5 17 27.5 26.25 29.75" fill="#fff" stroke="#1f1f1f" stroke-width="3.5" stroke-linejoin="round"/></svg>');
  document.querySelectorAll('.action-bubble').forEach(bubbleTail);
  $('#st-reader .reader-cloud').innerHTML = VB_CLOUD;
  const bubbleButton = (b, action, label = action, arrow = false) => {
    if (b.dataset.action === action && b.getAttribute('aria-label') === label && b.classList.contains('arrow') === arrow) return;
    const [fill, line] = bubbleActions[action];
    b.dataset.action = action;
    b.setAttribute('aria-label', label);
    b.classList.toggle('arrow', arrow);
    b.innerHTML = '<svg aria-hidden="true" viewBox="0 0 28 28" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round">' +
      (fill ? '<path fill="currentColor" stroke-width="3" d="' + fill + '"/>' : '') +
      (line ? '<path fill="none" stroke-width="' + (fill ? 3.4 : 2.6) + '" d="' + line + '"/>' : '') + '</svg>';
    if (!arrow) b.append(label);
  };

  // 一直听的老师签只开关麦。数学保留轻点听题，不给朗读入口。
  const readerPage = () => {
    if (!readOk() || S.gated || LV.model.open || $('#stage').classList.contains('book-squares')) return false;
    const p = lessonPage(LS.l);
    return p.kind === 'photo' || (p.kind === 'book' && p.layout !== 'math');
  };
  const readerTapOk = () => readerPage() && readReady() && !S.pending && (LV.model.status === 'quiet' || LV.model.status === 'reading');
  const readerClose = () => {
    if (!RD.menu) return;
    RD.menu = null;
    lsShow();
  };
  const readerOpen = (title) => {
    if (!readerPage() || !readReady() || LV.model.status === 'holding') return;
    if (title !== undefined && (!Number.isInteger(title) || title < 0 ||
        (!RD.info[title]?.storyTitle && (RD.nos[title] !== 0 || readKind(title))))) return;
    choiceClear();
    if (tcOpen() === null) pickHide();
    clearVoiceHint(); cvGhost(true);
    // 同一园地里读完一篇再滑到另一篇，老师签从新题名起读。暂停时仍可接着读旧题。
    const spot = title === undefined && (RD.k < 0 || RD.done) ? readSpot() : undefined;
    if (RD.done && spot !== undefined && spot !== RD.k && RD.info[spot]?.storyTitle) title = spot;
    RD.menu = { title, spot:RD.k < 0 ? spot : undefined };
    lsShow();
  };
  const readerSign = () => {
    const b = $('#cv-hold');
    const homework = homeworkSign();
    if (homework) {
      b.dataset.reader = homework;
      b.setAttribute('aria-label', '老师，轻点' + ($('#hw-offer').hidden ? '打开' : '收起') + '作业选项，按住说话');
      b.setAttribute('aria-controls', 'hw-offer');
      b.setAttribute('aria-expanded', String(!$('#hw-offer').hidden));
      return;
    }
    if (!$('#st-pick').classList.contains('book-bubble') && choiceCurrent()) {
      b.dataset.reader = '';
      b.setAttribute('aria-label', '老师，轻点' + (choices.open ? '收起' : '打开') + '选择，按住说话');
      b.setAttribute('aria-controls', 'st-choice');
      b.setAttribute('aria-expanded', String(choices.open));
      return;
    }
    if (film) {
      b.setAttribute('aria-label', '老师，轻点回课本，按住说话');
      delete b.dataset.reader; b.removeAttribute('aria-expanded'); b.removeAttribute('aria-controls');
      return;
    }
    if (!readerTapOk()) {
      if (!b.hasAttribute('data-reader')) return;
      b.setAttribute('aria-label', voiceView(voiceNow()).label);
      delete b.dataset.reader; b.removeAttribute('aria-expanded'); b.removeAttribute('aria-controls');
      return;
    }
    // 点读结束会清掉 one，留下 paused 供气泡「接着读」。点读期间和结束后都只留头像。
    const table = wordTable(RD.k);
    const paused = RD.mode === 'paused' && !RD.done;
    let label = '朗读';
    if (table && !RD.byButton) {
      if (RD.one || paused) label = '';
    } else if (RD.mode === 'playing' || (table && RD.mode === 'loading')) label = '朗读中';
    else if (paused && !englishFromStart()) label = '接着读';
    if (b.dataset.reader !== label) b.dataset.reader = label;
    const card = $('#st-pick').classList.contains('book-bubble');
    const action = card ? '收起田字格' : RD.menu ? '收起朗读' : '打开朗读';
    b.setAttribute('aria-label', '老师，轻点' + action + '，按住说话');
    b.setAttribute('aria-controls', card ? 'st-pick' : 'st-reader');
    b.setAttribute('aria-expanded', String(card || Boolean(RD.menu)));
  };

  // 朗读、点读和自动换组短暂停顿时不切气泡。英语连续换词时少提示，按朗读仍能提前取消。
  const READ_NOTICE_MS = 1500, ENGLISH_CANCEL_MS = 350, ENGLISH_NOTICE_GAP_MS = 30000;
  let nextEnglishNotice = 0;
  const readerWait = (source) => {
    clearTimeout(RD.timer);
    const direct = RD.wait === 'direct';
    RD.wait = '';
    if (direct) voiceSync();
    if (!source || !readOk() || S.gated || LV.model.open || (source.say && !$('#st-pick').hidden)) return;
    const req = source.req, english = englishBook(), button = !!RD.intent;
    const waiting = () => source.req === req && source.mode === 'loading' && readOk() && !LV.model.open && LV.model.status === 'reading';
    const notice = () => {
      if (!waiting() || (english && performance.now() < nextEnglishNotice)) return;
      RD.wait = button ? 'button' : 'direct';
      if (english) nextEnglishNotice = performance.now() + ENGLISH_NOTICE_GAP_MS;
      if (RD.wait === 'direct') voiceSync();
      if (button || RD.menu) lsShow();
    };
    if (english && button) {
      RD.timer = setTimeout(() => {
        if (!waiting()) return;
        RD.wait = 'cancel';
        lsShow();
        RD.timer = setTimeout(notice, READ_NOTICE_MS - ENGLISH_CANCEL_MS);
      }, ENGLISH_CANCEL_MS);
    } else RD.timer = setTimeout(notice, READ_NOTICE_MS);
  };
  const readerMode = m => {
    readerWait(m === 'loading' ? RD : null);
    if (m === 'loading') return;
    if (m === 'playing' && RD.intent) {
      RD.byButton = true;
      landscapeRead();
      if (!RD.intent.stay) RD.menu = null;
    }
    RD.intent = null;
  };
  const readerReset = () => {
    readerWait(null);
    RD.intent = null; RD.finish = null; RD.menu = null; RD.byButton = false;
  };
  const readerSpot = () => RD.menu?.title ?? RD.finish ?? (RD.k >= 0 ? RD.k : RD.menu?.spot ?? readSpot());
  const readerState = () => {
    if (RD.menu?.title !== undefined) return 'title';
    if (RD.wait === 'button' || RD.wait === 'cancel') return 'waiting';
    if (RD.finish !== null) return 'done';
    if (RD.intent) return RD.intent.before;
    // 自动换组不弹菜单。孩子主动打开时仍能暂停，等得久了也能取消。
    if (RD.mode === 'loading' && RD.byButton && wordTable(RD.k)) return RD.wait ? 'waiting' : 'reading';
    if (englishFromStart()) return 'start';
    if (RD.one || (RD.mode === 'paused' && !RD.done)) return 'paused';
    return RD.mode === 'playing' ? 'reading' : 'start';
  };
  // 前后两边按各自要去的块取名。未开读只预览，不改断点，也不叫舞台滚动。
  const readerView = () => {
    const open = Boolean(RD.menu), state = readerState();
    if (!open && RD.k < 0 && RD.finish === null) return { open };
    const k = readerSpot(), canNext = k + 1 < readCount() && (state !== 'done' || !!readKind(k));
    const single = RD.one || (!RD.done && englishFromStart());
    return { open, state, title: RD.menu?.title, ...(RD.wait === 'cancel' ? { quietWait:true } : {}),
      ...((open || (!single && (RD.intent || RD.finish !== null || RD.mode))) ? { preview:k } : {}),
      prev: k > 0 ? readNext(k - 1).replace('下', '上') : '', next: canNext ? readNext(k + 1) : '' };
  };
  const readerUi = (d) => {
    const box = $('#st-reader'), r = d.read, v = r?.reader;
    if (!REEL) readerSign();
    if (!v?.open) { box.hidden = true; return; }
    // 老录像只记了 open、title 和原播放器位置。
    const state = v.state || (v.title !== undefined ? 'title' : r.k < 0 ? 'start' : d.one || r.mode === 'paused' ? 'paused' : 'reading');
    const done = state === 'done', wait = state === 'waiting', controls = !done && !wait;
    const prev = v.prev ?? (r.k > 0 ? '上一段' : ''), next = v.next ?? d.next1;
    const key = state + (done && next ? next : '');
    if (box.dataset.content !== key) {
      box.blockedUntil = box.hidden && !done ? 0 : performance.now() + 400;
      box.dataset.content = key;
    }
    box.hidden = false;
    bubbleSay(box, wait && !v.quietWait ? VOICE_SAYS.readWait[0] : done ? '${READ_DONE}' : '');
    box.querySelector('.bubble-row').classList.toggle('pair', done && !!next);
    const p = $('#reader-prev'), n = $('#reader-next'), play = $('#reader-play'), again = $('#reader-again');
    if (!REEL && !wait && RD.menu && !RD.intent) void filmOffer(RD.menu);
    landscapeMenu(!REEL && !wait && !!RD.menu?.landscape);
    $('#reader-film').hidden = REEL || wait || !RD.menu?.film;
    $('#reader-stop').hidden = !wait;
    p.hidden = play.hidden = $('#reader-speeds').hidden = !controls;
    n.hidden = wait || (done && !next);
    again.hidden = !done;
    p.disabled = !prev; n.disabled = !next;
    n.classList.toggle('primary', done);
    again.classList.toggle('primary', !next);
    if (controls) bubbleButton(play, { start:'朗读', title:'从头读', reading:'停一下', paused:'接着读' }[state]);
    const fallback = REEL ? next || prev?.replace('上', '下') || '下一段' : readNext(readerSpot());
    bubbleButton(p, '上一组', prev || fallback.replace('下','上'), true);
    bubbleButton(n, '下一组', next || fallback, !done);
    for (const b of $('#reader-speeds').children) b.setAttribute('aria-pressed', String(Number(b.dataset.r) === d.rate));
  };
  bubbleButton($('#reader-film'), '画里读');
  bubbleButton($('#reader-stop'), '取消');
  bubbleButton($('#reader-again'), '再听一遍');
  for (const r of kidPrefs.rates) $('#reader-speeds').append(h('button', { type:'button', 'data-r':r }, r + '×'));
  $('#st-reader').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b || b.disabled || !RD.menu || !readerPage() || !readReady() || performance.now() < e.currentTarget.blockedUntil) return;
    if (b.id === 'reader-animation') { landscapeToggle(); return; }
    if (b.id === 'reader-water') { landscapeWater(); return; }
    if (b.id === 'reader-film') { filmOpen(); return; }
    if (b.dataset.r) { chooseRate(Number(b.dataset.r)); return; }
    const state = readerState(), k = readerSpot();
    if (state === 'waiting') {
      if (b.id === 'reader-stop') {
        liveDispatch({ type:'readStop' });
        RD.k = k; RD.s = RD.pausedAt = 0; RD.mode = ''; RD.turn = RD.stopAt = null;
        RD.one = RD.resume = RD.done = false;
        lsShow();
      }
      return;
    }
    if (RD.intent) return;
    if (state === 'reading' && b.id === 'reader-play') { readToggle(); return; }
    const step = b.id === 'reader-next' ? 1 : b.id === 'reader-prev' ? -1 : 0;
    RD.intent = { before:state, stay:!!step && (state === 'reading' || state === 'paused') };
    RD.menu = {}; RD.finish = null;
    if (step || state !== 'paused') readBlock(k + step);
    else {
      readToggle();
      // 点听的一截正在响，直接取消截尾即可，无须重装声音。
      if (RD.mode === 'playing' && RD.intent) { readerMode('playing'); lsShow(); }
    }
  });
  document.addEventListener('pointerdown', e => {
    if (RD.menu && !e.target.closest('#st-reader, #cv-hold')) readerClose();
  }, true);
  document.addEventListener('keydown', e => { if (e.key === 'Escape') readerClose(); });
`;
