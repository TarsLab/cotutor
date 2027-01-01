/**
 * 第一单元的课内入口、跟学结束和朗读收尾，内联进孩子页。沿用课本的翻课回执与目录，
 * 按当前话题取题；存到一半退出再进时，先等前一局的最后一次操作落盘。
 */
export const UNIT_ENTRY = `
  <button type="button" hidden id="st-unit" aria-controls="unit-game">
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" aria-hidden="true">
      <rect x="3" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/>
      <rect x="14" y="14" width="7" height="7" rx="2"/><path d="M17 2v9m-4.5-4.5h9" stroke-linecap="round"/>
    </svg>试一试
  </button>`;
export const UNIT_ENTRY_CSS = String.raw`
  #st-unit:not([hidden]) {
    flex:none; display:flex; align-items:center; gap:5px; height:44px; padding:0 14px 0 11px;
    color:#754112; background:#fff0cb; border:1px solid #e6ce98; border-radius:24px;
    box-shadow:0 2px 9px #513a1c1c; font:600 16px system-ui,sans-serif; cursor:pointer; touch-action:manipulation;
  }
  #st-unit svg { width:22px; height:22px; }
  #st-unit:active { scale:.97; }
  #stage:is(.book-squares,.book-cell,:has(#book-film:not([hidden]))) #st-unit { display:none; }
  #st-reader #reader-unit { background:#fff0cb; color:#754112; font:600 18px system-ui,sans-serif; height:46px; }
  /* 远近尺有时也在页眉。剩下的宽度放不下两个按钮，或手机太窄时换到第二行，给翻页条留位置。 */
  #stage.bp .top:has(#st-unit:not([hidden])) { container:unit-bar / inline-size; }
  @container unit-bar (max-width:560px) {
    #st-unit:not([hidden]) { padding-inline:10px; font-size:15px; }
    #st-unit svg { display:none; }
    #st-motion:not([hidden]) ~ #st-unit { position:absolute; right:calc(env(safe-area-inset-right) + 12px); top:calc(var(--back-top) + 50px); }
  }
  @container unit-bar (max-width:350px) {
    #st-unit { position:absolute; right:calc(env(safe-area-inset-right) + 12px); top:calc(var(--back-top) + 50px); }
  }
`;

export const UNIT_ENTRY_JS = String.raw`
  const unitButton = $('#st-unit');
  let unitAt = null, unitSending = Promise.resolve();
  const unitClear = () => {
    unitAt = null;
    unitButton.hidden = true;
    unitGameClose();
  };
  const unitPage = p => {
    const rows = !REEL && !PREVIEW && p?.kind === 'book' && p.layout === 'prose' && p.entry &&
      S.thread && S.date && S.tutor?.subject === '语文' && BP.toc?.page.src === p.src && BP.toc.firstUnit;
    const i = rows ? rows.findIndex(row => row.includes(p.entry)) : -1;
    if (unitAt && (i < 0 || unitAt.base !== p.id || unitAt.thread !== S.thread)) unitClear();
    if (i < 0) return;
    if (!unitAt) {
      const next = rows[i + 1] && BP.toc.entries.find(e => e.page.entry === rows[i + 1][0]);
      unitAt = { base:p.id, thread:S.thread, next, action:i === 0 ? 'challenge' : next ? 'next' : 'toc' };
    }
    unitButton.hidden = i !== 0 || !!LS.opening || !!film || LV.model.open || S.pending;
    return unitAt.action;
  };
  const unitUrl = at => '/api/kid/textbook/first-unit?' + new URLSearchParams({
    tutor:S.tutor.name, date:S.date, thread:at.thread, base:at.base,
    ...(RD.at === at.base && RD.generation ? { generation:RD.generation } : {})
  });
  // 打开目录、预取动画、点读一句、翻到这一页都不计。视图真正绘出或朗读播完才报。
  const unitViewed = async base => {
    const at = unitAt;
    if (!at || base !== at.base || document.hidden || at.viewed) return;
    if (LS.opening) await LS.opening;
    if (unitAt !== at || at.viewed || LS.opening) return;
    at.viewed = true;
    api('POST', unitUrl(at), { op:'view' }, {keepalive:true}).catch(() => { at.viewed = false; });
  };
  const unitRequest = (url, body) => {
    const send = () => api('POST', url, body, {keepalive:true, signal:AbortSignal.timeout(8000)}).catch(() => null);
    return unitSending = unitSending.then(send);
  };
  const unitStart = async (at, signal) => {
    if (!at || at !== unitAt || at.loading || LS.opening || S.pending || film || document.hidden || LV.model.open) return;
    at.loading = true;
    const url = unitUrl(at);
    const opened = await unitRequest(url, {op:'open'});
    at.loading = false;
    if (signal?.aborted || !opened || at !== unitAt || document.hidden || film || S.pending || guidingSquares() || LV.model.open) return;
    if (LV.model.status === 'reading') liveDispatch({ type:'readStop' });
    landscapeClose();
    readerClose();
    pickHide();
    const {game, deal, saved} = opened;
    unitGameOpen(game, {
      saved, save:picks => unitRequest(url, {op:'save',deal,picks:[...picks]}),
      check:picks => unitRequest(url, {op:'check',deal,picks:[...picks]}),
      close:() => lsShow(), replay:signal => unitStart(at, signal),
      nextTitle:at.next?.title, next:at.next && (() => { if (unitAt === at) bpGo(at.next); })
    });
  };
  const unitNext = page => {
    const at = unitAt;
    if (!at || at.base !== page || page !== LS.l?.at || !LS.on || REEL || PREVIEW) return;
    if (at.action === 'challenge') void unitStart(at);
    else if (at.next) bpGo(at.next);
    else $('#st-toc').click();
  };
  unitButton.onclick = () => unitNext(LS.l?.at);
`;
