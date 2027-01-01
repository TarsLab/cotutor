/**
 * 老师签和它的泡泡的样子，孩子端和 /dev/voice 共用(设计稿「老师签 · 漫画对白」,2026-12-01 定)。
 * 签上只有头像:闲着、淡下去以后(.ghost,页面定)头像和外面一圈 C 环一起淡到三成(整张签一样淡,环不比头像抢眼),别的时候整张、不画环;签说的话靠泡泡。
 * 泡泡、尖角和思考云整张投影，接缝处不露阴影。字是站酷快乐体的子集(src/ui/kid/bubble-font.ts),大、离边框远,给孩子看。
 */
import { inlineScript } from '../shared/inline-lib.ts';
import { BUBBLE_FONT } from './bubble-font.ts';

export const VOICE_CSS = `
  @font-face { font-family:'CotutorBubble'; src:url(data:font/woff2;base64,${BUBBLE_FONT}) format('woff2'); font-display:block; }
  .vb { position:relative; display:flex; align-items:center; justify-content:center; box-sizing:border-box; width:88px; height:124px; padding:0; background:transparent; border:0; color:#3e3932; font:inherit; touch-action:none; user-select:none; -webkit-user-select:none; -webkit-touch-callout:none; -webkit-tap-highlight-color:transparent; }
  .vb-av { position:relative; display:grid; place-items:center; width:84px; height:84px; flex:none; }
  .vb-av > .av { width:100%; height:100%; font-size:30px; }
  /* 头像 64 点,C 环在它外面一圈(只在淡着时画) */
  .vb-av > .av .face { left:12%; top:12%; right:auto; bottom:auto; width:76%; height:76%; }
  .vb-av .ring { opacity:0; transition:opacity .25s; }
  .vb-av .face { transition:opacity .25s; }
  .vb.ghost.vb-rest .vb-av .ring, .vb.ghost.vb-rest .vb-av .face { opacity:.3; }
  .vb-dim .vb-av .face { filter:grayscale(.85); }
  .vb .vb-flag { position:absolute; right:0; bottom:1px; background:#fff; color:#435747; border:1px solid #8b998a; border-radius:5px; padding:0 3px; font:700 11px/1.4 sans-serif; }
  .vb [hidden] { display:none; }
  .vb-nod { animation:vb-nod .28s ease-out; }
  /* /dev/voice 独立于孩子端，保留同色的回退值。 */
  .vb-say, .vb-think, .book-bubble {
    --vb-paper:var(--ctl-paper,#fffefa); --vb-ink:var(--ctl-ink,#173e4b);
    color:var(--vb-ink); filter:drop-shadow(0 3px 0 #bbd3c7) drop-shadow(0 5px 6px #173e4b33);
  }
  .vb-say, .vb-think { position:absolute; z-index:3; pointer-events:none; font-family:'CotutorBubble','PingFang SC',sans-serif; font-weight:400; animation:vb-pop .22s ease-out both; transform-origin:0 100%; }
  .vb-say.vb-right, .vb-think.vb-right { transform-origin:100% 100%; }
  .vb-say[hidden], .vb-think[hidden] { display:none; }
  .vb-say { box-sizing:border-box; display:flex; align-items:center; gap:16px; padding:16px 26px 18px; border:3.5px solid var(--vb-ink); border-radius:30px; background:var(--vb-paper); }
  .vb-t { display:flex; flex-direction:column; gap:4px; }
  .vb-t b { font-weight:400; font-size:28px; line-height:1.3; white-space:nowrap; }
  .vb-t small { font-size:20px; line-height:1.3; color:#4b6768; white-space:nowrap; }
  .vb-t small:empty { display:none; }
  .vb-bars { display:flex; align-items:center; gap:4px; height:30px; }
  .vb-bars[hidden] { display:none; }
  .vb-bars i { display:block; width:5px; height:26px; border-radius:3px; background:var(--tc, #c43c74); transform:scaleY(.22); transition:transform .08s linear; }
  .vb-tail { position:absolute; top:100%; left:28px; overflow:visible; }
  .vb-say.vb-right .vb-tail { left:auto; right:28px; transform:scaleX(-1); }
  .vb-think { width:300px; height:120px; }
  .vb-think svg { position:absolute; inset:0; width:100%; height:100%; overflow:visible; }
  .vb-think.vb-right svg { transform:scaleX(-1); }
  .vb-think b { position:absolute; inset:0; display:flex; align-items:center; justify-content:center; font-weight:400; font-size:28px; white-space:nowrap; }
  .vb-dot { animation:vb-dot 1.2s ease-in-out infinite; }
  .vb-shake { animation:vb-shake .35s ease-in-out; }
  @keyframes vb-pop { 0% { opacity:0; scale:.9; translate:0 8px; } 70% { opacity:1; scale:1.03; translate:0 -2px; } 100% { opacity:1; scale:1; translate:0 0; } }
  @keyframes vb-shake { 25% { transform:translateX(-5px); } 75% { transform:translateX(5px); } }
  @keyframes vb-nod { 35% { transform:scale(.86); } }
  @keyframes vb-dot { 0%,100% { opacity:.3; } 50% { opacity:1; } }
  @media (max-width:600px) {
    .vb-say { gap:12px; padding:12px 18px 14px; }
    .vb-t b { font-size:22px; }
    .vb-t small { font-size:16px; }
    .vb-think { width:240px; height:96px; }
    .vb-think b { font-size:22px; }
  }
  /* 三个字的结束提示收进讲解纸的 116 点页边，短横屏还要避开左上角「收起」。 */
  .vb[data-voice=guide-finished] + .vb-say { width:104px; justify-content:center; padding:12px 6px 14px; }
  @media (max-height:380px) {
    .vb[data-voice=guide-finished] + .vb-say { padding-block:4px; }
  }
  @media (prefers-reduced-motion:reduce) {
    .vb-say,.vb-think,.vb-shake,.vb-nod,.vb-dot { animation:none; }
    .vb-av .ring,.vb-av .face { transition:none; }
  }`;

export const VOICE_JS = inlineScript(new URL('./voice-button.ts', import.meta.url));
