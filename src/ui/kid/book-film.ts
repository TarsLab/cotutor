/**
 * 内联进孩子页。点诗题或老师签只查这首作品有没有成片，按下「画里读」才取视频。
 * 成片已含朗读，借用 liveStep 的 reading 让按住说话能打断它。原课本留在舞台中，窗口和笔迹都不换。
 */
export const FILM_CSS = String.raw`
  #book-film:not([hidden]) {
    position:absolute; inset:0; z-index:6; touch-action:none;
    display:grid; place-items:center; overflow:hidden;
  }
  #book-film video {
    position:absolute; inset:0; width:100%; height:100%; object-fit:contain;
    background:#f6f1e6; opacity:0; transition:opacity .18s; pointer-events:none;
  }
  #book-film video.ready { opacity:1; }
  #book-film button {
    display:flex; align-items:center; justify-content:center; gap:6px;
    padding:0 16px; min-height:46px; border:0; border-radius:24px; cursor:pointer;
    background:#fffef9ed; color:#38413a; box-shadow:0 2px 12px #463c261c;
    font:600 17px system-ui,sans-serif; touch-action:manipulation;
  }
  #book-film button:active { scale:.96; }
  #film-close { position:absolute; top:calc(env(safe-area-inset-top) + 12px); left:calc(env(safe-area-inset-left) + 16px); }
  #book-film footer { position:absolute; bottom:calc(env(safe-area-inset-bottom) + 14px); display:flex; gap:10px; }
  /* 两边留得下整排按钮时，把竖版影片的下沿让给画面。 */
  @media (min-width:1000px) and (min-aspect-ratio:5/4) {
    #book-film footer { right:calc(env(safe-area-inset-right) + 16px); }
  }
  #book-film #film-toggle { background:var(--bk,var(--accent)); color:white; min-width:100px; }
  #stage.cv.bp:has(#book-film:not([hidden])) #cv-hold { z-index:7; }
  #stage:has(#book-film:not([hidden])) :is(.top,#cv-type,#st-act) { visibility:hidden; }
`;

export const FILM_HTML = `
  <div id="book-film" role="group" aria-label="画里读" hidden>
    <button type="button" id="film-close"><span aria-hidden="true">‹</span> 回课本</button>
    <footer>
      <button type="button" id="film-toggle">暂停</button>
      <button type="button" id="film-replay">重看</button>
    </footer>
  </div>`;

export const FILM_JS = String.raw`
  const filmBox = $('#book-film'), filmToggle = $('#film-toggle');
  let film = null;
  // 合篇里可能读停在上一首，又翻到下一首。点老师签按窗内正文找题名，不改「接着读」的断点。
  const filmTitle = () => {
    const spot = readSpot(), top = (LS.readWindow || LS.l?.view)?.[1];
    for (let k = RD.nos.length - 1; k >= 0; k--) {
      if (RD.nos[k] !== 0 || readKind(k)) continue;
      // 窗内只剩插画时，readSpot 会回到第 0 块，仍取窗上沿之前最近的题名。
      if (k <= spot || RD.info[k]?.box?.[1] <= top) return k;
    }
    return -1;
  };
  const filmOffer = async menu => {
    const page = lessonPage(LS.l);
    if (page?.kind !== 'book' || page.layout !== 'prose' || !page.entry) return;
    const k = menu.title ?? filmTitle();
    if (menu.filmTitle === k) return;
    menu.filmTitle = k;
    menu.film = null;
    if (k < 0) return;
    const q = new URLSearchParams(bookQuery(page));
    q.set('k', k);
    if (RD.generation) q.set('generation', RD.generation);
    const url = '/api/kid/textbook/film?' + q;
    const info = await api('GET', url).catch(() => null);
    if (!info?.available || RD.menu !== menu || menu.filmTitle !== k || LS.l?.at !== page.id) return;
    menu.film = url + '&play=1';
    lsShow();
  };
  const filmRemove = () => {
    const v = film;
    film = null;
    filmBox.hidden = true;
    $('#st-frame').inert = false;
    v.onended = v.onerror = v.onloadeddata = v.onplay = v.onpause = null;
    v.pause(); v.removeAttribute('src'); v.load(); v.remove();
  };
  const filmClose = () => {
    if (!film) return;
    filmRemove();
    liveDispatch({ type:'readEnded' });
  };
  const filmPlay = () => {
    const v = film;
    v.play().catch(e => {
      if (v !== film || e.name === 'AbortError') return;
      // Safari 有时仍要孩子再点一次。保留书页上的继续键。
      if (e.name === 'NotAllowedError') filmToggle.textContent = '继续';
      else filmClose();
    });
  };
  const filmOpen = () => {
    const url = RD.menu?.film;
    if (!url || film || !readerTapOk()) return;
    if (LV.model.status === 'reading') liveDispatch({ type:'readStop' });
    readerReset();
    const v = film = h('video', { playsinline:'', 'disablepictureinpicture':'', src:url });
    $('#st-frame').inert = true;
    filmBox.prepend(v);
    filmBox.hidden = false;
    filmToggle.textContent = '暂停';
    v.onloadeddata = () => v.classList.add('ready');
    v.onended = v.onerror = filmClose;
    v.onplay = v.onpause = () => { filmToggle.textContent = v.paused ? '继续' : '暂停'; };
    // 保持在本次点击里调用 play()。暂停和重看都不让出这条音轨，直到退出或被打断。
    liveDispatch({ type:'read', pending:false });
    lsShow();
  };
  $('#film-close').onclick = filmClose;
  filmToggle.onclick = () => { if (film) film.paused ? filmPlay() : film.pause(); };
  $('#film-replay').onclick = () => { if (film) { film.currentTime = 0; filmPlay(); } };
  document.addEventListener('visibilitychange', () => { if (document.hidden) film?.pause(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') filmClose(); });
`;
