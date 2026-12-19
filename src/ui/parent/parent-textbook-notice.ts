/** 家长的课本页和设置页只提示可更新的册数。「稍后提醒」在这台浏览器按分块包指纹生效。 */
export const TEXTBOOK_BADGE_CSS = `
  #textbook-badge:not([hidden]) { display:inline-flex; align-items:center; vertical-align:middle; min-height:44px; padding:4px 10px; border-radius:12px; background:#fbebdc; color:#904116; font-size:13px; font-weight:600; text-decoration:none; }
`;

export const TEXTBOOK_NOTICE_JS = String.raw`
  function remindLater(book, defer) {
    const key = 'cotutor.textbookLater.' + book.sha256;
    try {
      if (defer === true) localStorage.setItem(key, String(Date.now() + 86400000));
      if (defer === false) localStorage.removeItem(key);
      const until = Number(localStorage.getItem(key));
      if (until > Date.now()) return true;
      if (until) localStorage.removeItem(key);
    } catch {}
    return false;
  }
  function textbookBadge(books) {
    const count = books.filter(b => b.state === 'update' && !remindLater(b)).length;
    const badge = $('#textbook-badge');
    badge.hidden = !count;
    badge.textContent = count ? count + ' 册分块可更新' : '';
  }
`;

// 只在进页面或从历史记录恢复时查看本机缓存，不接入书架每五秒一次的轮询。
export const TEXTBOOK_BADGE_JS = String.raw`
  ${TEXTBOOK_NOTICE_JS}
  let badgeGeneration = 0;
  async function refreshTextbookBadge() {
    const generation = ++badgeGeneration;
    const result = await api('POST','/api/parent/member/textbooks/check',{}).catch(()=>null);
    if (generation === badgeGeneration) textbookBadge(result?.books || []);
  }
  function watchTextbookBadge() {
    refreshTextbookBadge();
    addEventListener('pageshow', e => { if (e.persisted) refreshTextbookBadge(); });
  }
`;
