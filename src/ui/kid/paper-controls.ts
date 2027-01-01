/**
 * 孩子端内联的纸面控件。原书与「学到这儿」共用翻页条，课件夹沿用相同的纸边和按键。
 * 手势和目录热区都按原页坐标算，叠纸只用阴影和背景，不能在 PDF 上再罩一层。
 */
export const PAPER_CONTROLS_CSS = String.raw`
  :root {
    --ctl-paper:#fffefa; --ctl-mint:#e7f5ee; --ctl-ink:#173e4b; --ctl-pine:#126960;
    --ctl-stack:0 0 0 1px #c9ded2,0 3px 0 #bad3c6,0 6px 12px #21463821;
    --ctl-key:inset 0 1px 0 #ffffff52,inset 0 -1px 0 #082c311f,0 3px 0 #153e46,0 6px 10px #18443b24;
    --ctl-desk:radial-gradient(#89795417 1px,transparent 1px) 0 0/16px 16px,linear-gradient(125deg,#f9f3e6,#f3eddf 65%,#ece1cd);
  }
  :is(#stage:not(.lcp) #st-x,#ln-back,#cw-back).tinted {
    box-shadow:var(--ctl-key); background-image:linear-gradient(120deg,#ffffff1f,transparent 65%);
  }
  /* 目录本身没有翻页条。纸签不接触摸，下面印着的课名仍可点。 */
  #stage.bp.book-toc .top::before {
    content:'课本目录'; pointer-events:none; position:absolute; z-index:-1;
    top:calc(var(--back-top) + 26px); left:calc(var(--back-left) + 5px);
    width:70px; padding-top:23px; line-height:32px; text-align:center;
    font-size:15px; font-weight:650; color:var(--ctl-ink); border-radius:0 0 9px 9px;
    background:var(--ctl-paper); border-bottom:4px solid var(--ctl-pine);
    box-shadow:var(--ctl-stack);
  }
  #st-nav { display:contents; }
  #st-prev, #st-next, #st-toc { display:none; }
  #stage.bp.bk #st-nav.on, .ln-nav, #stage.bp.bk #st-toc:not([hidden]), #ln .ln-toc {
    display:flex; align-items:center; height:40px; border-radius:20px; color:var(--ctl-ink);
    background:var(--ctl-paper); box-shadow:var(--ctl-stack); font-size:16px; font-weight:600;
  }
  #stage.bp.bk #st-nav.on, .ln-nav { min-width:0; flex:0 1 auto; }
  #stage.bp.bk #st-nav.on .ttl:not(:empty), .ln-nav b {
    min-width:0; padding:0 2px; background:none; box-shadow:none; border-radius:0;
    white-space:nowrap; overflow:hidden; text-overflow:ellipsis; font-weight:600;
  }
  #stage.bp.bk #st-nav.on #st-prev[hidden] + .ttl { padding-left:16px; }
  #stage.bp.bk #st-nav.on .ttl:has(+ #st-next[hidden]) { padding-right:16px; }
  #stage.bp.bk #st-nav.on button:not([hidden]), #ln .ln-nav button {
    display:grid; place-items:center; flex:none; width:46px; height:40px; padding:0;
    border:0; border-radius:20px; background:none; color:var(--ctl-pine);
  }
  #ln .ln-nav button { width:42px; }
  .ln-nav button:disabled { opacity:.28; }
  #stage.bp.bk #st-nav.on button:active, #ln .ln-nav button:active { background:var(--ctl-mint); }
  #st-nav button svg, .ln-nav svg { width:22px; height:22px; }
  #stage.bp.bk #st-toc:not([hidden]), #ln .ln-toc {
    flex:none; gap:6px; padding:0 16px 0 12px; color:var(--ctl-pine);
    background:linear-gradient(#f4fcf8,var(--ctl-mint));
  }
  #st-toc svg, .ln-toc svg { width:20px; height:20px; }
  #stage.bp.bk #st-toc:active { box-shadow:inset 0 1px 4px #1e493940,0 0 0 1px #bdd7ca; }
  /* 手机两支箭头都在时，给中间的课名留出至少三个字。 */
  @media (max-width:400px) {
    #stage.bp.bk:not(.cw-reading) .top { gap:6px; }
    #stage.bp.bk:not(.cw-reading) #st-toc:not([hidden]) { padding-inline:10px; }
    #stage.bp.bk #st-toc svg { display:none; }
    #stage.bp.bk #st-nav.on button:not([hidden]) { width:40px; }
    #stage.bp.bk #st-nav.on .ttl:not(:empty) { font-size:16px; }
  }
`;
