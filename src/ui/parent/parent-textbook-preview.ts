/** 家长会员页的独立样课。位置图只用分块框和原创山水，试听只解码本机服务核过的短音频。 */
export const TEXTBOOK_PREVIEW_CSS = String.raw`
  #textbook-preview {
    width:min(628px,calc(100% - 24px)); max-width:none; max-height:calc(100% - 24px);
    max-height:calc(100dvh - 24px); padding:0; border:0; border-radius:18px;
    background:#fffefa; color:var(--ink); box-shadow:0 22px 84px #21180f42; overscroll-behavior:contain;
  }
  #textbook-preview[open] { display:flex; flex-direction:column; }
  #textbook-preview::backdrop { background:#312a2175; }
  #textbook-preview button, .preview-box { touch-action:manipulation; -webkit-tap-highlight-color:#a6491c1a; }
  #textbook-preview button { min-height:44px; }
  #textbook-preview .preview-head { display:flex; align-items:center; justify-content:space-between; gap:12px; padding:14px 22px; border-bottom:1px solid var(--line); overflow-wrap:anywhere; }
  #preview-close { flex:none; min-width:48px; border-radius:8px; color:#a6491c; }
  #preview-pending { padding:24px; overflow-wrap:anywhere; }
  #preview-retry { margin-top:12px; }
  #preview-content { display:flex; flex-direction:column; min-height:0; }
  .preview-stage {
    display:grid; grid-template-columns:minmax(0,42fr) minmax(0,58fr); align-items:center; gap:14px 22px;
    overflow:auto; overscroll-behavior:contain; padding:20px 22px 14px; scroll-padding:10px;
  }
  .preview-paper { text-align:center; margin:0; }
  #preview-sheet { position:relative; aspect-ratio:1000 / 1413; max-width:215px; margin:auto; overflow:hidden; background:#fbf8ee; border:1px solid #e6dfca; border-radius:4px 10px 10px 4px; box-shadow:0 3px 8px #58451b10; }
  #preview-sheet svg { display:block; width:100%; height:100%; position:absolute; inset:0; pointer-events:none; }
  .preview-box { position:absolute; border-radius:2px; background:#8fa9a2; cursor:pointer; }
  .preview-box::after { content:""; position:absolute; inset:-1px -14px; }
  .preview-box[data-kind="title"] { background:#5e7b74; }
  .preview-box[data-kind="author"] { background:#b5afa0; }
  #preview-sheet .preview-box.active { background:#b44e1d; box-shadow:0 0 0 2px #e9af78; }
  .preview-box.active::before { content:""; position:absolute; top:50%; right:100%; margin-right:6px; transform:translateY(-50%); border:4px solid transparent; border-left:6px solid #a6491c; }
  .preview-paper figcaption { margin-top:10px; font-size:13px; color:var(--dim); }
  #preview-pdf::before { content:" · "; }
  #preview-verse { display:grid; grid-template-columns:minmax(0,1fr); gap:4px; }
  .preview-verse-line {
    border:0; background:transparent; border-radius:8px; padding:3px 0;
    font:500 25px/1.45 "Kaiti SC",STKaiti,KaiTi,"Songti SC",serif; letter-spacing:.1em; text-indent:.1em;
    overflow-wrap:anywhere;
  }
  .preview-verse-line[data-kind="title"] { font-size:29px; font-weight:600; }
  .preview-verse-line[data-kind="author"] { font-size:17px; color:var(--dim); margin-bottom:6px; }
  @media(hover:hover) {
    .preview-verse-line:hover { background:#f5f1e9; }
    #preview-sheet .preview-box:hover { background:#a6491c; }
  }
  .preview-verse-line:active { background:#f5e1cf; }
  .preview-verse-line[aria-current="true"] { color:#913b14; background:#faebd9; box-shadow:inset 3px 0 #b4531f; }
  .preview-help { grid-column:1 / -1; font-size:13px; color:var(--dim); text-align:center; }
  .preview-controls { padding:14px 22px 18px; border-top:1px solid var(--line); background:#fff; }
  .preview-controls .actions { gap:10px; margin:0; }
  #preview-voice { font-size:14px; font-weight:500; overflow-wrap:anywhere; }
  #preview-time { font-variant-numeric:tabular-nums; font-size:13px; color:var(--dim); }
  #preview-progress { display:block; width:100%; height:6px; margin:10px 0 15px; accent-color:#a6491c; border:0; border-radius:8px; overflow:hidden; }
  #preview-progress::-webkit-progress-bar { background:#ece8e0; }
  #preview-progress::-webkit-progress-value { background:#a6491c; border-radius:8px; }
  #preview-play { display:inline-flex; align-items:center; justify-content:center; gap:8px; min-width:116px; }
  #preview-play::before { content:""; border:6px solid transparent; border-left:10px solid currentColor; border-right:0; }
  #textbook-preview[data-playback="playing"] #preview-play::before { height:12px; width:4px; border:solid currentColor; border-width:0 3px; }
  #preview-play[aria-disabled="true"]::before { display:none; }
  #preview-whole { margin-left:auto; padding:4px 8px; color:#a6491c; font-weight:600; }
  #preview-now { color:#795239; font-size:13px; margin-left:auto; overflow-wrap:anywhere; }
  @media(max-width:560px) {
    #textbook-preview .preview-head { padding:10px 14px; }
    .preview-stage { grid-template-columns:minmax(0,35fr) minmax(0,65fr); gap:9px; padding:12px; }
    .preview-paper figcaption { font-size:12px; }
    #preview-pdf { display:block; }
    #preview-pdf::before { content:none; }
    #preview-verse { gap:2px; }
    .preview-verse-line { font-size:clamp(16px,5.5vw,24px); }
    .preview-verse-line[data-kind="title"] { font-size:clamp(22px,6vw,26px); }
    .preview-verse-line[data-kind="author"] { margin:0; font-size:16px; }
    .preview-controls { padding:10px 12px 12px; }
    .preview-controls .actions { gap:8px; }
    #preview-play { min-width:104px; padding-inline:10px; }
    #preview-progress { margin:8px 0 12px; }
  }
  @media(max-height:500px) {
    #textbook-preview .preview-head { padding-block:6px; }
    .preview-stage { padding-block:8px; }
    .preview-controls { padding-block:8px; }
    #preview-progress { margin:5px 0 8px; }
  }
  @media(min-width:561px) and (max-height:500px) {
    #preview-content { flex-direction:row; }
    .preview-stage { flex:1; grid-template-columns:minmax(0,37fr) minmax(0,63fr); gap:4px 12px; padding:6px 14px; }
    #preview-sheet { max-width:138px; }
    .preview-paper figcaption { font-size:12px; }
    #preview-pdf { display:block; }
    #preview-pdf::before { content:none; }
    #preview-verse { gap:0; }
    .preview-verse-line, .preview-verse-line[data-kind="title"] { font-size:22px; }
    .preview-verse-line[data-kind="author"] { margin:0; }
    .preview-controls { flex:0 0 164px; padding:8px 14px; border-top:0; border-left:1px solid var(--line); overflow:auto; }
    .preview-controls .row, .preview-controls .actions { justify-content:center; gap:6px; }
    #preview-voice { font-size:13px; }
    #preview-progress { margin:8px 0 12px; }
    .preview-controls button { width:100%; }
    #preview-now { margin:0; }
  }
`;

export const TEXTBOOK_PREVIEW_HTML = String.raw`
<dialog id="textbook-preview" aria-labelledby="preview-title" aria-describedby="preview-book">
  <div class="preview-head">
    <div><h2 id="preview-title">分块预览与试听</h2><p id="preview-book" class="detail"></p></div>
    <button id="preview-close" class="text" type="button" autofocus>关闭</button>
  </div>
  <div id="preview-pending">
    <p id="preview-notice" role="status"></p>
    <button id="preview-retry" class="secondary" type="button" hidden>重试预览</button>
  </div>
  <div id="preview-content" hidden>
    <div class="preview-stage">
      <figure class="preview-paper">
        <div id="preview-sheet" aria-hidden="true">
          <svg viewBox="0 0 1000 1413" preserveAspectRatio="none">
            <defs>
              <linearGradient id="preview-mist" x1="0" y1="0" x2="0" y2="1">
                <stop stop-color="#89aaa0"/><stop offset="1" stop-color="#f9f7ed"/>
              </linearGradient>
            </defs>
            <circle cx="220" cy="265" r="71" fill="#da8650" opacity=".68"/>
            <path d="M0 261 Q150 260 279 277 T355 281 M72 302 Q152 289 268 298" fill="none" stroke="#fbf8ee" stroke-width="14"/>
            <path d="M724 182 q28 -11 44 13 q11 -30 42 -33 M801 234 q20 -9 30 9 q8 -19 26 -22" fill="none" stroke="#7b8880" stroke-width="7" stroke-linecap="round"/>
            <path d="M0 903 L128 751 L183 803 L288 688 L447 883 L525 815 L604 895 L785 639 L868 744 L1000 527 V1090 H0Z" fill="url(#preview-mist)" opacity=".48"/>
            <path d="M0 698 L169 843 L218 826 L305 921 L362 916 L536 1042 L745 811 L802 861 L883 768 L1000 849 V1189 H0Z" fill="url(#preview-mist)" opacity=".78"/>
            <path d="M0 952 Q153 940 299 1041 T624 1103 Q578 1117 280 1151 L0 1159Z M1000 888 Q820 930 723 1032 Q881 1019 1000 1056Z" fill="#91ada3" opacity=".62"/>
            <path d="M1000 1035 Q665 1014 493 1123 T0 1229 V1413 H1000Z" fill="#dce5dc"/>
            <path d="M0 1078 Q115 1046 212 1092 T521 1154 Q338 1166 275 1208 T0 1258Z" fill="#6f9289" opacity=".8"/>
            <path d="M484 1181 h237 M632 1224 h180 M180 1281 h330 M36 1354 h182 M361 1339 h214" fill="none" stroke="#f9f7ed" stroke-linecap="round" stroke-width="9"/>
          </svg>
          <div id="preview-boxes"></div>
        </div>
        <figcaption>原页位置示意<br><span id="preview-page"></span><span id="preview-pdf"></span></figcaption>
      </figure>
      <div id="preview-verse" role="group" aria-label="分块点读" aria-describedby="preview-help"></div>
      <p class="preview-help" id="preview-help">点图中分块或右侧文字，单独听一段</p>
    </div>
    <div class="preview-controls">
      <div class="row"><span id="preview-voice"></span><span id="preview-time"></span></div>
      <progress id="preview-progress" aria-label="试听进度" value="0" max="1"></progress>
      <div class="actions">
        <button type="button" class="primary" id="preview-play">整首试听</button>
        <button type="button" class="secondary" id="preview-stop">停止</button>
        <button type="button" class="text" id="preview-whole" hidden>整首试听</button>
        <span id="preview-now" role="status"></span>
      </div>
      <p id="preview-error" class="error" role="alert" hidden></p>
    </div>
  </div>
</dialog>`;

// 仅在家长点播放时创建音频上下文。由音频引擎限定单句的播放长度，切到后台也不会串到下一句。
export const SAMPLE_PLAYER_JS = String.raw`
  function createSamplePlayer(sample, render) {
    let ctx, decoded, source, frame, generation = 0;
    let part = null, position = 0, startedAt = 0, mode = 'idle';
    const end = () => part ? part.endMs : sample.durationMs;
    const clock = () => Math.min(end(), position + (ctx.currentTime - startedAt) * 1000);
    function paint(at = position) {
      const active = mode === 'playing' || mode === 'paused'
        ? part || sample.segments.find(s => s.startMs <= at && at < s.endMs)
        : null;
      render(mode, at, active?.id, part !== null);
    }
    function tick() {
      paint(clock());
      frame = requestAnimationFrame(tick);
    }
    function release() {
      generation++;
      cancelAnimationFrame(frame);
      if (source) {
        source.onended = null;
        if (mode === 'playing') source.stop();
        source.disconnect();
        source = null;
      }
    }
    function dispose() {
      release();
      if (ctx) ctx.close().catch(()=>{});
      ctx = decoded = null;
    }
    function stop() {
      release();
      mode = 'idle'; part = null; position = 0;
      paint();
    }
    function pause() {
      if (mode === 'loading') { stop(); return; }
      if (mode !== 'playing') return;
      position = clock();
      release();
      if (position >= end()) { stop(); return; }
      mode = 'paused'; paint();
    }
    async function play(selected, offset) {
      release();
      const request = generation;
      part = selected; position = offset; mode = 'loading';
      paint();
      try {
        if (!ctx) ctx = new AudioContext();
        const running = ctx.state === 'running' ? null : ctx.resume();
        if (!decoded) {
          const bytes = Uint8Array.from(atob(sample.audio.base64), ch => ch.charCodeAt(0));
          decoded = ctx.decodeAudioData(bytes.buffer);
        }
        const [buffer] = await Promise.all([decoded, running]);
        if (request !== generation) return;
        if (position >= buffer.duration * 1000) throw new Error();
        const node = ctx.createBufferSource();
        source = node;
        node.buffer = buffer;
        node.connect(ctx.destination);
        node.onended = () => {
          // 定长播放恰好到达音频末尾时，重复到达的结束事件只能清理一次。
          if (request !== generation || source !== node) return;
          cancelAnimationFrame(frame);
          node.onended = null;
          node.disconnect(); source = null;
          position = end(); mode = 'idle';
          paint();
        };
        startedAt = ctx.currentTime;
        node.start(startedAt, position / 1000, (end() - position) / 1000);
        mode = 'playing';
        tick();
      } catch {
        if (request !== generation) return;
        dispose();
        mode = 'error'; paint();
      }
    }
    return {
      toggle() {
        if (mode === 'playing') return pause();
        if (mode === 'paused' || mode === 'error') return play(part, position);
        if (mode !== 'loading') return play(null, 0);
      },
      whole: () => play(null, 0),
      read: segment => play(segment, segment.startMs), pause, stop, dispose
    };
  }
`;

export const TEXTBOOK_PREVIEW_JS = String.raw`
  ${SAMPLE_PLAYER_JS}
  const previewDialog = $('#textbook-preview');
  let previewSession;
  function closePreview() {
    const book = previewSession?.book;
    previewSession?.player?.dispose();
    previewSession = null;
    if (previewDialog.open) previewDialog.close();
    $('#preview-boxes').replaceChildren();
    $('#preview-verse').replaceChildren();
    $('#preview-play').onclick = $('#preview-stop').onclick = $('#preview-whole').onclick = $('#preview-retry').onclick = null;
    previewDialog.dataset.playback = 'idle';
    if (book) (textbookRow(book)?.querySelector('.preview-textbook') || $('#textbooks')).focus({preventScroll:true});
  }
  $('#preview-close').onclick = closePreview;
  previewDialog.oncancel = e => { e.preventDefault(); closePreview(); };
  previewDialog.onclose = () => { if (!previewDialog.open && previewSession) closePreview(); };
  previewDialog.onkeydown = e => {
    if (e.repeat && e.key === 'Enter') e.preventDefault();
    if (!e.target.matches('.preview-verse-line') || e.altKey || e.ctrlKey || e.metaKey) return;
    // 方向键只选行。听哪一行由家长按回车或空格决定。
    const line = e.target;
    const target = e.key === 'ArrowDown' ? line.nextElementSibling : e.key === 'ArrowUp' ? line.previousElementSibling :
      e.key === 'Home' ? line.parentNode.firstElementChild : e.key === 'End' ? line.parentNode.lastElementChild : null;
    if (target) { e.preventDefault(); target.focus(); }
  };
  addEventListener('pagehide', closePreview);
  document.addEventListener('visibilitychange', () => { if (document.hidden) previewSession?.player?.pause(); });

  function showSample(session, sample) {
    const play = $('#preview-play'), stop = $('#preview-stop'), progress = $('#preview-progress');
    const whole = $('#preview-whole'), stage = $('.preview-stage');
    const buttons = [], boxes = [];
    const format = ms => {
      const seconds = ms === sample.durationMs ? Math.round(ms/1000) : Math.floor(ms/1000);
      return Math.floor(seconds/60) + ':' + String(seconds%60).padStart(2,'0');
    };
    write('#preview-voice','默认音色 · ' + sample.voice);
    write('#preview-page','课本第 ' + sample.printed + ' 页');
    write('#preview-pdf','PDF 第 ' + sample.page + ' 页');
    write('#preview-title','《' + sample.title + '》');
    progress.max = sample.durationMs;
    let previousMode, previousSingle, previousId, previousTime;
    function render(mode, position, current, single) {
      progress.value = position;
      const time = format(position);
      if (previousTime !== time) {
        write('#preview-time', time + ' / ' + format(sample.durationMs));
        previousTime = time;
      }
      if (previousId !== current) {
        previousId = current;
        for (const [i, segment] of sample.segments.entries()) {
          const active = segment.id === current;
          boxes[i].classList.toggle('active', active);
          buttons[i].setAttribute('aria-current', String(active));
          if (active && stage.scrollHeight > stage.clientHeight) buttons[i].scrollIntoView({block:'nearest'});
        }
      }
      if (previousMode === mode && previousSingle === single) return;
      previousMode = mode; previousSingle = single;
      previewDialog.dataset.playback = mode;
      const reading = single && mode !== 'idle';
      if ((!reading && document.activeElement === whole) ||
          ((mode === 'idle' || mode === 'error') && document.activeElement === stop)) play.focus();
      whole.hidden = !reading;
      $('#preview-now').classList.toggle('sr-only', reading);
      play.setAttribute('aria-disabled', String(mode === 'loading'));
      stop.disabled = mode === 'idle' || mode === 'error';
      const [action, status] = {
        idle: [position && !single ? '再听一遍' : '整首试听', position ? (single ? '点读结束' : '朗读结束') : ''],
        loading: ['准备中…', ''],
        playing: [single ? '暂停点读' : '暂停', single ? '单段点读' : '整首朗读'],
        paused: [single ? '继续点读' : '继续', '已暂停'],
        error: [single ? '重试点读' : '重试试听', '']
      }[mode];
      play.textContent = action;
      write('#preview-now', status);
      show('#preview-error', mode === 'error');
      if (mode === 'error') write('#preview-error','当前设备暂时无法播放，请再试一次。');
    }
    const player = session.player = createSamplePlayer(sample, render);
    for (const segment of sample.segments) {
      const [x,y,r,b] = segment.box;
      const attrs = { 'data-id':segment.id, 'data-kind':segment.kind, on:{click:()=>player.read(segment)} };
      const line = h('button',{...attrs, type:'button', class:'preview-verse-line', 'aria-label':'点读 ' + segment.text},segment.text);
      const box = h('span',{...attrs, class:'preview-box'});
      Object.assign(box.style,{left:x/10+'%',top:y/10+'%',width:(r-x)/10+'%',height:(b-y)/10+'%'});
      boxes.push(box); buttons.push(line);
    }
    $('#preview-boxes').replaceChildren(...boxes);
    $('#preview-verse').replaceChildren(...buttons);
    play.onclick = player.toggle;
    whole.onclick = player.whole;
    stop.onclick = () => { player.stop(); play.focus(); };
    render('idle',0);
    show('#preview-pending',false);
    show('#preview-content',true);
    stage.scrollTop = 0;
  }
  async function previewTextbook(book) {
    const {source,sha256} = book;
    previewSession?.player?.dispose();
    const session = previewSession = {book};
    write('#preview-title','分块预览与试听');
    write('#preview-book',book.name);
    write('#preview-notice','正在载入样课和试听音频…');
    show('#preview-pending',true); show('#preview-retry',false); show('#preview-content',false);
    previewDialog.dataset.playback = 'loading';
    if (!previewDialog.open) previewDialog.showModal();
    else $('#preview-close').focus();
    try {
      const sample = await api('POST',base+'/textbooks/preview',{source,sha256});
      if (session === previewSession) showSample(session,sample);
    } catch(e) {
      if (session !== previewSession) return;
      if (e.status === 409) {
        closePreview();
        book.stale = true; book.error = message(e);
        drawTextbooks(); announce(book.error);
        (textbookRow(book)?.querySelector('.refresh-book') || $('#textbooks')).focus();
        return;
      }
      if (denied(e)) {
        draw(); announce(message(e));
        $(e.status === 401 ? '#login' : '#refresh').focus();
        return;
      }
      previewDialog.dataset.playback = 'error';
      write('#preview-notice',message(e));
      show('#preview-retry',true);
      $('#preview-retry').onclick = () => previewTextbook(book);
    }
  }
`;
