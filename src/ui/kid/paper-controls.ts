/**
 * 孩子端内联的纸面控件。原书与「学到这儿」共用翻页条，课件夹沿用相同的纸边和按键。
 * 手势和目录热区都按原页坐标算，叠纸只用阴影和背景，不能在 PDF 上再罩一层。
 */
import { PAPER_CSS } from '../shared/paper.ts';

export const PAPER_CONTROLS_CSS = PAPER_CSS + String.raw`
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
  /* 练习册没有目录。纸签不接收触摸，纸下仍能写、点和翻页。 */
  #stage.bp.bk.workbook #st-nav.on:has(#st-ttl:empty) { display:none; }
  #stage.bp.bk.workbook #st-nav.on { pointer-events:none; max-width:min(48vw,420px); border-radius:7px 16px 16px 7px; }
  #stage.bp.bk.workbook #st-nav.on #st-ttl.ttl:not(:empty) {
    display:flex; align-items:center; gap:9px; min-width:0; padding:0 10px 0 0;
  }
  #st-ttl .wb-name { overflow:hidden; text-overflow:ellipsis; }
  #st-ttl .wb-mark {
    flex:none; display:flex; justify-content:center; align-items:center; width:32px; height:40px;
    background:var(--ctl-pine); box-shadow:inset 4px 0 #0f544e,inset 6px 0 #61a398;
    border-radius:6px 3px 3px 6px; color:var(--ctl-paper);
  }
  #st-ttl .wb-mark::after {
    content:''; margin-left:4px; width:15px; height:13px; border-radius:2px;
    background:linear-gradient(#538e82,#538e82) center 4px/10px 1px no-repeat,
      linear-gradient(#538e82,#538e82) center 8px/10px 1px no-repeat,var(--ctl-cream);
    box-shadow:0 1px 2px #15483d;
  }
  #st-ttl .wb-page {
    flex:none; padding:3px 9px; line-height:1.4; border-radius:8px; font-size:14px;
    color:#68440e; background:var(--ctl-cream); box-shadow:0 2px #ebcb86; font-variant-numeric:tabular-nums;
  }
  #stage.bp.workbook #st-go:not(.holding) {
    background:var(--ctl-pine); color:white; border-color:var(--ctl-pine); box-shadow:var(--ctl-key);
  }
  @media (max-width:580px) {
    /* 窄屏的页码从返回钮下方露出来，把题目上沿留给原页。 */
    #st-ttl :is(.wb-name,.wb-mark) { display:none; }
    #stage.bp.bk.workbook #st-nav.on {
      position:absolute; z-index:-1; top:calc(var(--back-top) + 28px); left:calc(var(--back-left) + 5px);
      height:44px; min-width:70px; max-width:none; border-radius:0 0 9px 9px;
      background:var(--ctl-cream); justify-content:center;
    }
    #stage.bp.bk.workbook #st-nav.on #st-ttl.ttl:not(:empty) { padding:18px 0 0; }
    #st-ttl .wb-page { padding:0 7px; box-shadow:none; }
  }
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
