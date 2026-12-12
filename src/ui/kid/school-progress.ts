/**
 * 课本里的书签(学校进度)。顶栏最右「学到这儿」把书签夹在窗正中那一页(舞台 peek 报的页码);在书签那一页再按 = 舞台冒出夹在哪、哪天夹的。
 * 先夹上再存:没存上书签滑回原处、不出字;两台设备撞了(409)重读一次再夹(后按的算),不问孩子。
 * 「放错了」在舞台上(book.tsx),回 bookmark undo。翻页、目录、老师的「翻」都不挪书签。
 */
export const SCHOOL_CSS = `
  #st-mark { display:none; }
  #stage.bp.bk #st-mark:not([hidden]) { display:flex; align-items:center; gap:6px; flex:none; height:40px; padding:0 16px 0 12px; border:0; border-radius:20px; background:#fffffff0; box-shadow:0 2px 10px #00000014; font:inherit; font-size:16px; font-weight:600; color:var(--ink); cursor:pointer; -webkit-tap-highlight-color:transparent; transition:background-color .2s, color .2s; }
  #st-mark svg { width:20px; height:20px; fill:none; stroke:#d8453b; stroke-width:2; stroke-linejoin:round; transition:fill .2s; }
  #stage.bp.bk #st-mark.on:not([hidden]) { background:#fbe4e1; color:#8f2a22; }
  #st-mark.on svg { fill:#d8453b; }
  #stage.bp.bk #st-mark:active { transform:scale(.96); }
  @media (max-width:900px) {
    #stage.bp.bk.rdon #st-mark span { display:none; }
    #stage.bp.bk.rdon #st-mark:not([hidden]) { padding:0 10px; }
  }
  @media (max-width:599px) {
    #st-mark span { display:none; }
    #stage.bp.bk #st-mark:not([hidden]) { padding:0 10px; }
  }
  @media (prefers-reduced-motion: reduce) { #st-mark, #st-mark svg { transition:none; } }
`;
export const SCHOOL_BUTTON = '<button type="button" id="st-mark" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h12v18l-6-4.5L6 21z"/></svg><span>学到这儿</span></button>';
export const SCHOOL_JS = `
  /** v = 这一册这一个话题(换了话题、关了课本就作废,迟到的回信不算);saved = 服务端认的;shown = 先夹上、还没存好的(undefined = 照 saved);n = 孩子夹过几次(舞台照它落下来、出「放错了」) */
  const BM = { v: null, saved: null, shown: undefined, n: 0, seq: 0, ok: 0, chain: Promise.resolve(), center: 0, at: '' };
  const bmToday = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const bmNow = () => BM.shown !== undefined ? BM.shown : BM.saved?.current || null;
  /** 这一页能不能夹(印着页码的才行) */
  const bmPrinted = (n) => BM.v?.pages?.get(n) || 0;
  const bmReset = () => { BM.v = null; BM.saved = null; BM.shown = undefined; BM.center = 0; BM.at = ''; BM.chain = Promise.resolve(); };
  /** 课本的一课里才有书签;录像、预览不夹 */
  const bmHere = (p) => !REEL && !PREVIEW && S.thread && BP.base === 'textbook' && p?.kind === 'book' && p.title !== '目录';
  const bmTake = (v, j) => { v.source = j.source; v.pages = new Map(j.pages.map(x => [x.page, x.printed])); BM.saved = j.state; };
  /** 进了课本(目录也算:目录那一行要挂短书签)就取一次;话题变了重取 */
  const bmLoad = (p) => {
    if (REEL || PREVIEW || !S.thread || !S.date || BP.base !== 'textbook' || p?.kind !== 'book') return;
    const key = S.tutor.name + '/' + S.thread;
    if (BM.v?.key === key) return;
    bmReset();
    const v = BM.v = { key, url: '/api/kid/textbook/progress?' + new URLSearchParams({ tutor: S.tutor.name, date: S.date, thread: S.thread }) };
    api('GET', v.url).then(j => { if (BM.v === v) { bmTake(v, j); lsShow(); } }).catch(() => {});
  };
  /** 顶栏的「学到这儿」:窗正中那一页能夹才出;正夹着这一页是实心浅红 */
  const bmButton = (p) => {
    const b = $('#st-mark'), mark = bmNow();
    const show = Boolean(bmHere(p) && BM.v?.pages && BM.at === LS.l?.at && bmPrinted(BM.center));
    b.hidden = !show;
    const on = show && mark?.page === BM.center;
    b.classList.toggle('on', on);
    b.setAttribute('aria-label', on ? '书签夹在这一页' : '学到这儿：把书签夹在这一页');
  };
  /** 舞台报了窗正中是哪一页 */
  const bmCenter = (n) => { if (BM.center === n && BM.at === LS.l?.at) return; BM.center = n; BM.at = LS.l?.at || ''; bmButton(LS.l && lessonPage(LS.l)); };
  /** 存一次;撞了(409)重读,夹的再存一次,放错了就不撤了(那边已经改过) */
  const bmPut = async (v, edit, seq) => {
    for (let tries = 0; tries < 2; tries++) {
      try {
        const state = await api('PUT', v.url, { source: v.source, revision: BM.saved.revision, ...edit });
        if (BM.v !== v) return;
        BM.saved = state; if (edit.mark) BM.ok = seq;
        break;
      } catch (e) {
        if (BM.v !== v || e.status !== 409 || tries) break;
        try { const j = await api('GET', v.url); if (BM.v !== v) return; bmTake(v, j); } catch { break; }
        if (!edit.mark || !bmPrinted(edit.mark.page)) break;
      }
    }
    if (BM.v === v && BM.seq === seq) { BM.shown = undefined; lsShow(); }
  };
  $('#st-mark').addEventListener('click', () => {
    const v = BM.v, p = LS.l && lessonPage(LS.l), n = BM.center, printed = bmPrinted(n);
    if (!v?.pages || !bmHere(p) || !printed) return;
    if (bmNow()?.page === n) { postStage({ type: 'control', action: 'bookmark' }); return; }
    const seq = ++BM.seq;
    BM.shown = { page: n, printed, on: bmToday() }; BM.n++;
    lsShow();
    BM.chain = BM.chain.then(() => bmPut(v, { mark: { page: n } }, seq));
  });
  /** 舞台上刚夹下的书签旁按了「放错了」:书签回到上一次的地方;那一次没存上就不用撤 */
  const bmUndo = () => {
    const v = BM.v, mark = BM.seq;
    if (!v?.pages) return;
    const seq = ++BM.seq;
    BM.shown = BM.saved?.current?.page === bmNow()?.page && BM.ok === mark ? (BM.saved.previous ?? null) : BM.saved?.current || null;
    lsShow();
    BM.chain = BM.chain.then(() => BM.ok === mark && BM.v === v ? bmPut(v, { undo: true }, seq) : (BM.seq === seq && (BM.shown = undefined, lsShow())));
  };
  /** 给舞台的:这一课上的书签;目录上书签落在的那一行(包着那一页的最小的一项) */
  const bmStage = (p) => {
    const mark = bmNow();
    if (!mark || REEL || PREVIEW || p?.kind !== 'book') return {};
    const printed = mark.printed || bmPrinted(mark.page);
    if (p.title !== '目录') return { bookmark: { page: mark.page, printed, ...(mark.on ? { on: mark.on } : {}), n: BM.n } };
    const row = (BP.toc?.entries || []).filter(e => Math.min(...e.page.pages) <= mark.page && mark.page <= Math.max(...e.page.pages))
      .sort((a, b) => (Math.max(...a.page.pages) - Math.min(...a.page.pages)) - (Math.max(...b.page.pages) - Math.min(...b.page.pages)))[0];
    return row && printed ? { tocMark: { title: row.title, page: mark.page, printed } } : {};
  };
`;
