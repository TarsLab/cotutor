/** 家长会员页的独立样课。位置图只用分块框和原创山水，试听只解码本机服务核过的短音频。 */
export const TEXTBOOK_PREVIEW_CSS = String.raw`
  #textbook-preview {
    width:min(628px,calc(100% - 24px)); max-width:none; max-height:calc(100% - 24px);
    max-height:calc(100dvh - 24px); padding:0; border:0; border-radius:18px;
    background:#fff; color:var(--ink); box-shadow:0 22px 84px #21180f42; overscroll-behavior:contain;
  }
  #textbook-preview::backdrop { background:#312a2175; }
  #textbook-preview .preview-head { position:sticky; top:0; z-index:1; background:#fff; display:flex; align-items:center; justify-content:space-between; gap:12px; padding:16px 22px; border-bottom:1px solid var(--line); }
  #preview-close { flex:none; min-width:44px; }
  #preview-pending { padding:24px; }
  #preview-retry { margin-top:12px; }
  #preview-content { padding:20px 22px 16px; }
  .preview-stage { display:grid; grid-template-columns:minmax(0,42fr) minmax(0,58fr); align-items:center; gap:22px; }
  .preview-paper { text-align:center; margin:0; }
  #preview-sheet { position:relative; aspect-ratio:1000 / 1413; max-width:215px; margin:auto; overflow:hidden; background:#fbf8ee; border:1px solid #e6dfca; border-radius:4px 10px 10px 4px; box-shadow:0 3px 8px #58451b10; }
  #preview-sheet svg { display:block; width:100%; height:100%; position:absolute; inset:0; pointer-events:none; }
  .preview-box { position:absolute; border-radius:2px; background:#8fa9a2; cursor:pointer; }
  .preview-box[data-kind="title"] { background:#5e7b74; }
  .preview-box[data-kind="author"] { background:#b5afa0; }
  #preview-sheet .preview-box.active { background:#b44e1d; box-shadow:0 0 0 2px #e9af78; }
  .preview-box.active::before { content:""; position:absolute; top:50%; right:100%; margin-right:6px; transform:translateY(-50%); border:4px solid transparent; border-left:6px solid #a6491c; }
  .preview-paper figcaption { margin-top:10px; font-size:13px; color:var(--dim); }
  #preview-pdf::before { content:" · "; }
  #preview-verse { display:grid; gap:4px; }
  .preview-verse-line {
    min-height:44px; border:0; background:transparent; border-radius:10px; padding:3px 0;
    font:500 25px/1.45 "Kaiti SC",STKaiti,KaiTi,"Songti SC",serif; letter-spacing:.1em; text-indent:.1em;
    overflow-wrap:anywhere;
  }
  .preview-verse-line[data-kind="title"] { font-size:29px; font-weight:600; }
  .preview-verse-line[data-kind="author"] { font-size:17px; color:var(--dim); margin-bottom:6px; }
  @media(hover:hover) { .preview-verse-line:hover { background:#f8f6f0; } }
  .preview-verse-line[aria-current="true"] { color:#913b14; background:#faebd9; box-shadow:inset 3px 0 #b4531f; }
  .preview-help { font-size:13px; color:var(--dim); margin:12px 0 0; text-align:center; }
  .preview-controls { margin-top:18px; padding-top:14px; border-top:1px solid var(--line); }
  .preview-controls .actions { gap:10px; margin:0; }
  #preview-time { font-variant-numeric:tabular-nums; font-size:13px; color:var(--dim); }
  #preview-progress { display:block; width:100%; height:6px; margin:10px 0 15px; accent-color:var(--accent); border:0; border-radius:8px; overflow:hidden; }
  #preview-progress::-webkit-progress-bar { background:#ece8e0; }
  #preview-progress::-webkit-progress-value { background:var(--accent); border-radius:8px; }
  #preview-play { min-width:96px; }
  #preview-now { color:#795239; font-size:13px; margin-left:auto; overflow-wrap:anywhere; }
  @media(max-width:560px) {
    #textbook-preview .preview-head { padding:12px 15px; }
    #preview-content { padding:12px; }
    .preview-stage { grid-template-columns:minmax(0,37fr) minmax(0,63fr); gap:9px; }
    .preview-paper figcaption { font-size:12px; }
    #preview-pdf { display:block; }
    #preview-pdf::before { content:none; }
    #preview-verse { gap:2px; }
    .preview-verse-line { font-size:clamp(18px,5.5vw,24px); }
    .preview-verse-line[data-kind="title"] { font-size:clamp(22px,6vw,26px); }
    .preview-verse-line[data-kind="author"] { margin:0; font-size:16px; }
    .preview-controls { margin-top:12px; padding-top:12px; }
    #preview-progress { margin:8px 0 12px; }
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
      <div>
        <div id="preview-verse" role="group" aria-label="分块点读"></div>
        <p class="preview-help">点诗题、作者或诗句，单独听一段</p>
      </div>
    </div>
    <div class="preview-controls">
      <div class="row"><span id="preview-voice"></span><span id="preview-time"></span></div>
      <progress id="preview-progress" aria-label="试听进度" value="0" max="1"></progress>
      <div class="actions">
        <button type="button" class="primary" id="preview-play">整首试听</button>
        <button type="button" class="secondary" id="preview-stop">停止</button>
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
        if (mode === 'paused') return play(part, position);
        if (mode !== 'loading') return play(null, 0);
      },
      read: segment => play(segment, segment.startMs), pause, stop, dispose
    };
  }
`;

export const TEXTBOOK_PREVIEW_JS = String.raw`
  ${SAMPLE_PLAYER_JS}
  const previewDialog = $('#textbook-preview');
  let previewSession;
  function closePreview() {
    previewSession?.player?.dispose();
    previewSession = null;
    if (previewDialog.open) previewDialog.close();
    $('#preview-boxes').replaceChildren();
    $('#preview-verse').replaceChildren();
    $('#preview-play').onclick = $('#preview-stop').onclick = $('#preview-retry').onclick = null;
    previewDialog.dataset.playback = 'idle';
  }
  $('#preview-close').onclick = closePreview;
  previewDialog.oncancel = e => { e.preventDefault(); closePreview(); };
  previewDialog.onclose = () => { if (!previewDialog.open && previewSession) closePreview(); };
  addEventListener('pagehide', closePreview);
  document.addEventListener('visibilitychange', () => { if (document.hidden) previewSession?.player?.pause(); });

  function showSample(session, sample) {
    const play = $('#preview-play'), stop = $('#preview-stop'), progress = $('#preview-progress');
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
    let previousMode, previousId, previousTime;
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
          boxes[i].classList.toggle('active', segment.id === current);
          buttons[i].setAttribute('aria-current', String(segment.id === current));
        }
      }
      if (previousMode === mode) return;
      previousMode = mode;
      previewDialog.dataset.playback = mode;
      play.setAttribute('aria-disabled', String(mode === 'loading'));
      stop.disabled = mode === 'idle' || mode === 'error';
      play.textContent = mode === 'loading' ? '准备中…' : mode === 'playing' ? '暂停' : mode === 'paused' ? '继续' :
        mode === 'error' ? '重试试听' : position && !single ? '再听一遍' : '整首试听';
      write('#preview-now', mode === 'playing' ? (single ? '单段点读' : '整首朗读') : mode === 'paused' ? '已暂停' : '');
      show('#preview-error', mode === 'error');
      if (mode === 'error') write('#preview-error','当前设备暂时无法播放，请再试一次。');
    }
    const player = session.player = createSamplePlayer(sample, render);
    for (const segment of sample.segments) {
      const [x,y,r,b] = segment.box;
      const attrs = { 'data-id':segment.id, 'data-kind':segment.kind, on:{click:()=>player.read(segment)} };
      const line = h('button',{...attrs, type:'button', class:'preview-verse-line'},segment.text);
      const box = h('span',{...attrs, class:'preview-box'});
      Object.assign(box.style,{left:x/10+'%',top:y/10+'%',width:(r-x)/10+'%',height:(b-y)/10+'%'});
      boxes.push(box); buttons.push(line);
    }
    $('#preview-boxes').replaceChildren(...boxes);
    $('#preview-verse').replaceChildren(...buttons);
    play.onclick = player.toggle;
    stop.onclick = () => { player.stop(); play.focus(); };
    render('idle',0);
    show('#preview-pending',false);
    show('#preview-content',true);
  }
  async function previewTextbook(book) {
    const {source,sha256} = book;
    previewSession?.player?.dispose();
    const session = previewSession = {};
    write('#preview-title','分块预览与试听');
    write('#preview-book',book.name);
    write('#preview-notice','正在载入样课和试听音频…');
    show('#preview-pending',true); show('#preview-retry',false); show('#preview-content',false);
    previewDialog.dataset.playback = 'loading';
    if (!previewDialog.open) previewDialog.showModal();
    try {
      const sample = await api('POST',base+'/textbooks/preview',{source,sha256});
      if (session === previewSession) showSample(session,sample);
    } catch(e) {
      if (session !== previewSession) return;
      if (denied(e) || e.status === 409) {
        closePreview();
        if (e.status === 409) { textbooks = []; textbookNote = message(e); }
        draw(); announce(message(e));
        return;
      }
      previewDialog.dataset.playback = 'error';
      write('#preview-notice',message(e));
      show('#preview-retry',true);
      $('#preview-retry').onclick = () => previewTextbook(book);
    }
  }
`;
