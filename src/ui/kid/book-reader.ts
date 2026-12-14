/**
 * 内联进 kid-page。语文正文的朗读和查字共用老师签旁的位置。
 * 气泡只记从哪一个标题打开，进度、暂停位置、合成缓存和语速都沿用页面的 RD。
 * 气泡外的手势在课本 iframe 里分辨，不能拿一块透明遮罩挡住翻页、查字和写画。
 */
export const READER_CSS = String.raw`
  #stage .book-bubble, #stage #st-pick.book-bubble {
    --shift:0px; position:absolute; z-index:5; left:calc(env(safe-area-inset-left) + 96px); right:auto;
    top:50%; translate:0 calc(-50% + var(--shift)); background:#fff; color:#24221f;
    border:3px solid #24221f; border-radius:26px; box-shadow:4px 5px 0 #1f1f1f24;
  }
  body.hand-left #stage .book-bubble, body.hand-left #stage #st-pick.book-bubble { left:auto; right:calc(env(safe-area-inset-right) + 96px); }
  #stage .book-bubble::before {
    content:''; position:absolute; top:clamp(22px, calc(50% - var(--shift) - 10px), calc(100% - 42px)); left:-12px;
    width:18px; height:18px; border:solid #24221f; border-width:0 0 3px 3px; rotate:45deg; background:white;
  }
  body.hand-left #stage .book-bubble::before { left:auto; right:-12px; rotate:225deg; }
  #stage:has(.book-bubble:not([hidden])) #cv-hold .vb-av :is(.face,.ring) { opacity:1; }
  body.live:not(.gated) #stage.cv:has(.book-bubble:not([hidden])) :is(.vb-say,.vb-think) { display:none !important; }
  #stage:has(#st-reader:not([hidden])) #st-pick { visibility:hidden; }
  #stage:not(:has(.book-bubble:not([hidden]))) #cv-hold[data-reader].vb-rest::after {
    content:attr(data-reader); position:absolute; bottom:0; padding:1px 9px; border-radius:14px;
    background:#fffffff2; color:var(--ink); box-shadow:0 1px 5px #0002; font-size:14px; font-weight:600; white-space:nowrap;
  }
  #st-reader {
    --tone:color-mix(in srgb, var(--bk, var(--accent)) 78%, #24221f);
    width:min(324px, calc(100% - 110px - env(safe-area-inset-left) - env(safe-area-inset-right)));
    padding:14px; font-size:18px; font-weight:600;
  }
  #st-reader .reader-row[hidden], #st-reader button[hidden], #st-reader[hidden] { display:none; }
  #st-reader .reader-row { display:flex; gap:8px; align-items:center; }
  #st-reader .reader-row + .reader-row { margin-top:8px; }
  #st-reader strong { flex:1; min-width:0; white-space:nowrap; text-overflow:ellipsis; overflow:hidden; padding-left:6px; }
  #st-reader button { flex:1; min-width:0; height:46px; display:flex; align-items:center; justify-content:center; gap:4px; border-radius:15px; background:#f4f3ef; touch-action:manipulation; }
  #st-reader button:active { scale:.95; }
  #st-reader button:disabled { opacity:.36; }
  #st-reader #reader-close { flex:0 0 44px; height:44px; background:none; }
  #st-reader #reader-play { color:white; background:var(--tone); }
  #st-reader #reader-prev svg { scale:-1 1; }
  #st-reader #reader-speeds { gap:3px; padding:3px; background:#f4f3ef; border-radius:17px; }
  #st-reader #reader-speeds button { font-size:16px; background:none; height:44px; }
  #st-reader #reader-speeds button[aria-pressed=true] { color:var(--tone); background:white; box-shadow:0 1px 6px #0002; }
  @media (max-width:389px), (max-height:400px) {
    #st-reader { font-size:16px; padding:8px; }
    #st-reader #reader-speeds { gap:2px; }
    #st-reader #reader-speeds button { font-size:14px; }
    #st-reader .reader-row + .reader-row { margin-top:4px; }
  }
`;

export const READER_HTML = `
  <div id="st-reader" class="book-bubble" role="group" aria-label="课文朗读" hidden>
    <div class="reader-row"><strong></strong><button id="reader-close" type="button" aria-label="收起朗读"></button></div>
    <div class="reader-row">
      <button id="reader-play" type="button"></button>
      <button id="reader-stop" type="button" hidden>停止</button>
    </div>
    <div id="reader-skip" class="reader-row" hidden>
      <button id="reader-prev" type="button"></button>
      <button id="reader-next" type="button"></button>
    </div>
    <div id="reader-speeds" class="reader-row" role="group" aria-label="朗读倍速"></div>
  </div>`;

export const READER_JS = String.raw`
  // 没有老师签或签要开关麦时，沿用顶栏。混排的园地、字词表仍以栏目为单位。
  const readerPage = () => {
    if (!readOk() || S.gated || LV.model.open) return false;
    const p = lessonPage(LS.l);
    return p.kind === 'book' && p.layout === 'prose' && (RD.at !== p.id || !RD.info.some(i => i.label || i.guide));
  };
  const readerClose = () => {
    if (!RD.menu) return;
    RD.menu = null;
    lsShow();
  };
  const readerOpen = (title) => {
    if (!readerPage() || !readReady() || LV.model.status === 'holding') return;
    if (title !== undefined && (!Number.isInteger(title) || title < 0 || RD.nos[title] !== 0)) return;
    if (tcOpen() === null) pickHide();
    clearVoiceHint(); cvGhost(true);
    RD.menu = { open: true, title };
    lsShow();
  };
  const readerTapOk = () => readerPage() && readReady() && !S.pending && (LV.model.status === 'quiet' || LV.model.status === 'reading');
  const readerSign = () => {
    const b = $('#cv-hold');
    if (exampleTapOk()) {
      b.dataset.reader = '例题';
      b.setAttribute('aria-label', '老师，轻点' + ($('#hw-offer').hidden ? '打开' : '收起') + '例题，按住说话');
      b.setAttribute('aria-controls', 'hw-offer');
      b.setAttribute('aria-expanded', String(!$('#hw-offer').hidden));
      return;
    }
    if (!readerTapOk()) {
      if (!b.hasAttribute('data-reader')) return;
      b.setAttribute('aria-label', voiceView(voiceNow()).label);
      delete b.dataset.reader; b.removeAttribute('aria-expanded'); b.removeAttribute('aria-controls');
      return;
    }
    b.dataset.reader = RD.mode === 'playing' ? '朗读中' : RD.mode === 'loading' ? '准备中' : RD.mode === 'paused' ? '继续读' : '朗读';
    const card = $('#st-pick').classList.contains('book-bubble');
    const action = card ? '收起田字格' : RD.menu ? '收起朗读' : '打开朗读';
    b.setAttribute('aria-label', '老师，轻点' + action + '，按住说话');
    b.setAttribute('aria-controls', card ? 'st-pick' : 'st-reader');
    b.setAttribute('aria-expanded', String(card || Boolean(RD.menu)));
  };
  const readerUi = (d) => {
    const box = $('#st-reader'), r = d.read;
    if (!REEL) readerSign();
    box.hidden = !r?.reader?.open;
    if (box.hidden) return;
    const started = r.k >= 0, playing = started && r.mode !== 'paused';
    const fromTitle = r.reader.title !== undefined;
    $('#st-reader strong').textContent = $('#st-ttl').textContent;
    const play = $('#reader-play');
    const label = !started ? '朗读' : fromTitle ? (r.reader.title ? '从这里读' : '从头读') : d.one ? '接着读' : playing ? '暂停' : '继续';
    if (play.textContent !== label) play.innerHTML = (label === '暂停' ? ICON.ppPause : ICON.ppPlay) + label;
    $('#reader-stop').hidden = $('#reader-skip').hidden = !started || fromTitle;
    $('#reader-prev').disabled = r.k <= 0;
    $('#reader-next').disabled = !started || !d.next1;
    for (const b of $('#reader-speeds').children) b.setAttribute('aria-pressed', String(Number(b.dataset.r) === d.rate));
  };
  $('#reader-close').innerHTML = ICON.close;
  $('#reader-close').addEventListener('click', readerClose);
  $('#reader-play').addEventListener('click', () => {
    if (!RD.menu || !readerPage()) return;
    const { title } = RD.menu;
    // 开始新一篇时让出纸面，暂停、调速、换段可以连着按。
    if (title !== undefined || RD.k < 0) RD.menu = null;
    if (title !== undefined) readBlock(title);
    else readToggle();
  });
  $('#reader-stop').addEventListener('click', () => {
    if (!RD.menu || !readerPage()) return;
    if (LV.model.status === 'reading') liveDispatch({ type: 'readStop' });
    RD.k = RD.from = -1; RD.s = RD.pausedAt = 0; RD.mode = ''; RD.turn = RD.stopAt = null;
    RD.one = RD.resume = RD.done = RD.shown = false;
    readerClose();
  });
  $('#reader-prev').innerHTML = ICON.ppNext + '上一段';
  $('#reader-next').innerHTML = '下一段' + ICON.ppNext;
  $('#reader-prev').addEventListener('click', () => readBlock(RD.k - 1));
  $('#reader-next').addEventListener('click', () => readBlock(RD.k + 1));
  for (const r of [...READ_RATES].reverse()) $('#reader-speeds').append(h('button', { type:'button', 'data-r':r, on:{ click:() => chooseRate(r) } }, r + '×'));
  document.addEventListener('pointerdown', e => {
    if (RD.menu && !e.target.closest('#st-reader, #cv-hold')) readerClose();
  }, true);
  document.addEventListener('keydown', e => { if (e.key === 'Escape') readerClose(); });
`;
