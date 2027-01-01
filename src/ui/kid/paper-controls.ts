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
  /* 翻页条:左箭头、课名、右箭头合成一条，课名那一段就是回目录的按钮。
     平板上定宽，再长的课名也不撑开，箭头才不挪。原地连着按不会按到课名和右边的按钮。挤的时候整条收窄。 */
  #st-nav { display:none; }
  #stage.bp.bk #st-nav.on, .ln-nav {
    display:grid; grid-template:44px / auto minmax(0,1fr) auto; flex:0 1 auto; min-width:0; height:44px; overflow:hidden;
    border-radius:22px; color:var(--ctl-ink); background:var(--ctl-paper); box-shadow:var(--ctl-stack); font-size:18px; font-weight:600;
  }
  #stage.bp.bk #st-nav.turns, .ln-nav { flex-basis:288px; }
  #st-nav button, #ln .ln-nav button {
    display:grid; place-items:center; grid-row:1; width:44px; height:100%; padding:0; background:none; color:var(--ctl-pine); touch-action:manipulation;
  }
  #st-nav #st-toc, #ln .ln-nav .ln-toc {
    display:flex; grid-column:2; justify-content:center; gap:6px; width:100%; min-width:0; padding:0 18px 0 14px; color:inherit;
  }
  #st-nav.turns #st-toc, #ln .ln-nav .ln-toc { padding:0 6px; box-shadow:inset 1px 0 #dbe9e1,inset -1px 0 #dbe9e1; }
  #stage #st-nav [hidden] { display:none; }
  #st-nav button:enabled:active, #ln .ln-nav button:enabled:active { background:var(--ctl-mint); }
  /* 到头的箭头变淡，留着位置。课名没有目录可回时只收起小图标。 */
  :is(#st-nav,.ln-nav) button:disabled { cursor:default; opacity:1; }
  :is(#st-nav,.ln-nav) button:disabled > svg { opacity:.28; }
  :is(#st-toc,.ln-toc):disabled .toc-ic { display:none; }
  #st-nav button svg, .ln-nav svg { width:22px; height:22px; }
  .toc-ic { display:flex; flex:none; color:var(--ctl-pine); }
  :is(#st-nav,.ln-nav) .toc-ic svg { width:19px; height:19px; }
  #st-ttl, .ln-nav b { display:block; min-width:0; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; font-weight:600; }
  /* 练习册没有目录。纸签不接收触摸，纸下仍能写、点和翻页。 */
  #stage.bp.bk.workbook #st-nav.on:has(#st-ttl:empty) { display:none; }
  #stage.bp.bk.workbook #st-nav.on { pointer-events:none; max-width:min(48vw,420px); height:40px; grid-template-rows:40px; border-radius:7px 16px 16px 7px; }
  #stage.workbook #st-nav #st-toc { padding:0; }
  #stage.bp.bk.workbook #st-nav.on #st-ttl:not(:empty) {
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
      height:44px; grid-template-rows:44px; min-width:70px; max-width:none; border-radius:0 0 9px 9px;
      background:var(--ctl-cream); justify-content:center;
    }
    #stage.bp.bk.workbook #st-nav.on #st-ttl:not(:empty) { padding:18px 0 0; }
    #st-ttl .wb-page { padding:0 7px; box-shadow:none; }
  }
  /* 手机上翻页条占满返回键右边。右边还有按钮时收起小图标，位置留给课名。 */
  @media (max-width:560px) {
    #stage.bp.bk .top { gap:6px; }
    #stage.bp.bk #st-nav.on, .ln-nav { font-size:16px; }
    #stage.bp.bk #st-nav.turns, .ln-nav { flex:1 1 0; }
    #stage .top:has(:is(#st-motion,#st-unit):not([hidden])) .toc-ic, .ln-top:has(.ln-done:not([hidden])) .toc-ic { display:none; }
  }
`;
