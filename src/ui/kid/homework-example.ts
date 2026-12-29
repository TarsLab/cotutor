/**
 * 内联进孩子页。作业本的老师签共用一个选择气泡，老师讲完只邀孩子看例题。孩子点老师还可拍照、切换检查方式。
 * 孩子点开例题时优先用随题录音，旧题用点读的声音。
 * 单独的舞台只画一道题。作业本留在原来的 iframe，笔迹、缩放和给老师看的窗图都不动。
 */
import { EXAMPLE_OFFER } from './bubble-actions.ts';

export const EXAMPLE_CSS = String.raw`
  #stage:has(#hw-offer:not([hidden])) #st-pick { visibility:hidden; }
  #hw-answers { display:flex; justify-content:space-between; align-items:center; min-height:46px; padding:0 6px; gap:10px; font-size:var(--action-font); background:none; }
  #hw-answers::after { content:""; width:52px; height:30px; border-radius:15px; flex:none;
    background:radial-gradient(circle at 15px 50%,white 11px,transparent 12px) #b6b3ab; }
  #hw-answers[aria-checked=true]::after {
    background:radial-gradient(circle at 37px 50%,white 11px,transparent 12px) var(--bk,var(--accent)); }
  #hw-answers[hidden] { display:none; }
  #hw-offer .pair { --action-font:20px; }
  @media (width < 600px) { #hw-offer .pair { flex-direction:column; } #hw-offer .pair .bubble-action { flex:none; } }
  #hw-example button { display:flex; align-items:center; justify-content:center; gap:6px; height:46px; padding:0 16px;
    border:0; border-radius:23px; background:var(--tone); color:white; white-space:nowrap; font-size:17px; font-weight:650; }
  #hw-example button:active { scale:.96; }
  #hw-example { --tone:color-mix(in srgb, var(--bk, var(--accent)) 74%, #24221f);
    border:0; padding:0; margin:auto; width:min(950px,94vw); height:min(780px,91dvh); border-radius:24px;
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
    #hw-title span { display:block; font-size:14px; color:var(--dim); }
    #hw-title span::after { content:none; }
    #hw-example strong { line-height:1.35; }
  }
  @media (max-width:550px), (max-height:450px) {
    #hw-example { width:96vw; height:min(94dvh, calc(84vw + 140px)); border-radius:16px; }
    #hw-example header, #hw-example footer { padding:6px 10px; gap:8px; min-height:0; }
    #hw-example strong { font-size:16px; }
    #hw-example button { font-size:16px; padding:0 12px; }
  }
`;

export const EXAMPLE_HTML = `
  <div id="hw-offer" class="book-bubble action-bubble" role="group" aria-label="作业本" hidden>
    <div class="bubble-say" aria-live="polite">${EXAMPLE_OFFER}</div>
    <button id="hw-answers" type="button" role="switch" aria-checked="true" hidden>直接给答案</button>
    <div class="bubble-row">
      <button class="bubble-action primary" id="hw-watch" type="button"></button>
      <button class="bubble-action" id="hw-camera" type="button" hidden></button>
      <button class="bubble-action" id="hw-read" type="button" hidden></button>
    </div>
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
  const canAnswerPhotos = () => !PREVIEW && canSend() && LV.on && S.thread && !S.lecture && LS.on && LS.l && lessonPage(LS.l)?.directAnswers === true;
  const homeworkSign = () => {
    if (LV.model.open || LV.model.status !== 'quiet' || S.pending || !LV.ready || RD.menu) return '';
    if (exampleCard && LV.turnJob === exampleCard.job) return '例题';
    return canAnswerPhotos() ? (kidPrefs.get('directAnswers') ? '答案' : '作业') : '';
  };
  const homeworkBubble = (show, tapped = false) => {
    const offer = $('#hw-offer');
    if (offer.hidden === !show) return;
    if (show) {
      const demo = Boolean(exampleCard && LV.turnJob === exampleCard.job);
      const answers = tapped && canAnswerPhotos();
      if (!demo && !answers) return;
      // 家长自编的照片册可以同时开朗读和直接给答案。
      const read = tapped && readerTapOk();
      const count = [demo, answers, read].filter(Boolean).length;
      const row = offer.querySelector('.bubble-row');
      row.classList.toggle('pair', count === 2);
      row.classList.toggle('column', count === 3);
      offer.querySelector('.bubble-say').hidden = !demo;
      $('#hw-watch').hidden = !demo;
      $('#hw-read').hidden = !read;
      $('#hw-answers').hidden = !answers;
      $('#hw-answers').setAttribute('aria-checked', String(kidPrefs.get('directAnswers')));
      $('#hw-camera').hidden = !answers;
      $('#hw-camera').classList.toggle('primary', !demo);
      clearVoiceHint();
    }
    offer.hidden = !show;
    // 舞台在落指时记下气泡是否展开，轻点只收气泡，写画仍交给纸面。
    lsShow();
  };
  const exampleBox = $('#hw-example'), exampleButton = $('#hw-play');
  const exampleOffer = (section) => {
    if (!section || section.partial || REEL || LV.hushed.has(section.job) || !S.thread || !S.day || !lessonPage(LS.l)?.day) return;
    const act = [section, ...section.lines].flatMap(x => lsActs(x.acts)).find(a => a.do.k === '演示')?.do;
    if (!act) return;
    exampleCard = { job: section.job, act };
    homeworkBubble(true);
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
    // 一直听时轻点老师管麦克风，回到作业要保留例题入口。
    if (LV.model.open && exampleCard) homeworkBubble(true);
  };
  const exampleClear = () => {
    exampleCard = null;
    exampleClose();
    homeworkBubble(false);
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
    homeworkBubble(false);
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
    p.voice = (clip.recorded || S.tutor.hasVoice) && !S.gated ? api('GET', url + '&audio=1').catch(() => null) : null;
    $('#hw-scene').replaceChildren(scene);
  };
  // 没有配音时，按字数估每句字幕停多久，例题照样走完。
  const captionTimes = captions => {
    let end = 0;
    const times = captions.map(text => {
      const start = end; end += Math.max(850, 400 + [...text].length * 220); return start;
    });
    return { times, end };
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
  bubbleButton($('#hw-watch'), '看例题');
  $('#hw-watch').onclick = () => { if (exampleCard) exampleOpen(exampleCard.job, exampleCard.act); };
  $('#hw-answers').onclick = e => {
    if (!homeworkSign() || !canAnswerPhotos()) return;
    const on = e.currentTarget.getAttribute('aria-checked') !== 'true';
    kidPrefs.set('directAnswers', on);
    e.currentTarget.setAttribute('aria-checked', String(on));
    readerSign();
  };
  bubbleButton($('#hw-camera'), '拍照');
  $('#hw-camera').onclick = () => {
    if (homeworkSign() && canAnswerPhotos()) bpPick(true);
  };
  bubbleButton($('#hw-read'), '朗读');
  $('#hw-read').onclick = () => { homeworkBubble(false); readerOpen(); };
  $('#hw-back').onclick = exampleClose;
  exampleBox.oncancel = ev => { ev.preventDefault(); exampleClose(); };
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && examplePlayer && LV.model.status === 'reading') liveDispatch({ type:'readStop' });
  });
`;
