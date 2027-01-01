/**
 * 孩子端的拍照,一个相机、一套骨架。
 * 哪里拍照都用同一个相机图标,字只用「拍照」「相册」「重拍」。主按钮老师的颜色(--sc),次按钮浅绿底。
 * 语文听写共用这里的拍照屏；单词本和照片册沿用相机、相册图标。
 * 字符串里没有反斜杠与反引号:插进各页的模板字符串。
 */

const CAMERA_PATHS = '<path d="M4 8h3l2-3h6l2 3h3v11H4z"></path><circle cx="12" cy="13" r="3.5"></circle>';
const ALBUM_PATHS = '<rect x="3" y="5" width="18" height="14" rx="2"></rect><path d="M3 15l5-4 4 3 3-2 6 4"></path>';

const svg = (paths: string, size: number, sw = 2): string =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;

/** 相机图标;size 是 px,不写多大由所在处的样式定 */
export const cameraSvg = (size = 22, sw = 2): string => svg(CAMERA_PATHS, size, sw);
/** 相册图标 */
export const albumSvg = (size = 22, sw = 2): string => svg(ALBUM_PATHS, size, sw);
/** 播放:「接着写」「接着上」,听写页的「开始」同一个(src/ui/dictation/ui.ts) */
export const playSvg = (size = 22, sw = 1.8): string => svg('<path d="M8 5.5v13l10.5-6.5z"></path>', size, sw);

/** 语文听写的拍照入口。今天还没写完的那次可以在上方接着写。 */
export const snapHtml = (o: { id: string; cam: string; lib: string }): string => {
  return `<div class="snap" id="${o.id}">
    <div class="resume" id="snap-resume" hidden><div><b>刚才的还没写完</b><small id="snap-resume-sub"></small></div><button class="main" type="button" id="snap-resume-go">${playSvg()}<span>接着写</span></button></div>
    <span class="snap-av" id="snap-av" aria-hidden="true"></span>
    <div class="snap-ttl"><span class="pg" aria-hidden="true"><i>字</i><span class="cam">${cameraSvg(17, 2.4)}</span></span><h1>拍照听写</h1></div>
    <div class="snap-sub"><b>拍语文书上要写的词</b><span>词语、写字,或者老师发的听写单。拍正一点,字要清楚。</span></div>
    <div class="snap-btns"><label class="shoot" id="snap-cam-btn">${cameraSvg(26)}<span>拍照</span><input type="file" accept="image/*" capture="environment" id="${o.cam}"></label><label class="shoot alt">${albumSvg(26)}<span>相册</span><input type="file" accept="image/*" id="${o.lib}"></label></div>
  </div>`;
};

/** 拍照屏的样式;页面要有 PAPER_CSS、--sc(老师的颜色)、--dim。#snap-cam-btn 加 .alt 让成次要(有「接着写」时) */
export const SNAP_CSS = `
  #v-snap { background:var(--ctl-desk); }
  .snap { position:relative; align-self:center; margin:auto 0; width:min(100%,620px); display:flex; flex-direction:column;
    align-items:center; gap:20px; padding:24px 16px 38px; border-radius:18px; background:var(--ctl-paper);
    color:var(--ctl-ink); box-shadow:var(--ctl-edge); text-align:center; }
  .snap::before { content:""; pointer-events:none; width:85%; height:16px;
    background:radial-gradient(circle at center,#d2c3a5 3px,#f1eadb 4px 5px,transparent 6px) center/35px 16px repeat-x; }
  .snap-av { width:120px; height:120px; flex:none; }
  .snap-av .tfav { width:120px; height:120px; font-size:56px; }
  .snap-ttl { display:flex; align-items:center; gap:20px; }
  .snap-ttl h1 { margin:0; font-size:32px; font-weight:700; }
  .snap-sub { display:flex; flex-direction:column; gap:6px; max-width:560px; }
  .snap-sub b { font-size:20px; font-weight:400; }
  .snap-sub span { font-size:16px; color:var(--dim); }
  .snap-btns { display:flex; gap:14px; flex-wrap:wrap; justify-content:center; margin-top:8px; }
  .shoot { position:relative; overflow:hidden; display:inline-flex; align-items:center; justify-content:center; gap:10px; min-height:64px; padding:0 34px; border-radius:32px; background:var(--sc); color:#fff; border:0; box-shadow:var(--ctl-key); font-size:20px; font-weight:600; cursor:pointer; }
  .shoot.alt { background:var(--ctl-mint); color:var(--ctl-pine); box-shadow:var(--ctl-stack); }
  .shoot svg { flex:none; }
  .shoot input { position:absolute; inset:0; opacity:0; font-size:200px; cursor:pointer; }
  .shoot:active { transform:scale(.96); filter:brightness(.94); }
  .pg { position:relative; flex:none; width:60px; height:60px; box-shadow:0 3px 0 #dfc782,0 6px 9px #60462d26; }
  .pg i { position:absolute; inset:0; display:grid; place-items:center; font-style:normal; font-size:36px; line-height:1; color:#c9b48a; border:1.5px solid #c9a660; background:repeating-linear-gradient(to bottom,#e3cc9a 0 3px,transparent 3px 6px) center/1.5px 100% no-repeat,repeating-linear-gradient(to right,#e3cc9a 0 3px,transparent 3px 6px) center/100% 1.5px no-repeat,#fff; }
  .pg .cam { position:absolute; right:-11px; bottom:-10px; width:32px; height:32px; border-radius:50%; background:var(--sc); color:#fff; display:grid; place-items:center; box-shadow:0 0 0 2px var(--ctl-paper),0 4px 5px #67432a3d; }
  /* 今天没写完的拍照听写:拍照屏最上面一块,点了接着写 */
  .resume { display:flex; align-items:center; gap:24px; padding:12px 12px 12px 26px; background:var(--ctl-cream); border-radius:22px; text-align:left; box-shadow:var(--ctl-stack); }
  .resume b { display:block; font-size:20px; } .resume small { display:block; color:var(--dim); font-size:15px; }
  @media (max-width:520px) {
    .snap { gap:17px; padding-inline:12px; padding-bottom:24px; }
    .snap-ttl h1 { font-size:26px; }
    .snap-btns { width:100%; gap:10px; }
    .shoot { padding:0 10px; min-height:54px; min-width:108px; font-size:18px; }
    .resume { gap:10px; padding:12px; flex-wrap:wrap; justify-content:center; }
    .resume b { font-size:17px; }
  }
  @media (max-height:600px) {
    .snap { gap:12px; padding-bottom:20px; }
    .snap-av, .snap-av .tfav { width:84px; height:84px; font-size:40px; }
  }
  @media (max-height:510px) and (min-width:535px) {
    .snap { display:grid; grid-template-columns:auto 1fr; justify-items:center; padding-inline:20px; }
    .snap::before,.snap .resume { grid-column:1 / -1; }
    .snap-av { grid-row:span 3; }
    .snap-ttl h1 { font-size:24px; }
    .snap-sub b { font-size:18px; }
    .snap-sub span { font-size:14px; }
    .shoot { min-height:48px; padding:0 20px; }
    .snap-btns { margin-top:0; }
  }
`;
