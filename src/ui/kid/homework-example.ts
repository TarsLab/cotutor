/**
 * 内联进孩子页。老师讲完才露出课本例题，孩子点开时借用点读的声音和通话开关。
 * 单独的舞台只画一道题。作业本留在原来的 iframe，笔迹、缩放和给老师看的窗图都不动。
 */
export const EXAMPLE_CSS = String.raw`
  #hw-offer, #hw-example { --tone:color-mix(in srgb, var(--bk, var(--accent)) 74%, #24221f); }
  #hw-offer:not([hidden]) { display:flex; align-items:center; padding:8px; }
  #hw-offer button { position:relative; }
  #stage:has(#st-pick:not([hidden])) #hw-offer { visibility:hidden; }
  #hw-offer button, #hw-example button { display:flex; align-items:center; justify-content:center; gap:6px; height:46px; padding:0 16px;
    border:0; border-radius:23px; background:var(--tone); color:white; white-space:nowrap; font-size:17px; font-weight:650; }
  #hw-offer svg { width:21px; height:21px; }
  #hw-offer #hw-dismiss { width:44px; padding:0; color:var(--ink); background:transparent; }
  #hw-offer button:active, #hw-example button:active { scale:.96; }
  #hw-example { border:0; padding:0; margin:auto; width:min(950px,94vw); height:min(780px,91dvh); border-radius:24px;
    background:#fff; color:var(--ink); box-shadow:0 14px 56px #201a1330; }
  #hw-example::backdrop { background:#231f1966; }
  #hw-example[open] { display:flex; flex-direction:column; }
  #hw-example header, #hw-example footer { display:flex; align-items:center; gap:14px; padding:14px 20px; }
  #hw-example header { border-bottom:1px solid #eeeae2; }
  #hw-example strong { flex:1; min-width:0; font-size:19px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
  #hw-title span::after { content:' · '; }
  #hw-example #hw-back { background:#f4f3ef; color:var(--ink); }
  #hw-scene { flex:1; min-height:0; }
  #hw-scene iframe { display:block; width:100%; height:100%; border:0; pointer-events:none; }
  #hw-example footer { background:#f8f7f4; min-height:86px; }
  #hw-caption { flex:1; font-size:clamp(17px,2.6vw,23px); font-weight:550; line-height:1.45; }
  #hw-progress { height:4px; background:#eeeae2; }
  #hw-progress div { height:100%; background:var(--tone); transform-origin:left; transform:scaleX(0); }
  #hw-example #hw-play { min-width:90px; }
  #hw-example #hw-play:disabled { visibility:hidden; }
  @media (max-width:650px) {
    #hw-offer:not([hidden]) { padding:6px; }
    #hw-title span { display:block; font-size:14px; color:var(--dim); }
    #hw-title span::after { content:none; }
    #hw-example strong { line-height:1.35; }
  }
  @media (max-width:380px) {
    #hw-offer span { display:none; }
  }
  @media (max-width:550px), (max-height:450px) {
    #hw-example { width:96vw; height:min(94dvh, calc(84vw + 140px)); border-radius:16px; }
    #hw-example header, #hw-example footer { padding:6px 10px; gap:8px; min-height:0; }
    #hw-example strong { font-size:16px; }
    #hw-example button, #hw-offer button { font-size:16px; padding:0 12px; }
  }
`;

export const EXAMPLE_HTML = `
  <div id="hw-offer" class="book-bubble" role="group" aria-label="课本例题" hidden>
    <button type="button" id="hw-watch"></button>
    <button type="button" id="hw-dismiss" aria-label="收起课本例题"></button>
  </div>
  <dialog id="hw-example" aria-labelledby="hw-title">
    <header><strong id="hw-title"></strong><button type="button" id="hw-back">回到作业</button></header>
    <div id="hw-scene"></div>
    <div id="hw-progress"><div></div></div>
    <footer><span id="hw-caption"></span><button type="button" id="hw-play" disabled>暂停</button></footer>
  </dialog>
`;

export const EXAMPLE_JS = String.raw`
  let exampleCard = null, examplePlayer = null;
  const exampleTapOk = () => exampleCard && !LV.model.open && LV.model.status === 'quiet' && !S.pending && LV.turnJob === exampleCard.job;
  const exampleBubble = show => { $('#hw-offer').hidden = !show; readerSign(); };
  const exampleBox = $('#hw-example'), exampleButton = $('#hw-play');
  const exampleOffer = (section) => {
    if (!section || section.partial || REEL || LV.hushed.has(section.job) || !S.thread || !S.day || !lessonPage(LS.l)?.day) return;
    const act = [section, ...section.lines].flatMap(x => lsActs(x.acts)).find(a => a.do.k === '演示')?.do;
    if (!act) return;
    const button = $('#hw-watch');
    button.innerHTML = ICON.play;
    button.append('看课本例题', h('span', {}, '第' + act.printed + '页'));
    exampleCard = { job: section.job, act };
    exampleBubble(true);
  };
  const examplePost = (p, msg) => p.frame.contentWindow?.postMessage({ source: STAGE_SOURCE, ...msg }, location.origin);
  const examplePaint = (p, ms) => {
    const step = Math.max(0, p.times.filter(t => t <= ms).length - 1);
    const from = p.times[step], to = p.times[step + 1] ?? p.end;
    const fraction = Math.max(0, Math.min(1, (ms - from) / Math.max(1, to - from)));
    if (p.step !== step) { $('#hw-caption').textContent = p.captions[step]; p.step = step; }
    $('#hw-progress div').style.transform = 'scaleX(' + Math.min(1, ms / p.end) + ')';
    examplePost(p, { type: 'exampleFrame', step, fraction });
  };
  const examplePause = () => {
    const p = examplePlayer;
    cancelAnimationFrame(p.raf);
    if (p.audio) {
      audioEl.onended = audioEl.onerror = null;
      audioEl.pause();
    }
    p.playing = false;
    exampleButton.textContent = '继续';
  };
  const exampleClose = () => {
    const p = examplePlayer;
    if (!p) return;
    if (LV.model.status === 'reading') liveDispatch({ type: 'readStop' });
    if ((p.started || p.watched) && S.thread === p.thread && LV.turnJob === p.job) lvSend({ t: 'board', body: { k: 'example', thread: p.thread, base: p.base, job: p.job, slot: p.slot, done: p.watched } });
    clearTimeout(p.timeout);
    examplePlayer = null;
    exampleBox.close();
    p.frame.remove();
    if (!LV.model.open) exampleBubble(false);
  };
  const exampleClear = () => {
    if (!exampleCard) return;
    exampleClose();
    exampleCard = null;
    exampleBubble(false);
  };
  // 用同一只 Audio 和通话的 reading 状态。暂停留下当前帧，音频不可用时按字幕时长走。
  const examplePlay = () => {
    const p = examplePlayer;
    if (!p.ready || p.playing) return;
    if (p.finished) { p.ms = 0; p.finished = false; }
    p.playing = true;
    exampleButton.textContent = '暂停';
    let moved = performance.now(), origin = moved - p.ms;
    const current = () => p === examplePlayer && p.playing;
    const finish = () => {
      if (!current()) return;
      examplePause();
      p.finished = p.watched = true;
      examplePaint(p, p.end);
      exampleButton.textContent = '再看';
      liveDispatch({ type: 'readEnded' });
    };
    const silent = () => {
      if (!current() || !p.audio) return;
      audioEl.onended = audioEl.onerror = null;
      audioEl.pause();
      p.audio = null;
      origin = performance.now() - p.ms;
    };
    const tick = () => {
      if (!current()) return;
      const now = performance.now();
      if (p.audio && p.ms === audioEl.currentTime * 1000) {
        if (now - moved >= READ_STALL_MS) silent();
      } else moved = now;
      p.ms = p.audio ? audioEl.currentTime * 1000 : now - origin;
      if (!p.audio && p.ms >= p.end) { finish(); return; }
      if (p.ms > 0) p.started = true;
      examplePaint(p, p.ms);
      p.raf = requestAnimationFrame(tick);
    };
    if (p.audio) {
      if (!p.ms) { audioEl.src = readingAudio(p.audio); readRate(1); }
      audioEl.onended = finish;
      audioEl.onerror = silent;
      audioEl.play().catch(err => { if (err.name !== 'AbortError') silent(); });
    }
    tick();
  };
  const exampleOpen = async (job, act) => {
    if (examplePlayer || S.pending || LV.model.status !== 'quiet' || LV.turnJob !== job) return;
    unlock();
    const url = hwUrl('example') + '&job=' + encodeURIComponent(job) + '&slot=' + act.slot;
    const scene = h('iframe', { title:'课本例题', tabindex:'-1', src:'/stage/?homeworkExample=1' });
    const p = examplePlayer = { job, slot:act.slot, base:LS.l.at, thread:S.thread, frame:scene, ms:0, watched:false };
    $('#hw-title').replaceChildren(h('span', {}, '课本第' + act.printed + '页'), act.name);
    $('#hw-caption').textContent = '翻到例题…';
    $('#hw-progress div').style.transform = 'scaleX(0)';
    exampleButton.disabled = true;
    exampleBox.showModal();
    liveDispatch({ type:'read' });
    p.timeout = setTimeout(() => { if (p === examplePlayer) exampleClear(); }, 15000);
    const clip = await api('GET', url).catch(() => null);
    if (p !== examplePlayer) return;
    const steps = clip?.zonePage.zones[0]?.explanation?.methods[0]?.steps;
    if (!steps?.length) { exampleClear(); return; }
    p.clip = clip;
    p.captions = steps.map(s => s.caption ?? s.say);
    p.voice = S.tutor.hasVoice && !S.gated ? api('GET', url + '&audio=1').catch(() => null) : null;
    $('#hw-scene').replaceChildren(scene);
  };
  window.addEventListener('message', async ev => {
    const p = examplePlayer, m = ev.data;
    if (!p || ev.origin !== location.origin || ev.source !== p.frame.contentWindow || m?.source !== STAGE_SOURCE) return;
    if (m.type === 'exampleReady' && p.clip) examplePost(p, { type:'exampleLoad', file:p.clip.file, zonePage:p.clip.zonePage });
    if (m.type === 'exampleError') { exampleClear(); return; }
    if (m.type !== 'exampleLoaded' || p.loaded) return;
    p.loaded = true;
    $('#hw-caption').textContent = p.captions[0];
    const meta = await Promise.race([p.voice, new Promise(resolve => setTimeout(resolve, 5000))]);
    if (p !== examplePlayer) return;
    clearTimeout(p.timeout);
    if (meta?.audio && meta.times?.[0]?.length === p.captions.length && meta.end > 0) {
      p.audio = meta.audio;
      p.times = meta.times[0]; p.end = meta.end;
    } else Object.assign(p, captionTimes(p.captions));
    p.ready = true;
    exampleButton.disabled = false;
    if (LV.model.status === 'reading' && !document.hidden) examplePlay();
    else exampleButton.textContent = '继续';
  });
  exampleButton.onclick = () => {
    unlock();
    liveDispatch({ type: examplePlayer.playing ? 'readStop' : 'read' });
  };
  $('#hw-dismiss').innerHTML = ICON.close;
  $('#hw-watch').onclick = () => { if (exampleCard) exampleOpen(exampleCard.job, exampleCard.act); };
  $('#hw-dismiss').onclick = () => exampleBubble(false);
  $('#hw-back').onclick = exampleClose;
  exampleBox.oncancel = ev => { ev.preventDefault(); exampleClose(); };
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && examplePlayer && LV.model.status === 'reading') liveDispatch({ type:'readStop' });
  });
`;
