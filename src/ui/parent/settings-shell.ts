/** 家长端设置和会员内容共用同一组页签、品牌标记和纸面宽度。 */
import { BRAND_CSS, titleLogo } from '../shared/brand.ts';

export const SETTINGS_CSS = `
  :root { --paper:#f6f5f1; --ink:#2b2b2b; --dim:#6b675f; --mute:#8a8781; --line:#efece5; --card:#fff; --accent:#b4531f; }
  * { box-sizing:border-box; }
  html,body { margin:0; background:var(--paper); color:var(--ink); font:16px/1.5 -apple-system,"PingFang SC","Hiragino Sans GB",sans-serif; -webkit-text-size-adjust:100%; }
  button { font:inherit; color:inherit; }
  .wrap { max-width:640px; margin:0 auto; padding:calc(env(safe-area-inset-top) + 20px) 16px calc(env(safe-area-inset-bottom) + 40px); display:flex; flex-direction:column; gap:16px; }
  .top { display:flex; flex-wrap:wrap; align-items:center; gap:12px 20px; }
  .top b { font-size:20px; }
  .top .ttl { display:inline-flex; align-items:center; gap:10px; }
  #ct-mark { display:flex; }
${BRAND_CSS}
  .devl { flex:none; display:inline-flex; align-items:center; gap:4px; height:32px; padding:0 10px; border:1px solid #e2dfd6; border-radius:10px; background:#fff; color:var(--dim); font-size:13px; text-decoration:none; margin-left:auto; }
  .top .seg { order:3; flex:1 0 100%; }
  .seg { display:flex; padding:3px; border-radius:12px; background:#e9e6de; }
  .seg > * { flex:1; height:36px; border-radius:9px; font-size:15px; color:var(--dim); display:flex; align-items:center; justify-content:center; text-decoration:none; }
  .seg > .on { background:#fff; color:var(--ink); font-weight:600; box-shadow:0 1px 2px rgba(0,0,0,.08); }
  @media (min-width:1000px) {
    .wrap { padding-top:calc(env(safe-area-inset-top) + 22px); gap:20px; }
    .top .seg { order:0; flex:0 0 260px; }
  }`;
export const SETTINGS_HEADER = `<div class="top"><span class="ttl"><span id="ct-mark" class="ct-draw ct-hover">${titleLogo(true)}</span><b id="title">家长</b></span><nav class="seg" aria-label="家长端栏目"><a href="/parent/home">首页</a><a href="/parent">记录</a><a href="/parent/books">课本</a><a href="/parent/courseware">课件</a><a href="/parent/notes">笔记</a><a class="on" aria-current="location" href="/parent/settings">设置</a></nav><a class="devl" href="/dev" target="_blank" title="工作台:细调 activity(新窗口)">工作台<svg width="11" height="11" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><path d="M4 2h6v6"/><path d="M10 2 3 9"/></svg></a></div>`;
export const MEMBER_ICON = '<svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="5" height="16" rx="1.2"/><path d="M4 8h3m-3 9h3"/><rect x="9" y="4" width="4" height="16" rx="1"/><path d="m14 6 4-1.1 4 14.2-4 1.1z"/></svg>';
