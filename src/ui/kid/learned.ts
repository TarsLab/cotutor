/**
 * 内联进 kid-page:「学到这儿」的方砖，和点开以后改线的那一页。规则在 src/schema/learned.ts，接口在 src/app/http/learned.ts。
 * 方砖画一页课本:课名、学到哪道题、红线和印刷页码，字号跟着格子算，所以等格子定下大小再画。
 * 改线的那一页自己一层，不走舞台:不开话题，没有老师、朗读和笔，也不改上次翻到哪。整册从上到下连着，只画看得见的几页。
 * 点一道题，线到它下面；捏住小旗拖，松手落到最近的一道题下面。按「就到这儿」才存，存不上就当没改过，不出字。
 */
export const LEARNED_CSS = String.raw`
  .ln-tile{position:absolute;inset:0;background:linear-gradient(110deg,color-mix(in srgb,var(--sc) 11%,#f6edda),#ebe1c8);color:var(--ctl-ink)}
  .ln-tile i,.ln-tile b,.ln-tile span{position:absolute;box-sizing:border-box}
  .ln-sheet{background:var(--ctl-paper);border:1px solid #d9ccb0;border-radius:5px;box-shadow:3px -3px #e3dccb,5px -5px #fffdf6,1px 2px 6px #604c292e}
  .ln-below{background:#f3eddf}
  .ln-bar{border-radius:3px;background:#e3dccb}
  .ln-head{line-height:1.22}.ln-title{position:static!important;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;font-weight:650;text-wrap:balance}
  .ln-what{position:static!important;display:block;font-size:13px;line-height:1.35;color:#5f5747;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .ln-red{height:3px;background:#d8453b;box-shadow:0 1px 1px #8424232b}.ln-red.none{height:0;background:none;box-shadow:none;border-top:2px dashed #e2938b}
  .ln-page{right:0;display:flex;align-items:center;justify-content:center;background:linear-gradient(#db5042,#c83c31);box-shadow:0 2px #a63227,0 4px 6px #68412b2b;color:#fff;font-weight:700;white-space:nowrap}
  .ln-page.none{box-shadow:none;background:#fbeeea;border:2px solid #d8453b;border-right:0;color:#b9352c}
  .home-learned.low .caption-detail{display:none}
  #ln{position:fixed;inset:0;z-index:30;background:var(--ctl-desk);color:var(--ctl-ink);user-select:none;-webkit-user-select:none}
  #ln[hidden],#ln [hidden]{display:none!important}
  #ln button{font:inherit;color:inherit;border:0;cursor:pointer;-webkit-tap-highlight-color:transparent}
  .ln-scroll{position:absolute;inset:0;overflow:hidden auto;overscroll-behavior:contain;touch-action:pan-y;-webkit-overflow-scrolling:touch}
  .ln-book{position:relative;width:100%;max-width:1180px;margin:0 auto;overflow:hidden;box-shadow:0 0 0 1px #d5cab4,4px 0 #fffefa,6px 0 #d9d2bd,0 2px 16px #56432526}
  .ln-sheetbox{position:absolute;left:0;width:100%;background:#fff;box-shadow:0 1px 6px #00000024}
  .ln-sheetbox canvas{display:block;width:100%;height:100%}
  .ln-veil{position:absolute;left:0;right:0;bottom:0;background:#f1ebdd70;pointer-events:none}
  .ln-old{position:absolute;left:6%;right:0;margin-top:-1px;border-top:3px dashed #eaa59d;pointer-events:none}
  .ln-line{position:absolute;left:6%;right:0;height:4px;margin-top:-2px;border-radius:2px 0 0 2px;background:#d8453b;box-shadow:0 1px 0 #fff9,0 2px 3px #78311e33;pointer-events:none}
  /* 只在点了一道题、松开小旗时滑过去。拖着和转屏时跟手、跟页 */
  .ln-book.slide :is(.ln-line,.ln-veil){transition:top .18s ease-out}
  #ln .ln-flag{position:absolute;right:0;top:-21px;height:46px;padding:0 10px 0 13px;display:flex;align-items:center;gap:8px;border-radius:14px 0 0 14px;
    background:linear-gradient(114deg,#db4e40 10%,#c73a30 76%,#b7362a);box-shadow:inset 0 1px #ffffff63,0 3px #97322d,0 5px 9px #6022113b;color:#fff;font-size:14px;font-weight:650;white-space:nowrap;pointer-events:auto;touch-action:none;cursor:grab}
  .ln-flag svg{filter:drop-shadow(0 1px #9a3128)}
  /* 手指按得准一些，看得见的旗子不变大 */
  .ln-flag:before{content:'';position:absolute;inset:-8px 0 -8px -14px}
  .ln-book.drag .ln-flag{box-shadow:0 0 0 5px #d8453b38,0 6px 12px #60221140;cursor:grabbing}
  .ln-tip{position:absolute;right:150px;bottom:22px;height:40px;padding:0 16px;border-radius:20px;background:var(--ctl-ink);box-shadow:0 3px 6px #173e4b38;color:#fff;font-size:17px;font-weight:650;line-height:40px;white-space:nowrap}
  .ln-top{position:absolute;left:0;right:0;top:0;display:flex;align-items:center;gap:10px;padding:var(--back-top) calc(env(safe-area-inset-right) + 16px) 0 var(--back-left);pointer-events:none}
  .ln-top>*{pointer-events:auto}.ln-top .sp{flex:1;pointer-events:none}
  .ln-why{flex:none;display:flex;align-items:center;height:32px;padding:0 13px;border-radius:16px;background:#fff6de;border:1px solid #e1cda4;box-shadow:0 2px #e2cda8,0 4px 8px #65491314;color:#69502f;font-size:14px;white-space:nowrap;pointer-events:none!important}
  #ln .ln-done{display:flex;align-items:center;gap:7px;flex:none;height:48px;padding:0 22px 0 18px;border-radius:24px;background:linear-gradient(#d54536,#bf322b);color:#fff;font-size:18px;font-weight:700;white-space:nowrap;box-shadow:inset 0 1px #fff5,0 3px #972b24,0 6px 10px #8e272030}
  .ln-done svg{width:20px;height:20px}#ln .ln-done:disabled{opacity:1}
  #ln .ln-top>button:active{transform:scale(.96);filter:brightness(.94)}
  @media (max-width:680px){
    .ln-nav button:not(.ln-toc),.ln-top .sp,.ln-flag span{display:none!important}.ln-top{gap:6px}#ln .ln-done{margin-left:auto}
    #ln .ln-flag{width:46px;height:36px;top:-16px;padding:0;justify-content:center;border-radius:12px 0 0 12px}
    .ln-tip{right:64px;bottom:16px}
    .ln-why{position:absolute;left:var(--back-left);top:calc(var(--back-top) + 54px)}
    #ln .ln-done{height:44px;padding:0 16px 0 13px;font-size:16px}
  }
  @media (prefers-reduced-motion:reduce){.ln-book.slide :is(.ln-line,.ln-veil){transition:none}#ln .ln-top>button:active{transform:none}}
`;

export const LEARNED_JS = String.raw`
  // ---- 方砖 ----
  const lnWords = (() => { try { return new Intl.Segmenter('zh', { granularity: 'word' }); } catch { return null; } })();
  const lnEms = t => Array.from(t).reduce((n, c) => n + (/[0-9A-Za-z]/.test(c) ? .62 : /[ .]/.test(c) ? .3 : 1.02), 0);
  /** 一页课本:课名在上，红线画在学到的那道题下面，右头的小旗写印刷页码，线以下颜色浅。还没有线索是虚线和问号 */
  const lnDraw = (box, w, tall, line) => {
    const low = tall < 100, L = w * .06, top = tall * .09, y = tall * (low ? .59 : .53), pad = w * .05;
    const flagH = Math.max(21, tall * .24), flagW = flagH * (line?.printed > 99 ? 2.1 : 1.8);
    const at = (cls, x, t, k, kh, ...kids) => h1('i', cls, { left: x + 'px', top: t + 'px', width: k + 'px', height: kh + 'px' }, kids);
    const h1 = (tag, cls, css, kids = []) => { const el = h(tag, { class: cls }, ...kids); Object.assign(el.style, css); return el; };
    const bar = (x, t, k) => at('ln-bar', w * x, tall * t, w * k, Math.max(3, tall * .03));
    const parts = [at('ln-sheet', L, top, w - 2 * L, tall)];
    if (line) parts.push(at('ln-below', L + 1, y, w - 2 * L - 2, tall));
    parts.push(bar(.58, .77, .32), bar(.58, .89, .24));
    if (line?.title) {
      const full = w - 2 * L - 2 * pad, em = lnEms(line.title), one = full / em, single = one >= 15;
      const size = single ? Math.min(28, w * .085, one) : 14, tw = single ? full : full - flagW * .3, fits = em * size <= tw;
      const title = h1('span', 'ln-title', { fontSize: size + 'px', wordBreak: em * size > tw * 1.8 ? 'normal' : 'keep-all' });
      // 折行只落在词之间
      for (const s of lnWords ? Array.from(lnWords.segment(line.title), x => x.segment) : [line.title]) title.append(s, h('wbr'));
      parts.push(h1('span', 'ln-head', { left: L + pad + 'px', top: top + (low ? 3 : tall * .05) + 'px', width: tw + 'px' },
        [title, line.what && !low && fits ? h('span', { class: 'ln-what' }, line.what) : null]));
    } else parts.push(bar(.12, .22, .44), bar(.12, .36, .32));
    parts.push(h1('i', 'ln-red' + (line ? '' : ' none'), { left: L + 'px', right: '0', top: y - 1 + 'px' }));
    if (!line || line.printed) parts.push(h1('b', 'ln-page' + (line ? '' : ' none'), { top: y - flagH / 2 + 'px', width: flagW + 'px', height: flagH + 'px',
      borderRadius: flagH * .35 + 'px 0 0 ' + flagH * .35 + 'px', fontSize: Math.max(12, flagH * .5) + 'px' }, [line ? line.printed + ' 页' : '?']));
    box.replaceChildren(...parts);
  };
  const lnTile = (t, { line }) => {
    const art = h('span', { class: 'ln-tile' });
    const el = h('button', { type: 'button', class: 'bt bt-act home-learned', 'data-bid': 'learned', 'data-local-book': true,
      title: ['学到这儿', line?.title, line?.what].filter(Boolean).join(' · '), on: { click: () => lnOpen(t.name) } },
      homeFace(art), homeCaption('学到这儿', null, null, null, line?.why));
    new ResizeObserver(([{ contentRect: r }]) => {
      if (!r.width || !r.height) return;
      el.classList.toggle('low', r.height < 100);
      lnDraw(art, r.width, r.height, line);
    }).observe(el);
    return el;
  };
  const lnEntry = (t, learned) => ({ id: 'extra/learned', tier: '中', shape: '常横', stamp: JSON.stringify([learned, t.color]), make: () => lnTile(t, learned) });

  // ---- 平时看课本:线停在哪，交给舞台画。只在在学的那一册上，录像和预览里没有 ----
  const LB = { key: '', file: null, line: null };
  /** 翻到一课问一次，刚得的勋章下回翻页就算上 */
  const lnBook = p => {
    if (REEL || PREVIEW || !S.tutor || p?.kind !== 'book') { LB.key = ''; return; }
    const key = S.tutor.name + '/' + p.id;
    if (LB.key === key) return;
    LB.key = key;
    api('GET', '/api/kid/learned?line=1&tutor=' + encodeURIComponent(S.tutor.name)).then(j => {
      if (LB.key !== key) return;
      LB.file = j.file; LB.line = j.line; lsShow();
    }, () => {});
  };
  const lnStage = p => LB.key && LB.line && p?.kind === 'book' && p.src === LB.file ? { page: LB.line.page, y: LB.line.y } : null;

  // ---- 改线的那一页 ----
  /** book = 服务端给的一册(每页的 top、h 按页宽 1000)；at = 线现在停在哪 {page,y,zone,label}，old = 打开时的；sheets = 每页的盒子和画布 */
  const LN = { owner: null, visit: 0, book: null, pdf: null, at: null, old: null, k: 1, sheets: new Map(), saving: false, course: -1 };
  const lnGrip = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M5 7h14M5 12h14M5 17h14"></path></svg>';
  const lnTick = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"></path></svg>';
  const lnTip = h('span', { class: 'ln-tip', hidden: true }), lnFlag = h('button', { type: 'button', class: 'ln-flag', 'aria-label': '学到这儿，上下拖着改', html: lnGrip + '<span>学到这儿</span>' });
  const lnVeil = h('div', { class: 'ln-veil' }), lnWas = h('div', { class: 'ln-old' }), lnLine = h('div', { class: 'ln-line' }, lnTip, lnFlag);
  const lnPaper = h('div', { class: 'ln-book' }), lnScroll = h('div', { class: 'ln-scroll' }, lnPaper);
  const lnGo = step => lnShow(LN.book.courses[LN.course + step]?.page);
  const lnPrev = h('button', { type: 'button', 'aria-label': '上一课', html: ICON.prev, on: { click: () => lnGo(-1) } }), lnNext = h('button', { type: 'button', 'aria-label': '下一课', html: ICON.next, on: { click: () => lnGo(1) } });
  const lnName = h('b'), lnToc = h('button', { type: 'button', class: 'ln-toc', on: { click: () => lnShow(LN.book.toc[0].on) } },
    h('i', { class: 'toc-ic', role: 'img', 'aria-label': '目录', html: ICON.toc }), lnName);
  const lnNav = h('span', { class: 'ln-nav' }, lnPrev, lnToc, lnNext), lnWhy = h('span', { class: 'ln-why' });
  const lnDone = h('button', { type: 'button', class: 'ln-done', html: lnTick + '就到这儿', on: { click: () => void lnSave() } });
  const lnClose = () => {
    LN.visit++; LN.pdf?.close();
    for (const s of LN.sheets.values()) s.job?.cancel();
    Object.assign(LN, { owner: null, book: null, pdf: null, at: null, old: null, saving: false, course: -1 });
    LN.sheets.clear(); lnPaper.replaceChildren(); lnEl.hidden = true;
    $('#home').inert = !!S.tutor || REEL;
  };
  const lnBack = backCapsule(lnClose, 'ln-back');
  const lnEl = h('section', { id: 'ln', hidden: true, 'aria-label': '学到这儿' }, lnScroll,
    h('div', { class: 'ln-top' }, lnBack.el, lnNav, lnWhy, h('span', { class: 'sp' }), lnDone));
  document.body.append(lnEl);
  const lnSheet = n => LN.book.pages.find(p => p.n === n);
  /** 一处在长条上多高(页宽 1000)。存的是整页的千分比，显示时页底裁掉了一条 */
  const lnY = at => { const p = lnSheet(at.page); return p ? p.top + Math.min(p.h, at.y / 1000 * p.full) : 0; };
  /** 线能停的几处:题的下面；认不出题的页是页底。没印页码的页不能停 */
  const lnStops = p => {
    if (!p?.printed) return [];
    const spots = LN.book.spots.filter(s => s.page === p.n);
    return spots.length ? spots : [{ page: p.n, y: 1000, top: 0, bottom: 1000, label: '第 ' + p.printed + ' 页' }];
  };
  const lnSame = (a, b) => Boolean(a && b && a.page === b.page && Math.abs(a.y - b.y) < 1);
  const lnRender = (raw) => {
    const { book, at, old, k } = LN, moved = Boolean(at && !lnSame(at, old));
    lnLine.hidden = lnVeil.hidden = !at && raw === undefined;
    const y = raw ?? (at ? lnY(at) : 0);
    lnLine.style.top = lnVeil.style.top = y * k + 'px';
    lnWas.hidden = !old || !moved && raw === undefined;
    if (old) lnWas.style.top = lnY(old) * k + 'px';
    lnDone.hidden = !moved || raw !== undefined;
    lnWhy.hidden = moved || !book.line || raw !== undefined;
    lnWhy.textContent = book.line ? book.line.why + (/[0-9]日的/.test(book.line.why) ? '画的' : '') : '';
  };
  /** 顶栏的课名跟着看到的那一页 */
  const lnTitle = () => {
    const { book, k } = LN, y = (lnScroll.scrollTop + lnScroll.clientHeight * .4) / k;
    const page = book.pages.filter(p => p.top <= y).at(-1) ?? book.pages[0];
    LN.course = book.courses.filter(c => c.page <= page.n).length - 1;
    // 停在目录上时没有课名，也不用再回目录
    lnNav.hidden = LN.course < 0 || book.toc.some(e => e.on === page.n);
    lnName.textContent = book.courses[LN.course]?.title ?? '';
    lnPrev.disabled = LN.course < 1; lnNext.disabled = LN.course >= book.courses.length - 1;
    lnToc.disabled = !book.toc.length;
  };
  /** 看得见的几页和前后各一页才画，走远的收掉画布 */
  const lnPaint = () => {
    if (!LN.book || !LN.pdf) return;
    const { k } = LN, from = lnScroll.scrollTop / k, to = from + lnScroll.clientHeight / k;
    const px = Math.round(lnPaper.clientWidth * Math.min(2, devicePixelRatio || 1));
    const near = LN.book.pages.filter(p => p.top + p.h * 1.6 > from && p.top - p.h * .6 < to);
    for (const [n, s] of LN.sheets) if (s.job && (s.px !== px || !near.some(p => p.n === n))) {
      s.job.cancel(); s.job = null;
      // 换了尺寸先留着旧的，画好再换
      if (!near.some(p => p.n === n)) s.box.replaceChildren();
    }
    for (const p of near) {
      const s = LN.sheets.get(p.n);
      if (s.job) continue;
      const job = s.job = LN.pdf.paint(p.n, px); s.px = px;
      job.done.then(ok => { if (ok && s.job === job) s.box.replaceChildren(job.canvas); });
    }
  };
  const lnLayout = () => {
    if (!LN.book) return;
    const width = lnPaper.clientWidth, center = (lnScroll.scrollTop + lnScroll.clientHeight / 2) / LN.k;
    if (!width) return;
    const turned = LN.width && LN.width !== width;
    LN.k = width / 1000; LN.width = width;
    lnPaper.classList.remove('slide');
    const last = LN.book.pages.at(-1);
    lnPaper.style.height = (last.top + last.h) * LN.k + 'px';
    for (const p of LN.book.pages) Object.assign(LN.sheets.get(p.n).box.style, { top: p.top * LN.k + 'px', height: p.h * LN.k + 'px' });
    if (turned) lnScroll.scrollTop = center * LN.k - lnScroll.clientHeight / 2;
    lnRender(); lnTitle(); lnPaint();
  };
  /** 翻到一页的页顶，让开顶栏 */
  const lnShow = n => { const p = lnSheet(n); if (p) lnScroll.scrollTop = p.top * LN.k - 70; };
  const lnOpen = async name => {
    const t = S.home?.tutors.find(x => x.name === name);
    if (PREVIEW || REEL || S.offline || S.tutor || LN.owner || !t) return;
    const visit = ++LN.visit;
    LN.owner = name; lnBack.set(t);
    lnNav.hidden = lnWhy.hidden = lnDone.hidden = true;
    lnEl.hidden = false; $('#home').inert = true;
    try {
      const [book, mod] = await Promise.all([api('GET', '/api/kid/learned?tutor=' + encodeURIComponent(name)), import('/stage/cover.js?v=' + STAGE_V)]);
      if (visit !== LN.visit) return;
      LN.book = book; LN.k = 1; LN.width = 0;
      LN.old = LN.at = book.line && { page: book.line.page, y: book.line.y };
      LN.sheets = new Map(book.pages.map(p => [p.n, { box: h('div', { class: 'ln-sheetbox', 'data-page': p.n }), job: null, px: 0 }]));
      lnPaper.replaceChildren(...Array.from(LN.sheets.values(), s => s.box), lnVeil, lnWas, lnLine);
      lnLayout();
      if (LN.at) lnScroll.scrollTop = lnY(LN.at) * LN.k - lnScroll.clientHeight * .62; else lnShow(book.open);
      lnTitle();
      const pdf = await mod.bookPainter(book.file, book.cut);
      if (visit !== LN.visit) { pdf.close(); return; }
      LN.pdf = pdf; lnPaint();
    } catch { if (visit === LN.visit) lnClose(); }
  };
  const lnMove = stop => {
    if (LN.saving) return;
    LN.at = lnSame(stop, LN.old) ? LN.old : stop;
    lnPaper.classList.add('slide');
    lnRender();
    // 一道题很高，线落到屏幕外面时跟过去
    const y = lnY(LN.at) * LN.k - lnScroll.scrollTop;
    if (y > lnScroll.clientHeight - 40 || y < 80) lnScroll.scrollBy({ top: y - lnScroll.clientHeight * .7, behavior: 'smooth' });
  };
  lnPaper.addEventListener('click', e => {
    if (!LN.book || LN.saving || e.target.closest('.ln-flag')) return;
    const r = lnPaper.getBoundingClientRect(), x = (e.clientX - r.left) / LN.k, y = (e.clientY - r.top) / LN.k;
    const p = LN.book.pages.filter(p => p.top <= y).at(-1);
    if (!p) return;
    const entry = LN.book.toc.find(({ on, box }) => on === p.n && x >= box[0] - 20 && x <= box[2] + 20 && y - p.top >= box[1] - 4 && y - p.top <= box[3] + 4);
    if (entry) { lnShow(entry.page); return; }
    // 点在题和题中间，算挨得最近的那道
    const v = (y - p.top) / p.full * 1000, gap = s => Math.max(s.top - v, v - s.bottom, 0);
    const stop = lnStops(p).sort((a, b) => gap(a) - gap(b))[0];
    if (stop) lnMove(stop);
  });
  // 拖小旗:线跟着手指走，松手落到最近的一处。拖到屏幕边上不翻页
  let lnDrag = null;
  const lnNear = y => {
    const from = lnScroll.scrollTop / LN.k, to = from + lnScroll.clientHeight / LN.k;
    const all = LN.book.pages.filter(p => p.top < to && p.top + p.h > from).flatMap(lnStops);
    return all.sort((a, b) => Math.abs(lnY(a) - y) - Math.abs(lnY(b) - y))[0];
  };
  lnFlag.addEventListener('pointerdown', e => {
    if (!LN.book || LN.saving || lnDrag) return;
    e.preventDefault();
    lnFlag.setPointerCapture(e.pointerId);
    lnDrag = { id: e.pointerId, from: e.clientY, line: lnY(LN.at) * LN.k, stop: null };
  });
  lnFlag.addEventListener('pointermove', e => {
    if (lnDrag?.id !== e.pointerId || (!lnDrag.stop && Math.abs(e.clientY - lnDrag.from) < 4)) return;
    const top = lnScroll.scrollTop, y = Math.max(top + 76, Math.min(top + lnScroll.clientHeight - 24, lnDrag.line + e.clientY - lnDrag.from)) / LN.k;
    const stop = lnNear(y);
    if (!stop) return;
    lnDrag.stop = stop; lnPaper.classList.remove('slide'); lnPaper.classList.add('drag');
    lnTip.hidden = false; lnTip.textContent = stop.label;
    lnRender(y);
  });
  const lnDrop = e => {
    if (lnDrag?.id !== e.pointerId) return;
    const stop = e.type === 'pointerup' && lnDrag.stop;
    lnDrag = null; lnPaper.classList.remove('drag'); lnTip.hidden = true;
    if (!LN.book) return;
    if (stop) lnMove(stop); else lnRender();
  };
  lnFlag.addEventListener('pointerup', lnDrop); lnFlag.addEventListener('pointercancel', lnDrop);
  lnFlag.addEventListener('keydown', e => {
    const step = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
    if (!step || !LN.book) return;
    e.preventDefault();
    const y = lnY(LN.at), all = LN.book.pages.flatMap(lnStops).filter(s => (lnY(s) - y) * step > 1);
    const stop = step > 0 ? all[0] : all.at(-1);
    if (stop) lnMove(stop);
  });
  lnScroll.addEventListener('scroll', () => { if (LN.book) { lnTitle(); lnPaint(); } }, { passive: true });
  new ResizeObserver(lnLayout).observe(lnScroll);
  /** 存这一下，大约一秒后回学科页。方砖等存好了才换字，存不上就还是原来的样子 */
  const lnSave = async () => {
    const { owner, visit, at, book } = LN;
    if (LN.saving || !at) return;
    LN.saving = true; lnDone.disabled = true; lnWas.hidden = true;
    const saved = api('PUT', '/api/kid/learned?tutor=' + encodeURIComponent(owner), { source: book.source, page: at.page, ...(at.zone ? { zone: at.zone } : {}) }).then(() => true, () => false);
    await new Promise(done => setTimeout(done, 900));
    lnDone.disabled = false;
    if (visit === LN.visit) lnClose();
    if (await saved && !S.tutor) loadHome();
  };
`;
