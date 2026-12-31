/**
 * 语文朗读气泡的「动画」开关和常驻远近尺。内联进孩子页，只管原书上的动景。
 * 纸上的图和手势留在舞台，声音和进度归持有课堂 AudioContext、点读播放器的这一页。
 */
export const LANDSCAPE_CSS = String.raw`
  #reader-effects { display:flex; gap:10px; }
  #reader-effects button {
    display:flex; flex:1; align-items:center; justify-content:center; gap:10px; min-height:46px;
    font:600 18px system-ui,sans-serif; color:#46433c; border-radius:16px; background:#f2f0e9;
  }
  #reader-effects button::after {
    content:''; width:38px; height:24px; border-radius:16px; background:#bcb9ae;
    background-image:radial-gradient(circle at 12px center,#fff 9px,transparent 10px);
  }
  #reader-effects #reader-water { gap:5px; }
  #reader-effects button[aria-pressed=true] { color:var(--bk,var(--accent)); }
  #reader-effects button[aria-pressed=true]::after {
    background-color:currentColor; background-image:radial-gradient(circle at 26px center,#fff 9px,transparent 10px);
  }
  #reader-effects:not([hidden]) + #reader-film {
    min-height:40px; height:40px; font:500 16px system-ui,sans-serif; color:#615e55; background:transparent;
  }
  #reader-effects:not([hidden]) + #reader-film svg { width:20px; height:20px; }
  /* 读到一半停下来也能看原文。只收窄开启了动画的气泡，保留原有按钮及快慢四档。 */
  #stage #st-reader:has(#reader-effects:not([hidden]) #reader-animation[aria-pressed=true]) {
    width:clamp(244px,21.5vw,318px); padding:11px; gap:8px;
    --size:46px; --icon:21px; --gap:8px; --action-font:19px; --rate-font:16px;
  }
  #stage:has(#cv-cap.on) #landscape-bar { visibility:hidden; }
  #landscape-bar:not([hidden]) {
    position:absolute; z-index:3; bottom:calc(18px + env(safe-area-inset-bottom)); left:50%; translate:-50% 0;
    display:flex; align-items:center; gap:8px; padding:2px 8px; width:min(448px,92%);
    box-sizing:border-box; border:1px solid #fffaf1; border-radius:32px;
    background:#fffef7ed; color:#314f46; box-shadow:0 2px 14px #463c2626;
    font:550 16px system-ui,sans-serif; white-space:nowrap;
  }
  #landscape-bar label { display:flex; align-items:center; gap:11px; flex:1; min-width:0; }
  /* 中间视点仍是同一条连续的尺，不加需要点准的按钮。 */
  #landscape-bar label:has(#landscape-middle:not(:empty)) { position:relative; }
  #landscape-middle:not(:empty) {
    position:absolute; left:50%; top:0; transform:translateX(-50%); font-size:12px;
    line-height:14px; color:#406858; pointer-events:none;
  }
  #landscape-middle:not(:empty) + input { margin-top:12px; height:32px; }
  #landscape-bar button {
    display:grid; place-items:center; background:transparent; border:none; border-radius:24px;
    font:inherit; color:inherit; height:44px; min-width:44px; padding:0; touch-action:manipulation;
  }
  #landscape-bar #landscape-follow { font-size:15px; padding:0 12px; }
  #landscape-bar #landscape-follow[aria-pressed="true"] { background:#e2ebe2; }
  #landscape-mute[aria-pressed="true"] .quiet, #landscape-mute[aria-pressed="false"] .sound { display:none; }
  #landscape-distance {
    flex:1; width:1px; min-width:0; height:44px; cursor:pointer; margin:0;
    touch-action:none; accent-color:#416b5d; appearance:none; -webkit-appearance:none;
    background:linear-gradient(to right,#88a396,#436c60) center / 100% 3px no-repeat;
  }
  #landscape-distance::-webkit-slider-thumb {
    -webkit-appearance:none; width:24px; height:24px; border:3px solid #fffef7; border-radius:50%;
    background:#355f54; box-shadow:0 1px 5px #17322552;
  }
  #landscape-distance::-moz-range-thumb { width:18px; height:18px; border:3px solid white; border-radius:50%; background:#355f54; }
  /* 分段按钮等分滑杆，点选以后仍能在插图上慢慢回拖。 */
  #landscape-scale { display:contents; }
  #landscape-stops { display:none; }
  #landscape-bar[data-notes] #landscape-scale { display:block; flex:1; min-width:0; }
  #landscape-bar[data-notes] #landscape-stops { display:grid; grid-auto-flow:column; grid-auto-columns:1fr; }
  #landscape-bar[data-notes] #landscape-stops button { height:29px; min-width:0; font-size:13px; }
  #landscape-stops button[aria-pressed="true"] { color:#fff; background:#416b5d; }
  #landscape-bar[data-notes] label span { display:none; }
  #landscape-bar[data-notes] #landscape-distance { height:28px; margin:0; }
  /* 横屏下第四句常贴在窗底，随目录放在上沿，不压住最后一行字。 */
  @media (orientation:landscape) and (min-width:870px) {
    #landscape-bar:not([hidden]) {
      bottom:auto; top:calc(8px + env(safe-area-inset-top)); right:calc(16px + env(safe-area-inset-right));
      left:auto; translate:none; width:min(448px,45vw);
    }
    #landscape-bar[data-framed] { max-width:37vw; }
  }
  @media (orientation:portrait) and (min-height:920px) {
    #stage #st-reader:has(#reader-effects:not([hidden]) #reader-animation[aria-pressed=true]) {
      --shift:19dvh; width:295px;
    }
    #landscape-bar:not([hidden]) { bottom:calc(10dvh + env(safe-area-inset-bottom)); }
  }
  /* 主画面贴近页底时，竖屏将滑杆与目录并排放在页眉。 */
  @media (orientation:portrait) and (min-width:730px) {
    #stage { --landscape-width:clamp(320px,100vw - 420px,448px); }
    #landscape-bar[data-coast]:not([hidden]) {
      bottom:auto; top:calc(8px + env(safe-area-inset-top)); right:12px;
      left:auto; translate:none; width:var(--landscape-width); gap:3px; padding-inline:4px;
    }
    /* 目录在滑杆上层。给两个控件分别留位，长课名沿用原来的省略规则。 */
    @media (max-width:944px) {
      #stage.bp.bk:has(#landscape-bar[data-coast]:not([hidden])) .top { right:calc(var(--landscape-width) + 4px); gap:6px; }
      #stage.bp.bk:has(#landscape-bar[data-coast]:not([hidden])) .top .ttl { font-size:16px; }
      #stage.bp.bk:has(#landscape-bar[data-coast]:not([hidden])) #st-toc { padding-inline:8px; }
      #stage.bp.bk:has(#landscape-bar[data-coast]:not([hidden])) #st-toc svg { display:none; }
    }
    /* 目录旁给滑杆留够行程，避免从终点回拉到太阳时手指还没移出点按范围。 */
    @media (max-width:800px) {
      #landscape-bar[data-coast]:not([hidden]) { font-size:15px; }
      #landscape-bar[data-coast] #landscape-middle:empty { display:none; }
      #landscape-bar[data-coast] label { gap:6px; }
      #landscape-bar[data-coast] #landscape-follow { padding-inline:5px; }
    }
  }
  @media (max-width:600px), (max-height:430px) {
    #reader-effects button { font-size:16px; gap:5px; }
    #reader-effects { gap:6px; }
    #stage #st-reader:has(#reader-effects:not([hidden])) { gap:8px; padding:12px; }
    #landscape-bar:not([hidden]) { font-size:14px; gap:4px; padding-inline:4px; }
    #landscape-bar label { gap:6px; }
    #landscape-bar #landscape-follow { font-size:14px; padding:0 8px; }
  }
`;

export const LANDSCAPE_HTML = `
  <div id="landscape-bar" role="group" aria-label="课本动画" hidden>
    <button type="button" id="landscape-mute" aria-label="关闭水声" aria-pressed="true">
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M3 9h4l5-4v14l-5-4H3Z"/><path class="sound" d="M16 9q3 3 0 6m3-9q6 6 0 12"/>
        <path class="quiet" d="m16 10 5 5m0-5-5 5"/>
      </svg>
    </button>
    <div id="landscape-scale">
      <div id="landscape-stops" role="group" aria-label="选择观察段落"></div>
      <label><span id="landscape-left"></span><span id="landscape-middle"></span><input id="landscape-distance" type="range" min="0" max="1000" value="0"><span id="landscape-right"></span></label>
    </div>
    <button type="button" id="landscape-follow" aria-pressed="true">随朗读</button>
  </div>`;

export const LANDSCAPE_JS = String.raw`
  const landscapeBar = $('#landscape-bar'), landscapeRange = $('#landscape-distance');
  const followButton = $('#landscape-follow'), waterButton = $('#landscape-mute');
  const landscapeStops = $('#landscape-stops');
  let landscape = null, landscapeSession = 0, landscapePending = null;

  // 按钮直达有辨识度的一帧。字形、故事和昆虫都沿同一条尺回看，选段不改朗读时间。
  const landscapeChapters = p => {
    const kind = p.design.renderer;
    const stops = kind === 'insectnotes' ? [['蜻蜓',85],['瓢虫',290],['独角仙',724],['蚂蚱',890]] :
      kind === 'sunglyphs' ? Array.from('日月山川水火田禾', (ch,i)=>[ch, i*125+93]) :
      kind === 'plumsoul' ? [['读诗',132],['惜画',327],['思乡',556],['赠画',693],['手绢',960]] : [];
    landscapeBar.toggleAttribute('data-notes', !!stops.length);
    landscapeRange.removeAttribute('aria-valuetext');
    if (!stops.length) return;
    p.buttons = stops.map(([label,at]) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = label;
      b.onclick = () => landscapeMove(at / 1000);
      return b;
    });
    landscapeStops.replaceChildren(...p.buttons);
  };
  const landscapeScale = p => {
    landscapeRange.value = String(Math.round(p.distance * 1000));
    if (!p.buttons) return;
    const i = Math.min(p.buttons.length-1, Math.floor(p.distance * p.buttons.length));
    if (p.chapter === i) return;
    p.chapter = i;
    p.buttons.forEach((button, n) => button.setAttribute('aria-pressed', String(n === i)));
    landscapeRange.setAttribute('aria-valuetext', p.buttons[i].textContent);
  };
  const landscapeMenu = visible => {
    $('#reader-effects').hidden = !visible;
    const on = !!landscape && RD.menu?.filmTitle === landscape.title;
    $('#reader-animation').setAttribute('aria-pressed', String(on));
    $('#reader-water').hidden = !on;
    $('#reader-water').setAttribute('aria-pressed', String(on && landscape.sound));
  };
  const landscapeControls = () => {
    const p = landscape;
    landscapeBar.hidden = !p?.design;
    landscapeMenu(!$('#reader-effects').hidden);
    if (!p) return;
    landscapeBar.setAttribute('aria-busy', String(!p.ready));
    followButton.setAttribute('aria-pressed', String(p.manual === null));
    waterButton.setAttribute('aria-pressed', String(p.sound));
    const label = p.design?.sound.label ?? '水声';
    $('#reader-water').textContent = label;
    waterButton.setAttribute('aria-label', (p.sound ? '关闭' : '打开') + label);
    landscapeScale(p);
  };
  const landscapePost = (p, extra) => postStage({ type:'landscape', page:p.page, session:p.session, ...extra });
  const landscapeQuiet = (p, fade) => {
    if (p.oneShot) {
      p.oneShot.stop();
      p.oneShot = null;
    }
    for (const {source, gain} of p.water.splice(0)) {
      const disconnect = () => { source.disconnect(); gain.disconnect(); };
      if (fade && p.ctx.state === 'running') {
        gain.gain.setTargetAtTime(0, p.ctx.currentTime, .035);
        source.onended = disconnect;
        source.stop(p.ctx.currentTime + .18);
      } else {
        source.stop();
        disconnect();
      }
    }
  };
  const landscapeClose = (fade = false) => {
    landscapePending = null;
    const p = landscape;
    if (!p) return;
    landscape = null;
    p.request.abort();
    cancelAnimationFrame(p.frame);
    clearTimeout(p.timer);
    landscapeQuiet(p, fade);
    landscapePost(p, {off:true});
    landscapeControls();
  };
  // 短音跟着朗读经过相应的动作响一次。暂停时让这一声自然落下，跳读不补播。
  const landscapeOneShot = (p, previous, at, { clip, gain }) => {
    if (RD.mode !== 'playing' || !(previous < at && at <= p.time) || p.time - previous > .35) return;
    // WebKit 调速后恢复时，录音可能在约 230 ms 内两次经过同一个字（2026-12-27）。
    // 用独立的音效时钟挡住这一次回摆，两个不同的动作仍可紧挨着响。
    const now = p.ctx.currentTime;
    if (p.lastShot?.at === at && now - p.lastShot.when < .5) return;
    p.lastShot = { at, when:now };
    p.oneShot?.stop();
    const source = p.oneShot = p.ctx.createBufferSource(), level = p.ctx.createGain();
    source.buffer = p.buffers[0];
    level.gain.value = gain * p.design.sound.gain;
    source.connect(level);
    level.connect(p.ctx.destination);
    source.onended = () => {
      source.disconnect();
      level.disconnect();
      if (p.oneShot === source) p.oneShot = null;
    };
    source.start(0, clip[0], clip[1] - clip[0]);
  };
  // 老师讲话、孩子开麦和查字发音期间让出声音，不改变孩子选的水声开关。
  const landscapeMix = p => {
    const previous = p.lastCue ?? p.time;
    // 调速或定位后的短暂时钟回摆不能重复击中同一声。真正回读仍从新位置算。
    p.lastCue = previous - p.time > .12 ? p.time : Math.max(previous, p.time);
    const quiet = LV.model.open || LV.model.hearing || S.pending || zrOn() ||
      (LV.model.status !== 'quiet' && LV.model.status !== 'reading');
    if (!p.ready || !p.sound || !p.buffers || quiet) {
      if (p.water.length) landscapeQuiet(p, !quiet);
      return;
    }
    const sound = p.design.sound;
    if (!p.water.length) startLushanWater(p.ctx, p.water, ...p.buffers, sound);
    // 课本原声比样片的人声轻。全程给朗读留出余量，停读时水声也不突然变大。
    let cue = p.time;
    if (p.design.renderer === 'courtyard') {
      if (RD.k === p.title) for (const at of p.design.art.calls) landscapeOneShot(p, previous, at, sound.crow);
      // 手动看四季时始终能听到所选季节，原朗读和鸡叫仍在各自的时刻。
      if (p.manual !== null) cue = p.design.art.rain[1];
    }
    // 手动观察渔船时，能看到涟漪，但不随来回拖动重复溅水。
    if (p.design.renderer === 'kingfisher' && p.manual === null && RD.k >= p.title && RD.k < p.limit)
      landscapeOneShot(p, previous, p.design.art.splash, sound.splash);
    // 燕鸣、剪线、雷声等都跟读。只在真正读过这一句话时响，不随滑杆和回到随读补播。
    if (sound.accents && p.manual === null && RD.k >= p.title && RD.k < p.limit)
      for (const accent of sound.accents) landscapeOneShot(p, previous, accent.at, accent);
    // 《场景歌》开读前横滑一次能走过四节。让港湾和溪流随预览换景，不能改动朗读位置。
    if (p.design.renderer === 'counters' && p.manual !== null && p.time < 1) {
      const { art, clock } = p.design;
      const starts = [clock.marks[1], art.paddy, art.bridge, art.team, clock.marks.at(-1)];
      const u = p.distance * 4, i = Math.min(3, Math.floor(u));
      cue = starts[i] + (u - i) * (starts[i+1] - starts[i]);
    }
    if (p.design.renderer === 'festival' && p.manual !== null && p.time < 1) {
      // 预览跨过江面和银碗，最后停在相互泼水的一段。
      cue = 1 + p.distance * (p.design.art.splash + 7);
    }
    // 在岸边比较三个视点时，用过河处的水声。回到随读，回家问妈妈时河声仍会退远。
    if (p.design.renderer === 'ford' && p.manual !== null) cue = p.design.art.crossing[0];
    // 横滑时只听正在看的声源。读到风或动物也可以单独比较四种水声。
    if (p.manual !== null) {
      if (p.design.renderer === 'concert') cue = (p.design.art.water[0] + p.design.art.water[1]) / 2;
      if (p.design.renderer === 'geese') cue = p.design.art.quiet[0] - .5;
      if (p.design.renderer === 'reef' || p.design.renderer === 'avenue' ||
          p.design.renderer === 'deepsea' || p.design.renderer === 'lotuspond' ||
          p.design.renderer === 'swallows' || p.design.renderer === 'gust' || p.design.renderer === 'millpond' ||
          p.design.renderer === 'soap' || p.design.renderer === 'creeper' ||
          p.design.renderer === 'burrow' || p.design.renderer === 'sparrow') cue = 0;
    }
    mixLushanWater(p.ctx, p.water, p.distance, sound.gain, cue);
  };
  const landscapeWater = () => {
    const p = landscape;
    if (!p) return;
    p.sound = !p.sound;
    if (!REEL && !PREVIEW) kidPrefs.set('sound', p.sound);
    if (p.sound) p.ctx?.resume().catch(() => {});
    landscapeMix(p);
    landscapeControls();
  };
  waterButton.onclick = landscapeWater;
  const landscapeMove = value => {
    const p = landscape;
    if (!p || !Number.isFinite(value)) return;
    p.distance = p.manual = Math.min(1, Math.max(0, value));
    landscapeControls();
  };
  landscapeRange.oninput = () => landscapeMove(Number(landscapeRange.value) / 1000);
  followButton.onclick = () => {
    if (!landscape) return;
    landscape.manual = null;
    // 直接回到正在读的段落，别让镜头依次经过中间几页。
    if (landscape.buttons) landscape.distance = landscapeDepth(landscape.time, landscape.design.clock);
    landscapeControls();
  };
  const landscapeMessage = m => {
    const p = landscape;
    if (!p || m.page !== p.page || m.session !== p.session) return;
    if (m.type === 'landscapeSlide') { landscapeMove(m.distance); return; }
    if (m.type === 'landscapeOff' || !m.ok) { landscapeClose(); return; }
    clearTimeout(p.timer);
    p.ready = true;
    landscapeControls();
  };
  // 暂停后保留画面位置，读完全诗才走完收镜。
  const landscapePosition = p => {
    // 看图识字的下一组缺音时保留当前画面，不能把后面的组当作已经读完。
    if (p.picture && RD.k < 0) return p.time;
    if (RD.k < p.title || RD.k >= p.limit || (p.story || p.picture ? RD.done : readKind(RD.k))) return null;
    if (!RD.times || RD.mode === 'loading' || zrOn()) return p.time;
    const position = RD.mode === 'paused' ? RD.pausedAt : audioEl.currentTime;
    if (RD.mode === 'paused' && !position) return p.time;
    if (p.picture) return pictureLandscapeTime(RD.times[RD.k] ?? [], RD.k, RD.end * 1000, position * 1000, p.design.clock);
    return landscapeTime(RD.times, p.title, RD.end * 1000, position * 1000, p.design.clock, p.story);
  };
  const landscapeFrame = (p, now) => {
    if (landscape !== p) return;
    // 点另一题题名时，旧录音可能还在播。先允许看新图，真正换题后再执行离题收镜。
    if (RD.k !== p.prior || (RD.mode !== 'playing' && RD.mode !== 'loading')) p.prior = null;
    // 合篇可能还露着上一页的页底。开始读下一首就收起前一首的画和声音。
    if (document.hidden || !S.stage || !LS.on || p.page !== LS.l?.at || film || REEL ||
        (RD.mode === 'playing' && RD.k !== p.prior && (RD.k >= p.limit || (p.story && RD.k !== p.title)))) { landscapeClose(); return; }
    p.frame = requestAnimationFrame(t => landscapeFrame(p, t));
    if (now - p.last < 31) return;
    const dt = Math.min(.15, (now - p.last) / 1000);
    p.last = now;
    if (!p.design) return;
    const clock = p.design.clock, next = landscapePosition(p);
    if (next !== null) p.time = next;
    else if (p.time > 0) p.time = Math.min(clock.end, Math.max(p.time,clock.marks.at(-1)) + dt);
    if (p.manual === null) {
      const target = landscapeDepth(p.time, clock);
      p.distance = Math.abs(target - p.distance) < .0005 ? target :
        p.distance + (target - p.distance) * (1 - Math.exp(-dt / (p.design.renderer === 'sunglyphs' ? .035 : .16)));
    }
    landscapeMix(p);
    const manual = p.manual !== null, frame = clock.frame && (manual || p.time >= clock.frame.at);
    if (!p.ready || (p.sentTime === p.time && p.sentDistance === p.distance && p.sentFrame === frame && p.sentManual === manual)) return;
    p.sentManual = manual;
    p.sentFrame = frame;
    p.sentTime = p.time;
    p.sentDistance = p.distance;
    landscapeScale(p);
    landscapePost(p, { time:p.time, distance:p.distance, frame, manual });
  };
  const landscapeLoad = async (p, url) => {
    const reply = await fetch(url, {signal:p.request.signal});
    if (!reply.ok) throw new Error('landscape');
    const data = await reply.json();
    if (p !== landscape) return;
    if (data.version !== 1 || !data.ink?.startsWith('data:image/png;base64,')) throw new Error('ink');
    if (!data.design || !Number.isSafeInteger(data.page) || data.page < 1 || !data.layers ||
        data.layers.renderer !== data.design.renderer || ![1,3].includes(data.layers.v)) throw new Error('layers');
    const design = p.design = data.design;
    const {slider, sound} = design;
    // 没选过环境声时，比较高度、面积或同一段时间内的路程这两课先只听朗读。
    p.sound = kidPrefs.get('sound') ?? (design.renderer !== 'pyramid' && design.renderer !== 'speed');
    landscapeBar.toggleAttribute('data-framed', !!design.clock.frame);
    landscapeChapters(p);
    landscapeBar.toggleAttribute('data-coast', ['haze', 'grass', 'sword', 'gifts', 'pond', 'seeds', 'weather',
      'plum', 'parcel', 'vine', 'river', 'snow', 'ducks', 'fields', 'lake', 'homes', 'grove', 'grapes', 'thaw',
      'rainbow', 'counters', 'nines', 'hillside', 'hometown', 'clap', 'blossoms', 'praise', 'lamplight', 'festival', 'courtyard',
      'storm', 'starfruit', 'ford', 'marsh', 'kite', 'sprouts', 'trail', 'crayons',
      'nest', 'orioles', 'lotus', 'cocoon', 'meadow', 'kingfisher', 'tianmen', 'cricket',
      'dongting', 'avenue', 'palette', 'geese', 'reef', 'birch', 'westlake', 'concert',
      'zhaozhou', 'lotuspond', 'deepsea', 'sunset',
      'cosmos', 'seasons', 'schoolyard', 'willow', 'springswifts', 'peachducks', 'plumfield', 'thatched', 'mulberry',
      'frogpond', 'flowerschool', 'mooncourt',
      'calfmeadow', 'mistmoor', 'palacewillow', 'starloom', 'insectnotes', 'sunglyphs', 'plumsoul',
      'sanqu', 'swallows', 'millpond', 'prawns', 'whisker', 'soap', 'gust', 'wonders',
      'tide', 'xilin', 'creeper', 'yihe',
      'stargaze', 'egrets', 'echo', 'burrow', 'pangu', 'jingwei', 'sparrow', 'rampart',
      'cave', 'skylight', 'sunrise', 'amber',
      'porter', 'butterfly', 'afterrain', 'goose', 'farm', 'springwater', 'emerald', 'frostbirch',
      'earlygrass', 'firstsnow', 'finch', 'pyramid',
      'gondola', 'honeybee', 'racehorse', 'oxbow',
      'icedisc', 'reedmoon', 'mistfleet', 'curtainfall', 'silkites', 'mast', 'polder', 'nile',
      'grassland', 'lakesquall', 'bamboodoll', 'draftmark',
      'lilac', 'nightpath', 'palace', 'planet', 'fieldgate', 'gears', 'melon', 'reflections',
      'gander', 'dayflow', 'springnight', 'distantgrass',
      'newyear', 'porridge', 'shipwreck', 'sunday', 'rockbamboo', 'homeward', 'fishers', 'apricot',
      'pebbles', 'lotusfish', 'sunshadow', 'gooseline',
      'moonboat', 'snowprints', 'rainpair', 'seasonwheel', 'tails', 'couplets', 'groves', 'dayarc',
      'lotusleaf', 'stormsigns', 'duckweed', 'magpies',
      'budtip', 'sandfoam', 'insectyard', 'fireflywalk', 'moonlight', 'monkeytrail', 'papaya', 'gecko',
      'pinebrook', 'egret', 'osmanthus', 'peanut', 'tunnel', 'speed', 'solar', 'sewing'].includes(design.renderer));
    $('#landscape-left').textContent = slider.left;
    $('#landscape-middle').textContent = slider.middle ?? '';
    $('#landscape-right').textContent = slider.right;
    landscapeRange.setAttribute('aria-label',slider.label);
    p.distance = p.manual ?? landscapeDepth(0, design.clock);
    landscapeControls();
    landscapePost(p, { ink:data.ink, design, layers:data.layers, sheet:data.page, time:p.time, distance:p.distance });
    // 水声解码独立于图和原有朗读。即使没有可用的音频环境，也可在书上看画。
    try {
      const decode = src => {
        if (!src.startsWith('data:audio/mpeg;base64,')) throw new Error('water');
        const bytes = Uint8Array.from(atob(src.split(',')[1]), c => c.charCodeAt(0));
        return p.ctx.decodeAudioData(bytes.buffer);
      };
      const buffers = await Promise.all([decode(data.far),decode(data.near)]);
      if (p !== landscape) return;
      const last = sound.second ?? sound;
      const farEnd = sound.accents?.at(-1)?.clip[1] ?? sound.crow?.clip[1] ?? sound.splash?.clip[1] ?? sound.woods?.birds.loop[1] ?? last.far.loop[1];
      const nearEnd = sound.woods?.frogs.loop[1] ?? last.near.loop[1];
      if (buffers[0].duration < farEnd || buffers[1].duration < nearEnd) throw new Error('duration');
      p.buffers = buffers;
    } catch {
      if (p !== landscape) return;
      p.sound = false;
      waterButton.disabled = $('#reader-water').disabled = true;
      landscapeControls();
    }
  };
  const landscapeOpen = (title, url) => {
    landscapeClose();
    const ctx = bookAudioContext();
    ctx?.resume().catch(() => {});
    const story = !!RD.info[title]?.storyTitle;
    const next = story ? title + 1 : RD.nos.indexOf(0, title + 1);
    const p = landscape = {
      page:LS.l.at, session:++landscapeSession, title, ctx, request:new AbortController(),
      story, picture:!!RD.info[title]?.pictureTitle, limit:next < 0 ? RD.nos.length : next,
      prior:story && RD.k !== title ? RD.k : null,
      time:0, last:performance.now(), design:null, distance:0, manual:null, ready:false,
      sound:kidPrefs.get('sound') ?? true, water:[], buffers:null
    };
    waterButton.disabled = $('#reader-water').disabled = false;
    landscapeControls();
    p.timer = setTimeout(() => { if (p === landscape) landscapeClose(); }, 15000);
    p.frame = requestAnimationFrame(t => landscapeFrame(p,t));
    landscapeLoad(p,url).catch(() => { if (p === landscape) landscapeClose(); });
  };
  const landscapeToggle = () => {
    const menu = RD.menu;
    if (REEL || PREVIEW || !menu?.landscape || !readerTapOk() || film) return;
    const enable = landscape?.title !== menu.filmTitle;
    kidPrefs.set('animation', enable);
    if (enable) landscapeOpen(menu.filmTitle, menu.landscape);
    else landscapeClose(true);
  };
  const landscapeReadTitle = () => {
    if (RD.info[0]?.pictureTitle) return 0;
    if (readKind(RD.k)) return RD.info[RD.k]?.storyTitle ? RD.k : -1;
    return RD.nos.lastIndexOf(0, RD.k);
  };
  // 孩子按朗读、接着读或前后段，播放器真正开始时才尝试恢复。按录音所在的篇题查，不能借视窗里另一篇的画。
  const landscapeRead = async () => {
    if (REEL || PREVIEW || RD.one || RD.k < 0 || document.hidden || film || !kidPrefs.get('animation')) return;
    const page = lessonPage(LS.l);
    if (page?.kind !== 'book' || page.layout !== 'prose' || !page.entry) return;
    const title = landscapeReadTitle();
    // 合篇总题没有自己的画。开头读总题时，保留孩子手动打开的第一首。
    if (title === 0 && RD.nos[1] === 0 && !readKind(1)) return;
    if (landscape?.title === title) return;
    landscapeClose();
    if (title < 0) return;
    const q = new URLSearchParams(bookQuery(page));
    q.set('k', title);
    if (RD.generation) q.set('generation', RD.generation);
    const url = '/api/kid/textbook/film?' + q;
    const req = RD.req, pending = landscapePending = {};
    const info = await api('GET', url).catch(() => null);
    if (landscapePending !== pending || RD.req !== req || RD.mode !== 'playing' || !readerTapOk() ||
        document.hidden || LS.l?.at !== page.id || landscapeReadTitle() !== title || !info?.canvas || !kidPrefs.get('animation')) return;
    landscapeOpen(title, url + '&play=landscape');
  };
  // 合篇共用一条录音。倍速或卡顿可能跳过题名，按实际到达的正文找下一幅画。
  const landscapeAdvance = before => {
    if (RD.byButton && before < RD.k && RD.nos.lastIndexOf(0, RD.k) > before) return landscapeRead();
  };
  document.addEventListener('visibilitychange', () => { if (document.hidden) landscapeClose(); });
`;
