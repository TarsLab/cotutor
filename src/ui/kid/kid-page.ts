/**
 * 孩子端 `/`:首页(老师、册和小课堂)与老师页。零依赖内联脚本,只走 /api/kid/* 与 /api/audio。
 * 首页每位老师一页，点册进相应的 activity，同一天可续的话题回到上次的课页。
 * 家长端「记录」(/parent)是自己的一页(parent-page.ts),这里没有家长的分支。
 * 录像里孩子的屏幕(/reel)是同一个页面:__MODE__ 里 reel = true——孩子端的样子,数据是 /reel 给的一个话题,
 * 屏幕由录像的时钟驱动。REEL 的分支只准出现在:声音(用家长页那个 Audio)、chrome(输入条露着、点不动)、
 * 一节课的舞台(只读)、启动与重载,以及录像那一块;别处看到 REEL 就是写错了。
 * 家长端「首页」里的预览(/preview)也是同一个页面:__MODE__ 里 preview = true——孩子端首页本身,在家长页的 iframe 里;点牌上的按钮不跳走,
 * 经 window.parent.cotutorPreview 告诉家长页点了哪颗,家长页经 window.cotutorPreviewSet 换最前那张或刷新入口。PREVIEW 的分支只准出现在首页那几处与启动。
 * 试用(sandbox,__MODE__ 里 trial = true):家长、开发者在电脑上试,吵的地方打字比说快。老师页上直接敲键盘就开输入条(敲的那个字进框,回车也开),
 * Esc 收起;舞台铺满时(课本页、白纸)右下角露一颗「打字」。打出去的字配成孩子的声音(/api/kid/trial/voice,只有 sandbox 有)当麦克风推给嘴,
 * 走的就是孩子说话那条路(转写、请他说、嘴先答、一直听的 VAD),见「试用:打的字当孩子说的」那段。
 * 电脑上也没有 Apple Pencil:课本、练习册、照片页上,白纸页老师请了写、圈…时,鼠标就是笔(发给舞台的 mousePen,book.tsx)。
 * 铁律:界面上永远没有错误与评判——后端不通、老师出错、识别失败,都只是「什么都不出现」或头像灰;
 * 文字尽量少,语音优先。孩子设备上没有通往家长端的入口。
 *
 * 老师页是一节课:页铺满在舞台上(课本、作业照片、白纸、小课堂;
 * 舞台包 src/ui/stage/ 在 iframe 里画,postMessage 协议见 src/ui/stage/protocol.ts),一节课的状态照 src/board/lesson.ts 的 lessonStep 变(LS);
 * 老师对页做什么是讲稿里的动作,嘴念到哪句落哪句的。今天能说话的话题都走实时(body.live):嘴照念脑的讲稿、声音从 WebSocket 下来,孩子端不念;
 * 谁出声谁停走 ../../runtime/delivery/player.ts 的 liveStep(同样剥类型内联);连不上、断了回到「正在叫老师」再连。
 * 「给老师看」= 舞台先交窗里的图,再发一条 {text:'', action:'submit'};按住说 = 图和这句话一起给老师。
 * 页上点字:汉字弹田字格、英文单词弹四线三格,写一遍(#st-pick)。朗读页的单字查字卡和朗读控制在老师签旁，其余卡贴着那个字，页滚了跟着走。
 * 收卡:×、点页上别处、那个字出了窗、孩子落笔(舞台报 pickAt null)、老师「看」别处或翻页;不按时间收(docs/dev/课本.md)。
 * 老师写的田字格(一节课的 hanzi)也在 #st-pick:跟着这节课的状态开、收(tcSync),贴着舞台报的那一处(hanziAt);孩子 ×、长按了别的字收了报 unhanzi;轻点页上别处、点读、落笔不收(docs/dev/一节课.md)。
 * 作业照片:相机 / 相册先进发照片屏(裁剪、圈画、转 90°,坐标在 src/ui/kid/photo-edit.ts),再一条 {text, photos}。
 * 流式:老师还在写时 pending 条目带 partial 讲稿;整轮跑完那节换成正式的,不重播。
 * __TITLE__ / __SHORT__(主屏幕图标下的名字)由路由替换。调试参数(见文末启动):`?tutor=` 只管这一次打开哪位老师;`?device=` 一直留着。
 */
import { createHash } from 'node:crypto';
import { wordDrawJs } from './word-draw.ts';
import { NEUTRAL_COLOR } from '../shared/tutor-color.ts';
import { faviconLinks } from '../shared/favicon.ts';
import { REEL_DOCK_CSS, REEL_DOCK_HTML, REEL_DOCK_JS } from '../shared/reel-dock.ts';
import { inlineScript } from '../shared/inline-lib.ts';
import { KID_IMAGE_LIMIT } from '../../schema/conversation.ts';
import { BRAND_CSS, BRAND_JS, titleLogo } from '../shared/brand.ts';
import { TIAN, TIAN_GLYPH } from '../../shared/tian.ts';
import { albumSvg, cameraSvg } from './photo-ui.ts';
import { AUDIO_CLIENT_JS } from './audio-client.ts';
import { VOICE_CSS, VOICE_JS } from './voice-ui.ts';
import { KID_NAV_JS } from './kid-nav.ts';
import { pageDomJs } from '../shared/page-dom.ts';
import { EXAMPLE_CSS, EXAMPLE_HTML, EXAMPLE_JS } from './homework-example.ts';
import { CHOICES_JS } from './book-choices.ts';
import { READER_CSS, READER_HTML, READER_JS } from './book-reader.ts';
import { COURSE_CSS, COURSE_JS } from './courseware.ts';
import { MINE_CSS, MINE_HTML, MINE_JS } from './mine.ts';
import { SIDE_ART_CSS, SIDE_ART_JS } from '../shared/side-art.ts';
import { SCHOOL_BUTTON, SCHOOL_CSS, SCHOOL_JS } from './school-progress.ts';
import { KID_LOG_JS } from './kid-log.ts';
import { BACK_CAPSULE_CSS, BACK_CAPSULE_JS, BACK_CONTENT } from './tutor-face.ts';
import { BOARD_MARK_JS } from './board-mark.ts';
import { HOME_TILES_JS } from './home-tiles.ts';

/** 内联进页面的那几份纯文件(仓库里是 .ts,npm 包里是 dist 的 .js;inline-lib 剥类型、去 export,变成能内联的普通脚本) */
const INLINE = {
  panels: new URL('../../shared/panels.ts', import.meta.url),
  'home-panels': new URL('./home-panels.ts', import.meta.url),
  'english-reading': new URL('./english-reading.ts', import.meta.url),
  'table-reading': new URL('./table-reading.ts', import.meta.url),
  'kid-board': new URL('../../board/presentation.ts', import.meta.url),
  'book-grid-legacy': new URL('../../schema/book-grid-legacy.ts', import.meta.url),
  'book-sort-moves': new URL('../../schema/book-sort-moves.ts', import.meta.url),
  'book-ruler-moves': new URL('../../schema/book-ruler-moves.ts', import.meta.url),
  'book-route-moves': new URL('../../schema/book-route-moves.ts', import.meta.url),
  'book-cards-moves': new URL('../../schema/book-cards-moves.ts', import.meta.url),
  'book-petals': new URL('../../schema/book-petals.ts', import.meta.url),
  'book-work-moves': new URL('../../schema/book-work-moves.ts', import.meta.url),
  'book-cut': new URL('../../chalk/kit/book-cut.ts', import.meta.url),
  lesson: new URL('../../board/lesson.ts', import.meta.url),
  'photo-edit': new URL('./photo-edit.ts', import.meta.url),
  reel: new URL('./reel.ts', import.meta.url),
  outbox: new URL('./play-outbox.ts', import.meta.url),
  'live-board': new URL('../../runtime/delivery/player.ts', import.meta.url),
  'voice-view': new URL('./voice-view.ts', import.meta.url),
  phonics: new URL('../../shared/phonics.ts', import.meta.url),
} as const;

function libSource(name: keyof typeof INLINE): string {
  return inlineScript(INLINE[name]);
}

const PAGE = `<!doctype html>
<html lang="zh-CN">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover,user-scalable=no">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="default">
<meta name="apple-mobile-web-app-title" content="__SHORT__">
<meta name="theme-color" content="#e9e4d7">
<link rel="manifest" href="/manifest.webmanifest">
${faviconLinks()}
<link rel="stylesheet" href="/kid/theme.css">
<title>__TITLE__</title>
<style>
  * { box-sizing:border-box; -webkit-tap-highlight-color:transparent; }
  html, body { height:100%; }
  body { margin:0; background:var(--paper); color:var(--ink); font:18px/1.5 -apple-system,"PingFang SC","Helvetica Neue",sans-serif; -webkit-user-select:none; user-select:none; overscroll-behavior:none; }
  button { font:inherit; color:inherit; background:none; border:0; padding:0; cursor:pointer; }
  .ic svg { display:block; }
  /* ---- 首页 ---- */
  h1 { font-size:20px; font-weight:600; margin:0; color:var(--dim); }
  /* 标题前那颗 logo(src/ui/shared/brand.ts titleLogo):不在标题里面(#title 的字会整段换掉);孩子端跟标题同色(家长端各页是彩色的) */
  #ttl { display:flex; align-items:center; gap:10px; }
  #ct-mark { display:flex; color:var(--dim); -webkit-tap-highlight-color:transparent; }
  #ct-mark .ct-go, #ct-mark .ct-gi { transition:transform .45s cubic-bezier(.3,1.6,.5,1); }
  /* 老师头像 = C 形开口环(Cotutor 的 C,开口朝右、朝着老师说出来的话):环是 r=44 的圆(周长 276.46),
     描 80% 留 20%,转 36° 让缺口居中在右;环是学科色(currentColor),里面一个白底圆放图或字。会动的只改 dasharray 与转角 */
  .av { position:relative; display:grid; place-items:center; font-weight:700; flex:0 0 auto; }
  .av .ring { position:absolute; left:0; top:0; width:100%; height:100%; overflow:visible; pointer-events:none; }
  .av .ring circle { fill:none; stroke:currentColor; stroke-width:7; stroke-linecap:round; stroke-dasharray:221.17 55.29; transform-origin:50px 50px; transform:rotate(36deg); transition:transform .45s cubic-bezier(.3,1.6,.5,1); }
  .av .face { position:absolute; left:15%; top:15%; width:70%; height:70%; border-radius:50%; background:var(--card); overflow:hidden; display:grid; place-items:center; font-size:.76em; line-height:1; }
  /* 头像是按住说话的钮:iPad 的 Safari 长按图片会把图「拎起来」拖、弹存图的菜单——图不收触摸(落在钮上)、不许拖、不弹菜单 */
  /* 图铺满白底圆:绝对定位,不靠 grid 里的百分比高(Safari 在 grid 里算不出 height:100%,图按原尺寸铺开,圆里只露出左上角,底是白的就像没有头像) */
  .av img { position:absolute; inset:0; width:100%; height:100%; object-fit:cover; pointer-events:none; -webkit-user-drag:none; -webkit-touch-callout:none; -webkit-user-select:none; user-select:none; }
  /* 画出来:从右上起笔逆时针一笔写出 C,写完头像冒出来(首页打开、回到首页、空白板;--d 是首页几位老师错开的那一下) */
  .av.draw .ring circle { animation:av-draw .9s cubic-bezier(.6,0,.3,1) var(--d, 0s) backwards; }
  .av.draw .face { animation:av-pop .5s ease-out calc(var(--d, 0s) + .35s) backwards; }
  @keyframes av-draw { from { stroke-dasharray:0 276.46; stroke-dashoffset:-221.17; } to { stroke-dasharray:221.17 276.46; stroke-dashoffset:0; } }
  @keyframes av-pop { from { opacity:0; transform:scale(.7); } to { opacity:1; transform:scale(1); } }
  @media (prefers-reduced-motion:reduce) { .av .ring circle, .av .face { animation:none !important; transition:none; } }
  .lbl { font-size:14px; color:var(--dim); }
  #toast { position:fixed; left:50%; bottom:calc(env(safe-area-inset-bottom) + 24px); transform:translateX(-50%); max-width:min(560px,calc(100% - 32px)); padding:12px 18px; border-radius:16px; background:#2b2b2bee; color:#fff; font-size:15px; line-height:1.5; white-space:pre-line; z-index:50; display:none; }
  #toast.on { display:block; }
  #rest { display:none; text-align:center; color:var(--dim); font-size:16px; padding:12px 0; }
  /* 百炼没配:老师们灰着、点不进去,下面一行叫爸爸妈妈;不说为什么 */
  #gate { display:none; text-align:center; color:var(--dim); font-size:18px; padding:16px 0; line-height:1.6; }
  #gate small { display:block; font-size:15px; }
  body.gated #gate { display:block; }
  body.gated #rest { display:none; }
  /* 纸面宽度由桌面边距和纸内留白决定。横翻属于 #pages，每位老师的竖滚属于自己的 .pc。 */
  #home { --sheet:#fdfaf1; --desk:#e9e4d7; --song:"Songti SC","STSong","Noto Serif CJK SC",serif; --paper-width:min(93.8%,1220px); --pad:clamp(24px,3.6vw,44px); position:fixed; inset:0 0 auto; display:flex; flex-direction:column; align-items:center; height:100vh; height:100svh; padding:env(safe-area-inset-top) env(safe-area-inset-right) max(8px,env(safe-area-inset-bottom)) env(safe-area-inset-left); overflow:clip; background:repeating-linear-gradient(5deg,transparent 0 3px,#71623d05 3px 4px),var(--desk); }
  body:has(#home) { background:#e9e4d7; }
  #home-head { width:var(--paper-width); padding:clamp(20px,4vw,48px) clamp(13px,2.1vw,25px) 0; display:flex; align-items:flex-end; justify-content:space-between; gap:16px; }
  #ttl { min-width:0; margin:0 0 17px; gap:9px; color:#6b6253; }
  #ttl h1 { min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; color:inherit; font:500 clamp(17px,1.8vw,21px)/1.2 var(--song); letter-spacing:.05em; }
  #ttl #ct-mark { flex:none; color:#a44f31; }
  #ttl .ct-logo { width:clamp(18px,1.9vw,23px); height:auto; }
  /* 页签先占位，标题让着它，最少留 100px。iPad mini 竖屏的四科页签要 492px，曾限在七成宽，末一科被切掉 */
  #tabs { position:relative; z-index:1; flex:none; display:flex; align-items:flex-end; gap:7px; max-width:calc(100% - 116px); min-width:0; padding-top:3px; overflow-x:auto; scrollbar-width:none; }
  #tabs .tab { flex:none; display:flex; align-items:center; justify-content:center; gap:9px; min-width:96px; height:54px; padding:6px 16px; border:1px solid #514c391c; border-bottom:0; border-radius:11px 11px 0 0; background:color-mix(in srgb,var(--sc) 16%,var(--sheet)); color:color-mix(in srgb,var(--sc) 70%,#25362a); }
  #tabs .tab.front { height:66px; background:var(--sheet); box-shadow:inset 0 3px var(--sc); }
  #tabs .tab:focus-visible { outline-offset:-4px; }
  #tabs .av { width:36px; height:36px; }
  #tabs .av .ring { display:none; }
  #tabs .av .face { inset:0; width:100%; height:100%; }
  #tabs .sub { font-size:18px; font-weight:650; letter-spacing:.08em; white-space:nowrap; }
  #deck { position:relative; isolation:isolate; width:var(--paper-width); flex:1; min-height:0; margin-bottom:7px; }
  #deck[hidden], #home-dots[hidden] { display:none; }
  #deck::before, #deck::after { content:""; position:absolute; inset:3px 3px -4px; z-index:-1; border:1px solid #c7bfae; border-radius:6px; background:#f5f0e3; box-shadow:0 3px 3px #51463315; }
  #deck::after { inset:4px 6px -7px; z-index:-2; background:#eee7d7; }
  #pages { position:absolute; inset:0; display:flex; gap:0; overflow-x:auto; overflow-y:hidden; scroll-snap-type:x mandatory; overscroll-behavior-x:contain; scrollbar-width:none; border-radius:6px; box-shadow:0 0 0 1px #342e241c,0 3px 14px #65503a0e; background:var(--sheet); }
  #tabs::-webkit-scrollbar, #pages::-webkit-scrollbar, #deck .pc::-webkit-scrollbar { display:none; }
  #deck .pc { position:relative; display:block; flex:0 0 100%; min-width:0; height:100%; overflow-x:hidden; overflow-y:auto; overscroll-behavior-y:contain; overflow-anchor:none; scrollbar-width:none; scroll-snap-align:start; scroll-snap-stop:always; padding:var(--pad) var(--pad) 38px; border:0; border-radius:0; box-shadow:none; background:radial-gradient(#a18b6511 .6px,transparent .8px) 0 0/5px 5px,var(--sheet); }
  #home-dots { display:flex; justify-content:center; align-items:center; gap:6px; }
  #home-dots i { width:5px; height:5px; border-radius:6px; background:#b8af9b; }
  #home-dots .on { width:16px; background:var(--sc); }
  .home-empty { margin:0; min-height:200px; display:grid; place-items:center; color:#696559; font:500 clamp(16px,2vw,21px)/1.6 var(--song); }
  .home-empty[hidden] { display:none; }
  #home[data-dev="phone"] { --paper-width:calc(100% - 20px); --pad:13px; }
  #home[data-dev="phone"] #home-head { display:block; padding:16px 3px 0; }
  #home[data-dev="phone"] #ttl { margin:0 5px 10px; gap:7px; }
  #home[data-dev="phone"] #ttl h1 { font-size:17px; }
  #home[data-dev="phone"] #tabs { max-width:100%; gap:4px; }
  #home[data-dev="phone"] #tabs .tab { min-width:76px; height:44px; gap:5px; padding:4px 8px; }
  #home[data-dev="phone"] #tabs .tab.front { height:48px; }
  #home[data-dev="phone"] #tabs .av { width:26px; height:26px; }
  #home[data-dev="phone"] #tabs .sub { font-size:15px; }
  #home[data-dev="phone"] #deck .pc { padding-block:17px 22px; }
  body.offline #deck .pc, body.gated:not(.local-books) #deck .pc, body.offline #tabs, body.gated:not(.local-books) #tabs { pointer-events:none; }
  body.offline #rest { display:block; }
  body.offline .c-tutor, body.gated:not(.local-books) .c { pointer-events:none; }
  body.gated .home-panels > [inert] { filter:grayscale(1); opacity:.45; pointer-events:none; }
  body.offline #tabs .tab, body.gated:not(.local-books) #tabs .tab { filter:grayscale(1); }
  body.offline #tabs .av, body.gated:not(.local-books) #tabs .av { filter:grayscale(1); opacity:.4; }
  body.offline #ct-mark, body.gated #ct-mark { filter:grayscale(1); opacity:.4; }
  body.offline #ct-mark .ct-go, body.offline #ct-mark .ct-gi, body.gated #ct-mark .ct-go, body.gated #ct-mark .ct-gi { transform:rotate(90deg); }
  body.offline .c-tutor .nm, body.offline .c-tutor .bt, body.gated:not(.local-books) .c-tutor .nm, body.gated:not(.local-books) .c-tutor .bt { color:var(--dim); }
  /* ---- 老师页 ---- */
  #tutor { position:fixed; inset:0; background:var(--paper); display:none; z-index:10; }
  #tutor.on { display:flex; }
  #main { flex:1; min-width:0; min-height:0; display:flex; flex-direction:column; }
  .blank { flex:1; grid-column:1 / -1; min-height:50vh; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:10px; text-align:center; padding:40px 20px; color:var(--dim); }
  .blank b { font-size:22px; font-weight:600; color:var(--ink); }
  #pill[hidden] { display:none; }
  #pill .ic[hidden] { display:none; }
  #wrap { position:relative; flex:1; min-height:0; display:flex; flex-direction:column; }
  #rl-caption { position:absolute; inset:0; margin:0; display:grid; place-items:center; padding:12%; text-align:center; font-size:clamp(20px, 3vw, 36px); line-height:1.5; }
  #rl-caption[hidden] { display:none; }
  /* ---- 板铺满整屏。顶栏管回首页和翻页,老师签下面的「给老师看」轻点交板、按住连话一起交。 ---- */
  #stage.cv { position:fixed; inset:0; width:auto; transform:none; border-radius:0; box-shadow:none; z-index:20; }
  #stage.cv .top { min-height:56px; box-sizing:border-box; padding:calc(env(safe-area-inset-top) + 6px) calc(env(safe-area-inset-right) + 12px) 6px calc(env(safe-area-inset-left) + 12px); gap:12px; }
  #stage.cv #st-x { order:-1; }
  #stage.cv .top .ttl { cursor:pointer; font-size:18px; }
  #stage.cv .top .ttl.open { white-space:normal; }
  /* 页上点字:孩子点中的字词,田字格浮在页上面(右手时在右上,左手时在左上) */
  #st-pick { position:absolute; z-index:3; top:calc(env(safe-area-inset-top) + 72px); right:calc(env(safe-area-inset-right) + 16px); padding:54px 14px 12px; background:#fff; border-radius:24px; box-shadow:0 10px 36px rgba(60,50,30,.22), 0 0 0 1px rgba(60,50,30,.06); animation:st-pick-in .22s cubic-bezier(.2,.8,.2,1); }
  #st-pick.book-bubble { padding:14px; }
  #st-pick[hidden] { display:none; }
  body.hand-left #st-pick { right:auto; left:calc(env(safe-area-inset-left) + 16px); }
  /* 贴着字(舞台给了那个字在哪):left / top 由 pickPlace 摆;小尖角指着字,--ax 是它离卡左边多远 */
  #st-pick.anch, body.hand-left #st-pick.anch { right:auto; }
  #st-pick.anch::before { content:''; position:absolute; left:calc(var(--ax, 50%) - 12px); width:24px; height:12px; background:#fff; }
  #st-pick.anch.below::before { top:-11px; clip-path:polygon(50% 0, 100% 100%, 0 100%); }
  #st-pick.anch.above::before { bottom:-11px; clip-path:polygon(0 0, 100% 0, 50% 100%); }
  /* 点字弹的田字格:每字一个格,一笔一笔写,点格子再写一遍 */
  #st-pick .pk-hz { display:flex; flex-wrap:nowrap; gap:10px; justify-content:center; align-items:flex-start; }
  .hz { position:relative; width:200px; height:200px; box-sizing:border-box; border:2px solid ${TIAN.line}; background:#fff; cursor:pointer; -webkit-tap-highlight-color:transparent; }
  .hz svg { display:block; width:100%; height:100%; }
  .hz .mid { stroke:${TIAN.line}; stroke-width:10; stroke-dasharray:36 36; fill:none; }
  .hz .ghost { fill:${TIAN.ghost}; }
  .hz .ghost.done { fill:var(--ink); }
  /* 课本上点的字印着拼音:格子上面一行(字卡的拼音色) */
  #st-pick .pk-col { display:flex; flex-direction:column; align-items:center; }
  #st-pick .pk-py { height:40px; line-height:40px; font:500 31px Arial, Helvetica, sans-serif; color:${TIAN.pinyin}; white-space:nowrap; }
  /* 老师写的田字格(一节课的 hanzi):和点字弹的同一种格,一个词的格子连成一条、词和词之间空 16;每格上面一行拼音,核不准的空着;
     格边 --side 由 tcLayout 算(最大 200,两行时 120),拼音字号 --pyf = 格边 × 0.17;白纸页上不画小尖角(free) */
  #st-pick .tc { display:flex; align-items:center; gap:14px; }
  #st-pick .tc-art { display:block; flex:none; width:min(208px, 26vw); height:var(--side); object-fit:contain; align-self:flex-end; }
  #st-pick .tc-art[hidden] { display:none; }
  #st-pick .tc.stack { flex-direction:column; gap:8px; }
  #st-pick .tc.stack .tc-art { align-self:center; width:min(240px, 56vw); height:min(108px, 15vh); }
  #st-pick .tc-rows { display:flex; flex-direction:column; align-items:center; gap:10px; }
  #st-pick .tc-row { display:flex; gap:16px; justify-content:center; align-items:flex-start; }
  #st-pick .tc-word { display:flex; }
  #st-pick .tc-cell { display:flex; flex-direction:column; align-items:center; }
  #st-pick .tc-cell + .tc-cell { margin-left:-2px; }
  #st-pick .tc-py { height:calc(var(--pyf) * 1.4); line-height:calc(var(--pyf) * 1.4); font:500 var(--pyf) Arial, Helvetica, sans-serif; color:${TIAN.pinyin}; white-space:nowrap; }
  #st-pick .tc .hz { width:var(--side); height:var(--side); }
  #st-pick .tc.multi .hz .n { display:none; }
  #st-pick.anch.free::before { display:none; }
  .hz .ink { stroke:var(--ink); stroke-width:200; fill:none; stroke-linecap:round; stroke-linejoin:round; }
  .hz .n { position:absolute; right:6px; bottom:2px; font-size:13px; color:#8a857c; line-height:1; }
  /* 点字弹的四线三格:英文单词写一遍 */
  #st-pick .pk-wd { padding:4px 8px; max-width:min(520px, 60vw); overflow:hidden; }
  #st-pick .pk-ph { display:flex; justify-content:center; flex-wrap:wrap; gap:6px; padding:2px 0 4px; }
  #st-pick .pk-ph span { height:34px; padding:0 12px; display:flex; align-items:center; border-radius:12px; background:color-mix(in srgb, var(--bk, var(--accent)) 12%, #fff); color:var(--bk, var(--accent)); font:700 22px 'Helvetica Neue', Arial, sans-serif; }
  .wg svg { display:block; max-width:100%; height:auto; overflow:visible; }
  .wg .grid line { stroke:var(--tint-sand-line); stroke-width:1.2; vector-effect:non-scaling-stroke; }
  .wg .grid .base { stroke:#b0a89a; }
  .wg .hit { fill:transparent; }
  .wg .gh, .wg .ink { fill:none; stroke-width:21; stroke-linecap:round; stroke-linejoin:round; }
  .wg .gh { stroke:#d9d5cc; }
  .wg .lt.done .gh, .wg .ink { stroke:var(--ink); }
  .wg .ft { fill:var(--ink); font-family:"Helvetica Neue",Arial,sans-serif; }
  #st-pick-x { position:absolute; top:6px; right:6px; width:44px; height:44px; border-radius:50%; border:0; background:var(--grey, #eeece6); color:var(--ink); display:grid; place-items:center; cursor:pointer; }
  body.hand-left #st-pick-x { right:auto; left:6px; }
  @keyframes st-pick-in { from { opacity:0; scale:.9; } to { opacity:1; scale:1; } }
  @media (max-width: 760px) { .hz { width:140px; height:140px; } }
  #st-go.holding { background:#3d7fd9; border-color:#3d7fd9; color:#fff; }
  #cv-hold, #cv-cap { display:none !important; }
  body.live:not(.gated) #stage.cv #cv-hold { display:flex !important; position:absolute; z-index:2; left:calc(env(safe-area-inset-left) + 4px); bottom:calc(env(safe-area-inset-bottom) + 20px); }
  body.live.hand-left #stage.cv #cv-hold { left:auto; right:calc(env(safe-area-inset-right) + 4px); }
  /* 试用(TRIAL):舞台铺满时的「打字」,在按住说话的另一头;在打字、只能看时不露 */
  #cv-type { display:none; }
  body.trial.live:not(.nosend):not(.typing) #stage.cv #cv-type { display:flex; position:absolute; z-index:2; right:calc(env(safe-area-inset-right) + 16px); bottom:calc(env(safe-area-inset-bottom) + 20px); align-items:center; gap:6px; padding:8px 16px 8px 12px; border-radius:22px; background:#fffffff2; box-shadow:0 4px 18px #0000001f; font-size:15px; font-weight:600; color:var(--ink); }
  body.trial.live.hand-left #stage.cv #cv-type { right:auto; left:calc(env(safe-area-inset-left) + 16px); }
  #cv-type .ic { display:grid; color:var(--dim); }
  /* 竖屏、手机:输入条平时在板下面,舞台铺满会盖住它;试用里打字时它浮到舞台上面(平板横屏本来就这样,见「平板横屏」) */
  body:not(.typing) #bar { display:none; }
  body.live.typing #bar { position:fixed; left:0; right:0; bottom:var(--kb, 0px); z-index:25; background:#faf9f4f5; }
  /* 老师是左边中间浮着的一张卡——大头像,底下一行显示通话状态(按住说话 / 在听…);左手的在右边。原来是左下 64px 的小圆,孩子按不准 */
  body.live #stage.cv.bp #cv-hold { left:env(safe-area-inset-left); right:auto; top:50%; bottom:auto; translate:0 -50%; }
  body.live.hand-left #stage.cv.bp #cv-hold { left:auto; right:env(safe-area-inset-right); }
  /* 签的泡泡(voice-button.ts 插在 #cv-hold 后面):签在才在 */
  #stage .vb-say, #stage .vb-think { display:none !important; }
  body.live:not(.gated) #stage.cv .vb-say:not([hidden]) { display:flex !important; }
  body.live:not(.gated) #stage.cv .vb-think:not([hidden]) { display:block !important; }
  #stage.cv #cv-cap { display:block !important; position:absolute; z-index:2; top:calc(env(safe-area-inset-top) + 68px); left:50%; translate:-50% 0; width:max-content; max-width:min(720px, calc(100% - 200px)); box-sizing:border-box; padding:10px 18px; border-radius:16px; background:#fffffff2; box-shadow:0 4px 18px #0000001f; font-size:20px; line-height:1.45; font-weight:600; color:var(--ink); opacity:0; pointer-events:none; transition:opacity .3s; }
  #stage.cv #cv-cap.on { opacity:1; }
  /* 板铺到顶,顶栏是浮在板上的一层(只有按钮收触摸;顶上不垫纸色渐隐:它会把课本头两行罩虚,几颗钮各自垫实底);
     左上的老师胶囊回上一层;老师板卡的题目有字才露,垫白底 */
  #stage.bp .top { position:absolute; left:0; right:0; top:0; z-index:4; min-height:0; border:0; background:none; padding:var(--back-top) calc(env(safe-area-inset-right) + 16px) 24px var(--back-left); pointer-events:none; }
  #stage.bp .top > * { pointer-events:auto; }
  #stage.bp .top .ttl { flex:0 1 auto; }
  #stage.bp .top .ttl:empty { display:none; }
  #stage.bp .top .ttl:not(:empty) { padding:10px 16px; border-radius:20px; background:#fffffff0; box-shadow:0 2px 10px #00000014; }
  /* 课本的一课里:课名旁边一颗「目录」,点了翻回目录(窗停在这一课那一行);目录页上、照片、白纸上没有 */
  #st-toc { display:none; }
  #stage.bp.bk #st-toc:not([hidden]) { display:flex; align-items:center; gap:6px; flex:none; height:40px; padding:0 16px 0 12px; border:0; border-radius:20px; background:#fffffff0; box-shadow:0 2px 10px #00000014; font:inherit; font-size:16px; font-weight:600; color:var(--ink); cursor:pointer; }
  #st-toc svg { width:20px; height:20px; }
  /* 课本的一课里:课名两边一对箭头(上一课、下一课,照目录的先后;到头的那颗不出),和课名合成一颗胶囊;别处 #st-nav 不占地方 */
  #st-nav { display:contents; }
  #st-prev, #st-next { display:none; }
  #stage.bp.bk #st-nav.on { display:flex; align-items:center; flex:0 1 auto; min-width:0; height:40px; border-radius:20px; background:#fffffff0; box-shadow:0 2px 10px #00000014; }
  #stage.bp.bk #st-nav.on .ttl:not(:empty) { padding:0 16px; background:none; box-shadow:none; border-radius:0; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
  #stage.bp.bk #st-nav.on #st-prev:not([hidden]) + .ttl { padding-left:2px; }
  #stage.bp.bk #st-nav.on .ttl:has(+ #st-next:not([hidden])) { padding-right:2px; }
  #stage.bp.bk #st-nav.on #st-prev:not([hidden]), #stage.bp.bk #st-nav.on #st-next:not([hidden]) { display:flex; align-items:center; justify-content:center; flex:none; width:46px; height:40px; padding:0; border:0; border-radius:20px; background:none; color:var(--ink); cursor:pointer; }
  #st-nav button:active { background:#0000000d; }
  #st-nav button svg { width:22px; height:22px; }
  #stage.bp #st-frame { position:absolute; inset:0; height:100%; }
  /* 老师签高 124:「给老师看」在签上方 12 点(笔 + 字),「擦掉」在签正下方 12 点(舞台里的 .bk-wipe);两颗同一个样子:贴屏幕边、靠边那侧不圆,白底细边带影 */
  #stage.bp #st-act { position:absolute; z-index:2; top:calc(50% - 62px - 12px - 52px); left:env(safe-area-inset-left); width:88px; padding:0; border:0; }
  body.hand-left #stage.bp #st-act { left:auto; right:env(safe-area-inset-right); }
  #stage.bp #st-go { display:flex; align-items:center; justify-content:center; gap:2px; width:100%; height:52px; padding:0; box-sizing:border-box; border:1.5px solid #e2dfd6; border-left:0; border-radius:0 24px 24px 0; background:#fff; color:var(--bk, var(--accent)); font-size:15px; font-weight:700; letter-spacing:-.5px; box-shadow:0 8px 28px #46371e33; }
  body.hand-left #stage.bp #st-go { border-left:1.5px solid #e2dfd6; border-right:0; border-radius:24px 0 0 24px; }
  #stage.bp #st-go svg { flex:none; }
  /* 小课堂那一页:播放器有自己的课名、画一画、进度条;「给老师看」不出,老师说的话浮在进度条上面 */
  #stage.bp.lcp #st-act { display:none; }
  #stage.cv.bp.bk.lcp #cv-cap { bottom:calc(env(safe-area-inset-bottom) + 132px); }
  #stage.bp #st-go.holding { background:#3d7fd9; }
  /* 点读(课本页顶栏右边,「目录」左边):平时一颗「▶ 朗读」;读过一次(按了它、轻点了一截)展开成 ▶/❚❚ · ⏭ · 倍速(.rdon),翻课、回首页才收回。
     ⏭ 只画图标(同看视频的下一个)。三颗之间、和「目录」之间空 20(10 太挤,孩子的手指容易按到旁边那颗;顶栏本身的间距是 12,「目录」再让 8)。
     老师的签、「给老师看」、打字一直在。页的下半部不放钮:手在那里滚页、翻页,容易碰到 */
  #st-play, #st-read { display:none; }
  #stage.bp.bk #st-read:not([hidden]) { margin-left:auto; display:flex; align-items:center; gap:4px; flex:none; height:40px; padding:0 16px 0 10px; border:0; border-radius:20px; background:#fffffff0; box-shadow:0 2px 10px #00000014; font:inherit; font-size:16px; font-weight:600; color:var(--ink); cursor:pointer; }
  #st-read svg { color:var(--bk, var(--accent)); }
  #st-read b { font-weight:inherit; }
  #stage.bp.bk #st-play:not([hidden]) { margin-left:auto; flex:none; height:48px; display:flex; align-items:center; gap:20px; }
  #stage.bp.bk :is(#st-read, #st-play):not([hidden]) ~ #st-toc:not([hidden]) { margin-left:8px; }
  /* 竖屏放不下课名:展开时「目录」只留图标;手机上课名也收起，返回胶囊保留完整 */
  @media (max-width:900px) {
    #stage.bp.bk.rdon #st-toc span { display:none; }
    #stage.bp.bk.rdon #st-toc:not([hidden]) { padding:0 10px; }
  }
  @media (max-width:600px) {
    #stage.bp.bk.rdon #st-nav { display:none; }
  }
  /* 朗读三颗钮与目录之间各留 20 点。窄屏先收紧倍速钮，实在放不下只让目录换行。 */
  @media (max-width:379px) {
    #stage.bp.bk.rdon .top { flex-wrap:wrap; justify-content:flex-end; row-gap:8px; padding-right:calc(env(safe-area-inset-right) + 8px); }
    #stage.bp.bk.rdon #st-rate { width:52px; font-size:15px; }
  }
  #st-guide-tools { position:absolute; z-index:3; top:calc(env(safe-area-inset-top) + 61px); right:calc(env(safe-area-inset-right) + 12px); display:flex; gap:8px; }
  #stage.book-practice #st-guide-tools { top:auto; right:0; bottom:calc(env(safe-area-inset-bottom) + 18px); left:0; margin:auto; width:max-content; }
  /* 答卷沿用课本页边中线，老师签始终浮在舞台上。笔尖从白纸滑过签下时临时让出视线。 */
  #stage.bp.bk.book-squares :is(#st-x, #st-nav, #st-toc, #st-mark, #st-read, #st-nx, #st-rate, #st-act, #cv-type) { display:none !important; }
  body.live #stage.cv.bp.bk.book-squares #cv-hold { z-index:4; }
  /* 短横屏保留头像大小，缩短按钮上下的透明热区，给下方交卷键让出触摸空间。 */
  @media (max-height:345px) {
    body.live #stage.cv.bp.bk.book-squares #cv-hold { height:96px; }
  }
  body.live #stage.cv.bp.bk.book-squares.paper-crossing #cv-hold { opacity:.12; }
  #stage.book-squares.paper-feedback #cv-hold.vb-rest .vb-av :is(.face,.ring) { opacity:1; }
  /* 收尾只说一句，沿用老师签的对白。只看课本时也能看见，不启用通话按钮。 */
  #stage.guide-finished #cv-hold[data-voice=guide-finished] + .vb-say:not([hidden]) { display:flex !important; }
  @media (prefers-reduced-motion:no-preference) {
    #cv-hold[data-voice=guide-finished] + .vb-say { animation:vb-pop .22s ease-out both, guide-fade .25s 4.75s ease-out forwards; }
    @keyframes guide-fade { from { opacity:1; } to { opacity:0; } }
  }
  /* 只看课本时没有通话按钮。跟学收尾和交卷讲评时显示同一位老师的头像，不接手势。 */
  #stage .paper-face { display:none; }
  body:is(:not(.live),.gated) #stage.book-squares.paper-feedback .paper-face {
    display:grid; position:absolute; z-index:4; pointer-events:none; width:78px; height:78px; font-size:30px;
    top:50%; left:calc(env(safe-area-inset-left) + 4px); translate:0 -50%;
  }
  body.hand-left:is(:not(.live),.gated) #stage.book-squares.paper-feedback .paper-face { left:auto; right:calc(env(safe-area-inset-right) + 4px); }
  @media (prefers-reduced-motion:no-preference) {
    #stage.book-squares.paper-checking :is(#cv-hold.vb-rest .vb-av,.paper-face) .ring { animation:paper-reading 1.4s linear infinite; transform-origin:center; }
    @keyframes paper-reading { to { transform:rotate(360deg); } }
  }
  #stage.bp.bk.book-grid :is(#st-nav, #st-toc, #st-mark, #st-read, #st-nx, #st-rate) { display:none !important; }
  #stage.bp.bk.book-grid #st-guide-close { background:#155f55; color:white; font-weight:600; padding:0 20px; }
  #stage.cv.bp.bk.book-practice #cv-cap { bottom:calc(env(safe-area-inset-bottom) + 86px); }
  #stage.cv.bp.bk.book-suggestion #cv-cap { bottom:calc(env(safe-area-inset-bottom) + 118px); max-width:calc(100% - 32px); }
  /* 拼图按钮在面板内，字幕可以回到底边。 */
  #stage.cv.bp.bk.book-cut #cv-cap { bottom:calc(env(safe-area-inset-bottom) + 8px); max-width:min(720px, calc(100% - 136px)); padding:7px 14px; font-size:18px; }
  #st-guide-tools[hidden], #st-guide-tools button[hidden] { display:none; }
  #st-guide-tools button { min-height:44px; padding:0 12px; border:0; border-radius:16px; background:#fff; color:var(--ink); box-shadow:0 2px 8px #46371e26; }
  #st-pp { display:grid; place-items:center; width:48px; height:48px; padding:0; border:0; border-radius:50%; background:#fff; box-shadow:inset 0 0 0 2px var(--bk, var(--accent)), 0 3px 10px #46371e24; color:var(--bk, var(--accent)); cursor:pointer; -webkit-tap-highlight-color:transparent; }
  #st-pp.on { background:var(--bk, var(--accent)); color:#fff; box-shadow:0 4px 12px #46371e40; }
  #st-nx { display:grid; place-items:center; width:44px; height:44px; padding:0; border:0; border-radius:22px; background:#fff; box-shadow:inset 0 0 0 1px #e2dfd6, 0 2px 10px #00000014; color:#4f4b45; cursor:pointer; -webkit-tap-highlight-color:transparent; }
  #st-nx:disabled { opacity:.4; cursor:default; }
  #st-pp .spin { animation:st-spin .8s linear infinite; }
  @keyframes st-spin { to { transform:rotate(360deg); } }
  #st-rate { width:64px; height:44px; padding:0; border:0; border-radius:22px; background:#fff; box-shadow:inset 0 0 0 1px #e2dfd6, 0 2px 10px #00000014; font:inherit; font-size:17px; font-weight:700; letter-spacing:-.2px; color:#4f4b45; cursor:pointer; -webkit-tap-highlight-color:transparent; }
  #st-rate.odd { color:var(--bk, var(--accent)); box-shadow:inset 0 0 0 2px var(--bk, var(--accent)), 0 2px 10px #00000014; }
  /* 倍速:点了从「1×」下面落一张小卡片(rateOpen 照钮摆),一档一整行,现在这档学科色;点一档换好收起,点外面只收起,读照常往下走 */
  #cv-rates, #cv-rates-x { display:none; }
  #stage.bp.bk #cv-rates-x:not([hidden]) { display:block; position:absolute; inset:0; z-index:5; padding:0; border:0; background:transparent; cursor:default; }
  #stage.bp.bk #cv-rates:not([hidden]) { display:flex; position:absolute; z-index:6; width:168px; box-sizing:border-box; padding:6px; flex-direction:column; gap:2px; border-radius:20px; background:#fffdf8; box-shadow:0 0 0 1px #ece3cf, 0 12px 32px #46371e2e; animation:cv-rates-in .18s ease; }
  #cv-rates button { flex:none; width:100%; height:60px; padding:0; border:0; border-radius:14px; background:transparent; font:inherit; font-size:24px; font-weight:500; color:var(--ink); cursor:pointer; -webkit-tap-highlight-color:transparent; }
  #cv-rates button:active { background:color-mix(in srgb, var(--bk, var(--accent)) 14%, transparent); }
  #cv-rates button.on { color:var(--bk, var(--accent)); font-weight:700; background:color-mix(in srgb, var(--bk, var(--accent)) 8%, transparent); }
  @keyframes cv-rates-in { from { opacity:0; translate:0 -6px; } to { opacity:1; translate:0 0; } }
  #stage.cv.bp.bk #cv-cap { top:auto; bottom:calc(env(safe-area-inset-bottom) + 20px); padding:12px 22px; border-radius:18px; background:#2b2b2beb; color:#fff; }
  #stage.cv #cv-cap.cut { color:#2b2b2b66; }
  #stage.cv.bp.bk #cv-cap.cut { color:#ffffff66; }
  /* 写字的白板占着窗底(书上、语文答卷):字幕挪到上面,老师签照平常停在中间 */
  #stage.cv.bp.bk.book-cell #cv-cap { top:calc(env(safe-area-inset-top) + 68px); bottom:auto; }
  #stage.bp.bk.book-cell #cv-type { display:none !important; }
  @media (max-width:540px) {
    /* 原字就是选组的位置。窄屏把老师签放到下沿，给词卡和连环画留出整行。 */
    body.live #stage.cv.bp.book-garden:not(.book-cell) #cv-hold { top:auto; bottom:env(safe-area-inset-bottom); translate:none; height:90px; }
    #stage.bp.bk.book-garden:not(.book-cell) #st-act { top:auto; bottom:calc(env(safe-area-inset-bottom) + 20px); left:50%; right:auto; translate:-50% 0; }
    #stage.bp.bk.book-guide .top { column-gap:4px; }
    #stage.bp.bk.book-guide #st-play:not([hidden]) { gap:8px; }
    #stage.bp.bk.book-guide #st-play:not([hidden]) ~ #st-toc:not([hidden]) { margin-left:0; }
    #stage.bp.bk.book-guide #st-rate { width:52px; }
    #stage.cv.bp.bk.book-guide #cv-cap { max-width:calc(100% - 28px); bottom:calc(env(safe-area-inset-bottom) + 64px); font-size:18px; padding:9px 14px; }
    #stage.cv.bp.bk.book-guide.book-garden #cv-cap { bottom:calc(env(safe-area-inset-bottom) + 96px); }
  }
${BACK_CAPSULE_CSS.replaceAll('#back', ':is(#st-x, #cw-back)')}
  /* 作业本的目录:一张纸,一周一排(老的在上),周的那一行写日子;一天一张竖的小卡(那天第一张的缩图,多张的叠一张),卡下写星期几;窗停在的那一天描学科色 */
  #hwk { position:fixed; inset:0; z-index:40; background:#fffdf8; display:none; flex-direction:column; }
  #hwk.on { display:flex; }
  #hwk .hd { display:flex; align-items:center; justify-content:space-between; padding:calc(env(safe-area-inset-top) + 12px) 16px 12px; font-size:18px; }
  #hwk-x { width:44px; height:44px; border:0; border-radius:50%; background:#0000000a; display:grid; place-items:center; cursor:pointer; }
  #hwk .ls { flex:1; overflow:auto; width:100%; max-width:920px; margin:0 auto; box-sizing:border-box; padding:4px 20px calc(env(safe-area-inset-bottom) + 28px); display:flex; flex-direction:column; gap:22px; }
  #hwk section { display:flex; flex-direction:column; gap:10px; }
  #hwk h4 { margin:0; display:flex; align-items:center; gap:14px; font:400 17px 'Songti SC', STSong, serif; letter-spacing:1px; color:#4f4b45; }
  #hwk h4::after { content:''; flex:1; height:1px; background:#d9d2c3; }
  #hwk .row { display:grid; grid-template-columns:repeat(5, minmax(0, 1fr)); gap:18px; }
  #hwk .c { display:flex; flex-direction:column; align-items:center; gap:8px; padding:10px 0 8px; border:0; border-radius:14px; background:none; font:inherit; color:var(--ink); cursor:pointer; }
  #hwk .c:active { background:#0000000a; }
  #hwk .c.cur { background:color-mix(in srgb, var(--bk) 8%, #fff); box-shadow:inset 0 0 0 2.5px var(--bk); }
  #hwk .th { position:relative; width:78%; aspect-ratio:3 / 4; }
  #hwk .th img { position:absolute; inset:0; width:100%; height:100%; object-fit:cover; object-position:top; background:#f6f3ea; border:1px solid #e3ddd0; border-radius:4px; box-shadow:0 2px 6px #46371e1a; }
  #hwk .th .glyph { position:absolute; inset:0; display:grid; place-items:center; border:1px solid #b6c9bd; border-radius:4px; background:#fffdf8; font:36px 'Kaiti SC',STKaiti,KaiTi,serif; }
  #hwk .c.many .th::before { content:''; position:absolute; inset:0; background:#f1eee5; border:1px solid #e3ddd0; border-radius:4px; transform:translate(6px, -3px) rotate(4deg); }
  #hwk .c.none .th > span { position:absolute; inset:0; display:grid; place-items:center; border:2px dashed color-mix(in srgb, var(--bk) 45%, #fff); border-radius:6px; background:color-mix(in srgb, var(--bk) 4%, #fff); font-size:14px; color:var(--bk); }
  #hwk .c b { font-family:'Kaiti SC', STKaiti, KaiTi, serif; font-size:26px; font-weight:400; letter-spacing:3px; line-height:1.2; }
  #hwk .c.cur b { color:var(--bk); }
  @media (max-width:600px) { #hwk .row { grid-template-columns:repeat(3, minmax(0, 1fr)); gap:10px; } #hwk .c b { font-size:20px; letter-spacing:2px; } }
  /* 作业本的顶栏:窗停在哪一天(星期几加小字日子);没有拍照、相册(在最后那张白纸上) */
  #st-ttl small { margin-left:6px; font-size:13px; font-weight:500; color:var(--dim); }
  #stage.bp.bk.hw #st-nav.on { flex:none; }
  /* 手机上作业本的顶栏挤:拍照、相册、目录只留图标 */
  /* 孩子从纸上交的画:节前一张——图(点开看大图)、几笔、接着画 */
  /* 输入条 */
  #bar { padding:8px 16px calc(env(safe-area-inset-bottom) + 12px); }
  #pill { display:flex; align-items:center; gap:12px; height:56px; padding:0 14px; border-radius:28px; background:#fff; border:1px solid var(--line); box-shadow:0 2px 10px #00000010; }
  #pill .ic { color:var(--ink); display:grid; place-items:center; width:32px; height:44px; }
  /* 一直听(activity 头上 listen: open 与 live.listen):输入条里的麦克风(点它关麦 / 开麦,外圈跟着音量) */
  #pill #lv-mic { display:none; }
  body.live.lv-open #pill #lv-mic { display:grid; width:44px; border-radius:50%; color:#2a5ea8; box-shadow:0 0 0 calc(var(--lv, 0) * 10px) #3d7fd933; transition:box-shadow .1s; }
  body.live.lv-open #pill #lv-mic.hear { background:#3d7fd9; color:#fff; }
  body.live.lv-open #pill #lv-mic.off { color:var(--dim); box-shadow:none; }
  #mid { flex:1; min-width:0; min-height:44px; display:flex; align-items:center; font-size:17px; color:var(--dim); touch-action:none; }
  #typed { flex:1; min-width:0; font:inherit; font-size:18px; color:var(--ink); border:0; outline:0; background:none; -webkit-user-select:text; user-select:text; }
  #typed[hidden] { display:none; }
  #go { width:36px; height:36px; border-radius:50%; background:var(--ink); color:#fff; display:grid; place-items:center; }
  #go[hidden] { display:none; }
  /* 录像栏(reel-dock.ts,话题与听写共用):直接打开 /reel(不在家长页的 iframe 里)时在孩子的屏幕底下 */
__REEL_DOCK_CSS__
__BRAND_CSS__
  /* 直接打开孩子的屏幕(调试)时录像栏在它自己底下:压在按住浮层、小课堂上面 */
  body.rlk #reel { position:relative; z-index:25; background:var(--paper); }
  /* 录像里孩子在打字:底下垫一块示意的键盘,老师页挪到它上面 */
  #rl-kbd { position:fixed; left:0; right:0; bottom:0; height:var(--kb, 0px); background:#d1d4db; display:none; flex-direction:column; justify-content:center; gap:8px; padding:8px; box-sizing:border-box; z-index:30; }
  body.rlk.kbd #rl-kbd { display:flex; }
  #rl-kbd .r { display:flex; gap:6px; justify-content:center; flex:1; max-height:56px; }
  #rl-kbd .r span { flex:0 1 72px; border-radius:7px; background:#fdfdfd; box-shadow:0 1px 0 #8e9196; display:grid; place-items:center; font-size:18px; color:#333; }
  #rl-kbd .r span.sp { flex:0 1 420px; font-size:14px; color:#777; }
  #rl-ps-img { position:absolute; inset:0; margin:auto; max-width:100%; max-height:100%; object-fit:contain; }
  body.rlk #ps-cv { visibility:hidden; }
  body.pending #pill { opacity:.45; }
  /* 老师在想时中间那段照旧接按(按了说「老师在想,等一下再说」,busyHint),相机、加号不接 */
  body.pending #pill > :not(#mid) { pointer-events:none; }
  #sheet { position:absolute; inset:0; display:none; z-index:30; }
  #sheet.on { display:block; }
  #sheet .dimmer { position:absolute; inset:0; background:#00000033; }
  #sheet .panel { position:absolute; left:0; right:0; bottom:0; background:var(--card); border-radius:22px 22px 0 0; padding:18px 20px calc(env(safe-area-inset-bottom) + 24px); display:flex; flex-direction:column; gap:14px; }
  #sheet .grab { width:40px; height:4px; border-radius:2px; background:var(--line); align-self:center; }
  #sheet .opts { display:grid; grid-auto-flow:column; grid-auto-columns:minmax(0,1fr); gap:12px; }
  #sheet .opts > [hidden] { display:none; }
  #sheet label, #sheet .opts button { display:flex; flex-direction:column; align-items:center; gap:8px; padding:18px 0; border-radius:16px; background:var(--paper); font-size:15px; font-weight:600; }
  #sheet .opts button { border:0; color:inherit; font-family:inherit; line-height:inherit; }
  input[type=file] { display:none; }
  /* 发照片屏:看一眼、裁剪 / 圈画 / 转 90°、配一句话,再发 */
  #ps { position:absolute; inset:0; z-index:40; background:#1d1c1a; color:#fff; display:none; flex-direction:column; }
  #ps.on { display:flex; }
  /* 发给谁:头像和名字;「发给」按钮用这位老师的颜色,和拍照听写拍完的「开始听写」分得开 */
  #ps-top { display:flex; align-items:center; padding:calc(env(safe-area-inset-top) + 12px) 16px 0; }
  #ps-to { display:inline-flex; align-items:center; gap:10px; height:50px; padding:0 18px 0 6px; border-radius:25px; background:#ffffff14; border:1px solid #ffffff26; font-size:17px; }
  #ps-to:empty { display:none; }
  #ps-to small { font-size:17px; color:#ffffffb3; }
  #ps-to .av { width:38px; height:38px; font-size:18px; }
  #ps-to .av .ring circle { stroke-width:8; }
  #ps .view { position:relative; flex:1; min-height:0; display:flex; align-items:center; justify-content:center; padding:8px 16px; }
  #ps .cv { position:relative; }
  #ps canvas { display:block; touch-action:none; }
  #ps.ps-drawing canvas { cursor:crosshair; }
  #ps-crop { position:absolute; inset:0; touch-action:none; }
  #ps-crop[hidden] { display:none; }
  #ps-crop .dim { position:absolute; background:#000000a0; pointer-events:none; }
  #ps-crop .fr { position:absolute; border:2px solid #fff; box-shadow:0 0 0 1px #0006; }
  #ps-crop .g { position:absolute; width:44px; height:44px; margin:-22px 0 0 -22px; }
  #ps-crop .g::after { content:""; position:absolute; left:13px; top:13px; width:18px; height:18px; border:0 solid #fff; }
  #ps-crop .nw { left:0; top:0; } #ps-crop .nw::after { border-width:4px 0 0 4px; left:20px; top:20px; }
  #ps-crop .ne { left:100%; top:0; } #ps-crop .ne::after { border-width:4px 4px 0 0; left:6px; top:20px; }
  #ps-crop .sw { left:0; top:100%; } #ps-crop .sw::after { border-width:0 0 4px 4px; left:20px; top:6px; }
  #ps-crop .se { left:100%; top:100%; } #ps-crop .se::after { border-width:0 4px 4px 0; left:6px; top:6px; }
  #ps-strip { display:flex; gap:10px; overflow-x:auto; padding:12px 16px; }
  #ps-strip .t:first-child { margin-left:auto; }
  #ps-strip .t:last-child { margin-right:auto; }
  #ps-count { margin-left:auto; }
  #ps-strip:empty { display:none; }
  #ps-strip .t { position:relative; flex:0 0 56px; height:56px; border-radius:10px; border:2px solid transparent; }
  #ps-strip .t.on { border-color:#fff; }
  #ps-strip .t canvas { width:100%; height:100%; object-fit:cover; border-radius:8px; display:block; }
  #ps-strip .x { position:absolute; top:-8px; right:-8px; width:24px; height:24px; border-radius:12px; background:#fff; color:#1d1c1a; display:grid; place-items:center; }
  #ps-strip .x::before { content:""; position:absolute; inset:-8px; }
  #ps .tools { display:flex; gap:10px; justify-content:center; padding:8px 16px; }
  #ps .tools[hidden] { display:none; }
  #ps .tools button { min-width:76px; height:48px; padding:0 14px; border-radius:24px; background:#ffffff1f; color:#fff; font-size:16px; font-weight:600; display:inline-flex; align-items:center; justify-content:center; gap:6px; }
  #ps .tools button.ok { background:#fff; color:#1d1c1a; }
  #ps .tools button:disabled { opacity:.35; }
  #ps .foot { display:flex; gap:12px; padding:12px 16px calc(env(safe-area-inset-bottom) + 14px); }
  #ps .foot[hidden] { display:none; }
  #ps .foot button { flex:1; height:54px; border-radius:27px; font-size:17px; font-weight:600; }
  #ps-cancel { background:#ffffff1f; color:#fff; }
  #ps-go { background:var(--accent); color:#fff; }
  #ps-go:disabled { opacity:.35; }
  /* ---- 按压反馈(全局关了系统的点击高亮,这里统一补):三种手感,按下快(60ms)、松开慢(200ms)。
     圆钮与胶囊:缩到 94% + 暗一档;深色屏上的钮:缩 + 变淡;大块面:缩到 98.5% + 暗一点;行内文字:变淡。
     板书里的卡在滚动容器里,按下延迟 80ms 才显(不然一滑整屏都在闪);卡里的小钮按着时卡自己不动。交互不是皮肤,写在页面里,主题不用跟 ---- */
  #st-go, #pill .ic, #go, .c-tutor .bt,
  #ps .tools button, #ps .foot button, #ps-strip .x,
  #sheet label, .hz, .c-tutor .tt, #ps-strip .t { transition:transform .2s ease-out, filter .2s ease-out, opacity .2s ease-out, background-color .2s ease-out; }
  /* ---- 弹层进出场:遮罩淡入,面板按来的方向动(菜单从右上角放大、相册面板从底下滑上来、卡的弹窗与看大图轻轻放大、发照片屏上浮)。
     进场靠 @starting-style,退场靠 display 的 allow-discrete 过渡(Safari 18 起);不认的浏览器就是瞬间出现 / 消失,和以前一样。
     用 scale / translate 独立属性,不碰 transform(横屏的舞台已经用 transform 居中了)。关着的时候不收触摸,退场那 200ms 里点得到后面 ---- */
  #sheet, #ps, #stage { transition:opacity .2s ease-out, scale .24s cubic-bezier(.2,.8,.2,1), translate .24s cubic-bezier(.2,.8,.2,1), display .24s allow-discrete; }
  #sheet:not(.on), #ps:not(.on), #stage:not(.on) { pointer-events:none; }
  #sheet .dimmer { opacity:0; transition:opacity .2s ease-out; }
  #sheet.on .dimmer { opacity:1; }
  #sheet .panel { translate:0 100%; transition:translate .28s cubic-bezier(.2,.8,.2,1); }
  #sheet.on .panel { translate:0 0; }
  #stage { opacity:0; scale:.96; }
  #stage.on { opacity:1; scale:1; }
  #ps { opacity:0; translate:0 24px; }
  #ps.on { opacity:1; translate:0 0; }
  @starting-style {
    #sheet.on .dimmer { opacity:0; }
    #sheet.on .panel { translate:0 100%; }
    #stage.on { opacity:0; scale:.96; }
    #ps.on { opacity:0; translate:0 24px; }
  }
  @media (prefers-reduced-motion:reduce) { #sheet, #ps, #stage, #sheet .dimmer, #sheet .panel { transition:none; } }
  @media (hover:hover) {
    #pill .ic:hover, #sheet label:hover, .c-tutor .bt:hover { filter:brightness(.97); }
  }
  #st-go:active, #pill .ic:active, #go:active, .c-tutor .bt:active { transform:scale(.94); filter:brightness(.92); transition-duration:.06s; }
  #ps .tools button:active, #ps .foot button:active, #ps-strip .x:active { transform:scale(.94); opacity:.65; transition-duration:.06s; }
  #sheet label:active, .hz:active, .c-tutor .tt:active, #ps-strip .t:active { transform:scale(.985); filter:brightness(.95); transition-duration:.06s; }
  button:disabled { opacity:.35; }
  button:disabled:active { transform:none; filter:none; }
  @media (prefers-reduced-motion:reduce) { .hz, #sheet label, #ps .tools button, #ps .foot button, .c-tutor .bt, .c-tutor .tt { transition:none; } *:active { transform:none !important; } }
__VOICE_CSS__
  @media (min-width:900px) and (orientation:landscape) {
    body.live.typing #bar { padding:10px calc(env(safe-area-inset-right) + 40px) 10px calc(env(safe-area-inset-left) + 40px); }
    body.live #cam, body.live #plus, body.live #lv-mic { display:none !important; }
  }
${READER_CSS}
${EXAMPLE_CSS}
${COURSE_CSS}
${SCHOOL_CSS}
${SIDE_ART_CSS}${MINE_CSS}</style>
<div id="home">
  <header id="home-head"><div id="ttl"><span id="ct-mark" class="ct-draw">${titleLogo(false)}</span><h1 id="title">__TITLE__</h1></div><nav id="tabs" role="tablist" aria-label="选择老师"></nav></header>
  <div class="deck" id="deck" hidden><div id="pages"></div></div>
  <div id="home-foot"><div id="home-dots" aria-hidden="true" hidden></div>
    ${MINE_HTML}</div>
  <div id="mine-scrim" hidden></div>
  <p id="rest">老师们休息中</p>
  <p id="gate">老师们还没到<small>叫爸爸妈妈来看一下</small></p>
</div>
<div id="toast"></div>
<section id="tutor">
  <div id="main">
    <div id="wrap">
      <p id="rl-caption" hidden></p>
      <div id="stage" class="cv bp bk"><div class="top"><span id="st-nav"><button type="button" id="st-prev" hidden></button><span class="ttl" id="st-ttl"></span><button type="button" id="st-next" hidden></button></span><button type="button" id="st-read" aria-label="朗读" hidden></button><span id="st-play" hidden><button type="button" id="st-pp" aria-label="读下去"></button><button type="button" id="st-nx" aria-label="下一段"></button><button type="button" id="st-rate" aria-label="读得快慢,现在 1×" aria-expanded="false">1×</button></span><button type="button" id="st-toc" hidden></button>${SCHOOL_BUTTON}<button id="st-x" class="st-back" type="button" aria-label="回首页">${BACK_CONTENT}</button></div><div id="st-guide-tools" hidden><button id="st-guide-full" type="button" hidden>讲一讲</button><button id="st-guide-other" type="button">换个讲法</button><button id="st-guide-close" type="button" aria-label="收起讲解">收起</button></div>${READER_HTML}${EXAMPLE_HTML}<div id="st-pick" hidden></div><button id="cv-hold" type="button"></button><div id="st-act" hidden><button id="st-go" type="button" aria-label="给老师看"></button></div><button id="cv-rates-x" type="button" aria-label="收起" hidden></button><div id="cv-rates" role="menu" aria-label="读得快慢" hidden></div><button id="cv-type" type="button"><span class="ic"></span>打字</button><div id="cv-cap"></div></div>
    </div>
    <div id="bar">
      <div id="pill">
        <label class="ic" id="cam"><input type="file" accept="image/*" capture="environment"></label>
        <div id="mid"><span id="ph">发消息或按住说话…</span><input id="typed" type="text" autocomplete="off" hidden></div>
        <button class="ic" id="lv-mic" type="button" aria-label="关麦"></button>
        <button id="go" type="button" hidden></button>
        <button class="ic" id="plus" type="button"></button>
      </div>
    </div>
    __REEL_DOCK_HTML__
  </div>
  <div id="sheet"><div class="dimmer"></div><div class="panel"><div class="grab"></div><span id="sheet-note" role="status" hidden></span><div class="opts">
    <label><span class="ic" id="ic-album"></span>相册<input type="file" accept="image/*" multiple></label>
    <label><span class="ic" id="ic-cam2"></span>拍照<input type="file" accept="image/*" capture="environment"></label>
  </div></div></div>
  <div id="ps">
    <div id="ps-top"><span id="ps-to"></span><span id="ps-count" role="status"></span></div>
    <div class="view"><div class="cv"><canvas id="ps-cv"></canvas><div id="ps-crop" hidden><div class="dim"></div><div class="dim"></div><div class="dim"></div><div class="dim"></div><div class="fr" data-g="move"><span class="g nw" data-g="nw"></span><span class="g ne" data-g="ne"></span><span class="g sw" data-g="sw"></span><span class="g se" data-g="se"></span></div></div></div></div>
    <div id="ps-strip"></div>
    <div class="tools" id="ps-tools"><button type="button" id="ps-t-crop">裁剪</button><button type="button" id="ps-t-pen">圈画</button><button type="button" id="ps-t-rot">转 90°</button></div>
    <div class="tools" id="ps-crop-bar" hidden><button type="button" id="ps-c-full">整张</button><button type="button" class="ok" id="ps-c-ok">好了</button></div>
    <div class="tools" id="ps-pen-bar" hidden><button type="button" id="ps-p-undo">撤销</button><button type="button" id="ps-p-clear">清空</button><button type="button" class="ok" id="ps-p-ok">好了</button></div>
    <div class="foot" id="ps-foot"><button type="button" id="ps-cancel">取消</button><button type="button" id="ps-go">发给老师</button></div>
  </div>
  <div id="hwk"><div class="hd"><b></b><button type="button" id="hwk-x" aria-label="关上"></button></div><div class="ls"></div></div>
</section>
<script>
// 孩子端的流水(kid-log.ts):最先装上出错的监听;打开那一下在下面 kidLog.start
${KID_LOG_JS}
(() => {
__BOARD_JS__
__LESSON_JS__
__PHOTO_JS__
__REEL_JS__
__PLAY_OUTBOX_JS__
__LIVE_JS__
__AUDIO_JS__
__VOICE_VIEW_JS__
__VOICE_JS__
__BRAND_JS__

  /** 页面的模式:{} = 孩子端;reel = 录像里孩子的屏幕;preview = 家长端「首页」里的预览 */
  const MODE = __MODE__;
  /** 舞台包的版本(src/app/http/stage.ts stageVersion):iframe 的地址带上它,打包过一次就换一个地址,不用浏览器缓存里的旧舞台 */
  const STAGE_V = '__STAGE_V__';
  /** 这份页面的版本(源码的 hash):孩子端记进实录,录像对不上时标「画法已更新」 */
  const PAGE_V = '__PAGE_V__', THEME_V = '__THEME_V__';
  const stageUrl = (card) => '/stage/?v=' + STAGE_V + '&card=' + encodeURIComponent(card);
  /** 录像里孩子的屏幕(/reel):孩子端的样子,数据是 /reel 给的一个话题;只读、不记、点不动,由录像的时钟驱动 */
  const REEL = MODE.reel === true;
  const PREVIEW = MODE.preview === true;
  /** 试用(sandbox):键盘直接打字、舞台上露「打字」;见文件头 */
  const TRIAL = MODE.trial === true;
  // 孩子端不往浏览器历史里加东西(kid-nav.ts):去听写的链接都是替换当前页;家长端、录像、预览照常
  if (!REEL && !PREVIEW) { ${KID_NAV_JS} }
  // 只有孩子端报「打开」、登记设备;家长端、录像、预览开在家长自己的设备上,只记出错。ctx 出错时才取(S、LV 在下面)
  kidLog.start({ page: 'kid', mode: REEL ? 'reel' : PREVIEW ? 'preview' : 'kid', v: PAGE_V, ctx: () => ({ tutor: S.tutor ? S.tutor.name : null, thread: S.thread || null, live: Boolean(LV.on) }) });
  /** 孩子端对话接口的前缀(today / messages / photos);家长端只看,一天的记录走自己的路 */
  const CONV = '/api/kid/conversations/';
  const AUDIO = '/api/audio/';
  // $ / h / toast / api(page-dom.ts,几页共用)
${pageDomJs(4000)}
  const SVG =(paths, size, sw) => '<svg width="' + size + '" height="' + size + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="' + (sw || 2) + '" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + paths + '</svg>';
  const ICON = {
    // 相机、相册同拍照听写那几屏(photo-ui.ts);加号面板里两个一样大
    camera: __CAMERA_22__,
    cameraLg: __CAMERA_28__,
    plus: SVG('<path d="M12 5v14M5 12h14"></path>', 22, 2.2),
    play: SVG('<path d="M8 5l11 7-11 7z" fill="currentColor"></path>', 16, 1.5),
    pause: SVG('<path d="M8 5v14M16 5v14"></path>', 16, 2.6),
    speaker: SVG('<path d="M4 10v4h4l5 4V6L8 10z"></path><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"></path>', 24),
    send: SVG('<path d="M12 19V5M5 12l7-7 7 7"></path>', 20, 2.4),
    micMd: SVG('<rect x="9" y="3" width="6" height="11" rx="3"></rect><path d="M5 11a7 7 0 0 0 14 0M12 18v3"></path>', 22, 2),
    keyboard: SVG('<rect x="3" y="6" width="18" height="13" rx="2"></rect><path d="M7 10h1M11 10h1M15 10h1M8 15h8"></path>', 26, 1.8),
    micOff: SVG('<rect x="9" y="3" width="6" height="11" rx="3"></rect><path d="M5 11a7 7 0 0 0 14 0M12 18v3M4 4l16 16"></path>', 22, 2),
    album: __ALBUM_28__,
    toc: SVG('<path d="M9 6h11M9 12h11M9 18h11"></path><circle cx="4.5" cy="6" r="1.2" fill="currentColor"></circle><circle cx="4.5" cy="12" r="1.2" fill="currentColor"></circle><circle cx="4.5" cy="18" r="1.2" fill="currentColor"></circle>', 20, 2.2),
    close: SVG('<path d="M6 6l12 12M18 6L6 18"></path>', 24, 2.2),
    prev: SVG('<path d="M15 5l-7 7 7 7"></path>', 22, 2.4),
    next: SVG('<path d="M9 5l7 7-7 7"></path>', 22, 2.4),
    closeSm: SVG('<path d="M7 7l10 10M17 7L7 17"></path>', 14, 2.8),
    pen: SVG('<path d="M5 19l1-4.5L15.5 5 19 8.5 9.5 18z"></path><path d="M13.5 7l3.5 3.5"></path>', 18, 2),
    ppPlay: SVG('<path d="M9 6.5l10 5.5-10 5.5z" fill="currentColor"></path>', 22, 1.6),
    ppPause: SVG('<rect x="7" y="5.5" width="3.4" height="13" rx="1.3" fill="currentColor" stroke="none"></rect><rect x="13.6" y="5.5" width="3.4" height="13" rx="1.3" fill="currentColor" stroke="none"></rect>', 22, 2),
    ppNext: SVG('<path d="M6.5 6.5l8 5.5-8 5.5z" fill="currentColor" stroke-width="1.4"></path><path d="M17.5 6.5v11" stroke-width="2.4"></path>', 22, 1.6),
    ppSpin: SVG('<g class="spin" style="transform-origin:12px 12px"><path d="M12 5a7 7 0 0 1 7 7"></path></g>', 22, 2.6),
    check: SVG('<path d="M5 12l5 5 9-10"></path>', 16, 3),
    lock: SVG('<rect x="5" y="11" width="14" height="9" rx="2"></rect><path d="M8 11V8a4 4 0 0 1 8 0v3"></path>', 14, 2.2),
    start: SVG('<path d="M8 5l11 7-11 7z" fill="currentColor"></path>', 18, 1.5),
    spark: SVG('<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"></path><path d="M19 15.5l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z"></path>', 24, 1.8),
  };
  // 服务重起过(启动号变了)→ 记下,空下来自己重载(见 staleReload)
  apiSeen = (r) => {
    const boot = r.headers.get('x-cotutor-boot');
    if (boot) { if (!bootId) bootId = boot; else if (boot !== bootId) stale = true; }
  };
  let bootId = null, stale = false;
  // 学科色:服务端定好随老师下发(t.color,src/ui/shared/tutor-color.ts);不归哪位老师的块用中性的灰
  const colorOf = (t) => (t && t.color) || __NEUTRAL_COLOR__;
  // 回首页胶囊带上老师(backTint 填颜色;tutorInitial 是首页牌上的首字)
${BACK_CAPSULE_JS}
  const tintBack = (t) => {
    backTint($('#st-x'), { color: colorOf(t), display: t.display });
    $('#stage').style.setProperty('--bk', colorOf(t));
  };
  // 缺课本封面时，底下纸封上的学科字随老师的设置变化。
${BOARD_MARK_JS}
  /** 老师头像:学科色的 C 形开口环 + 白底圆里的图或字(样子见 .av 的样式);cls 'draw' = 一笔画出来,delay 是错开的秒数 */
  const AV_RING = '<svg class="ring" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="44"></circle></svg>';
  const avatarEl = (t, cls, delay) => {
    const el = h('span', { class: 'av ' + (cls || ''), style: 'color:' + colorOf(t) + (delay ? ';--d:' + delay + 's' : '') });
    el.innerHTML = AV_RING;
    const face = h('span', { class: 'face' });
    if (t.avatar && /\.(png|jpe?g|webp|svg)$/i.test(t.avatar)) face.append(h('img', { src: '/api/kid/avatar/' + t.name + '?a=' + encodeURIComponent(t.avatar), alt: '', draggable: 'false' }));
    else face.textContent = t.avatar || (t.subject || t.display || '?').slice(0, 1);
    el.append(face);
    return el;
  };
  const debug = new URLSearchParams(location.search);

  // ---- 状态 ----
  /** 铺页的话题:on = 这个话题的页面是板;base = 现在的底(照片路径,null 白板,undefined 还没定);label = 方砖上的字(不拍照直接开始时发它);workbook = 首页按钮挂的那一册练习册 */
  const BP = { base: null, toc: null, entering: false, nb: null, past: null, loading: null, jump: 0, dayView: '', go: null };
  const S = { home: null, tutor: null, day: null, date: null, sections: [], pending: false, waitSince: null, offline: false, bar: 'idle', pollTimer: null, stage: null, thread: null, newThread: false, device: 'phone', via: null, door: null, reel: null, homeDraw: true };
  // 实时的老师这一次(连、发、收、画在下面「实时的老师」那一块):on = 这位老师这一次走实时;ready = 嘴连上了;
  // model = liveStep 的状态(只在 liveDispatch 里写);cap = 字幕(上一句、在说的、被打断的那句);heard = 每一轮(job)念到第几句
  // turnJob = 最近开始写的那一轮;hushed = 孩子轻点签停下的、脑还在写的那几轮(写完也不念,不算老师在想)
  /** 试用:打的字配成声音正推着(feeding:麦克风那路不推);wait = 推的这会儿等服务端的哪条消息(liveMsg 先给它看) */
  const TV = { feeding: false, wait: null };
  const LV = { on: false, ready: false, ws: null, audio: null, model: initialLive(), cap: { cur: '', catching: false }, jobs: new Set(), hushed: new Set(), turnJob: null, drain: 0, holdAt: 0, guideFrame: null, letGo: false, diag: null, queued: null, playLine: null, endLine: null, gateOn: false, retries: 0, retryTimer: 0, inkWas: null };
  /** 按住说话的老师签:样子是 voice-view.ts 的 voiceView 给的、画法在 voice-ui.ts(签上只有头像,签说的话是签旁边的泡泡),
   *  这里只在一处(voiceSync)把按住、开麦、播放和等待状态交给老师签。hint = 刚才那一下的提示(留 2 秒);photo = 这一轮发的是照片;
   *  reelHold / reelSpeak = 录像里孩子的屏幕这一刻(按着没有、嘴在不在出声) */
  /** 课页老师签显示实时或录像中的通话状态 */
  const teacherButton = voiceButton($('#cv-hold'));
  const VB = { hint: '', hintT: 0, photo: false, silentT: 0, side: 'left', reelHold: null, reelSpeak: false };

  // ---- 声音:共享 Audio,首个手势解锁(iOS);不用浏览器合成声(老师配了音色,机械声孩子不习惯) ----
  // 录像里孩子的屏幕在家长页的 iframe 里:用家长页那个 Audio(家长点「看录像」时在手势里解锁过),声音才放得出来
  const audioEl = (() => { if (REEL) { try { if (window.parent !== window && window.parent.__cotutorAudio) return window.parent.__cotutorAudio; } catch {} } return new Audio(); })();
  let unlocked = false;
  // 老师的声已经放过(元素早解锁了)就不再放静音:换 src 会抢走正在念的那句,触发它的 onerror 退成浏览器的声重念(2026-10-04 真机:点输入框,当前那句被浏览器重念一遍)。
  // 静音这一下被下一句的 src 打断(AbortError)也算解锁:手势里调过 play() 就够了;原来不算,之后每点一下输入框都会再抢一次
  const unlock = () => {
    if (unlocked) return;
    if (audioEl.src && !audioEl.src.startsWith('data:')) { unlocked = true; return; }
    try { audioEl.onended = audioEl.onerror = audioEl.onplaying = null; audioEl.src = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA='; audioEl.play().then(() => { unlocked = true; }, (e) => { if (e && e.name === 'AbortError') unlocked = true; }); } catch {}
  };
  const silence = () => { audioEl.pause(); };

  // 首页按老师列册与小课堂，入口决定进门的 activity。
  const pickButton = (t, b) => {
    if (S.offline || (S.gated && !(b.base === 'textbook' && b.cover?.kind === 'book' && b.kind === 'start'))) return;
    const via = { button: b.id, ...(b.cover?.kind === 'book' ? { book: b.cover.book } : {}) };
    // activity 头上写了 listen: open:进去就一直听
    const look = b.listen === 'open' ? { listen: 'open' } : {};
    if (b.kind === 'start') openTutor(t, { via, base: b.base, enter: true, ...look });
    // 小课堂:新话题,页上先铺那堂课;看完才能开口,开口那条带上 via 与看的情况。挂着照片册的看完就进册，第一轮才把看的情况交给老师
    else if (b.kind === 'lecture') openTutor(t, { via, base: b.base || 'lecture', lecture: { bundle: b.bundle, title: b.title || b.label, ms: b.ms || 0, ...(b.video ? { video: true } : {}) }, ...look });
  };
  const HomePaper = (() => {
${libSource('panels')}
${libSource('home-panels')}
    return HomePaper;
  })();
  // ---- 常驻入口:听写、拍照听写一直在那位老师的卡上,按老师的设置显示(口语课是方砖) ----
  /** 语文听写进课本词语表，英语单词本列以前拍过的照片。 */
  const photoBtn = (t) => {
    const en = t.lang === 'en', label = en ? '单词本' : '听写';
    const art = en ? h('span', { class: 'word-lines' }, h('i'), h('i'), h('i')) : h('span', { class: 'ta ta-dict', html: dictationArt() });
    return h('a', { class: 'bt bt-extra bt-x-photo' + (en ? ' wordbook-card' : ''), title: label, 'aria-description': en ? '拍过的单词都在这，听写一遍' : '照课本的词语表', href: '/dictation?tutor=' + encodeURIComponent(t.name) + (en ? '&lang=en' : '') },
      homeFace(art), homeCaption(label));
  };
${HOME_TILES_JS}
  const homeFace = (art, live) => {
    if (live) art.append(h('i', { class: 'home-ribbon' }));
    return h('span', { class: 'home-face', 'aria-hidden': 'true' }, art);
  };
  // 角签:叠在件的左下角，不另占格子的高度。第二行只写一样：接着学到哪、册名，或日期、时长。
  const homeCaption = (label, live, lesson, bookName, detail) => h('span', { class: 'home-caption' },
    h('span', { class: 'btx' }, label),
    live ? h('small', { class: 'resume-mark' }, lesson ? '接着 · ' + lesson : '接着')
      : bookName ? h('small', { class: 'lesson-title' }, bookName)
      : detail ? h('small', { class: 'caption-detail' }, detail) : null);
  // 照片册是布面封面上贴一张冲印的照片(白边、微斜、一条胶带):孩子拍的照片灰、斜、皱，铺满整格不好看
  const coverArt = (t, c) => {
    const box = h('span', { class: 'cv cv-' + (c.kind === 'homework' ? 'hw' : c.kind === 'workbook' ? 'wb' : 'book') });
    if (c.kind !== 'homework') box.append(h('span', { class: 'cover-mark', html: markArt(t) }));
    const img = c.image && whole(box, h('img', { src: c.image, alt: '', loading: 'lazy', decoding: 'async' }));
    if (!img) box.classList.add('nopic');
    else box.append(c.kind === 'homework' ? h('span', { class: 'print' }, img) : img);
    return box;
  };
  /** 图整张下完才露(盒子加 pic,assets/home.css):没下完的 JPEG 只画出上面一截;取不到就是 nopic */
  const whole = (box, img) => {
    const done = () => { if (img.naturalWidth) box.classList.add('pic'); else box.classList.add('nopic'); };
    img.addEventListener('load', done);
    img.addEventListener('error', () => box.classList.add('nopic'));
    if (img.complete && img.naturalWidth) box.classList.add('pic');
    return img;
  };
  // 等真正的图解出来再翻开封面。取不到 PDF 或照片时仍能认出册名。照片册不翻开(服务端也不给续页的图)，续着只挂书签。
  // 夹着书签(学校进度)的课本:封面下沿露一截红尾巴，只表示里面夹着书签
  const entryFace = (t, b, art) => {
    const face = bookFace(t, b, art);
    if (b.cover?.kind === 'book' && b.cover.school) face.append(h('i', { class: 'home-school' }));
    return face;
  };
  const bookFace = (t, b, art) => {
    const cover = art || coverArt(t, b.cover);
    // 其他学期靠整张封面认书，续到哪一课只写在角签上。
    if (b.kind === 'start' && b.cover?.kind === 'book') return homeFace(cover);
    const live = b.live;
    if (!live?.pdf && !live?.image) return homeFace(cover, live);
    const spread = h('span', { class: 'open-book' });
    const img = h('img', { class: live.pdf ? 'pdf-page' : '', alt: '', decoding: 'async', on: {
      load: () => spread.classList.add('has-page'), error: () => spread.classList.remove('has-page'),
    } });
    spread.append(h('span', { class: 'book-page' }, img), cover);
    if (live.pdf) {
      const pdf = live.pdf, revision = b.cover?.image?.startsWith('/') ? b.cover.image : '';
      import('/stage/cover.js?v=' + STAGE_V).then(mod => mod.bookPage(pdf.book, pdf.page, revision, pdf.cut))
        .then(src => { if (src || live.image) img.src = src || live.image; }).catch(() => { if (live.image) img.src = live.image; });
    } else img.src = live.image;
    return homeFace(spread, live);
  };
  const lecturePic = (b) => {
    const box = h('span', { class: 'lp' });
    if (b.video) { if (b.ms) box.append(lcVideoStill(b.bundle, b.ms)); }
    else box.append(whole(box, h('img', { alt: '', src: lcBundleUrl(b.bundle) + 'frame.svg?svg=end' })));
    box.append(h('span', { class: 'pl', html: ICON.play }));
    return box;
  };
  const homeButton = (t, b, tile, kind) => {
    const label = tile && b.id === 'textbook' && b.cover?.kind === 'homework' ? b.cover.title : b.label;
    const lesson = b.cover?.kind === 'book' ? b.live?.lesson : null;
    const lecture = b.kind === 'lecture', oral = kind === 'oral';
    const cover = !oral && b.cover;
    // 课本的封面自己印着书名、学科在页签上，不再写；照片册的册名和入口名不同时才写
    const bookName = cover?.kind === 'homework' && cover.title !== label ? cover.title : null;
    const subtitle = lesson || bookName;
    const day = cover?.image && cover.day;
    const detail = lecture && b.ms ? lcClock(b.ms) : day ? Number(day.slice(5, 7)) + '月' + Number(day.slice(8, 10)) + '日' : null;
    const art = lecture || (b.cover && !oral) ? null : h('span', { class: 'ta', html: tile ? tileArt(t.mark, b.id) : actArt(b.base) });
    const enter = () => {
      const current = S.home?.tutors.find(teacher => teacher.name === t.name);
      if (current) pickButton(current, tile ? { ...b, kind: 'start' } : b);
    };
    return h('button', { type: 'button', class: 'bt ' + (tile ? 'bt-tile' : lecture ? 'bt-lecture' : 'bt-act') +
      (oral ? ' bt-oral' : b.cover ? ' bt-cover' : '') + ' home-' + kind,
      title: [label, subtitle].filter(Boolean).join(' · '),
      'data-local-book': b.base === 'textbook' && b.cover?.kind === 'book' && !lecture,
      'aria-description': lecture ? '小课堂' + (b.ms ? '，时长 ' + lcClock(b.ms) : '') : oral && b.cover ? '打开' + b.cover.title : null,
      [tile ? 'data-tile' : 'data-bid']: b.id, on: { click: enter } },
      lecture ? homeFace(lecturePic(b)) : entryFace(t, b, art), homeCaption(label, b.live, lesson, bookName, detail));
  };
  // 入口首先由它打开的内容分类。老师、activity 显示名和读序都可以由家长改。
${COURSE_JS}
${SCHOOL_JS}
  const homeEntries = (t, tiles, buttons, album) => {
    const books = [], other = [], shelf = [], lectures = [];
    const add = (b, tile) => {
      const cover = b.cover?.kind;
      let group = other, kind = 'action', tier = '小', shape = '方';
      if (b.kind === 'lecture') { group = lectures; kind = 'lecture'; tier = '中'; shape = '长横'; }
      else if (tile && b.id === 'talk') { kind = 'oral'; tier = '中'; shape = '长横'; }
      else if (!tile && cover === 'book') { group = shelf; kind = 'textbook'; tier = '中'; shape = '常竖'; }
      else if (cover) {
        group = books;
        kind = cover === 'book' ? 'textbook' : !tile && cover === 'homework' ? 'album' : 'notebook';
        // 课本和作业本天天用，同在大档
        tier = kind === 'textbook' || (tile && cover === 'homework') ? '大' : '中';
        shape = kind === 'album' ? '常横' : '常竖';
      }
      group.push({ id: (tile ? 'tile/' : 'button/') + b.id, tier, shape,
        section: group === shelf ? 'shelf' : group === lectures ? 'lecture' : undefined,
        stamp: JSON.stringify([b, t.mark]), make: () => homeButton(t, b, tile, kind) });
    };
    for (const tile of tiles) add(tile, true);
    const courses = buttons.filter(b => b.courseware);
    for (const button of buttons) if (!button.courseware) add(button, false);
    if (t.extras.includes('dictation')) other.push({ id: 'extra/dictation', tier: '中', shape: '常横',
      stamp: t.lang, make: () => photoBtn(t) });
    // 空夹子里只有「从相册加」，排在这一页最后，不把小课堂挤到下一屏
    const folder = courses.length || album ? [cwEntry(t, courses, album)] : [];
    return courses.length ? [...books, ...other, ...folder, ...shelf, ...lectures] : [...books, ...other, ...shelf, ...lectures, ...folder];
  };

  // 页与页签常驻，轮询只在内容变化时更新，保留每页的竖滚位置。
  const K = { front: null, step: 0, scrollMode: null, names: [], papers: new Map(), tabs: new Map(), dots: new Map(), entered: null };
  const FRONT_KEY = 'kid-home-front';
  const stashFront = () => {
    if (PREVIEW || !K.entered) return;
    const positions = [];
    for (const [tutor, paper] of K.papers) {
      const anchor = paper.readAnchor();
      if (anchor) positions.push([tutor, anchor]);
    }
    try { sessionStorage.setItem(FRONT_KEY, JSON.stringify({ ...K.entered, positions })); } catch {}
  };
  const takeFront = () => {
    if (PREVIEW) return null;
    try {
      const saved = sessionStorage.getItem(FRONT_KEY);
      sessionStorage.removeItem(FRONT_KEY);
      if (saved) return saved.startsWith('{') ? JSON.parse(saved) : { tutor: saved };
    } catch {}
    return null;
  };
  $('#pages').addEventListener('click', (e) => {
    const card = e.target.closest('.bt[data-entry]'), tutor = card?.closest('.pc')?.dataset.tutor;
    if (!tutor || PREVIEW || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    K.entered = { tutor, id: card.dataset.entry };
    if (card.matches('a[href]')) stashFront();
  }, true);
  const reduced = () => Boolean(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const homeTutorsOf = (H) => {
    const byName = new Map(H.tutors.map((t) => [t.name, t]));
    return H.pages.filter(page => byName.has(page.tutor)).map(page => ({ t: byName.get(page.tutor), page }));
  };
  /** 桌面的设备档位与老师页共用 deviceFor，格子按实际可用纸宽排 */
  const homeDev = () => {
    const home = $('#home'), d = debug.get('device') || deviceFor(home.clientWidth, home.clientHeight);
    home.dataset.dev = d === 'phone' ? 'phone' : d === 'tablet-portrait' ? 'portrait' : 'landscape';
  };
  // ---- 家长端「首页」里的预览:S.pv = {tutor, sel, edit: {k, kind, label, until} | null},家长页塞进来的,只在预览里 ----
  const pvHost = () => { try { return window.parent !== window && typeof window.parent.cotutorPreview === 'function' ? window.parent : null; } catch { return null; } };
  const pvTell = (ev) => { const host = pvHost(); if (host) host.cotutorPreview(ev); };
  if (PREVIEW) {
    window.cotutorPreviewSet = (o) => {
      if (!o) return;
      // 家长调整了顺序或开关:重读孩子的首页;在看的那位还在就停在他
      const show = () => {
        if (!S.home || S.tutor) return;
        if (o.front && K.names.includes(o.front)) K.front = o.front;
        renderHome();
        if (o.front) scrollHome(K.front, 'instant');
      };
      if (o.reload) loadHome().then(show); else show();
    };
    // 点入口告诉家长页编辑哪颗。点页签和横翻走孩子端同一条路。
    document.addEventListener('click', (e) => {
      if (e.target.closest && e.target.closest('#tabs .tab')) return;
      const pc = e.target.closest ? e.target.closest('#deck .pc') : null;
      e.preventDefault(); e.stopPropagation();
      const bt = pc ? e.target.closest('.bt') : null;
      if (!bt) return;
      const bid = bt.dataset.bid;
      if (bt.dataset.tile) pvTell({ act: 'tile', tutor: pc.dataset.tutor, id: bt.dataset.tile });
      else if (bid !== undefined) pvTell({ act: 'button', tutor: pc.dataset.tutor, id: bid });
      else pvTell({ act: 'extra', tutor: pc.dataset.tutor, kind: 'dictation' });
    }, true);
  }
  /** 每位老师一页，页签上放头像、学科。 */
  const renderDeck = (list) => {
    const pages = $('#pages'), tabs = $('#tabs'), dots = $('#home-dots');
    for (const [n, paper] of K.papers) if (!K.names.includes(n)) {
      paper.page.remove(); K.papers.delete(n);
      K.tabs.get(n).remove(); K.tabs.delete(n);
      K.dots.get(n).remove(); K.dots.delete(n);
    }
    for (const [i, { t, page }] of list.entries()) {
      const n = t.name, active = n === K.front;
      let paper = K.papers.get(n), tab = K.tabs.get(n), dot = K.dots.get(n);
      if (!paper) {
        const id = encodeURIComponent(n);
        const el = h('section', { class: 'c c-tutor pc', 'data-tutor': n, id: 'paper-' + id, role: 'tabpanel', 'aria-labelledby': 'tab-' + id });
        paper = new HomePaper(el);
        tab = h('button', { type: 'button', class: 'tab', 'data-tutor': n, id: 'tab-' + id, role: 'tab', 'aria-controls': el.id,
          on: { click: () => scrollHome(n, reduced() ? 'instant' : 'smooth') } });
        dot = h('i');
        K.papers.set(n, paper); K.tabs.set(n, tab); K.dots.set(n, dot);
      }
      const el = paper.page, { buttons, tiles } = page;
      const sig = JSON.stringify([t.mark, t.lang, buttons, tiles, t.extras, page.album]);
      if (paper.signature !== sig) {
        paper.set(homeEntries(t, tiles, buttons, page.album));
        paper.signature = sig;
      }
      el.style.setProperty('--sc', colorOf(t));
      el.classList.toggle('front', active);
      el.inert = !active;
      for (const card of paper.cards.values()) card.inert = Boolean(S.gated && !card.hasAttribute('data-local-book'));
      const tsig = JSON.stringify([t.avatar, t.display, t.subject, t.color]);
      if (tab.dataset.sig !== tsig) {
        tab.dataset.sig = tsig;
        tab.style.setProperty('--sc', colorOf(t));
        tab.setAttribute('aria-label', t.display);
        tab.replaceChildren(avatarEl(t), h('span', { class: 'sub' }, t.subject || t.display));
        dot.style.setProperty('--sc', colorOf(t));
      }
      tab.classList.toggle('front', active);
      tab.tabIndex = active ? 0 : -1;
      tab.setAttribute('aria-selected', String(active));
      if (active) tab.setAttribute('aria-current', 'page'); else tab.removeAttribute('aria-current');
      dot.classList.toggle('on', active);
      // 只挪次序变了的页；把旧页重新 append 会重载里面的视频。
      for (const [parent, node] of [[pages, el], [tabs, tab], [dots, dot]]) {
        if (parent.children[i] !== node) parent.insertBefore(node, parent.children[i] || null);
      }
    }
    dots.hidden = list.length < 2;
    for (const paper of K.papers.values()) paper.arrange();
  };
  const pageStep = () => {
    const pages = $('#pages'), page = pages.firstElementChild;
    return page ? page.getBoundingClientRect().width + parseFloat(getComputedStyle(pages).columnGap) : 0;
  };
  const selectHome = (n) => {
    if (n !== K.front) {
      K.front = n;
      renderDeck(homeTutorsOf(S.home));
      if (PREVIEW) pvTell({ act: 'front', tutor: n });
    }
    const tab = K.tabs.get(n), tabs = $('#tabs');
    if (tab.offsetLeft < tabs.scrollLeft || tab.offsetLeft + tab.offsetWidth > tabs.scrollLeft + tabs.clientWidth) tabs.scrollLeft = tab.offsetLeft;
  };
  const scrollHome = (n, behavior) => {
    const i = K.names.indexOf(n);
    if (i < 0) return;
    selectHome(n);
    K.step = pageStep();
    K.scrollMode = behavior === 'smooth' ? 'smooth' : null;
    $('#pages').scrollTo({ left: i * K.step, behavior });
  };
  const alignHome = () => {
    homeDev();
    for (const paper of K.papers.values()) paper.arrange();
    if (K.front && pageStep() !== K.step) {
      scrollHome(K.front, 'instant');
      K.scrollMode = 'align';
    }
  };
  // 转屏时原生横滚可能先于 resize 到达，旧页宽的偏移不能拿来选学科。
  $('#pages').addEventListener('scroll', () => {
    const step = pageStep(), pages = $('#pages');
    if (!step || !S.home) return;
    if (step !== K.step) { alignHome(); return; }
    if (K.scrollMode) {
      // WebKit 转屏后仍可能送来上一趟停靠的位置。重新对准已经选好的页签。
      const left = K.names.indexOf(K.front) * step;
      const aligned = Math.abs(pages.scrollLeft - left) <= 1;
      if (K.scrollMode === 'align' && !aligned) pages.scrollTo({ left, behavior: 'instant' });
      if (K.scrollMode === 'smooth' && aligned) K.scrollMode = null;
      return;
    }
    const i = Math.max(0, Math.min(K.names.length - 1, Math.round(pages.scrollLeft / step)));
    const n = K.names[i];
    if (n && n !== K.front) selectHome(n);
  });
  // 孩子自己翻页时，从手下这一页接着走，即使之前点页签的横滚还没结束。
  for (const ev of ['pointerdown', 'wheel', 'keydown', 'focusin']) $('#pages').addEventListener(ev, () => { K.scrollMode = null; }, { passive: true });
  $('#tabs').addEventListener('keydown', (e) => {
    const i = K.names.indexOf(K.front), count = K.names.length;
    if (!count) return;
    const index = { ArrowLeft: (i + count - 1) % count, ArrowRight: (i + 1) % count, Home: 0, End: count - 1 }[e.key];
    if (index === undefined) return;
    e.preventDefault();
    scrollHome(K.names[index], 'instant');
    K.tabs.get(K.front).focus({ preventScroll: true });
  });
  window.addEventListener('resize', alignHome);
  new ResizeObserver(alignHome).observe($('#pages'));
  const renderHome = () => {
    const H = S.home;
    document.title = H.title; $('#title').textContent = H.title;
    homeDev();
    const list = homeTutorsOf(H);
    const names = list.map((x) => x.t.name);
    $('#deck').hidden = !names.length;
    const reordered = names.length !== K.names.length || names.some((n, i) => n !== K.names[i]);
    const back = names.length && !K.names.length ? takeFront() : null;
    K.names = names;
    if (!names.includes(K.front)) K.front = names.includes(back?.tutor) ? back.tutor : names[0] || null;
    if (names.length && S.homeDraw) { S.homeDraw = false; ctReplay(ctMark, 'ct-draw'); }
    renderDeck(list);
    homeAccess();
    if (CW.owner) cwOpen(CW.owner);
    if (reordered && K.front) scrollHome(K.front, 'instant');
    if (back && back.tutor === K.front && back.id) {
      for (const [tutor, anchor] of back.positions || []) K.papers.get(tutor)?.restoreAnchor(anchor);
      K.papers.get(K.front).returnTo(back.id);
      K.entered = back;
    }
  };
${SIDE_ART_JS}${MINE_JS}  const loadHome = async () => {
    const turn = MINE.turn;
    try {
      const home = await api('GET', '/api/kid/home');
      setOffline(false);
      // 「我的」里刚换的还没存完:这一份可能是换之前的,存完会再读
      if (MINE.jobs || turn !== MINE.turn) return;
      S.home = MINE.saved = home; mineHand(); setGated(!REEL && S.home.ready === false); renderHome(); phIdle(); coverSoon();
    } catch { setOffline(true); }
  };
  /**
   * 课本封面:首页上有一册还没有封面(cover 没有 image,底下是学科色 + 书名的占位),空闲时在本页画第 1 页交上来(PUT /api/kid/textbook/cover),
   * 画好直接换上。画的那一小块是舞台包的 cover.js(src/ui/stage/pdf.ts:pdf.js 分段取,只拉第 1 页),不开舞台。
   * 一册一次、一次画一册;画不出、交不上就一直是占位,这次打开不再试。家长端首页里的预览是同一个页面,家长放好课本、开家长端首页时就画好了;录像不画
   */
  const COVER = { tried: new Set(), busy: false, timer: 0 };
  const coverSoon = () => {
    if (REEL || COVER.busy || COVER.timer) return;
    const wait = (fn) => (window.requestIdleCallback ? window.requestIdleCallback(fn, { timeout: 3000 }) : setTimeout(fn, 1500));
    COVER.timer = setTimeout(() => wait(() => { COVER.timer = 0; coverDraw(); }), 800);
  };
  /** 首页上所有课本的封面(方砖和 activity 按钮上的) */
  const bookCovers = () => (S.home?.pages || []).flatMap(page => [...page.tiles, ...page.buttons]).map(x => x.cover).filter(c => c?.kind === 'book');
  const coverDraw = async () => {
    const c = bookCovers().find((x) => !x.image && !COVER.tried.has(x.book));
    if (!c || document.hidden || S.tutor) return;
    COVER.tried.add(c.book); COVER.busy = true;
    try {
      const mod = await import('/stage/cover.js?v=' + STAGE_V);
      const image = await mod.bookCover(c.book);
      if (image) {
        await api('PUT', '/api/kid/textbook/cover', { book: c.book, image });
        for (const x of bookCovers()) if (x.book === c.book && !x.image) x.image = image;
        if (!S.tutor) renderHome();
      }
    } catch {}
    COVER.busy = false;
    coverSoon();
  };
  const homeAccess = () => {
    const books = Boolean($('#pages [data-local-book]'));
    document.body.classList.toggle('local-books', books);
    $('#pages').inert = $('#tabs').inert = Boolean(S.offline || (S.gated && !books));
    $('#gate small').textContent = books ? '可以先打开课本自己学' : '叫爸爸妈妈来看一下';
    mineAccess();
  };
  /** 家庭服务在线时，课本和随书字幕可以在本机播放。实时老师恢复后，在原页接回通话。 */
  const gateCheck = async () => {
    if (REEL) return;
    const visit = tutorVisit;
    try {
      const home = await api('GET', '/api/kid/home');
      if (visit !== tutorVisit || S.offline) return;
      S.home = MINE.saved = home; setGated(home.ready === false); renderHome();
    } catch {}
  };
  const setGated = (on) => {
    if (S.gated === on) return;
    S.gated = on;
    document.body.classList.toggle('gated', on);
    if (!S.tutor) return;
    if (on && BP.base !== 'textbook') { closeTutor(); return; }
    if (on) liveClose(); else liveOpen({ listen: BP.listen }, Boolean(RD.guide));
    renderBar(); lsShow();
  };
  const setOffline = (off) => {
    if (S.offline === off) return;
    S.offline = off;
    // 断了多久记一笔流水(kid-log.ts):断着发不出去,通了再报
    kidLog.offline(off);
    document.body.classList.toggle('offline', off);
    homeAccess();
    if (off && S.tutor) closeTutor();
  };

  // ---- 老师页 ----
  // 每次从首页打开都是独立的一次访问,即使还是同一位老师。退出后,上次的进门、铺页和轮询结果都作废。
  let tutorVisit = 0;
  /**
   * 首页按钮带 via、activity 的铺页方式及是否进门。调试入口 ?tutor= 打开老师今天的记录。
   */
  const openTutor = (t, intent) => {
    unlock();
    playLeave();
    const visit = ++tutorVisit;
    if (S.stage) closeStage();
    S.tutor = t; S.day = null; S.date = intent.date || null; S.sections = []; S.pending = false;
    S.thread = intent.thread || null; S.newThread = !S.thread;
    S.via = intent.via || null; S.lecture = intent.lecture ? { ...intent.lecture, watch: null, sent: false, marks: [], done: [], log: [] } : null;
    BP.base = intent.base; BP.listen = intent.listen; BP.toc = null; BP.entering = Boolean(intent.enter); BP.past = null; BP.loading = null; BP.jump++; BP.dayView = ''; BP.go = null; BP.menu = null; BP.shown = null; S.door = intent.thread || null; lsReset();
    PLAY.active = true; PLAY.skew = null; PLAY.reelId = null;
    // 麦克风的自检和通话共用 liveOpen 建的 AudioContext。
    if (S.gated) liveFace(t); else liveOpen(intent);
    renderBar();
    tintBack(t);
    if (intent.lesson) { lcAdopt(intent.lesson); lsStart(intent.lesson); }
    else if (S.lecture) lsStart(lessonStep(lessonInit(), { t: 'act', act: { k: '翻', page: lcPage(S.lecture) } }));
    else lsOpenStage();
    $('#home').inert = true;
    $('#tutor').classList.add('on'); pageTheme(false);
    setBar('idle');
    loadDay().then(async () => {
      // 返回后立刻又点了课本，等上一页的落笔、擦除和整格替换写进原件，再取新课的首帧。
      if (intent.enter && intent.base === 'textbook') await bookInkSave;
      if (visit !== tutorVisit) return;
      if (intent.enter) bpEnter();
    });
    viewKey = ''; viewNote();
  };
  const tutorColor = () => colorOf(S.tutor);
  /**
   * 进门(孩子先说):服务端记一条「进门」、铺好页,回话题 id;之后孩子说的、拍的、按「给老师看」都接着这个话题,第一条才叫老师。
   * 老师忙时等一秒重试，离开页面后作废。首页已经换掉这个入口时回去取新首页。
   */
  const bpEnter = (visit = tutorVisit) => {
    const t = S.tutor;
    if (visit !== tutorVisit || !t || !S.newThread || !S.via) return;
    api('POST', '/api/kid/enter?tutor=' + encodeURIComponent(t.name), { via: S.via, device: S.device, ...(S.lecture?.watch ? { lecture: { bundle: S.lecture.bundle, ...S.lecture.watch } } : {}) }).then(async (j) => {
      if (visit !== tutorVisit || !S.newThread || !j || !j.thread) return;
      S.date = j.date; S.thread = j.thread; S.door = j.thread; S.newThread = false; S.via = null;
      const page = await api('GET', lessonUrl(t.name, j.date, j.thread)).catch(() => null);
      if (visit !== tutorVisit) return;
      if (!page?.lesson) return closeTutor();
      lcAdopt(page.lesson); lsStart(page.lesson);
      BP.entering = false; renderBar();
      await loadDay();
    }, (e) => {
      if (visit !== tutorVisit) return;
      if (e && e.status === 409) setTimeout(() => bpEnter(visit), 1000);
      else closeTutor();
    });
  };
  /** 点回首页:这次进的门孩子没开口,就不存(服务端只删只进了门的话题) */
  const bpLeave = () => {
    const t = S.tutor, th = S.door;
    S.door = null;
    if (t && th) bookBoardQueue.then(() => api('POST', '/api/kid/leave?tutor=' + encodeURIComponent(t.name), { thread: th })).catch(() => {});
  };
  /** 拍照 / 相册:一个现做的 file input(和输入条的相机同一套 wireFile),拍完进发照片屏;发出去时铺上照片页(ps-go) */
  const bpPick = (camera) => {
    if (!S.tutor || S.pending || REEL) return;
    unlock();
    const f = h('input', camera ? { type: 'file', accept: 'image/*', capture: 'environment', style: 'display:none' } : { type: 'file', accept: 'image/*', multiple: true, style: 'display:none' });
    wireFile(f);
    f.addEventListener('cancel', () => f.remove());
    f.addEventListener('change', () => setTimeout(() => f.remove(), 0));
    document.body.append(f);
    f.click();
  };
  /** 孩子拍来了几张(上传时服务端回了宽高):先落在自己这一份上,接在照片页后面——不等老师(服务端收到这一条时照同样的规矩铺) */
  const bpPhotos = (list) => {
    if (BP.base !== 'homework') return;
    const photos = list.filter((x) => x && x.path && x.w > 0 && x.h > 0).map((x) => ({ src: x.path, w: x.w, h: x.h }));
    if (!photos.length) return;
    // 数学的照片上点的是数和算式,不弹田字格(同服务端);作业本:接在整本后面,记着今天(同服务端)
    const book = LS.l?.pages.find((x) => x.kind === 'photo' && x.day);
    const today = book?.day || S.day?.date || '';
    const ev = { t: 'photo', photos, pick: !(S.tutor && S.tutor.subject === '数学'), ...(today ? { day: today, book: book?.title } : {}) };
    const l = lessonStep(LS.on && LS.l ? LS.l : lessonInit(), ev);
    if (LS.on && LS.l) { LS.l = l; lsShow(); return; }
    lsStart(l);
  };
  // ---- 照片册(base: homework):一整本连着滚(舞台画),顶栏写窗停在哪一天,目录是一周一排的小卡 ----
  const WEEK = '日一二三四五六';
  const dateUTC = (day) => new Date(Date.UTC(Number(day.slice(0, 4)), Number(day.slice(5, 7)) - 1, Number(day.slice(8, 10))));
  const weekday = (day) => '星期' + WEEK[dateUTC(day).getUTCDay()];
  /** 周的那一行:「11月16日 – 22日」(跨月写全) */
  const weekName = (day) => { const a = dateUTC(weekOf(day)), b = new Date(a.getTime() + 6 * 86400000); return (a.getUTCMonth() + 1) + '月' + a.getUTCDate() + '日 – ' + (b.getUTCMonth() === a.getUTCMonth() ? '' : (b.getUTCMonth() + 1) + '月') + b.getUTCDate() + '日'; };
  /** 作业本的几天(从早到晚):哪天、那天的照片;今天还没拍也有一天(空的) */
  const hwDays = (p) => {
    const days = new Map();
    const get = (day) => {
      if (!days.has(day)) days.set(day, { day, photos: [], char: '' });
      return days.get(day);
    };
    get(p.day);
    for (const ph of p.photos) get(photoDay(ph, p.day)).photos.push(ph);
    for (const run of p.cardRuns || []) if (run.cards.length) get(run.day).char ||= run.cards[0].char;
    return [...days.values()].sort((a, b) => a.day.localeCompare(b.day));
  };
  /** 顶栏:窗停在哪一天(今天写「今天」,以前写「星期五」加小字日子) */
  const hwTitle = (p, d) => {
    $('#st-ttl').replaceChildren(...(d === p.day ? [h('b', {}, '今天')] : [h('b', {}, weekday(d)), h('small', {}, dayTitle(d))]));
  };
  /** 作业本的目录:一周一排(老的在上,这一周在最下;进来停在最下),一天一张小卡(那天第一张的缩图,多张的叠一张),卡下写星期几;点了滚到那一天 */
  const hwToc = async () => {
    const p = LS.l && lessonPage(LS.l);
    if (!p || p.kind !== 'photo' || !p.day) return;
    const visit = tutorVisit;
    const loaded = hwDays(p).map((d) => ({ day: d.day, n: d.photos.length, char: d.char, image: d.photos.length ? '/api/kid/image?p=' + encodeURIComponent(d.photos[0].src) : null }));
    const old = p.older ? await api('GET', hwUrl('days')).catch(() => null) : null;
    if (visit !== tutorVisit || lessonPage(LS.l)?.title !== p.title) return;
    const archived = (old?.days || []).filter((d) => d.day < loaded[0].day).map((d) => ({
      day: d.day, n: d.n, char: d.char, image: d.first ? '/api/kid/homework/photo?' + new URLSearchParams({ tutor: S.tutor.name, book: p.title, day: d.day, f: d.first }) : null
    }));
    BP.menu = [...archived, ...loaded];
    lsShow();
  };
  const hwMenu = (p, cur, days) => {
    const box = $('#hwk');
    if (!days) { box.classList.remove('on'); BP.shown = null; return; }
    if (BP.shown === days) return;
    BP.shown = days;
    const weeks = [];
    for (const d of days) { const w = weekOf(d.day), last = weeks[weeks.length - 1]; if (last && last.w === w) last.days.push(d); else weeks.push({ w, days: [d] }); }
    const card = (d) => h('button', { type: 'button', class: 'c' + (d.n > 1 ? ' many' : '') + (d.n || d.char ? '' : ' none') + (d.day === cur ? ' cur' : ''), 'aria-label': weekday(d.day) + ' ' + dayTitle(d.day) + (d.n ? '' : d.char ? '，' + d.char : ',还没拍'), on: { click: () => hwGoDay(d.day) } },
      h('span', { class: 'th' }, d.n ? h('img', { src: d.image, alt: '', loading: 'lazy' }) : h('span', { class: d.char ? 'glyph' : '' }, d.char || '还没拍')),
      h('b', {}, d.day === p.day ? '今天' : weekday(d.day)));
    $('#hwk .hd b').textContent = p.title + ' · 目录';
    $('#hwk').style.setProperty('--bk', tutorColor());
    $('#hwk .ls').replaceChildren(...weeks.map((w) => h('section', {}, h('h4', {}, h('span', {}, weekName(w.days[0].day))), h('div', { class: 'row' }, ...w.days.map(card)))));
    $('#hwk').classList.add('on');
    const ls = $('#hwk .ls'); ls.scrollTop = ls.scrollHeight;
  };
  $('#hwk-x').innerHTML = ICON.close;
  $('#hwk-x').addEventListener('click', () => { BP.menu = null; lsShow(); });
  /** 目录上点了一天:收起目录,舞台滚到那一天的分割线(停下来照挪窗报给服务端) */
  const hwGoDay = async (day) => {
    BP.menu = null; lsShow();
    pickHide();
    const jump = ++BP.jump;
    let p = lessonPage(LS.l);
    while (p?.older && day <= p.older) {
      if (!await hwEarlier(p.older) || jump !== BP.jump) return;
      p = lessonPage(LS.l);
    }
    BP.go = { day, n: (BP.go ? BP.go.n : 0) + 1 };
    lsShow();
  };
  const hwUrl = (action) => '/api/kid/homework/' + action + '?' + new URLSearchParams({ tutor: S.tutor.name, date: S.day.date, thread: S.thread });
  /** 接上一批只补照片和边界，取图期间刚落下的笔或刚拍的图留在原页。 */
  const hwEarlier = (cursor) => {
    if (!S.thread || !S.day?.date || REEL) return Promise.resolve(false);
    if (BP.loading) return BP.loading;
    const visit = tutorVisit, thread = S.thread;
    BP.loading = api('POST', hwUrl('earlier') + '&cursor=' + encodeURIComponent(cursor), {}).then((batch) => {
      if (visit !== tutorVisit || thread !== S.thread || !LS.l || !batch || batch.older === cursor) return false;
      const page = LS.l.pages.find((x) => x.kind === 'photo' && x.day);
      if (!page || page.older !== cursor) return false;
      const known = new Set(page.photos.map((ph) => ph.src));
      const photos = [...batch.photos.filter((ph) => !known.has(ph.src)), ...page.photos];
      const loaded = page.cardRuns || [];
      const cardRuns = [...(batch.cardRuns || []).filter(r => !loaded.some(current => current.day === r.day && current.after === r.after)), ...loaded];
      LS.l = { ...LS.l, pages: LS.l.pages.map((x) => x === page ? { ...page, photos, ...(cardRuns.length ? { cardRuns } : {}), older: batch.older, origin: batch.origin } : x) };
      lsShow();
      return true;
    }).catch(() => false).finally(() => { if (visit === tutorVisit && thread === S.thread) BP.loading = null; });
    return BP.loading;
  };
  /** 舞台报真正进窗的照片。已经取过（含没有记号）的、正在取的，在这次进册时只问一次。 */
  const hwPast = (visible) => {
    if (!S.thread || !S.tutor || !S.day?.date || !Array.isArray(visible)) return;
    const cache = BP.past || (BP.past = { requested: new Set(), marks: {} });
    const srcs = visible.filter((src) => !cache.requested.has(src));
    if (!srcs.length) return;
    const q = new URLSearchParams();
    for (const src of srcs) { cache.requested.add(src); q.append('src', src); }
    api('GET', hwUrl('past') + '&' + q).then((j) => {
      if (BP.past !== cache) return;
      cache.marks = { ...cache.marks, ...j.past };
      lsShow();
    }, () => { for (const src of srcs) cache.requested.delete(src); });
  };
  const lessonUrl = (tutor, date, thread) => '/api/kid/lesson?' + new URLSearchParams({ tutor, date, thread });
  /** 拉了今天的话题以后:这节课一直听(第一条记着 listen,activity 头上写的)而这会儿是按住说,换过去(回到这节课、刷新页面) */
  const listenSync = (mine) => {
    if (REEL || !LV.on || LV.model.open) return;
    if (mine.some((m) => m.listen === 'open')) liveDispatch({ type: 'listen', open: true });
  };
  // ---- 一节课(课本、作业照片、白纸都是):服务端记着一节课的状态(<date>.<话题>.lesson.json);这里照 lessonStep(src/board/lesson.ts,内联)把老师念过的那几句的动作落上,
  //      孩子在页上做的事也落上、报给服务端,变了就整份发给舞台画(舞台 book.tsx 只照状态画)。
  //      老师一节的动作:第一句前面的马上落;每一句的等它念完(下一句开始放、或嘴放完了)才落,落完记一句念完(said,圈、划、加点照它变旧);孩子打断、老师开了下一轮、不在实时里,没落的一下子都落上。
  //      新的一轮一来先收上一轮的圈、划、加点(round;同服务端定稿时的 lessonSection)。
  //      回到这节课、刷新:照服务端的(lesson.jobs 是已经落进去的那几轮,不再落) ----
  const LS = { on: false, l: null, seen: new Set(), job: null, heard: null, lead: 0, lines: 0, key: '', inkAt: 0, inkPage: null, square: null, dirtyDrafts: new Set(), dirtyCuts: new Set(), answer: null, recT: 0, recKey: '', idleT: 0, playN: 0, lookKey: '', readWindow: null };
  /** 这一节此刻(流式的也算):板上的、还在写的 */
  const lsSection = (job) => S.sections.find((s) => s.job === job);
  const lsActs = (acts) => (acts || []).filter((a) => a && a.do);
  /**
   * 这一节的动作落到第 upTo 句为止(第一句前面的总是落);upTo = Infinity 全落。
   * unsaid:剩下的句子没念到(声音被掐了,孩子打断):圈、划、加点跟着话走,没说的不画;别的照落、句数照记(同服务端的 said)
   */
  const lsApply = (upTo, unsaid) => {
    if (!LS.l || !LS.job) return;
    const sec = lsSection(LS.job);
    if (!sec) return;
    const lead = lsActs(sec.acts);
    if (lead.length > LS.lead) { LS.l = lessonActs(LS.l, lead.slice(LS.lead)); LS.lead = lead.length; }
    const to = Math.min(upTo, sec.lines.length);
    for (; LS.lines < to; LS.lines++) {
      const acts = lsActs(sec.lines[LS.lines].acts);
      LS.l = lessonStep(lessonActs(LS.l, unsaid ? acts.filter((a) => !LESSON_CAPS.LINE_MARKS.includes(a.do.k)) : acts), { t: 'said' });
    }
  };
  const lsReplyPaper = (job) => {
    if (!REEL && LV.jobs.has(job) && LS.l?.at && lessonPage(LS.l)?.kind !== 'lecture') LS.paper = { job, page: LS.l.at };
  };
  /** 这一节都落完了:记下来,不再看它;unsaid = true 是声音被掐了,没念到的句子不画圈、划、加点 */
  const lsFinish = (unsaid) => {
    if (!LS.job) return;
    lsApply(Infinity, unsaid === true);
    lsReplyPaper(LS.job);
    if (!unsaid && LS.job === LV.turnJob && !LV.hushed.has(LS.job)) {
      const section = lsSection(LS.job);
      exampleOffer(section);
      void choiceOffer(section);
      if (section && !section.partial && LS.answer?.job === LS.job) {
        const suggestion = [section, ...section.lines].flatMap(x => lsActs(x.acts)).find(a => a.do.k === '建议')?.do;
        if (suggestion && suggestion.key === LS.answer.key) LS.answer.suggestion = suggestion.help;
      }
    }
    LS.seen.add(LS.job); LS.l = lessonDone(LS.l, LS.job); LS.job = null; LS.lead = 0; LS.lines = 0;
    clearTimeout(LS.idleT); LS.idleT = 0;
    lsShow();
  };
  /** 念讲稿或放老师指定的视频片段时，后一句的翻页要等这一段结束。 */
  const lsPresenting = () => LV.model.status === 'mouth' || LV.model.status === 'lecture';
  /** 写完了还没落完的一节:5 秒后空下来就都落上。已经在等就不重来(每次派发都会经过 lsTick) */
  const lsIdle = () => { if (LS.idleT) return; LS.idleT = setTimeout(() => { LS.idleT = 0; if (!LS.job) return; if (lsPresenting()) lsIdle(); else lsFinish(); }, 5000); };
  /** 新的一节(还没落进来的):上一节没落完的先都落上,从这一节第一句前面的动作起 */
  const lsFeed = () => {
    if (!LS.on || !LS.l) return;
    for (const sec of S.sections) {
      if (!sec || LS.seen.has(sec.job) || sec.job === LS.job) continue;
      if (!(sec.acts && sec.acts.some((a) => a && a.do)) && !sec.lines.some((x) => x.acts && x.acts.some((a) => a && a.do))) {
        if (LS.job) lsFinish();
        LS.l = lessonStep(LS.l, { t: 'round', job: sec.job });
        if (!sec.partial) { LS.seen.add(sec.job); lsReplyPaper(sec.job); }
        continue;
      }
      if (LS.job) lsFinish();
      LS.l = lessonStep(LS.l, { t: 'round', job: sec.job });
      LS.job = sec.job; LS.lead = 0; LS.lines = 0;
    }
    if (LS.job) lsApply(LS.heard?.job === LS.job ? LS.heard.line : 0);
    lsTick();
  };
  /** 这一句开始放了:它前面那几句念完了,落它们的动作 */
  const lsRead = (job, line) => {
    if (!LS.on || LS.seen.has(job)) return;
    LS.heard = { job, line };
    if (LS.job === job) { lsApply(line); lsShow(); }
    else if (line === 0) void loadDay();
  };
  /** 嘴不在说了:这一节写完了、最后一句也放过了,就都落上;不在实时里、只读的马上落;嘴静下来久了也落(念不出来的那几句) */
  const lsTick = () => {
    if (!LS.on || !LS.job) { lsShow(); return; }
    const sec = lsSection(LS.job);
    const done = sec && !sec.partial;
    if (!LV.on || REEL) { lsFinish(); return; }
    if (done && !lsPresenting() && (LS.lines >= sec.lines.length - 1 || !sec.lines.length)) { lsFinish(); return; }
    // 写完了还没落完:嘴静下来 5 秒就都落上;那时嘴还在说就再等一回(嘴说完不一定再经过这里)
    if (done) lsIdle();
    lsShow();
  };
  /** 课页和录像共用的控件状态。旧录像只从纸面本身恢复能确定的部分。 */
  const lsDesk = (p, hwp) => {
    const toc = p?.kind === 'book' && BP.toc?.page.src === p.src ? BP.toc : null;
    const inBook = Boolean(toc && p.title !== '目录');
    BP.nb = inBook && S.thread ? bpNeighbors(p) : null;
    return { ...(LS.material && LS.material.page === p?.id ? { material: LS.material.revision } : {}), hand: document.body.classList.contains('hand-left') ? 'left' : 'right', give: penInk(),
      toc: Boolean(hwp || inBook || p?.kind === 'courseware'), prev: BP.nb?.prev?.title || '', next: BP.nb?.next?.title || '',
      ...(toc && !inBook ? { entries: toc.entries.map(({ title, box }) => ({ title, box })) } : {}),
      day: hwp ? BP.dayView || p.day : '', ...(hwp && BP.menu ? { menu: BP.menu } : {}),
      ...choiceView(), readable: readReady() && (p?.layout !== 'math' || Boolean(RD.guide)), shown: RD.shown, read: readView(), one: RD.one, rate: RD.rate, ...readBar() };
  };
  /** 翻页、圈画、交给老师、老师落笔马上记。滚动和连续写合并，停手或离开时补最后一份。 */
  const lsCapture = () => {
    clearTimeout(LS.recT); LS.recT = 0;
    if (!LS.on || !LS.l || REEL) return;
    const past = BP.past?.marks;
    if (LS.l === LS.recorded && past === LS.recordedPast) return;
    LS.recorded = LS.l; LS.recordedPast = past;
    const key = JSON.stringify([LS.l, past]);
    if (key !== LS.recKey) { LS.recKey = key; playRec({ k: 'lesson', l: LS.l, ...(past && Object.keys(past).length ? { past } : {}) }); }
  };
  // 翻课时孩子端先铺纸，再取这一课的旧笔。等候期间落下的新笔排在后面，不把翻回来的旧笔当成本轮新作答。
  let inkLoad = 0;
  const loadBookInk = async (p, request) => {
    const url = '/api/kid/textbook/ink?' + bookQuery(p) + '&source=' + p.notebook.source;
    const waiting = () => {
      if (inkLoad !== request || !LS.on || LS.l?.at !== p.id || REEL) return false;
      const cur = lessonPage(LS.l);
      return cur?.notebook?.source === p.notebook.source && !cur.kid.noted;
    };
    // 临时断线不能当成这课没写过。只在当前课等，翻走、换书或服务端已带回旧笔就停。
    let notes;
    for (let delay = 400; waiting(); delay = Math.min(delay * 2, 15000)) {
      try { notes = await api('GET', url); if (notes) break; }
      catch (e) { if (e.status >= 400 && e.status < 500 && e.status !== 429) return; }
      await new Promise(resolve => setTimeout(resolve, delay));
    }
    if (!notes || !waiting()) return;
    const cur = lessonPage(LS.l), kid = cur.kid;
    const count = lsInk(), drafts = { ...notes.drafts };
    for (const [key, strokes] of Object.entries(kid.drafts || {})) drafts[key] = [...(drafts[key] || []), ...strokes];
    const ink = [...notes.ink, ...kid.ink];
    const ids = [...notes.ink.map(() => null), ...inkRingIds(kid)];
    const merged = { ...kid, noted: true, ink, inkRingIds: ids, drafts, draftStarts: { ...notes.draftStarts, ...kid.draftStarts }, cells: { ...notes.cells, ...kid.cells } };
    LS.l = { ...LS.l, pages: LS.l.pages.map(x => x === cur ? { ...cur, kid: merged } : x) };
    LS.inkAt += lsInk() - count;
    lsShow();
  };
  const lsShow = (continuous = false) => {
    if (!LS.on || !LS.l || !S.stage) return;
    const p = lessonPage(LS.l);
    if (LS.inkPage !== LS.l.at) {
      $('#stage').classList.remove('book-squares', 'book-cell', 'paper-crossing', 'paper-feedback', 'paper-checking', 'guide-finished');
      LS.dirtyDrafts.clear(); LS.dirtyCuts.clear(); LS.answer = LS.square = null;
      LS.inkPage = LS.l.at; LS.inkAt = lsInk() - (p?.kid.rings?.some((r) => !r.job) ? 1 : 0);
      inkLoad++;
      if (!REEL && p?.notebook && !p.kid.noted) void loadBookInk(p, inkLoad);
    }
    // 老师「看」了别处、翻了页:点字的卡收起来
    const lookKey = (LS.l.look ? LS.l.look.n : 0) + '|' + LS.l.at;
    if (LS.lookKey !== lookKey) {
      // 老师带看不产生孩子的滚页记录。先用目标框，窗图到达后换成实际视口。
      LS.readWindow = LS.l.look?.box ?? LS.l.view;
      const changed = LS.lookKey;
      LS.lookKey = lookKey;
      if (changed && tcOpen() === null) pickHide();
    }
    tcSync();
    // 作业本(检查作业):顶栏写窗停在哪一天,没有前后的箭头;「目录」是一周一排的小卡
    const hwp = p && p.kind === 'photo' && p.day ? p : null;
    if (!REEL && ((RD.at && RD.at !== LS.l.at) || (ZR.at && ZR.at !== LS.l.at))) readForget();
    const d = (REEL && S.reel?.f?.desk) || lsDesk(p, hwp);
    if (REEL) document.body.classList.toggle('hand-left', d.hand === 'left');
    $('#stage').classList.toggle('hw', Boolean(hwp));
    // 课后题没有朗读截。要在原页选组时，窄屏上的老师按键仍要让开两侧的词。
    const needsRoom = RD.info.some((pt, i) => pt?.guide && (RD.parts[i] || pt.guide.methods.some(m => m.topic)));
    $('#stage').classList.toggle('book-garden', p?.kind === 'book' && p.layout === 'prose' && Boolean(d.read?.guide || needsRoom));
    if (hwp) hwTitle(hwp, d.day || hwp.day); else $('#st-ttl').textContent = p?.kind === 'book' && p.title !== '目录' ? p.title : '';
    cwShow(p);
    hwMenu(hwp, d.day, hwp && d.menu);
    $('#st-toc').hidden = !d.toc;
    bmLoad(p); bmButton(p);
    $('#st-nav').classList.toggle('on', d.toc);
    $('#st-prev').hidden = !d.prev; $('#st-next').hidden = !d.next;
    if (d.prev) $('#st-prev').setAttribute('aria-label', '上一课:' + d.prev);
    if (d.next) $('#st-next').setAttribute('aria-label', '下一课:' + d.next);
    const past = hwp ? (REEL ? S.reel?.f?.past : BP.past?.marks) : null;
    const go = (hwp || p?.kind === 'courseware') && BP.go ? BP.go : null;
    // 小课堂那一页:播放器有自己的课名、进度条、画一画,页面的「给老师看」不出
    $('#stage').classList.toggle('lcp', Boolean(p && p.kind === 'lecture'));
    rdUi(d); renderGo(d.give && !S.gated);
    if (!REEL) {
      const controls = JSON.stringify(d);
      const changed = controls !== LS.deskKey;
      if (changed) { LS.deskKey = controls; playRec({ k: 'desk', d }); }
      if (!changed && continuous === true && LS.recorded?.at === LS.l.at) { if (!LS.recT) LS.recT = setTimeout(lsCapture, 350); }
      else lsCapture();
    }
    // 语音签压在舞台上。把实际占住的窗传下去，出卡时字和声调才能避开它。
    let avatar;
    if (hwp?.cardRuns?.length && !REEL) {
      const face = $('#cv-hold .vb-av').getBoundingClientRect(), frame = $('#st-frame').getBoundingClientRect();
      if (face.width && frame.width && frame.height) avatar = [(face.left - frame.left) / frame.width, (face.top - frame.top) / frame.height, (face.right - frame.left) / frame.width, (face.bottom - frame.top) / frame.height];
    }
    const bm = bmStage(p);
    const gridSession = !REEL && p?.kind === 'book' && (p.layout === 'math' || (p.layout === 'prose' && S.tutor?.subject === '语文')) && S.tutor && S.date && S.thread
      ? { tutor: S.tutor.name, date: S.date, thread: S.thread } : undefined;
    const key = JSON.stringify([LS.l, gridSession, d.hand, avatar, d.entries, d.next, d.read, past, go, LS.playN, LS.paper, bm]);
    if (key === LS.key) return;
    LS.key = key;
    postStage({ type: 'lesson', id: S.stage.id, lesson: LS.l, gridSession, readonly: REEL, hand: d.hand, ...(avatar ? { avatar } : {}), ...(LS.paper && !REEL ? { paper: LS.paper } : {}), color: tutorColor(), ...(TRIAL && !REEL ? { mousePen: true } : {}), ...(d.entries ? { toc: { color: tutorColor(), entries: d.entries, ...(bm.tocMark ? { mark: bm.tocMark } : {}) } } : {}), ...(bm.bookmark ? { bookmark: bm.bookmark } : {}), ...(d.next ? { next: { title: d.next } } : {}), ...(go ? { go } : {}), ...(past ? { past } : {}), ...(d.read ? { read: d.read } : {}), ...(p && p.kind === 'lecture' ? { lecture: { url: lcBundleUrl(p.bundle, p.video), marks: S.lecture && S.lecture.bundle === p.bundle ? S.lecture.marks : [], follow: REEL, ...(LS.playN ? { play: LS.playN } : {}) } } : {}) });

  };
  /** 页铺满:舞台开一次,之后只换状态 */
  const lsOpenStage = () => {
    if (S.stage) { lsShow(); return; }
    S.stage = { id: 'lesson:' + (S.thread || 'new') };
    $('#st-ttl').classList.remove('open');
    $('#stage').classList.add('on');
    if (!REEL) playRec({ k: 'caption', text: '' });
    if (!REEL) { cvGhost(false); CV.ghostT = setTimeout(() => cvGhost(true), CV_GHOST_MS); }
    frame = h('iframe', { id: 'st-frame', title: 'stage', src: stageUrl(S.stage.id) });
    $('#stage .top').after(frame);
    LS.key = '';
    if (!LS.l) { rdUi({}); renderGo(false); }
  };
  /** 进一节课:回到的(有话题)照服务端记的,新开的铺目录(课本)、照片页或白纸(作业);没有课本就空着,老师会说 */
  const lsStart = (l, jobs) => {
    LS.on = true; LS.l = l; LS.seen = new Set(jobs || (l && l.jobs) || []); LS.job = null; LS.lead = 0; LS.lines = 0; LS.key = '';
    LS.inkPage = null;
    if (!l) return;
    if (BP.base === 'textbook' && !REEL && S.thread && S.date && !BP.toc) {
      const visit = tutorVisit, thread = S.thread;
      const q = new URLSearchParams({ tutor: S.tutor.name, date: S.date, thread });
      api('GET', '/api/kid/textbook/base?' + q).then(j => {
        if (visit === tutorVisit && thread === S.thread) { BP.toc = j.toc; lsShow(); }
      }).catch(() => {});
    }
    lsOpenStage();
    lsFeed();
  };
  const lsReset = () => { $('#stage').classList.remove('book-squares', 'book-cell', 'paper-crossing', 'paper-feedback', 'paper-checking', 'guide-finished'); exampleClear(); readForget(); RD.rate = 1; clearTimeout(LS.recT); clearTimeout(LS.idleT); LS.idleT = 0; LS.on = false; LS.l = null; LS.job = null; LS.heard = null; LS.key = ''; LS.material = null; LS.square = null; LS.paper = null; CV.sent.clear(); LS.recKey = ''; LS.recorded = LS.recordedPast = null; LS.recT = 0; LS.deskKey = ''; LS.signKey = ''; LS.playN = 0; LS.lookKey = ''; LS.readWindow = null; };
  /** 孩子在页上做的事:先落在自己这一份上,再经实时那条连接报给服务端(它照样落进 lesson.json;base 不是它现在那一页就不落) */
  const lsKid = (ev, report, grading = false) => {
    if (!LS.on || !LS.l || REEL) return;
    const base = LS.l.at, before = LS.l;
    const erasing = ev.t === 'editInk' && ev.op === 'erase';
    const unsubmitted = grading || erasing ? lsInk() - LS.inkAt : 0;
    LS.l = lessonStep(LS.l, ev);
    if ((ev.t === 'cut' || ev.t === 'editInk') && LS.l === before) return;
    if (erasing && unsubmitted > 0) {
      // 擦掉旧笔时，后面刚写的几笔仍然可以交给老师。只把被擦掉的旧笔从基数里减去。
      const old = lessonPage(before).kid.ink.slice(0, -unsubmitted);
      const kept = new Set(lessonPage(LS.l).kid.ink);
      LS.inkAt -= old.filter(line => !kept.has(line)).length;
    }
    const moved = ev.t === 'cut' && ev.action.op !== 'open' && ev.action.op !== 'close';
    if (moved) LS.dirtyCuts.add(cutStateKey(lessonPage(LS.l).kid, LS.l.practice));
    // 收起、重选或再动笔后，迟到的回答仍可听，建议不再落到新纸面上。
    const changedDiagram = ev.t === 'cut' && !moved && activeTool()?.pose?.compare;
    if (ev.t === 'cut' && $('#stage').classList.contains('book-grid') && CV.capT && LV.model.status === 'quiet') {
      clearTimeout(CV.capT); CV.capT = 0; drawStageCaption('');
    }
    if (moved || changedDiagram || ['practice','stroke','editInk','cell','wipe','guided'].includes(ev.t)) {
      LS.answer = null;
      choiceClear();
    }
    const key = LS.l.practice && draftKey(LS.l.practice);
    if (key && ((ev.t === 'stroke' && ev.strip === '@' + key) || (ev.t === 'editInk' && ev.target === key))) {
      if (lessonPage(LS.l).kid.drafts?.[key]?.length) LS.dirtyDrafts.add(key);
      else LS.dirtyDrafts.delete(key);
    } else if (ev.t === 'stroke' || (ev.t === 'cell' && ev.strokes.length) || (ev.t === 'editInk' && ev.op === 'restore')) LS.inkAt = Math.min(LS.inkAt, lsInk() - 1); // ink 满了仍然算新落的一笔
    if (ev.t === 'wipe' || ev.t === 'editInk' || ev.t === 'cell') LS.inkAt = Math.min(LS.inkAt, lsInk());
    // 原题格已单独交给批改老师，保留其他纸面待交的笔数。
    if (grading) LS.inkAt = lsInk() - unsubmitted;
    lsShow(ev.t === 'view' || (ev.t === 'stroke' && !ev.ring));
    if (report && S.thread && base) lvSend({ t: 'board', body: { ...report, thread: S.thread, base } });
  };
  /** 课本和白纸条上的笔数，草稿与拼图另按题判断。 */
  const lsInk = () => { const p = LS.l && lessonPage(LS.l); return p ? p.kid.ink.length + Object.values(p.kid.stripInk || {}).reduce((n, x) => n + x.length, 0) + Object.values(p.kid.cells || {}).reduce((n, x) => n + x.length, 0) : 0; };
  /** 舞台说话(一节课):落笔、擦掉、点字、揭开、挪窗、窗里的图、给老师看 */
  const lsStageMsg = (m) => {
    if (m.courseView && m.courseView !== LS.l?.at) return;
    if (m.type === 'ready') { LS.key = ''; lsShow(); if (REEL && S.reel && S.reel.lcMsg) postStage(S.reel.lcMsg); return; }
    if ((m.type === 'squareProgress' || m.type === 'proseProgress') && m.page === LS.l?.at && !REEL) {
      LS.square = m;
      LS.answer = null;
      return;
    }
    if (m.type === 'paperTrace' && !REEL) {
      $('#stage').classList.toggle('paper-crossing', m.active && guidingSquares());
      return;
    }
    if (m.type === 'paperFeedback' && !REEL) {
      $('#stage').classList.toggle('paper-feedback', m.active && guidingSquares());
      $('#stage').classList.toggle('paper-checking', m.checking && guidingSquares());
      const wasFinished = $('#cv-hold').dataset.voice === 'guide-finished';
      $('#stage').classList.toggle('guide-finished', !!m.guideFinished && guidingSquares());
      const face = $('#stage .paper-face');
      if (!m.active) face?.remove();
      else if (!face && S.tutor) {
        const picture = avatarEl(S.tutor, 'paper-face');
        picture.setAttribute('aria-hidden', 'true');
        $('#stage').append(picture);
      }
      if (wasFinished || m.guideFinished) voiceSync();
      return;
    }
    if (m.type === 'squareFocus' && m.page === LS.l?.at && !REEL) {
      if (!m.active && LS.square) {
        const kind = LS.square.prose ? 'prose' : 'square';
        LS.square = { ...LS.square, [kind]: { ...LS.square[kind], closed: true } };
      }
      // 跟学有自己的配音。点读还在念就先停下。
      if (m.active && LV.model.status === 'reading') liveDispatch({ type: 'readStop' });
      $('#stage').classList.toggle('book-squares', m.active);
      if (m.active) cvGhost(true);
      else $('#stage').classList.remove('paper-crossing', 'paper-feedback', 'paper-checking', 'guide-finished');
      syncSquareVoice();
      lsShow();
      return;
    }
    if (m.type === 'desk') {
      $('#stage').classList.toggle('book-cell', m.open === true);
      // 已经动笔了,进门那句「按住我」让开
      if (m.open === true) cvGhost(true); else voiceSync();
      return;
    }
    if (m.type === 'material' && m.page === LS.l?.at) {
      if (LS.material && (LS.material.revision !== m.revision || LS.material.generation !== m.generation)) LS.square = null;
      LS.material = m; if (!REEL) lsShow(); return;
    }
    if (REEL) return;
    if ((LS.square?.square ?? LS.square?.prose)?.closed && (['stroke', 'pick', 'cell', 'editInk', 'read', 'hear', 'wipe'].includes(m.type) ||
        (m.type === 'view' && Array.isArray(m.box) && (m.box[1] >= LS.square.bottom || m.box[3] <= LS.square.top)))) LS.square = null;
    // 小课堂那一页:画了 / 擦了(整张单子)、看的过程、放完了、老师放的那一段放完了
    if (m.type === 'marks') { if (S.lecture && !REEL && Array.isArray(m.marks)) { S.lecture.marks = m.marks; previewSoon(PV_HAND_MS); } return; }
    if (m.type === 'watch') { if (S.lecture && !REEL && S.lecture.log.length < 500) S.lecture.log.push({ at: m.at, pos: m.pos, play: m.play }); return; }
    if (m.type === 'lecture') { lcWatched(m); return; }
    if (m.type === 'phase') { if (m.phase === 'done' && LS.playN) { LS.playN = 0; if (LV.model.status === 'lecture') liveDispatch({ type: 'lectureDone' }); } return; }
    // 课放不出来:还没看完的(刚从首页点进来)回首页;看过了的留着,老师会说
    if (m.type === 'error' && S.lecture && !S.lecture.watch && !REEL) { closeTutor(); return; }
    if (m.type === 'peek') {
      if (LS.l?.at === m.page) {
        if (m.pdfPage) bmCenter(m.pdfPage);
        if (RD.closedGuide && m.pdfPage && m.pdfPage !== RD.closedGuide.page) {
          RD.closedGuide = null;
          choiceClear();
        }
        previewGot(m);
      }
      return;
    }
    // 选组时先收起进页的说话提示，给纸面最下方的选项让位置。
    if (m.type === 'chooseTopic') { if (m.page === LS.l?.at && CV.ghostT) cvGhost(true); return; }
    if (m.type === 'cut') {
      if (RD.guide || LS.l?.at !== m.page || !LS.l.practice || practiceKey(LS.l.practice) !== m.key ||
          LS.material?.page !== m.page || LS.material.revision !== m.revision) return;
      const event = { key: m.key, revision: m.revision, action: m.action };
      // 舞台传来的起始图只供本页即时摆放。服务端从自己这版讲稿取图。
      const action = m.action.op === 'open' ? { op: 'open', mode: m.action.mode } : m.action;
      lsKid({ t: 'cut', ...event }, { k: 'cut', ...event, action, generation: LS.material.generation });
      previewSoon(PV_HAND_MS);
      return;
    }
    if (m.type === 'practice' || m.type === 'editInk') {
      if (!LS.l || LS.l.at !== m.page || !lessonPage(LS.l)?.notebook) return;
      if (m.type === 'practice') {
        if (m.question) { LS.square = null; cvGhost(true); }
        if (LV.model.status === 'reading') liveDispatch({ type: 'readStop' });
        // 备选讲法可以从自己的第 0 步起播，换题要比较两次选择的小问。
        if (RD.guide || !m.question || !LS.l.practice || practiceKey(LS.l.practice) !== practiceKey(m.question)) clearGuide();
        RD.k = -1; RD.mode = ''; RD.done = RD.resume = false;
        lsKid({ t: 'practice', question: m.question }, { k: 'practice', question: m.question });
      } else {
        const edit = { target: m.target, op: m.op, ...(m.op === 'erase' ? { strokes: m.strokes } : {}) };
        lsKid({ t: 'editInk', ...edit }, { k: 'editInk', ...edit });
        previewSoon(PV_HAND_MS);
      }
      return;
    }
    if (exampleCard && (m.type === 'stroke' || m.type === 'pick')) exampleBubble(false);
    if (m.type === 'stroke' && Array.isArray(m.pts)) {
      const stroke = { pts: m.pts, ...(typeof m.strip === 'string' ? { strip: m.strip } : {}) };
      const ring = m.ring === true && !stroke.strip && typeof m.ringId === 'string' && m.outline ? { id: m.ringId, outline: m.outline } : null;
      lsKid({ t: 'stroke', ...stroke, ...(ring ? { ring } : {}) }, { k: 'stroke', ...stroke,
        ...(ring ? { ring: true, ringId: ring.id, outline: ring.outline, ...(m.crop ? { crop: m.crop } : {}) } : {}) });
      previewSoon(PV_HAND_MS); return;
    }
    if (m.type === 'turn' && typeof m.item === 'string' && typeof m.deg === 'number') { lsKid({ t: 'turn', item: m.item, deg: m.deg }, { k: 'turn', item: m.item, deg: m.deg }); previewSoon(PV_HAND_MS); return; }
    if (m.type === 'wipe') { lsKid({ t: 'wipe' }, { k: 'wipe' }); previewSoon(PV_HAND_MS); return; }
    // 课本的田字格里写了一笔、擦掉了:这一格整个换掉,落进孩子的一层、报给服务端
    if (m.type === 'cell' && typeof m.id === 'string' && Array.isArray(m.strokes)) { const model = typeof m.model === 'string' ? m.model : ''; lsKid({ t: 'cell', id: m.id, strokes: m.strokes }, { k: 'cell', id: m.id, strokes: m.strokes, ...(model ? { text: model } : {}), ...(m.blank === true ? { blank: true } : {}) }, m.grading === true); previewSoon(PV_HAND_MS); return; }
    if (m.type === 'pickAt') { if (!$('#st-pick').hidden) { if (Array.isArray(m.at)) pickPlace(m.at); else pickHide(true); } return; }
    // 长按了一个字:田字格(英文词是四线三格)贴着它,念一遍(在读的先停在这一秒)
    if (m.type === 'pick') { pickShow(m.text, Array.isArray(m.at) ? m.at : null, m.py); pickSay(m.text, m.py); lsKid({ t: 'pick', text: String(m.text || '') }, { k: 'pick', text: m.text }); return; }
    if (m.type === 'hanziAt') { tcPlace(m.n, m.at); return; }
    // 作业本:窗停在哪一天(顶栏跟着写);最后那张白纸上按了拍照、从相册选
    if (m.type === 'day' && typeof m.day === 'string') {
      const course = cwPage();
      if (course) { if (course.sheets.some(s => s.n === Number(m.day))) { CW.n = Number(m.day); cwTitle(course); } return; }
      if (!LS.l || lessonPage(LS.l)?.kind !== 'photo') return;
      BP.dayView = m.day;
      hwPast(m.visible);
      if (m.older && lessonPage(LS.l).older === m.older) hwEarlier(m.older);
      lsShow(); return;
    }
    if (m.type === 'capture') { bpPick(m.camera === true); return; }
    // 目录上点了一项:自己先翻过去,再报给服务端(它照样翻、记下,不叫老师);还没进门(话题还没有)的不翻
    if (m.type === 'bookmark') { if (m.action === 'undo') bmUndo(); return; }
    if (m.type === 'open') { const e = BP.toc && S.thread ? BP.toc.entries.find((x) => x.title === m.title) : null; if (e) bpGo(e); return; }
    if (m.type === 'reader') {
      if (LS.l?.at !== m.page || REEL) return;
      if (m.k !== undefined) readerOpen(m.k);
      else if (choices.open) { choiceClear(); lsShow(); }
      else if (!$('#hw-offer').hidden) exampleBubble(false);
      else if ($('#st-pick').classList.contains('book-bubble')) pickHide();
      else readerClose();
      return;
    }
    // 点读:这一课切好了、轻点了一截
    if (m.type === 'readParts') {
      if (readPartsSet(m)) {
        if (englishBook() && m.english) {
          englishTargets = m.english.targets;
          prepareEnglish(m.english.view);
        } else prepareVisibleGroups();
      }
      lsShow(); return;
    }
    // 点读一截、一块:收孩子点字的卡,老师写的那张不收
    if (m.type === 'read') { if (tcOpen() === null) pickHide(); readTap(m); return; }
    if (m.type === 'hear') { if (tcOpen() === null) pickHide(); hearTap(m); return; }
    if (m.type === 'reveal') { lsKid({ t: 'reveal', text: String(m.text || '') }, { k: 'reveal', text: m.text }); previewSoon(PV_HAND_MS); return; }
    if ((m.type === 'view' || m.type === 'shot') && Array.isArray(m.box) && m.box.length === 4) {
      LS.readWindow = m.box;
      prepareEnglish(m.box);
      prepareVisibleGroups();
    }
    if (m.type === 'view' && Array.isArray(m.box) && m.box.length === 4) { lsKid({ t: 'view', box: m.box, space: m.space }, { k: 'view', box: m.box, space: m.space }); previewSoon(PV_HAND_MS); return; }
    if (m.type === 'shot' && Array.isArray(m.box) && typeof m.image === 'string' && S.thread && LS.l && LS.l.at && !REEL) { lvSend({ t: 'board', body: { k: 'shot', thread: S.thread, base: LS.l.at, box: m.box, space: m.space, image: m.image } }); return; }
    if (m.type === 'paper' && LS.paper?.job === m.job && m.page === LS.l?.at) {
      LS.paper = null; playRec({ k: 'paper', when: 'reply', job: m.job, image: m.image }); return;
    }
    if (m.type === 'submit') {
      // 「给老师看」:窗里的图舞台已经先交了;轻点的直接发这一条,按住说的(CV.give)等松手那一下一起发
      const done = CV.give; CV.give = null;
      const patch = { action: 'submit' };
      if (m.image) { patch.paperAt = Date.now(); CV.sent.set(patch.paperAt, m.image); }
      if (LS.l?.practice && !RD.guide) {
        LS.dirtyDrafts.delete(draftKey(LS.l.practice));
        const key = practiceKey(LS.l.practice), savedKey = cutStateKey(lessonPage(LS.l).kid, LS.l.practice);
        // 按住说话时还有另一只手在拼，按下之后的几步留到下次交。
        if (!done || (LS.answer?.key === key && LS.answer.cut?.moves === lessonPage(LS.l).kid.cuts?.[savedKey]?.moves)) LS.dirtyCuts.delete(savedKey);
      }
      LS.inkAt = lsInk(); lsShow();
      if (done) done(patch); else send('', patch);
      return;
    }
    if (m.type === 'close' || m.type === 'error') { /* 页铺不出来:舞台留着,老师会说 */ }
  };

  /**
   * 课本一课的上一课、下一课(目录上能点的那几项,照先后):下一课 = 后面第一项、它的页在这一课最后一页之后(诗嵌在课下面、页码重叠的跳过);
   * 上一课 = 前面那一项里「下一课」正好是这一课的第一个(没有就是紧挨着的前一项)。这一课不在目录上(老师翻到的小节):上一课是它落在的那一项,下一课照它的页往后找
   */
  const bpNeighbors = (p) => {
    const es = (BP.toc && BP.toc.entries) || [];
    const first = (e) => e.page.pages[0], last = (pages) => Math.max(...pages);
    const nextOf = (i, end) => {
      for (let k = i + 1; k < es.length; k++) {
        if (first(es[k]) > end || (first(es[k]) === end && es[i]?.page.startY != null && es[k].page.startY != null)) return k;
      }
      return -1;
    };
    let i = es.findIndex((e) => e.title === p.title);
    if (i < 0) {
      for (let k = 0; k < es.length; k++) if (first(es[k]) <= p.pages[0]) i = k;
      const n = nextOf(i, last(p.pages));
      return { prev: i >= 0 ? es[i] : null, next: n >= 0 ? es[n] : null };
    }
    const n = nextOf(i, last(p.pages));
    let pv = -1;
    for (let k = 0; k < i; k++) if (nextOf(k, last(es[k].page.pages)) === i) { pv = k; break; }
    if (pv < 0) pv = i - 1;
    return { prev: pv >= 0 ? es[pv] : null, next: n >= 0 ? es[n] : null };
  };
  /** 翻到目录上的另一项(上一课、下一课、一课最后那一行):自己先翻过去,再报给服务端(它照样翻、记下,不叫老师) */
  const bpGo = (e) => {
    if (!e || !LS.on || !LS.l || REEL || !S.thread) return;
    pickHide();
    lsKid({ t: 'act', act: { k: '翻', page: e.page } }, { k: 'open', title: e.title, entry: e.page.entry });
  };
  $('#st-prev').innerHTML = ICON.prev; $('#st-next').innerHTML = ICON.next;
  $('#st-prev').addEventListener('click', () => bpGo(BP.nb && BP.nb.prev));
  $('#st-next').addEventListener('click', () => bpGo(BP.nb && BP.nb.next));
  /** 课本的一课里按「目录」:翻回目录,窗停在这一课那一行;报给服务端(它照样翻,不叫老师) */
  $('#st-toc').innerHTML = ICON.toc + '<span>目录</span>';
  $('#st-toc').addEventListener('click', () => {
    const p0 = LS.l && lessonPage(LS.l);
    if (p0?.kind === 'courseware') { cwDirectory(); return; }
    if (p0 && p0.kind === 'photo' && p0.day) { if (!REEL) hwToc(); return; }
    if (!LS.on || !LS.l || !BP.toc || REEL || !S.thread) return;
    const p = lessonPage(LS.l), base = LS.l.at;
    if (!p || p.kind !== 'book' || p.title === '目录' || !base) return;
    const back = BP.toc.entries.find((x) => x.title === p.title);
    pickHide();
    LS.l = lessonStep(LS.l, { t: 'act', act: { k: '翻', page: BP.toc.page } });
    if (back) LS.l = lessonStep(LS.l, { t: 'view', box: back.box });
    lsShow();
    lvSend({ t: 'board', body: { k: 'open', title: '目录', thread: S.thread, base } });
  });
  /** 浏览器的主题色跟着这一页的底色:首页桌面色,老师页纸色 */
  const pageTheme = (home) => { const m = document.querySelector('meta[name="theme-color"]'); if (m) m.content = home ? '#e9e4d7' : '#faf9f4'; };
  const closeTutor = () => {
    const folder = BP.base === 'courseware' && S.tutor?.name;
    cwReset();
    playLeave(); tutorVisit++; bpLeave(); clearTimeout(PV.timer);
    liveDispatch({ type: 'reset' }); liveClose(); S.lecture = null; reelStop();
    if (S.stage) closeStage();
    clearTimeout(S.pollTimer); silence(); psClose();
    S.tutor = null; S.via = null;
    BP.base = null; BP.toc = null; BP.past = null; BP.loading = null; BP.jump++; BP.dayView = ''; BP.go = null; BP.menu = null; BP.shown = null;
    $('#hwk').classList.remove('on'); lsReset();
    $('#tutor').classList.remove('on'); pageTheme(true); document.body.classList.remove('pending', 'speaking');
    $('#home').inert = REEL;
    if (K.entered && !S.offline && K.front === K.entered.tutor) K.papers.get(K.front)?.returnTo(K.entered.id);
    K.entered = null;
    S.homeDraw = true; loadHome().then(() => { if (folder && !S.tutor) cwOpen(folder); });
  };
  // ---- 点字弹的田字格:每字一个格,笔顺数据 /api/kid/tianzige/<字>(1024 见方、y 向上,组上套 shared/tian.ts 的 TIAN_GLYPH 摆正、居中);
  // 写 = 每一笔的中线用粗线沿着描、外面套这一笔的轮廓做 clipPath,stroke-dashoffset 从头长到尾,和线条笔一个手法;数据没有的字只显示字形不动 ----
  const HZ = new Map();
  const tianzigeData = (ch) => { if (!HZ.has(ch)) HZ.set(ch, fetch('/api/kid/tianzige/' + encodeURIComponent(ch)).then((r) => (r.ok ? r.json() : null)).catch(() => null)); return HZ.get(ch); };
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const sv = (tag, attrs) => { const el = document.createElementNS(SVG_NS, tag); for (const [k, v] of Object.entries(attrs || {})) el.setAttribute(k, String(v)); return el; };
  const polyLen = (pts) => { let n = 0; for (let i = 1; i < pts.length; i++) n += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return n; };
  const HZ_T = '${TIAN_GLYPH}';
  /** 一个格:田字格 + 字形(数据到了是淡灰的轮廓,写完变墨色;没数据是字体的字,不动)+ 右下角几画 */
  const tianzigeBox = (ch) => {
    const svg = sv('svg', { viewBox: '0 0 1024 1024' });
    svg.append(sv('path', { class: 'mid', d: 'M512 0V1024M0 512H1024' }));
    const el = h('div', { class: 'hz', 'data-ch': ch, on: { click: (e) => { e.stopPropagation(); tianzigePlay(el.closest('.pk-hz, .tc'), el); } } }, svg);
    tianzigeData(ch).then((d) => {
      if (!d) { const t = sv('text', { x: 512, y: 512, 'text-anchor': 'middle', 'dominant-baseline': 'central', 'font-size': 1024 * ${TIAN.body}, class: 'ghost done' }); t.textContent = ch; svg.append(t); return; }
      const g = sv('g', { class: 'ghost' + (el._want || el._queued ? '' : ' done'), transform: HZ_T }); // 排着队等写的,数据到了也先淡着
      for (const st of d.strokes) g.append(sv('path', { d: st }));
      svg.append(g);
      el.append(h('span', { class: 'n' }, d.strokes.length + ' 画'));
      el._hz = d;
      if (el._want) tianzigeWrite(el);
    });
    return el;
  };
  /** 回到写完的样子(打断正在写的) */
  const tianzigeReset = (el) => {
    if (el._run) el._run.stop();
    el._run = null; el._then = null; el._want = false; el._queued = false;
    for (const x of el.querySelectorAll('.ink, .clip')) x.remove();
    const ghost = el.querySelector('.ghost'); if (ghost) ghost.classList.add('done');
  };
  /** 写一个字:一笔接一笔,写完调 el._then;数据还没到就记着,到了再写 */
  const tianzigeWrite = (el) => {
    const d = el._hz;
    if (!d) { el._want = true; return; }
    const then = el._then; tianzigeReset(el); el._then = then;
    const svg = el.querySelector('svg');
    const ghost = svg.querySelector('.ghost'); ghost.classList.remove('done');
    const id = 'hz' + Math.random().toString(36).slice(2, 8);
    const defs = sv('defs', { class: 'clip' });
    const ink = sv('g', { class: 'ink', transform: HZ_T });
    const strokes = d.strokes.map((st, i) => {
      const cp = sv('clipPath', { id: id + '-' + i }); cp.append(sv('path', { d: st })); defs.append(cp);
      const pts = d.medians[i] || [];
      const len = Math.round(polyLen(pts)) + 200; // 圆头两端各多出半个笔宽
      const path = sv('path', { d: 'M' + pts.map((q) => q[0] + ' ' + q[1]).join(' L'), 'clip-path': 'url(#' + id + '-' + i + ')' });
      path.style.strokeDasharray = String(len); path.style.strokeDashoffset = String(len);
      ink.append(path);
      return { path, len };
    });
    svg.append(defs, ink);
    let i = 0, timer = null, alive = true;
    el._run = { stop: () => { alive = false; clearTimeout(timer); } };
    const step = () => {
      if (!alive) return;
      if (i >= strokes.length) { ghost.classList.add('done'); ink.remove(); defs.remove(); el._run = null; el._queued = false; const f = el._then; el._then = null; if (f) f(); return; }
      const { path, len } = strokes[i++];
      const ms = Math.max(240, Math.round(len * 0.8)); // 一横约 600 单位 → 半秒多
      void path.getBoundingClientRect();
      path.style.transition = 'stroke-dashoffset ' + ms + 'ms linear';
      path.style.strokeDashoffset = '0';
      timer = setTimeout(step, ms + 200);
    };
    step();
  };
  /** 写一格一格:按顺序一个字接一个字(鼓写完再写励);给了 only 就只写那个字,别的字回到写完的样子 */
  const tianzigePlay = (cardEl, only) => {
    if (!cardEl) return;
    const all = [...cardEl.querySelectorAll('.hz')];
    for (const b of all) tianzigeReset(b);
    const boxes = only ? [only] : all;
    // 排队要写的字先退成淡灰(鼓在写的时候励不该已经是墨色),轮到谁谁再写出来
    for (const b of boxes) { b._queued = true; const g = b.querySelector('.ghost'); if (g && b._hz) g.classList.remove('done'); }
    const go = (k) => { if (k >= boxes.length) return; const b = boxes[k]; b._then = () => setTimeout(() => go(k + 1), 320); tianzigeWrite(b); };
    go(0);
  };
  // ---- 点字弹的四线三格(wordGrid / wordWrite / wordMerge、wordLayout)在 word-draw.ts,和听写页共用;词卡下面的自然拼读拆分(phonicsParts)在 src/shared/phonics.ts ----
__WORD_DRAW_JS__
__PHONICS_JS__
  // ---- 小课堂:一节课里的一页(页集里的「小课堂」),舞台照一节课的状态在页上放(stage/lecture.tsx)。
  //      首页小课堂按钮进来先铺它,孩子从头看完才能开口(canSend);停住了能画,停在同一刻画的几笔算一处,整张单子发回来(S.lecture.marks,带截图);
  //      开口那条带上看的情况与还没带过的画(body.lecture);老师 [[看 0:19–0:30]] 就是在这页上放那一段(放完回 phase done,嘴接着念) ----
  /** 小课堂在哪:课包 /api/bundles/<id>/;视频 /api/kid/lectures/<id>/(lecture.json + video.mp4) */
  const lcBundleUrl = (bundle, video) => (video ? '/api/kid/lectures/' : '/api/bundles/') + encodeURIComponent(bundle) + '/';
  /** 「分:秒」(同 src/board/lecture.ts 的 clockLabel) */
  const lcClock = (ms) => { const t = Math.max(0, Math.floor(ms / 1000)); const hh = Math.floor(t / 3600), mm = Math.floor((t % 3600) / 60), ss = String(t % 60).padStart(2, '0'); return hh ? hh + ':' + String(mm).padStart(2, '0') + ':' + ss : mm + ':' + ss; };
  /** 视频那一段末尾的一帧(首页海报):<video> 停在 end 前一点,不出声 */
  const lcVideoStill = (bundle, end) => {
    const v = h('video', { class: 'lc-still', src: lcBundleUrl(bundle, true) + 'video.mp4#t=' + Math.max(0, (end - 200) / 1000).toFixed(2), playsinline: '', preload: 'metadata' });
    v.muted = true;
    return v;
  };
  /** 页上铺的那堂课(src/schema/lesson.ts 的 lecture 页;同服务端的 lecturePage) */
  const lcPage = (L) => ({ id: '小课堂', kind: 'lecture', title: L.title || L.bundle, bundle: L.bundle, video: Boolean(L.video), ms: L.ms || 0, pick: false });
  /** 一处画的键:同一刻又添了笔算新的,要再带 */
  const lcKey = (k) => k.atMs + ':' + k.strokes.length;
  /** 回到一节铺着小课堂的课(刷新、重看记录):手上没有 S.lecture 就照页上那堂课补一份(看过了,接着画的下一条带上) */
  const lcAdopt = (l) => {
    const p = l && l.pages ? l.pages.find((x) => x.kind === 'lecture') : null;
    if (!p || REEL || (S.lecture && S.lecture.bundle === p.bundle)) return;
    S.lecture = { bundle: p.bundle, title: p.title, ms: p.ms, ...(p.video ? { video: true } : {}), watch: { watchedMs: 0, finished: true, pauses: 0 }, sent: true, marks: [], done: [], log: [] };
    renderBar();
  };
  /** 播放器说看完了一遍:第一遍看完 → 能开口了;问过以后又看完、看了一段 → 下一条带上 */
  const lcWatched = (m) => {
    const L = S.lecture;
    if (!L || REEL) return;
    if (m.event === 'finished' && m.finished && !L.watch) {
      L.watch = { watchedMs: m.watchedMs, finished: true, pauses: m.pauses };
      if ((BP.base === 'homework' || BP.base === 'workbook') && S.newThread) {
        BP.entering = true;
        const visit = tutorVisit;
        uploadLectureMarks(L).then(() => bpEnter(visit));
      }
      renderBar(); renderSubtitle();
    }
    else if (L.watch) L.rewatch = { watchedMs: m.watchedMs, finished: m.finished, pauses: m.pauses };
  };
  /** 输入条、加号面板、册尾白纸都把完整的选择交给发照片屏。 */
  const wireFile = (f) => {
    f.addEventListener('change', () => { $('#sheet').classList.remove('on'); const files = Array.from(f.files || []); f.value = ''; psOpen(files); });
  };
  const avListen = () => document.body.classList.toggle('listening', S.bar === 'holding' || (LV.on && LV.model.open && LV.model.hearing));
  /** 换端(转屏)或窗口变了:记下端;录像里孩子的屏幕整块重画 */
  const relayout = () => {
    S.device = debug.get('device') || deviceFor(innerWidth, innerHeight);
    if (S.reel) reelTick();
    if (tcOpen() !== null) tcFitArt();
  };
  let relayoutTimer = null;
  window.addEventListener('resize', () => { clearTimeout(relayoutTimer); relayoutTimer = setTimeout(relayout, 150); });
  S.device = debug.get('device') || deviceFor(innerWidth, innerHeight);

  // ---- 舞台:一节课的页(舞台包画),点字弹的格子浮在页上 ----
  // ---- 铺满的舞台(一节课的页):「给老师看」轻点只交窗里的图、按住说 = 图和这句话一起给脑;嘴说的话浮在页底 ----
  /** ghostT = 进页后几秒把老师的签淡下去(CV_GHOST_MS;按过一次就直接淡) */
  const CV = { capT: 0, give: null, ghostT: 0, sent: new Map() };
  const CV_GHOST_MS = 5000;
  /** 老师的签淡下去(on)/ 回到照常:没淡的那 5 秒签旁边是「按住我,跟我说话!」;淡了以后闲着时头像和一圈 C 环一起三成(voice-ui.ts 的 .ghost.vb-rest) */
  const cvGhost = (on) => { clearTimeout(CV.ghostT); CV.ghostT = 0; $('#cv-hold').classList.toggle('ghost', on); voiceSync(); };
  /** 课页与录像共用字幕位置，课页只在可见文字改变时记一笔。cut = 孩子打断了这句:字变淡、后面加「……」 */
  const drawStageCaption = (text, cut) => {
    const el = $('#cv-cap'), on = Boolean(text), shown = on && cut ? text + '……' : text;
    if (el.classList.contains('on') === on && (!on || (el.textContent === shown && el.classList.contains('cut') === Boolean(cut)))) return;
    if (on) { el.textContent = shown; el.classList.toggle('cut', Boolean(cut)); }
    if (el.classList.contains('on') !== on) postStage({ type: 'caption', visible: on });
    el.classList.toggle('on', on);
    if (!REEL) playRec({ k: 'caption', text, ...(cut ? { cut: true } : {}) });
  };
  const CAP_LINGER_MS = 4000;
  /** 被打断的那句变淡以后多久收掉(照常是说完留 CAP_LINGER_MS,留着像老师还在说) */
  const CAP_CUT_MS = 400;
  const stageClosed = () => {
    if (CV.give) { const g = CV.give; CV.give = null; g(null); }
    clearTimeout(CV.capT); CV.capT = 0; drawStageCaption('');
    $('#st-go').classList.remove('holding');
    if (press && (press.give || press.el?.id === 'cv-hold')) {
      const p = press; press = null; clearTimeout(p.timer);
      if (p.held && LV.on) liveRelease(true, true);
    }
    cvGhost(false); rateClose();
  };
  /** 铺满的舞台上嘴说的话:页底浮一条,说完 4 秒淡掉;孩子打断了(按住、轻点签、交东西)那句变淡加「……」,半秒里收掉 */
  const cvCap = () => {
    const el = $('#cv-cap');
    if (!S.stage) { drawStageCaption(''); return; }
    const line = !REEL && !zrOn() && RD.guide && RD.at === LS.l?.at && !['mouth', 'holding'].includes(LV.model.status) ? guideMethod()?.captions[RD.s] : '';
    if (line) { clearTimeout(CV.capT); CV.capT = 0; drawStageCaption(line); return; }
    if (LV.model.status === 'mouth' && LV.cap.cur) {
      clearTimeout(CV.capT); CV.capT = 0;
      drawStageCaption(LV.cap.cur);
    } else if (el.classList.contains('on') && LV.on && LV.model.cut && !el.classList.contains('cut')) {
      clearTimeout(CV.capT);
      drawStageCaption(LV.cap.cur || el.textContent, true);
      CV.capT = setTimeout(() => { CV.capT = 0; drawStageCaption(''); }, CAP_CUT_MS);
    } else if (el.classList.contains('on') && !CV.capT) {
      CV.capT = setTimeout(() => { CV.capT = 0; drawStageCaption(''); }, CAP_LINGER_MS);
    }
  };
  /** 这一轮以后落过笔或动过拼图，孩子开口时连图一起交。 */
  const guidingSquares = () => $('#stage').classList.contains('book-squares');
  const penInk = () => Boolean(S.stage && LS.on && !REEL && !guidingSquares() && (lsInk() > LS.inkAt ||
    (LS.l?.practice && !RD.guide && (LS.dirtyDrafts.has(draftKey(LS.l.practice)) || LS.dirtyCuts.has(cutStateKey(lessonPage(LS.l).kid, LS.l.practice))))));
  /** 「给老师看」:让舞台先交窗里的图;回这一条要带的(交了的 action)。8 秒没回来算了 */
  const stageGive = () => new Promise((resolve) => {
    if (CV.give) { const g = CV.give; CV.give = null; g(null); }
    CV.give = resolve;
    postStage({ type: 'control', action: 'submit' });
    setTimeout(() => { if (CV.give === resolve) { CV.give = null; resolve(null); } }, 8000);
  });
  /** 老师签下方的「给老师看」。 */
  const renderGo = (show) => {
    $('#st-act').hidden = !show;
    $('#st-go').disabled = !show;
  };
  /** 孩子查字时田字格一笔一笔写，点格子重写。签旁的卡点老师或纸面收起。 */
  /** 收卡;fromStage = 舞台叫收的(它已经不标那个字了),页面自己收的要告诉舞台 */
  const pickHide = (fromStage) => {
    const box = $('#st-pick');
    const was = !box.hidden, beside = box.classList.contains('book-bubble');
    const teacher = was && box.dataset.kind === 'teacher' ? Number(box.dataset.n) : null;
    for (const b of box.querySelectorAll('.hz')) tianzigeReset(b);
    box.replaceChildren(); box.hidden = true; box.classList.remove('anch', 'above', 'below', 'free', 'book-bubble'); box.style.removeProperty('--shift'); box.style.left = ''; box.style.top = '';
    delete box.dataset.kind; delete box.dataset.n;
    // 老师写的那张:孩子自己收的(×、长按了别的字、翻页)记进这节课,舞台没在跟着字
    if (teacher !== null) { if (fromStage !== true) lsKid({ t: 'hanziOff', n: teacher }, { k: 'unhanzi', n: teacher }); return; }
    if (beside && !REEL && S.stage) lsShow();
    else if (was && !REEL && S.stage) readerSign();
    if (was && fromStage !== true) postStage({ type: 'control', action: 'unpick' });
  };
  /** 现在开着的是老师写的那张(第几张);不是 = null */
  const tcOpen = () => { const box = $('#st-pick'); return !box.hidden && box.dataset.kind === 'teacher' ? Number(box.dataset.n) : null; };
  /** 卡贴着那个字(at:舞台 iframe 里的屏幕框):放在那一行下面,下面放不下、上面空大就放上面;左右照字居中、不出边 */
  const pickPlace = (at) => {
    const box = $('#st-pick'), st = $('#stage').getBoundingClientRect(), fr = frame.getBoundingClientRect();
    const x1 = at[0] + fr.left - st.left, y1 = at[1] + fr.top - st.top, x2 = at[2] + fr.left - st.left, y2 = at[3] + fr.top - st.top;
    const w = box.offsetWidth, hgt = box.offsetHeight, gap = 16, edge = 12;
    if (box.classList.contains('book-bubble')) {
      // 往选中字的另一侧让，尖角仍朝向签。短屏没有足够空间时优先保住整张卡。
      const sign = $('#cv-hold').getBoundingClientRect(), mid = sign.top + sign.height / 2 - st.top;
      const dx = box.getBoundingClientRect().left - st.left;
      const shift = x2 < dx || x1 > dx + w ? 0 : y1 + y2 < 2 * mid ? Math.max(0, y2 + gap - mid + hgt / 2) : Math.min(0, y1 - gap - mid - hgt / 2);
      box.style.setProperty('--shift', Math.max(edge + hgt / 2 - mid, Math.min(st.height - edge - hgt / 2 - mid, shift)) + 'px');
      return;
    }
    const below = st.height - y2 - gap - edge, above = y1 - gap - edge;
    const down = below >= hgt || below >= above;
    const art = box.querySelector('.tc-art:not([hidden])');
    const sign = art ? $('#cv-hold').getBoundingClientRect() : null;
    const clear = sign && w + sign.width + edge * 2 <= st.width ? sign.width + edge : edge;
    const min = sign && sign.left < st.left + st.width / 2 ? clear : edge;
    const max = sign && sign.left >= st.left + st.width / 2 ? clear : edge;
    const left = Math.max(min, Math.min(st.width - w - max, (x1 + x2) / 2 - w / 2));
    const top = down ? Math.min(y2 + gap, st.height - hgt - edge) : Math.max(edge, y1 - gap - hgt);
    box.classList.add('anch'); box.classList.toggle('below', down); box.classList.toggle('above', !down);
    box.style.left = left + 'px'; box.style.top = top + 'px';
    box.style.setProperty('--ax', Math.max(24, Math.min(w - 24, (x1 + x2) / 2 - left)) + 'px');
  };
  /**
   * 浮层(板的一角,右手在右上):应用自己弹的,不等老师。点的是什么就弹哪种:
   * 汉字 → 田字格(一笔一笔写,点格子再写一遍);英文单词 → 四线三格写一遍。点别的换成那个,× 收起
   */
  const FLOATS = [
    // 英文词卡:四线三格里写这个词,下面按自然拼读拆开(t · all);拆不开的只写词。不写音标、中文谐音,不带中文意思
    { kind: 'word', fits: (t) => /^[A-Za-z][A-Za-z'-]*$/.test(t), make: (t) => {
      const grid = wordGrid(t, null, { stage: true }), parts = phonicsParts(t);
      const el = h('div', { class: 'pk-wd', 'data-w': t }, grid);
      if (parts.length) el.append(h('div', { class: 'pk-ph', 'aria-label': parts.join(' ') }, ...parts.map((x) => h('span', {}, x))));
      return { el, play: () => wordWrite(grid, false, null, () => {}) };
    } },
    { kind: 'tianzige', fits: (t) => /^[\u3400-\u9fff]{1,4}$/.test(t), make: (t, py) => {
      const el = h('div', { class: 'pk-hz', 'data-ch': t });
      // 课本上印着拼音的字(一个字):拼音写在格子上面;照片上的字不写
      if (py && Array.from(t).length === 1) el.append(h('div', { class: 'pk-col' }, h('div', { class: 'pk-py' }, py), tianzigeBox(t)));
      else for (const ch of Array.from(t)) el.append(tianzigeBox(ch));
      return { el, play: () => tianzigePlay(el) };
    } },
  ];
  // ---- 老师写的田字格(一节课的 hanzi;src/board/lesson.ts 的 hanziRows 排行):卡跟着这节课的状态开、收(tcSync),
  //      贴着舞台报来的那一处(hanziAt),拼音现查 /api/kid/pinyin/<老师>/<词>(核不准的是空的),拼音先出来、字再一个接一个写 ----
  const TCPY = new Map();
  const tcPinyin = (word) => {
    const tutor = S.tutor ? S.tutor.name : '';
    if (!tutor) return Promise.resolve([]);
    const key = tutor + '/' + word;
    if (!TCPY.has(key)) TCPY.set(key, fetch('/api/kid/pinyin/' + encodeURIComponent(tutor) + '/' + encodeURIComponent(word)).then((r) => (r.ok ? r.json() : null)).then((d) => (d && Array.isArray(d.py) ? d.py : [])).catch(() => []));
    return TCPY.get(key);
  };
  /** 几行词 → 格边:一行的格子和词间的空摆得下,最大 200、两行时 120;窄屏小于 64 就一个词一行 */
  const tcLayout = (rows) => {
    const avail = Math.max(200, $('#stage').getBoundingClientRect().width - 140);
    const fit = (rs) => Math.min(rs.length > 1 ? 120 : 200, ...rs.map((r) => { const n = r.reduce((k, w) => k + Array.from(w).length, 0); return Math.floor((avail - 16 * (r.length - 1) + 2 * (n - 1)) / n); }));
    let side = fit(rows);
    if (side < 64 && rows.some((r) => r.length > 1)) { rows = rows.flat().map((w) => [w]); side = fit(rows); }
    return { rows, side: Math.max(40, side) };
  };
  // 只在语文作业本上给单个字词配图。异步取图不挡写字，换卡或收卡后晚到的图不落到下一张。
  let tcAnchor = null;
  const tcFitArt = () => {
    const box = $('#st-pick'), img = box.querySelector('.tc-art');
    if (!img || !LS.l?.hanzi) return;
    const el = img.parentElement, st = $('#stage');
    const { side } = tcLayout([[LS.l.hanzi.text]]);
    el.style.setProperty('--side', side + 'px');
    el.style.setProperty('--pyf', Math.max(13, Math.round(side * 0.17)) + 'px');
    el.classList.remove('stack'); img.hidden = false;
    if (box.offsetWidth > st.clientWidth - $('#cv-hold').offsetWidth - 24) el.classList.add('stack');
    if (box.offsetHeight > st.clientHeight - 96) img.hidden = true;
    if (tcAnchor) pickPlace(tcAnchor);
  };
  const tcIllustrate = (hz, el) => {
    if (REEL || BP.base !== 'homework' || lessonPage(LS.l)?.kind !== 'photo' || !S.day?.date || !S.thread ||
        !S.tutor || hz.text.includes(' ')) return;
    const img = new Image();
    img.className = 'tc-art'; img.alt = '课文插图';
    img.onload = () => {
      if (!el.isConnected || tcOpen() !== hz.n) return;
      el.append(img);
      cvGhost(true);
      tcFitArt();
    };
    // 书签可以回退。WebKit 同页会复用已解码的图（2026-12-14），同一个词重新开卡时也重新取。
    img.src = hwUrl('illustration') + '&word=' + encodeURIComponent(hz.text) + '&v=' + Date.now();
  };
  const tcCard = (hz) => {
    const { rows, side } = tcLayout(hanziRows(hz.text) || [hz.text.split(' ')]);
    const many = Array.from(hz.text.split(' ').join('')).length > 1;
    const el = h('div', { class: 'tc' + (many ? ' multi' : ''), style: '--side:' + side + 'px;--pyf:' + Math.max(13, Math.round(side * 0.17)) + 'px' });
    const list = h('div', { class: 'tc-rows' });
    const asked = [];
    for (const r of rows) {
      const row = h('div', { class: 'tc-row' });
      for (const w of r) {
        const word = h('div', { class: 'tc-word' });
        const pys = Array.from(w).map((ch) => { const py = h('div', { class: 'tc-py' }); word.append(h('div', { class: 'tc-cell' }, py, tianzigeBox(ch))); return py; });
        asked.push(tcPinyin(w).then((got) => { pys.forEach((py, i) => { py.textContent = got[i] || ''; }); }));
        row.append(word);
      }
      list.append(row);
    }
    el.append(list);
    // 拼音一起先出来(查得慢就不等,最多 800 毫秒),字再一个接一个写
    const ready = Promise.race([Promise.all(asked), new Promise((r) => setTimeout(r, 800))]);
    return { el, play: () => { void ready.then(() => { if (el.isConnected) tianzigePlay(el); }); } };
  };
  /** 照这节课的状态开、收老师写的那张(写了新的一张就换) */
  const tcSync = () => {
    const hz = LS.l && LS.l.hanzi;
    const open = tcOpen();
    if (!hz) { if (open !== null) pickHide(true); return; }
    if (open === hz.n) return;
    if (open !== null) pickHide(true); else if (!$('#st-pick').hidden) pickHide();
    const card = tcCard(hz);
    tcAnchor = null;
    floatShow({ kind: 'teacher', ...card });
    const box = $('#st-pick');
    box.dataset.n = String(hz.n);
    box.classList.toggle('free', lessonPage(LS.l)?.kind === 'white');
    tcIllustrate(hz, card.el);
  };
  /** 舞台报来那一处在屏幕上哪:贴着它;出了窗、没贴着哪就回到角上 */
  const tcPlace = (n, at) => {
    if (tcOpen() !== n) return;
    tcAnchor = Array.isArray(at) ? at : null;
    if (Array.isArray(at)) { pickPlace(at); return; }
    const box = $('#st-pick');
    box.classList.remove('anch', 'above', 'below'); box.style.left = ''; box.style.top = '';
  };
  const floatShow = (card) => {
    // 换一张卡:舞台已经在跟着新点的字了,不叫它 unpick
    pickHide(true);
    $('#st-pick').dataset.kind = card.kind;
    $('#st-pick').append(h('button', { id: 'st-pick-x', type: 'button', 'aria-label': '收起来', html: ICON.close, on: { click: pickHide } }), card.el);
    $('#st-pick').hidden = false;
    card.play();
  };
  const pickShow = (text, at, py) => {
    const t = String(text || '').trim();
    const f = FLOATS.find((x) => x.fits(t));
    if (!f) return;
    // 老师写的那张开着:孩子点了别的字,那张算他收了
    if (tcOpen() !== null) pickHide();
    readerClose();
    floatShow({ kind: f.kind, ...f.make(t, typeof py === 'string' ? py : '') });
    if (f.kind === 'tianzige' && readerPage() && Array.from(t).length === 1) {
      const box = $('#st-pick');
      $('#st-pick-x').remove();
      box.classList.add('book-bubble');
      bubbleTail(box);
      cvGhost(true); lsShow();
    }
    if (at) pickPlace(at);
  };
  const STAGE_SOURCE = 'cotutor-stage';
  let frame = null;
  const postStage = (m, transfer = []) => { try { frame?.contentWindow?.postMessage({ source: STAGE_SOURCE, ...m }, '*', transfer); } catch {} };
  // 课本的窗移入另一张 PDF 原页就记页码，其他页画好后交图。按顺序写进各自的话题。
  const PV = { timer: 0, last: '', threadKey: '', tries: 0, saving: Promise.resolve() };
  const PV_HAND_MS = 1500;
  const previewSoon = (ms) => {
    if (REEL || PREVIEW || !S.stage) return;
    clearTimeout(PV.timer);
    PV.tries = 0;
    PV.timer = setTimeout(previewTake, ms || PV_HAND_MS);
  };
  const previewTake = () => {
    if (!S.stage || !S.tutor || REEL) return;
    if (!S.thread) { if (PV.tries++ < 6) PV.timer = setTimeout(previewTake, 2000); return; }
    postStage({ type: 'control', action: 'peek' });
  };
  const previewGot = ({ page, image, pdfPage }) => {
    if ((!image && !pdfPage) || !S.tutor || REEL || PREVIEW) return;
    if (!S.thread) { previewSoon(); return; }
    const tutor = S.tutor.name, thread = S.thread, key = tutor + '/' + thread + '/' + page;
    const value = pdfPage || image;
    if (PV.threadKey === key && value === PV.last) return;
    PV.threadKey = key; PV.last = value;
    PV.saving = PV.saving.then(() => api('PUT', CONV + tutor + '/preview', pdfPage ? { thread, page, pdfPage } : { thread, image })).then(() => {
      if (!S.tutor) loadHome();
    }, () => { if (PV.threadKey === key && PV.last === value) PV.last = ''; });
  };
  /** 舞台包说话(只有一节课的页):lsStageMsg 管 */
  window.addEventListener('message', (e) => {
    const m = e.data;
    if (!frame || e.source !== frame.contentWindow || !m || m.source !== STAGE_SOURCE || !S.stage) return;
    liveRevive('stage');
    lsStageMsg(m);
  });
  const closeStage = () => {
    S.stage = null; bmReset(); $('#st-mark').hidden = true; pickHide(true);
    frame.remove(); frame = null;
    stageClosed();
    $('#stage').classList.remove('on', 'hw', 'lcp', 'rdon');
    $('#st-ttl').textContent = ''; $('#st-nav').classList.remove('on');
    $('#st-toc').hidden = $('#st-prev').hidden = $('#st-next').hidden = true;
    renderSubtitle();
  };
  $('#st-x').addEventListener('click', () => { if (!REEL) closeTutor(); });
  /** 「给老师看」点一下:舞台先交窗里的图,再说交了(lsStageMsg 的 submit);按住说在 bindGive(按住说话那几颗旁边) */
  const giveTap = () => { if (penInk()) postStage({ type: 'control', action: 'submit' }); };
  $('#st-go').innerHTML = ICON.pen + '<span>给老师看</span>';
  $('#st-ttl').addEventListener('click', () => $('#st-ttl').classList.toggle('open'));
  // 说话、等回答和听老师讲期间都保留当前这一步，避免累计数悄悄走完。
  let squarePaused = false;
  const syncSquareVoice = () => {
    const paused = Boolean(LV.on && guidingSquares() &&
      (LV.model.hearing || LV.model.status === 'holding' || S.pending || LV.model.status === 'mouth'));
    if (paused === squarePaused) return;
    squarePaused = paused;
    postStage({ type: 'squarePause', paused });
  };
  /** 老师签与字幕跟着实时声音或录像这一帧。 */
  const renderSubtitle = () => {
    // 松手和进入等待在同一次事件中完成，合并后再通知舞台。
    if (squarePaused || guidingSquares()) queueMicrotask(syncSquareVoice);
    const speaking = LV.on ? LV.model.status === 'mouth' : VB.reelSpeak;
    if (!S.pending) S.waitSince = null;
    document.body.classList.toggle('pending', S.pending && !speaking);
    document.body.classList.toggle('speaking', Boolean(speaking));
    if (!REEL) { liveListenUi(); cvCap(); }
    voiceSync();
  };

  // 第一轮前只在当前页面暂存，离开即丢；拿到真实轮次后才按话题交付。
  const outbox = !REEL && !PREVIEW ? playOutbox() : null;
  const PLAY = { buf: [], active: false, spoke: false, skew: null, reelId: null, timer: 0 };
  const playRec = (r) => {
    if (!outbox || !S.tutor || !PLAY.active) return;
    // 久未开口的一次访问只留有限前情。截断时把当时的纸面、控件和声音位置带到新起点。
    if (!PLAY.spoke && PLAY.buf.length >= 1024) {
      const older = PLAY.buf.splice(0, 512), at = PLAY.buf[0].at, states = new Map();
      for (const row of older) if (['view', 'lesson', 'desk', 'sign', 'caption', 'reader', 'visible'].includes(row.k)) {
        const pos = row.k === 'reader' && row.audio ? Math.round(row.pos + (at - row.at) * row.rate) : undefined;
        states.set(row.k, { ...row, at, ...(pos !== undefined ? { pos } : {}) });
      }
      PLAY.buf.unshift(...states.values());
    }
    PLAY.buf.push({ at: Date.now(), ...r });
    if (PLAY.spoke && !PLAY.timer) PLAY.timer = setTimeout(() => playFlush(false), 600);
  };
  // ---- 实录补记:孩子看到什么记什么——屏幕多大(键盘弹起来多高)、按住说话的每一步、输入框里的字、发照片屏、自己翻到哪 ----
  /** 屏幕尺寸、键盘高(iOS 键盘弹起来只缩 visualViewport)、页面版本;变了才记,转屏、键盘起落停手 300 毫秒记一次 */
  let viewKey = '', viewTimer = 0;
  const viewNote = () => {
    const vv = window.visualViewport;
    const kb0 = vv ? Math.round(innerHeight - vv.height - (vv.offsetTop || 0)) : 0;
    const kb = kb0 > 80 ? Math.min(2000, kb0) : 0;
    const key = innerWidth + 'x' + innerHeight + '/' + kb;
    if (key === viewKey) return;
    viewKey = key;
    playRec({ k: 'view', w: Math.max(100, Math.min(4000, innerWidth)), h: Math.max(100, Math.min(4000, innerHeight)), kb, v: PAGE_V, stage: STAGE_V, theme: THEME_V });
  };
  const viewSoon = () => { clearTimeout(viewTimer); viewTimer = setTimeout(viewNote, 300); };
  window.addEventListener('resize', viewSoon);
  if (window.visualViewport) window.visualViewport.addEventListener('resize', viewSoon);
  /** 两次之间不到 gap 毫秒的值先攒着,到点再记最新的那个(按住时认出的字、输入框里的字一秒能变好几次) */
  const throttled = (gap, rec) => {
    const T0 = { last: '', at: 0, timer: 0, pend: null };
    const flush = () => { clearTimeout(T0.timer); if (T0.pend !== null && T0.pend !== T0.last) { T0.last = T0.pend; T0.at = Date.now(); rec(T0.pend); } T0.pend = null; };
    return { put: (v) => { if (v === T0.last && T0.pend === null) return; T0.pend = v; const wait = gap - (Date.now() - T0.at); if (wait <= 0) flush(); else { clearTimeout(T0.timer); T0.timer = setTimeout(flush, wait); } }, flush, reset: () => { clearTimeout(T0.timer); T0.last = ''; T0.at = 0; T0.pend = null; } };
  };
  /** 按住说话:按下 / 话筒开了 / 松手 / 收尾(结果 + 每 100 毫秒一位的音量) */
  const HR = { on: false, t0: 0, lv: [] };
  const holdRec = (e, extra) => { if (e === 'down') { HR.on = true; HR.t0 = Date.now(); HR.lv = []; } else if (!HR.on) return; playRec({ k: 'hold', e, ...(extra || {}) }); };
  const holdLvRec = (v) => { if (!HR.on) return; const i = Math.floor((Date.now() - HR.t0) / 100); if (i >= 0 && i < 600) HR.lv[i] = Math.max(HR.lv[i] || 0, v); };
  const holdEnd = (r) => {
    if (!HR.on) return;
    const lv = Array.from({ length: HR.lv.length }, (_, i) => String(Math.min(9, Math.round((HR.lv[i] || 0) * 9)))).join('');
    holdRec('end', { r, ...(lv ? { lv } : {}) });
    HR.on = false;
  };
  /** 打字:点进输入框 / 值变了(300 毫秒一次)/ 发了 / 收起 */
  const typeHeard = throttled(300, (v) => playRec({ k: 'type', e: 'v', v: v.slice(0, 400) }));
  const typeRec = (e) => { if (e === 'focus') typeHeard.reset(); else typeHeard.flush(); playRec({ k: 'type', e }); };
  const playFlush = (leaving) => {
    if (!outbox) return;
    clearTimeout(PLAY.timer); PLAY.timer = 0;
    if (PLAY.active && PLAY.spoke && S.tutor && S.thread && S.date && PLAY.buf.length) {
      const rows = PLAY.buf.splice(0).map(r => ({ ...r, at: r.at + (PLAY.skew || 0) }));
      outbox.queue(S.tutor.name, S.date, S.thread, rows, PLAY.reelId);
    }
    outbox.flush(leaving);
  };
  const playLeave = () => {
    if (!PLAY.active) return;
    typeHeard.flush(); lsCapture(); playReaderStop();
    playRec({ k: 'visible', on: false });
    playFlush(false);
    PLAY.active = false; PLAY.spoke = false; PLAY.buf = [];
  };
  if (outbox) {
    outbox.flush(false);
    setInterval(() => playFlush(false), 10000);
    window.addEventListener('online', () => playFlush(false));
    window.addEventListener('pagehide', () => { lsCapture(); typeHeard.flush(); playFlush(true); });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) { lsCapture(); typeHeard.flush(); }
      playRec({ k: 'visible', on: !document.hidden }); playFlush(document.hidden);
    });
  }
  // 轮询与进门可能同时取讲稿，较早的响应不能盖过已经收到的定稿。
  let dayRequest = 0, appliedDay = 0;
  const loadDay = async () => {
    if (!S.tutor || S.reel) return;
    const visit = tutorVisit, request = ++dayRequest, before = Date.now();
    try {
      const d = await api('GET', CONV + S.tutor.name + '/today');
      if (visit !== tutorVisit || request < appliedDay) return;
      appliedDay = request;
      setOffline(false);
      if (S.date && S.date !== d.date) { S.door = null; return closeTutor(); }
      S.day = d;
      if (S.thread && !S.date) S.date = d.date;
      // 只取当前话题的讲稿与动作。新话题发出第一句才有记录。
      const mine = S.newThread ? [] : d.messages.filter((m) => m.thread === S.thread);
      if (PLAY.skew === null && Number.isFinite(d.serverAt)) {
        const lo = d.serverAt - Date.now(), hi = (d.receivedAt ?? d.serverAt) - before;
        PLAY.skew = lo <= 0 && hi >= 0 ? 0 : Math.round((lo + hi) / 2);
      }
      if (mine.length) PLAY.reelId = mine.find(m => m.job === S.thread)?.reelId ?? null;
      if (!PLAY.spoke && mine.some(m => !m.enter)) { PLAY.spoke = true; playFlush(false); }
      const entries = sectionsFromMessages(mine);
      if (S.sections.some((s) => s.partial && !entries.some((e) => e.job === s.job))) silence();
      S.sections = entries;
      // 孩子轻点签停下的那一轮(LV.hushed):服务端还在写,写完也不念,不算老师在想
      const waits = (job) => Boolean(job) && !(LV.hushed && LV.hushed.has(job));
      const stillPending = waits(d.pending) || d.messages.some((m) => m.pending && waits(m.job));
      S.pending = stillPending;
      if (stillPending && !S.waitSince) S.waitSince = Date.now();
      renderSubtitle();
      listenSync(mine);
      lsFeed();
      clearTimeout(S.pollTimer);
      if (stillPending) S.pollTimer = setTimeout(() => loadDay(), 1000);
    } catch (e) {
      if (visit !== tutorVisit || request < appliedDay) return;
      if (e && e.status === 404) return closeTutor();
      setOffline(true);
    }
  };
  const canSend = () => !S.gated && !BP.entering && !REEL && !(S.lecture && !S.lecture.watch);
  const renderBar = () => { $('#pill').hidden = !canSend() && !REEL; document.body.classList.toggle('nosend', !canSend() && !REEL); voiceSync(); };
  /**
   * 小课堂:看完后的第一条带看的情况与画的;问过以后再看一遍又画了,下一条带新画的。
   * 画的一处带截图:先传成 captures/ 里的文件(同照片),换成路径;传不上就不带这张图。时刻换成离发出去多少毫秒(孩子端自己的钟,不用对钟)
   */
  const uploadLectureMarks = async (L) => {
    const tutor = S.tutor.name;
    for (const k of L.marks) if (k.image && k.image.startsWith('data:')) { try { const r = await api('POST', CONV + tutor + '/photos', { image: k.image }); k.image = r.path; } catch { delete k.image; } }
  };
  const lectureBody = async () => {
    const L = S.lecture;
    if (!L?.watch) return null;
    await uploadLectureMarks(L);
    return L === S.lecture ? lectureData(L) : null;
  };
  const lectureData = (L) => {
    const fresh = L.marks.filter((k) => !L.done.includes(lcKey(k)));
    const sentAt = Date.now();
    if (L.sent && !fresh.length && !L.log.length) return null;
    L.sending = fresh.map(lcKey);
    return { bundle: L.bundle, ...(L.sent ? (L.rewatch || { watchedMs: 0, finished: false, pauses: 0 }) : L.watch), ...(fresh.length ? { marks: fresh.map((k) => ({ atMs: k.atMs, strokes: k.strokes, ...(k.image ? { image: k.image } : {}), ...(k.at ? { t: Math.min(0, k.at - sentAt) } : {}) })) } : {}), ...(L.log.length ? { log: L.log.map((e) => ({ t: Math.min(0, e.at - sentAt), pos: e.pos, play: e.play })) } : {}) };
  };
  /** 带着小课堂的那条发出去了:带过的画记下(下一条不再带),看的过程清掉 */
  const lectureSent = () => {
    const L = S.lecture;
    if (!L) return;
    L.done = [...L.done, ...(L.sending || [])]; L.sending = null; L.log = []; L.sent = true; L.rewatch = null;
  };
  /** 孩子发一条(打字、拍照、给老师看):都走实时那条连接,嘴先接住;刚进来嘴还没连上时先排着,连上就发。
   *  不走实时的页面(录像、预览)发不了 */
  const send = (text, opts = {}) => {
    text = (text || '').trim();
    if (!text && !opts.action && !(opts.photos && opts.photos.length)) return;
    if (!S.tutor || !canSend() || !LV.on) return;
    unlock();
    if ((RD.guide || RD.closedGuide || LS.l?.practice || LS.square) && !zrOn() && !opts.photos?.length) {
      if (LV.model.status === 'reading') liveDispatch({ type: 'readStop' });
      opts = { ...opts, guideFrame: freezeGuide() };
    }
    if (LV.ready) liveSendNow(text, opts); else LV.queued = [text, opts];
  };

  // ---- 看录像:录像 = 孩子的屏幕 + 录像栏。
  //      孩子的屏幕:这个页面以 MODE.reel 开在 iframe 里(/reel?tutor=&date=&thread=),按孩子那台设备的尺寸开,家长页等比缩。
  //      轨道是服务端排好的(ui/kid/reel.ts,已内联),每 100 毫秒算一次 reelFrameAt，照当时的课页、字幕和输入状态画，
  //      放那次通话的声音。老师签跟随通话状态。
  //      录像栏(进度条、这一刻的说明、播放、跳过空白、倍速、退出)在家长页上,只经 iframe 的 window.cotutorReel 说话:同源直接调,家长点「播放」的那一下调进去;
  //      iframe 放声音用的是家长页那个 Audio(家长点「看录像」时已解锁)。直接打开 iframe 的地址(调试)时,录像栏在它自己身上 ----
  const REEL_SPEEDS = [1, 1.5, 2];
  /** 孩子那台设备的 CSS 尺寸:孩子端还没记屏幕尺寸之前,按消息里的 device 取常见的;没记 device 的按 iPad 横屏 */
  const REEL_SIZES = { 'tablet-landscape': [1180, 820], 'tablet-portrait': [820, 1180], phone: [390, 844] };

  // ---- 录像的引擎:只在孩子的屏幕里(REEL)跑 ----
  const reelSetClock = () => {
    const R = S.reel;
    const w = R.clock ? R.clock.toWall(R.p) : R.d.reel.startAt;
    R.clock = reelClock(R.d.reel, R.real);
    R.p = R.clock.toPlay(w);
  };
  /** 一节课(铺着页的 activity)照孩子端记下的这一刻的样子画(f.lesson;只读,孩子的窗跟着他停下的地方);不是这种话题就关着 */
  const reelStage = (f) => {
    const R = S.reel;
    $('#rl-caption').hidden = Boolean(f.lesson);
    if (f.lesson) {
      if (R.lesson === f.lesson && R.desk === f.desk && R.past === f.past && S.stage) return;
      R.lesson = f.lesson; R.desk = f.desk; R.past = f.past;
      LS.on = true; LS.l = f.lesson; LS.job = null;
      lsOpenStage(); lsShow();
      return;
    }
    if (S.stage) closeStage();
  };
  const reelStatus = (f) => {
    const pending = Boolean(f.wait), speaking = Boolean(f.saying || f.clip?.kind === 'mouth');
    if (S.pending === pending && VB.reelSpeak === speaking) return;
    S.pending = pending; VB.reelSpeak = speaking;
    renderSubtitle();
  };
  /** 课页照实录显示字幕。没有字幕实录时，念句与接话按通话时刻显示。 */
  const reelLiveCap = (f, t) => {
    const R = S.reel;
    if (R.capOf !== R.d) {
      R.capOf = R.d;
      const text = (job, line) => plainLine(R.d.kid.find((m) => m.job === job)?.section?.lines[line]?.text || '');
      R.cap = [...R.d.reel.says.map((x) => ({ at: x.from, to: x.to, text: text(x.job, x.line) })), ...R.d.reel.clips.filter((c) => c.kind === 'mouth').map((c) => ({ at: c.from, to: c.to, text: c.text || '' }))].filter((x) => x.text).sort((a, b) => a.at - b.at);
    }
    let i = -1; while (i + 1 < R.cap.length && R.cap[i + 1].at <= t) i++;
    const line = R.cap[i];
    const fallback = line && t < line.to + CAP_LINGER_MS ? line.text : '';
    const caption = f.caption ?? fallback;
    drawStageCaption(S.stage ? caption : '', f.cut);
    if (!S.stage) {
      const el = $('#rl-caption'), text = f.clip?.kind === 'voice' && f.clip.text ? f.clip.text : caption;
      if (el.textContent !== text) el.textContent = text;
    }
  };
  /** 录像按实录的阶段显示老师签；更早的话题由孩子原声的起止时间恢复按住状态。 */
  const reelHold = (f) => {
    const R = S.reel;
    const recorded = R.d.reel.holds.length > 0;
    const c = !f.hold && !recorded && f.clip && f.clip.kind === 'voice' ? f.clip : null;
    // 录像没有指尖坐标，用同一侧老师签的中心重放这次按住。
    const rh = f.hold ? { phase: f.hold.phase } : c ? { phase: c.offset < 900 ? 'wait' : 'live' } : null;
    if (JSON.stringify(rh) !== JSON.stringify(VB.reelHold)) {
      VB.reelHold = rh; voiceSync();
    }
    if (R.sign !== f.sign || R.signHand !== f.desk?.hand) { R.sign = f.sign; R.signHand = f.desk?.hand; voiceSync(); }
    teacherButton.level(rh && rh.phase !== 'wait' ? (f.hold?.lv ? Number(f.hold.lv.slice(-1)) / 9 : 0.5) : 0);
  };
  /** 输入条:在打字就是输入框里那一刻的字;没听清那 2.5 秒是「没听清,再按住说一次」;别的时候是占位字 */
  const reelInput = (f) => {
    const R = S.reel, ty = f.typing;
    const key = JSON.stringify([ty, f.unclear]);
    if (key === R.inKey) return;
    R.inKey = key;
    drawTyping(Boolean(ty));
    $('#typed').value = ty ? ty.v : '';
    $('#ph').textContent = f.unclear ? '没听清,再按住说一次' : '发消息或按住说话…';
  };
  /** 键盘:在打字、记下的屏幕尺寸里有键盘高,就在底下垫一块示意的键盘,输入条挪到它上面(iPad 上键盘弹起来只缩可见的那块) */
  const reelKbd = (f) => {
    const R = S.reel, kb = f.typing && f.view ? f.view.kb : 0;
    if (kb === R.kb) return;
    R.kb = kb;
    document.body.classList.toggle('kbd', kb > 0);
    document.body.style.setProperty('--kb', kb + 'px');
  };
  /** 发照片屏:开着就盖上,照片用发出去的那张(裁过、圈过的成品;取消了的没有照片),亮着最近用的工具 */
  const reelPs = (f) => {
    const R = S.reel, p = f.photoScreen;
    const key = p ? p.tool + '|' + (p.photo || '') : '';
    if (key === R.psKey) return;
    R.psKey = key;
    psEl.classList.toggle('on', Boolean(p));
    if (!p) return;
    let im = $('#rl-ps-img');
    if (!im) { im = h('img', { id: 'rl-ps-img', alt: '' }); $('#ps .view').append(im); }
    if (p.photo) im.src = '/api/kid/image?p=' + encodeURIComponent(p.photo); else im.removeAttribute('src');
    im.hidden = !p.photo;
    psTools(p.tool === 'pen' || p.tool === 'crop' ? p.tool : 'view');
    psRecipient();
  };
  /** 声音:换了一句(或孩子按住说的那一段)就从这一刻的偏移放那个文件 */
  const reelVoice = (f) => {
    const R = S.reel;
    const rd = f.reader?.audio ? f.reader : null;
    const cur = rd ? 'r:' + rd.at + '/' + rd.audio + '/' + rd.pos + '/' + rd.rate : f.saying ? 's:' + f.saying.job + '/' + f.saying.line : f.clip ? 'c:' + f.clip.kind + ':' + f.clip.job + '/' + f.clip.seek : '';
    if (cur === R.voice) return;
    R.voice = cur;
    silence();
    const x = f.saying || f.clip;
    if (!R.playing || R.seeking) return;
    if (rd) {
      const sec = (rd.pos + (R.t - rd.at) * rd.rate) / 1000;
      audioEl.src = readingAudio(rd.audio) + '#t=' + sec.toFixed(3);
      readRate(R.speed * rd.rate); audioEl.play().catch(() => {}); return;
    }
    if (!x?.audio) return;
    audioEl.onended = null; audioEl.onerror = null; audioEl.onplaying = null;
    // seek:实时的轮整次通话是一条声音,这句 / 这段在里面从哪开始
    const off = (x.seek || 0) + x.offset;
    audioEl.src = AUDIO + S.tutor.name + '/' + x.audio.split('/').map(encodeURIComponent).join('/') + (off > 300 ? '#t=' + (off / 1000).toFixed(2) : '');
    audioEl.defaultPlaybackRate = R.speed; audioEl.playbackRate = R.speed;
    audioEl.play().catch(() => {});
  };
  /** 录像栏上这一刻的说明(孩子屏幕上没有的):孩子的原声认成了什么、等老师多久、孩子想了多久(只露这两种时长)、切到别处、小课堂停在哪 */
  const reelCaption = (f) => {
    const streak = f.miss ? '⚠ 按住说话连着 ' + f.miss.n + ' 次没发出去' : '';
    if (f.hold) {
      const how = f.hold.phase === 'wait' ? ' · 话筒没开' : f.hold.lv && /^0+$/.test(f.hold.lv) ? ' · 话筒没声音' : '';
      return streak ? { text: streak + ' · 第 ' + f.miss.k + ' 次' + how, cls: 'miss' } : { text: '🎙 孩子按住说话' + how, cls: 'kid' };
    }
    if (streak) return { text: streak, cls: 'miss' };
    if (f.unclear) return { text: '🎙 没发出去:没认出字', cls: 'miss' };
    if (f.typing) return { text: '⌨ 孩子在打字', cls: 'kid' };
    if (f.photoScreen) return { text: '📷 发照片屏' + ({ crop: ' · 在裁剪', pen: ' · 在圈画', rot: ' · 转了一下' }[f.photoScreen.tool] || ''), cls: 'kid' };
    if (f.desk?.read?.mode === 'playing') return { text: '正在听读 · ' + f.desk.rate + '×', cls: 'line' };
    if (f.lecture) return { text: (f.lecture.playing ? '▷ 在看小课堂 ' : '⏸ 小课堂停在 ') + lcClock(f.lecture.pos) + (f.gap ? ' · 停了 ' + reelDuration(f.gap.ms) : ''), cls: f.lecture.playing ? 'line' : 'gap' };
    if (f.clip && f.clip.kind === 'voice') return { text: '🎙 孩子按住说话 · 认成「' + (f.clip.text || '') + '」', cls: 'kid' };
    if (f.clip && f.clip.kind === 'mouth') return { text: '🔊 老师接住:「' + (f.clip.text || '') + '」', cls: 'line' };
    if (f.saying) return { text: '🔊 老师在念', cls: 'line' };
    if (f.wait) return { text: '⏳ 等老师 ' + reelDuration(f.wait.ms), cls: 'gap' };
    if (f.away) return { text: '📴 孩子切到别处了', cls: 'gap' };
    if (f.gap) return { text: (f.gap.cont ? '⏩ 又过了 ' : '⏩ 孩子想了 ') + reelDuration(f.gap.ms), cls: 'gap' };
    if (f.asking) return { text: '⏸ 停下等孩子', cls: 'gap' };
    return { text: '', cls: '' };
  };
  /** 看小课堂的那一段:页上那堂课(reelStage 照 f.lesson 铺好了)跟着录像的时钟(follow);舞台刚装好时再发一次最近那条(lsStageMsg 的 ready) */
  const reelLecture = (f) => {
    const R = S.reel, x = f.lecture;
    if (!x) { R.lcMsg = null; return; }
    const msg = { type: 'follow', ms: x.pos, playing: x.playing && R.playing && !R.seeking, rate: R.speed, marks: x.marks.map((k) => ({ atMs: k.atMs, svgMs: k.svgMs, strokes: k.strokes, ...(k.image ? { image: k.image } : {}) })) };
    R.lcMsg = msg;
    postStage(msg);
  };
  const reelTick = () => {
    const R = S.reel; if (!R) return;
    const now = performance.now();
    if (R.playing && !R.seeking) R.p = Math.min(R.clock.total, R.p + (now - R.last) * R.speed);
    R.last = now;
    const t = R.clock.toWall(R.p);
    const f = reelFrameAt(R.d.reel, t);
    R.f = f; R.t = t;
    reelStage(f); reelStatus(f); reelLiveCap(f, t); reelVoice(f);
    if (f.lesson) { reelHold(f); reelInput(f); reelKbd(f); reelPs(f); reelLecture(f); }
    if (R.playing && R.p >= R.clock.total) reelPlay(false);
  };
  const reelPlay = (on) => {
    const R = S.reel; if (!R) return;
    if (on && R.p >= R.clock.total) R.p = 0;
    R.playing = on; R.last = performance.now(); R.voice = null;
    clearInterval(R.timer); R.timer = on ? setInterval(reelTick, 100) : null;
    reelTick();
  };
  const reelSeek = (p) => { const R = S.reel; if (!R) return; R.seeking = false; R.p = Math.max(0, Math.min(R.clock.total, p)); R.last = performance.now(); R.voice = null; reelTick(); };
  /** 今天的话题:停在最后、或放到了最后时,隔 5 秒重拿一次轨道;老师写了新的、孩子又说了,接上并停在新的最后 */
  const reelGrow = async () => {
    const R = S.reel; if (!R || R.seeking || document.hidden) return;
    const atEnd = R.p >= R.clock.total - 300;
    if (!atEnd) return;
    let d = null;
    try { d = await api('GET', '/api/conversations/' + encodeURIComponent(S.tutor.name) + '/' + encodeURIComponent(R.d.date) + '/threads/' + encodeURIComponent(R.d.thread) + '/reel'); } catch {}
    if (!d || S.reel !== R || R.seeking || R.p < R.clock.total - 300) return;
    const before = R.d.reel;
    const grew = d.reel.recordCount !== before.recordCount || d.reel.endAt !== before.endAt ||
      d.reel.says.length !== before.says.length || d.reel.clips.length !== before.clips.length ||
      d.kid.length !== R.d.kid.length || d.kid.some((m, i) => m.pending !== R.d.kid[i].pending);
    if (!grew) return;
    R.d = d; R.version = (R.version || 0) + 1;
    R.clock = reelClock(d.reel, R.real); R.p = R.clock.total;
    if (!d.live) { clearInterval(R.liveTimer); R.liveTimer = 0; }
    reelTick();
  };
  /** 孩子屏幕的把手:录像栏只经它说话(家长页上隔着 iframe 直接调) */
  const reelApi = {
    get: () => {
      const R = S.reel; if (!R) return null;
      const material = R.f?.desk?.material;
      const changed = material && LS.material?.page === LS.l?.at && LS.material?.revision !== material;
      const stale = Boolean(changed) || R.d.reel.views.some(v => (v.v && v.v !== PAGE_V) || (v.stage && v.stage !== STAGE_V) || (v.theme && v.theme !== THEME_V));
      return { version: R.version || 0, stale, p: R.p, total: R.clock.total, wall: R.t || R.clock.toWall(R.p),
        playing: R.playing, speed: R.speed, real: R.real, cap: R.f ? reelCaption(R.f) : { text: '', cls: '' },
        size: R.f?.view ? [R.f.view.w, R.f.view.h] : R.size };
    },
    marks: () => { const R = S.reel; return R ? R.d.reel.marks.map((m) => ({ kind: m.kind, label: m.label, at: m.at, p: R.clock.toPlay(m.at), ...(m.to ? { pTo: R.clock.toPlay(m.to) } : {}) })) : []; },
    play: (on) => reelPlay(on),
    seek: (p) => reelSeek(p),
    /** 跳到当时的墙钟那一刻(cotutor reel --shots 照时间线截图用) */
    seekWall: (w) => { const R = S.reel; if (R && R.clock) reelSeek(R.clock.toPlay(w)); },
    speeds: REEL_SPEEDS,
    /** 章:孩子每开口一次是一轮 */
    chapters: () => {
      const R = S.reel; if (!R) return [];
      const rl = R.d.reel, said = rl.marks.filter((m) => m.kind === 'said');
      // 章尾:下一章的前奏(按住说话、打字、发照片屏)开始之前;上一章 / 下一章落在这里
      const ends = reelChapterEnds(said.map((m) => m.at), [...rl.holds, ...rl.types, ...rl.photoScreens], rl.endAt);
      return said.map((m, i) => ({ p: R.clock.toPlay(m.at), end: R.clock.toPlay(ends[i]), title: '第 ' + (i + 1) + ' 轮' }));
    },
    /** 这个话题的经过(录像栏展开后的列表):孩子做的每件事、等了多久、给家长的,一条一行,按时间排 */
    events: () => {
      const R = S.reel; if (!R) return [];
      const rl = R.d.reel, out = [];
      const add = (at, kind, chip, text) => { if (Number.isFinite(at)) out.push({ at, p: R.clock.toPlay(at), kind, chip, text }); };
      const msgOf = (job) => R.d.messages.find((m) => m.job === job);
      for (const m of rl.marks) {
        if (m.kind === 'said') { const pm = msgOf(m.job); add(m.at, 'said', pm && pm.via ? '首页' : pm && pm.from === 'system' ? '系统' : '孩子', m.label); }
        else if (m.kind === 'ring') add(m.at, 'card', '孩子', m.label);
        else if (m.kind === 'ask') add(m.at, 'wait', '等孩子', m.label);
        else if (m.kind === 'error') add(m.at, 'err', '没成', m.label);
        else if (m.kind === 'lecture' || m.kind === 'ink') add(m.at, 'card', '小课堂', m.label);
        else if (m.kind === 'miss') add(m.at, 'miss', '没发出去', m.label.replace('按住说话没发出去 · ', '按住说话 · '));
        else if (m.kind === 'misses') add(m.at - 1, 'miss', '⚠ 连着', m.label);
      }
      for (const im of rl.papers || []) {
        const title = im.when === 'sent' ? '提交时的纸面原图' : '老师回应时的纸面原图';
        const image = '/api/conversations/' + encodeURIComponent(S.tutor.name) + '/' + R.d.date + '/threads/' + R.d.thread + '/paper/' + im.job + '/' + im.when;
        out.push({ at: im.at, p: R.clock.toPlay(im.at), kind: 'card', chip: '原图', text: title, image });
      }
      for (const w of rl.waits) if (w.to - w.from >= 3000) add(w.from + 1, 'wait', '等老师', reelDuration(w.to - w.from));
      for (const g of rl.gaps) if (g.kind === 'think') add(g.from, 'wait', g.cont ? '又过了' : '孩子想了', reelDuration(g.ms));
      for (const x of rl.types) add(x.from, 'said', '打字', (x.vals.length ? x.vals[x.vals.length - 1].v : '') + (x.sent ? '' : ' · 没发'));
      for (const x of rl.photoScreens) {
        out.push({ at: x.from, p: R.clock.toPlay(x.from), kind: 'said', chip: '拍照', text: x.sent ? '发了照片' : '打开又取消了',
          ...(x.photo ? { image: '/api/kid/image?p=' + encodeURIComponent(x.photo) } : {}) });
      }
      // 节尾的旁注(给家长的、记住了):不插在板上,在这里
      for (const n of rl.notes) {
        const pm = msgOf(n.job); if (!pm) continue;
        if (pm.parentText) add(n.postAt, 'tail', '给家长', pm.parentText.replace('## 家长', '').trim());
        if (pm.remembered && pm.remembered.length) add(n.postAt, 'tail', '记住了', pm.remembered.join(';'));
      }
      // 家长端「记录」别的旁注:小课堂里画的那段话、提醒;记账与整理记忆那两轮不进录像,记在最后
      for (const pm of R.d.messages) {
        const tr = rl.tracks.find((x) => x.job === pm.job), nt = rl.notes.find((x) => x.job === pm.job);
        const own = reelParse(pm.timing && pm.timing.startedAt), at0 = nt ? nt.at : tr ? tr.at : Math.min(rl.endAt, Number.isNaN(own) ? rl.endAt : own);
        const post = nt ? nt.postAt : tr ? tr.doneAt : at0;
        const lec = rl.lectures.find((x) => x.job === pm.job);
        ((pm.lecture && pm.lecture.marks) || []).forEach((mk, k) => add(lec && lec.marks[k] ? lec.marks[k].at + 1 : at0, 'card', '画的', lcClock(mk.atMs) + ' · ' + (mk.text || '(课读不出来,没给老师那段话)')));
        if (pm.warnings && pm.warnings.length) add(post + 2, 'err', '提醒', pm.warnings.join(';'));
        if (pm.bookkeep) add(Math.min(rl.endAt, at0), 'tail', '记账', pm.pending ? '记账中' : pm.error ? '记账没成:' + pm.error : '已记进日记');
        if ((pm.bookkeep || pm.tidy) && pm.remembered && pm.remembered.length) add(Math.min(rl.endAt, at0) + 1, 'tail', pm.tidy ? '整理了记忆' : '记住了', pm.remembered.join(';'));
      }
      return out.sort((a, b) => a.at - b.at);
    },
    /** 拖着进度条:不出声,画面跟着;松手走 seek */
    drag: (p) => { const R = S.reel; if (!R) return; R.seeking = true; R.p = Math.max(0, Math.min(R.clock.total, p)); R.voice = null; reelTick(); },
    real: (on) => { const R = S.reel; if (!R) return; R.real = on; reelSetClock(); R.voice = null; reelTick(); },
    speed: (x) => { const R = S.reel; if (!R) return; R.speed = x; readRate(x * (R.f?.reader?.audio ? R.f.reader.rate : 1)); },
    stop: () => reelStop(),
  };
  /** 孩子的屏幕开起来:要 /reel 的数据,孩子端的样子铺好(只读、点不动),停在开头;家长页在等就把把手交过去 */
  const reelBoot = async () => {
    // 直接打开 /reel 时录像栏也在本页，只让录像栏接收输入。
    for (const el of document.querySelectorAll('#home, #tutor > :not(#main), #wrap, #bar')) el.inert = true;
    const tutor = debug.get('tutor') || '', date = debug.get('date') || 'today', thread = debug.get('thread') || '';
    let host = null; try { if (window.parent !== window && typeof window.parent.cotutorReelReady === 'function') host = window.parent; } catch {}
    let d = null;
    try { d = await api('GET', '/api/conversations/' + encodeURIComponent(tutor) + '/' + encodeURIComponent(date) + '/threads/' + encodeURIComponent(thread) + '/reel'); } catch {}
    if (!d) { if (host) { try { host.cotutorReelFail(); } catch {} } else document.body.append(h('div', { class: 'blank' }, h('b', {}, '这个话题没有录像'))); return; }
    document.body.classList.add('rlk'); document.body.classList.toggle('live', d.realtime);
    S.tutor = d.face; S.thread = d.thread;
    liveFace(S.tutor); tintBack(S.tutor);
    $('#tutor').classList.add('on'); pageTheme(false);
    renderBar(); setBar('idle');
    const v0 = d.reel.views[0];
    // 示意的键盘(打字时垫在底下):三排字母一排空格,不画真键盘
    document.body.append(h('div', { id: 'rl-kbd' }, ...['qwertyuiop', 'asdfghjkl', 'zxcvbnm', ' '].map((r) => h('div', { class: 'r' }, ...[...r].map((k) => h('span', { class: k === ' ' ? 'sp' : '' }, k === ' ' ? '拼音' : k))))));
    S.reel = { d, size: v0 ? [v0.w, v0.h] : REEL_SIZES[d.device] || REEL_SIZES['tablet-landscape'], kb: 0, inKey: '', psKey: '', real: false, speed: 1, p: 0, playing: false, seeking: false, last: 0, voice: null, timer: null, clock: null, f: null, t: 0, cap: null, capOf: null };
    reelSetClock();
    // ?at=时:分:秒 停在那一刻(调试、截图);那天的日期从录像起点取
    const at = /^(\\d{1,2}):(\\d{2})(?::(\\d{2}))?$/.exec(debug.get('at') || '');
    if (at) { const d0 = new Date(d.reel.startAt); d0.setHours(Number(at[1]), Number(at[2]), Number(at[3] || 0), 0); S.reel.p = Math.max(0, Math.min(S.reel.clock.total, S.reel.clock.toPlay(d0.getTime()))); }
    // ?end=1 停在最后一帧(家长从记录点进来:最后一帧信息最多,要看过程往前拖)
    else if (debug.get('end')) { S.reel.p = S.reel.clock.total; }
    if (d.live) S.reel.liveTimer = setInterval(reelGrow, 5000);
    reelTick();
    window.cotutorReel = reelApi;
    if (host) host.cotutorReelReady(reelApi, { size: S.reel.size });
    // ?bare=1 只显示孩子的屏幕，供命令行截图。
    else if (!new URLSearchParams(location.search).has('bare')) reelDock.open(reelApi, { toast });
  };

__REEL_DOCK_JS__
  /** 只收拾录像自己的东西(关老师页时也调);不重开话题 */
  const reelStop = () => {
    if (!S.reel) return;
    const R = S.reel; clearInterval(R.timer); clearInterval(R.liveTimer); S.reel = null; silence(); if (S.stage) closeStage();
  };

  // ---- 输入条:相机 | 发消息或按住说话 | 加号 ----
  $('#cam').insertAdjacentHTML('afterbegin', ICON.camera);
  $('#plus').innerHTML = ICON.plus;
  $('#go').innerHTML = ICON.send;
  $('#ic-album').innerHTML = ICON.album; $('#ic-cam2').innerHTML = ICON.cameraLg;
  const drawTyping = (on) => {
    $('#ph').hidden = on; $('#typed').hidden = !on; $('#go').hidden = !on;
    document.body.classList.toggle('typing', on);
  };
  const setBar = (mode) => {
    if (mode === 'typing' && S.bar !== 'typing') typeRec('focus');
    else if (mode !== 'typing' && S.bar === 'typing') typeRec('blur');
    S.bar = mode; avListen();
    drawTyping(mode === 'typing');
    if (mode === 'typing') $('#typed').focus();
  };
  /** 软键盘的高(--kb):打字时输入条贴着它上沿;visualViewport 没有就当 0 */
  const kbSync = () => { const vv = window.visualViewport; const kb = vv ? Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop)) : 0; document.documentElement.style.setProperty('--kb', kb + 'px'); };
  if (window.visualViewport) { window.visualViewport.addEventListener('resize', kbSync); window.visualViewport.addEventListener('scroll', kbSync); }
  const mid = $('#mid'), typed = $('#typed');
  // 试用:打的字当孩子说的(trialSay,在下面)
  $('#go').addEventListener('click', () => { const t = typed.value; typeHeard.put(t); typeRec('send'); typed.value = ''; setBar(barNext(S.bar, 'sent')); if (TRIAL && LV.on) trialSay(t); else send(t); });
  typed.addEventListener('input', () => typeHeard.put(typed.value));
  // 输入法选字的那下回车不算发(Safari 先 compositionend 再 keydown,isComposing 已是假,只剩 keyCode 229 认得出)
  typed.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing && e.keyCode !== 229) { e.preventDefault(); $('#go').click(); } });
  typed.addEventListener('blur', () => { if (!typed.value.trim()) setBar(barNext(S.bar, 'blur')); });
  $('#plus').addEventListener('click', () => { $('#sheet-note').hidden = true; $('#sheet').classList.add('on'); });
  $('#sheet .dimmer').addEventListener('click', () => $('#sheet').classList.remove('on'));

  // 中间那段:点 = 打字;实时老师页上按住 150ms = 说话(推给嘴),松手发
  const PH_IDLE = () => (LV.on && LV.model.open ? (LV.model.muted ? '麦关了,点右边的麦克风再听' : '我在听,直接说就行…') : '发消息或按住说话…');
  /** 输入条上是空闲那句就按现在的重写(实时连上、一直听开关),「没听清」那几秒不动 */
  const phIdle = () => { const ph = $('#ph'); if (ph && /^(发消息|我在听|麦关了)/.test(ph.textContent)) ph.textContent = PH_IDLE(); };
  $('#ph').textContent = PH_IDLE();
  let press = null;
  // 麦克风常开(真机诊断 2026-09-19)。这台 iPad 上的两条事实:
  // ① 麦克风关了再开,也常开到哑的 → 开了就不关(只有页面退到后台才放,那时系统本来也会掐);开完自检 600ms,纯 0 就拆掉重开,最多 3 回
  // ② 冷开要 1 秒多,这段时间说的字进不去 → 给过权限之后,进老师页就先开好(micWarm)
  // 这一路画音量条。每次开麦克风也记一行诊断(where: 'mic')
  const mic = { stream: null, ac: null, an: null, buf: null, opening: null, ok: true };
  /** 开不开回声消除:一直听(activity 头上 listen: open,口语课)开着,孩子不按就说,得把放的声音从麦里减掉;别的页(按住才说,按下去放的声音就停了)关着。
   *  iPad 的 Safari 开着麦克风又开着回声消除时,放的声音走通话那一路,孩子一出声(跟读)放的声音就被压低;关掉不压低(2026-12-05 真机,诊断 aec = false) */
  const micAec = () => Boolean(LV.on && LV.model.open);
  const micLive = () => { const t = mic.stream && mic.stream.getAudioTracks()[0]; return Boolean(t && t.readyState === 'live' && !t.muted && mic.ok && mic.wantAec === micAec()); };
  /** 实时开着时,麦克风的自检(分析器)也开在实时那个 AudioContext 里,页面上只有一个 AudioContext(一直听也只用一个)。
   *  2026-10-19 真机:实时页切到后台再回来,实时那个 AudioContext 还留着,之后每次开麦克风自检都读到 0(dead),按住说的话发不出去。
   *  所以实时那个切后台、离开实时就关(liveAudioDrop),回来先起一个新的再开麦克风(liveCtxEnsure) */
  const liveCtx = () => (LV.on && LV.audio && LV.audio.ctx) || null;
  const liveCtxEnsure = () => { if (!LV.on || !LV.audio) return null; if (!LV.audio.ctx) LV.audio.wake().catch(() => {}); return LV.audio.ctx; };
  const micDrop = () => { if (mic.stream) { for (const t of mic.stream.getTracks()) t.stop(); } if (mic.ac && mic.ac !== liveCtx()) { try { mic.ac.close(); } catch {} } mic.stream = mic.ac = mic.an = mic.buf = null; };
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  /** 这一路有没有声:600ms 里采样全是 0 = 哑的(安静也有底噪);没有分析器就当它有 */
  const micProbe = async () => {
    if (!mic.an || mic.ac.state !== 'running') return true; // 分析器没在跑(没有手势时会被挂起)读出来也全是 0,不能当哑的
    const an = mic.an, buf = mic.buf, t1 = Date.now();
    while (Date.now() - t1 < 600) {
      an.getFloatTimeDomainData(buf);
      for (let i = 0; i < buf.length; i++) if (buf[i] !== 0) return true;
      await wait(50);
    }
    return false;
  };
  const micOpenOnce = async () => {
    const aec = micAec();
    mic.wantAec = aec;
    const st = await new Promise((resolve, reject) => {
      let late = false; const timer = setTimeout(() => { late = true; reject(new Error('timeout')); }, 6000);
      navigator.mediaDevices.getUserMedia({ audio: aec ? true : { echoCancellation: false } }).then((x) => { clearTimeout(timer); if (late) { for (const t of x.getTracks()) t.stop(); } else resolve(x); }, (e) => { clearTimeout(timer); reject(e); });
    });
    mic.stream = st;
    // 一直听靠设备的回声消除:开没开记进诊断(一直听要的是缺省,两家浏览器缺省都开,真开了没有看这里)
    try { const s0 = st.getAudioTracks()[0].getSettings(); mic.aec = s0.echoCancellation; } catch { mic.aec = undefined; }
    try { localStorage.setItem('kid-mic-ok', '1'); } catch {}
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      mic.ac = liveCtxEnsure() || new AC(); mic.an = mic.ac.createAnalyser(); mic.an.fftSize = 512; mic.buf = new Float32Array(512);
      mic.ac.createMediaStreamSource(st).connect(mic.an);
      // 实时那个可能是不在点击里起的(切后台回来):Safari 的 resume() 要等到下一次点击才回,这里等它麦克风就一直「在开」,按住说的全发不出去。
      // 不等:没跑起来时自检本来就跳过(micProbe),下一次点击 wake() 会让它跑起来
      if (mic.ac.state === 'suspended') { const r = mic.ac.resume().catch(() => {}); if (mic.ac !== liveCtx()) await r; }
    } catch { mic.an = null; }
  };
  /** 这会儿该不该开着:页面在后台不开 */
  const micWant = () => !document.hidden;
  /** 要一路有声的麦克风:hot(本来就开着,回声消除也对)/ open(新开的,自检过)/ dead(重开 3 回还是哑的)/ none(浏览器没有)/ off(不该开);同时只开一次。
   *  开着的回声消除不对(从一直听的页换到别的页、反过来)就拆掉重开(iPad 关了再开偶尔哑,同样自检重开)。
   *  冷开要 1 秒多,开到一半页面可能退到后台:每一步等完都再看一眼 micWant,不该开了就放掉 */
  const micOpen = () => {
    if (!micWant()) return Promise.resolve('off');
    if (micLive()) return Promise.resolve('hot');
    if (mic.opening) return mic.opening;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return Promise.resolve('none');
    const t0 = Date.now(), ev = [], mark = (k, v) => ev.push(v === undefined ? [k, Date.now() - t0] : [k, Date.now() - t0, v]);
    const off = () => { micDrop(); mark('off'); return 'off'; };
    const job = (async () => {
      for (let i = 0; i < 4; i++) {
        micDrop(); if (i) { mark('retry', i); await wait(400 * i); }
        if (!micWant()) return off();
        await micOpenOnce(); mark('open'); mark('aec', String(mic.aec));
        if (!micWant()) return off();
        mic.ok = await micProbe(); mark(mic.ok ? 'alive' : 'dead');
        if (!micWant()) return off();
        if (mic.ok) return 'open';
      }
      return 'dead';
    })();
    mic.opening = job;
    const fin = (tail) => { if (mic.opening === job) mic.opening = null; if (tail) mark(tail[0], tail[1]); try { fetch('/api/kid/voice-diag', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ where: 'mic', ua: navigator.userAgent, ev }), keepalive: true }).catch(() => {}); } catch {} };
    job.then(() => fin(null), (e) => fin(['fail', String(e && (e.name || e.message))]));
    return job;
  };
  const micWarm = () => {
    let ok = false; try { ok = localStorage.getItem('kid-mic-ok') === '1'; } catch {}
    if (!ok || !LV.on || !S.tutor || !canSend() || document.hidden || micLive()) return;
    micOpen().catch(() => {});
  };
  document.addEventListener('visibilitychange', () => { if (document.hidden) { if (!mic.opening) micDrop(); } else micWarm(); });
  document.addEventListener('pointerdown', () => micWarm(), true);
  document.addEventListener('touchstart', () => {}, { passive: true }); // iOS Safari:没有触摸监听时 :active 不一定触发,按压反馈靠它
  // 这次按住的编号、话筒何时开好、有没有采到过非零信号。松手后的提示只认本次编号。
  const hold = { id: 0, audioAt: 0, signal: false };
  let phTimer = 0;
  // ---- 实时的老师:嘴是 realtime,讲稿由它照念,声音从 WebSocket /api/live/<老师>/ws 下来,
  //      讲稿和逐句动作从「今天」取。谁出声、谁停走 liveDispatch → liveStep(runtime/delivery/player.ts),
  //      这里只照单执行。按住说话推 PCM(常开那路麦克风,makeAudio().use);连不上、断了 → 回到「正在叫老师」,过一会儿再连 ----
  /** 这次进老师页走不走实时:孩子端今天能说话的话题都走;录像和预览只看 */
  let bookBoardQueue = Promise.resolve(), bookInkSave = null;
  // 写格子是整格替换，短暂掉线可以原样重试。画一笔、翻页等动作不能重复投递。
  const postBookBoard = async (url, body) => {
    for (const delay of body.k === 'cell' ? [0, 250, 750, 1500] : [0]) {
      if (delay) await new Promise(resolve => setTimeout(resolve, delay));
      try {
        await api('POST', url, body);
        return;
      } catch (e) {
        if (e.status && e.status < 500 && e.status !== 408 && e.status !== 429) return;
      }
    }
  };
  const lvSend = (o) => {
    if ((S.gated || LV.ws?.readyState !== 1 || bookInkSave) && BP.base === 'textbook' && o.t === 'board' && S.tutor && S.date) {
      const url = '/api/kid/textbook/board?' + new URLSearchParams({ tutor: S.tutor.name, date: S.date });
      bookBoardQueue = bookBoardQueue.then(() => postBookBoard(url, o.body));
      if (['stroke', 'editInk', 'cell', 'wipe'].includes(o.body.k)) {
        const saving = bookInkSave = bookBoardQueue;
        saving.then(() => { if (bookInkSave === saving) bookInkSave = null; });
      }
    } else if (LV.ws && LV.ws.readyState === 1) LV.ws.send(JSON.stringify(o));
  };
  /** 实时时改「谁出声」的事都走这里,页面里不许再直接改 LV.model(tests/live-player.test.ts 数着)。data = release / send 的 body、audio 的那块声音 */
  const liveDispatch = (ev, data) => {
    const r = liveStep(LV.model, ev.type === 'drop' ? { ...ev, guide: Boolean(RD.guide) && !zrOn() } : ev);
    LV.model = r.model;
    for (const f of r.effects) {
      switch (f.kind) {
        case 'hold': LV.playLine = null; LV.endLine = null; lvSend({ t: 'hold', holdId: ++hold.id }); break;
        case 'release': lvSend({ t: 'release', body: data }); break;
        case 'hush': hold.id++; lvSend({ t: 'hush' }); break;
        case 'send': hold.id++; clearVoiceHint(); lvSend({ t: 'send', body: data }); break;
        case 'enqueue': if (LV.audio) LV.audio.play(data); liveDrainWatch(); break;
        case 'flush': LV.playLine = null; LV.endLine = null; if (LV.audio) LV.audio.flush(); lsFinish(true); break;
        case 'openLecture': liveLecture(); break;
        // 老师放的小课堂那一段停下(孩子打断了):舞台停在那一帧,放完也不再回 phase done
        case 'stopLecture': if (LS.playN) { LS.playN = 0; LS.key = ''; postStage({ type: 'control', action: 'pause' }); lsShow(); } break;
        case 'staged': lvSend({ t: 'staged' }); break;
        // 连不上、断了:回到「正在叫老师」,过一会儿再连;排着的那条(开场、打字)连上再发
        case 'retry': liveRetry(); break;
        case 'render': renderSubtitle(); break;
        // 换了一直听:麦克风的回声消除跟着换(开着的拆掉重开)
        case 'listen': lvSend({ t: 'listen', open: LV.model.open }); micWarm(); break;
        case 'gate': liveGateSync(); break;
        case 'duck': case 'unduck': if (LV.audio) LV.audio.duck(f.kind === 'duck' ? 0.3 : 1); break;
        case 'playRead': if (examplePlayer) examplePlay(); else readPlay(); break;
        case 'stopRead': if (examplePlayer) examplePause(); else readStop(); break;
      }
    }
    // 课本做底:嘴说完了,这一节没落的动作落上
    if (LS.on && LS.job) lsTick();
    return r.effects;
  };
  /** 嘴在说时每 150 毫秒看一眼孩子端的队列放完没有 */
  const liveDrainWatch = () => {
    if (LV.drain) return;
    LV.drain = setInterval(() => {
      if (LV.model.status === 'mouth' && LV.audio && LV.audio.playing()) return;
      clearInterval(LV.drain); LV.drain = 0;
      if (LV.model.status === 'mouth') liveDispatch({ type: 'drained', ...(LV.playLine ? { play: lcPlayable() ? 'open' : 'skip' } : LV.endLine && LV.endLine.echo ? { echo: true } : {}) });
    }, 150);
  };
  /** 一直听的样子:输入条里的麦克风(关着 / 在听你说)、输入条上那句 */
  const liveListenUi = () => {
    const open = LV.on && LV.model.open;
    document.body.classList.toggle('lv-open', open);
    const m = $('#lv-mic'); m.innerHTML = LV.model.muted ? ICON.micOff : ICON.micMd; m.classList.toggle('off', LV.model.muted); m.classList.toggle('hear', open && LV.model.hearing); m.setAttribute('aria-label', LV.model.muted ? '开麦' : '关麦');
    avListen();
    phIdle();
  };
  /** 这一刻的状态凑成 VoiceIn(voice-view.ts);录像里孩子的屏幕照记录的按住与播放状态 */
  const voiceNow = () => {
    if (!LV.on) {
      const rh = VB.reelHold;
      return voiceIn({ status: rh ? 'holding' : VB.reelSpeak ? 'mouth' : 'quiet', pending: S.pending, holdAudio: Boolean(rh && rh.phase !== 'wait') });
    }
    const m = LV.model, holding = m.status === 'holding';
    // fresh:进页那 5 秒签还没淡,旁边是「按住我,跟我说话!」(录像里不出)
    const fresh = Boolean(S.stage) && !$('#cv-hold').classList.contains('ghost');
    const holdAudio = holding && Boolean(hold.audioAt);
    const silentMs = holdAudio && !hold.signal ? Date.now() - hold.audioAt : 0;
    return voiceIn({ status: m.status, open: m.open, hearing: m.hearing, ducked: m.ducked, muted: m.muted, turn: m.turn, pending: S.pending, photo: VB.photo, ready: LV.ready, guide: Boolean(RD.guide), readWait: RD.wait === 'direct', holdAudio, silentMs, give: holding && LV.holdKind === 'give', fresh, hint: VB.hint });
  };
  /** 课页老师签跟着通话状态显示。麦克风开好满 3 秒还没采到信号才换提示。 */
  function voiceSync() {
    if (!S.pending) VB.photo = false;
    const side = document.body.classList.contains('hand-left') ? 'right' : 'left';
    if (VB.side !== side) { VB.side = side; teacherButton.side(side); }
    const sign = REEL && S.reel?.f?.sign;
    const guideFinished = $('#stage').classList.contains('guide-finished');
    const v = sign ? sign.v : voiceView({ ...voiceNow(), guideFinished });
    // 按住老师或开始通话就让出气泡。松手后不把旧提示重新弹出来。
    if (guideFinished && v.key !== 'guide-finished') $('#stage').classList.remove('guide-finished');
    const el = $('#cv-hold');
    if (sign) el.classList.toggle('ghost', sign.ghost);
    if (!REEL && S.stage) {
      const ghost = el.classList.contains('ghost'), key = JSON.stringify([v, ghost]);
      if (key !== LS.signKey) { LS.signKey = key; playRec({ k: 'sign', v, ghost }); }
    }
    teacherButton.set(v, $('#st-go'), guideFinished ? $('#stage .paper-face') : null);
    if (!REEL && S.stage) readerSign();
    const ph = $('#ph');
    if (LV.model.status === 'holding') { ph.textContent = v.say; ph.dataset.holding = '1'; }
    else if (ph.dataset.holding) { delete ph.dataset.holding; ph.textContent = PH_IDLE(); }
    clearTimeout(VB.silentT);
    if (v.bars && LV.model.status === 'holding' && !hold.signal) VB.silentT = setTimeout(voiceSync, Math.max(0, VOICE_SILENT_MS - (Date.now() - hold.audioAt)) + 30);
  }
  const clearVoiceHint = () => {
    clearTimeout(VB.hintT); VB.hint = '';
    clearTimeout(phTimer); $('#ph').textContent = PH_IDLE();
  };
  /** 刚才那一下的提示:泡泡里的话留 2 秒、晃一下(每按一次都晃;停下了、开关麦不晃);ph = 手机输入条上那行字 */
  const voiceHint = (k, ph) => {
    VB.hint = k; clearTimeout(VB.hintT); VB.hintT = setTimeout(() => { VB.hint = ''; voiceSync(); }, 2000);
    voiceSync();
    if (k !== 'stop' && k !== 'mute' && k !== 'unmute') teacherButton.shake();
    if (ph) { $('#ph').textContent = ph; clearTimeout(phTimer); phTimer = setTimeout(() => { $('#ph').textContent = PH_IDLE(); }, 2000); }
  };
  /** 实时老师页按了按住说话却不接的那几下记一笔 voice-diag(where: busy):看一晚碰到几次、等了多久;st = 嘴那时的状态,还没连上记 connecting */
  const busyDiag = (st) => {
    const row = { where: 'busy', tutor: S.tutor ? S.tutor.name : null, live: LV.on, st, waited: S.waitSince ? Date.now() - S.waitSince : null, ua: navigator.userAgent };
    try { fetch('/api/kid/voice-diag', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(row), keepalive: true }).catch(() => {}); } catch {}
  };
  /** 老师在想(脑在写、嘴没在说)时按了按住说话:不接,但要让孩子知道——10-20 晚孩子几次想打断按不动,那时这块关着 pointer-events,按了什么都不发生 */
  const busyHint = () => { voiceHint('busy', '老师在想,等一下再说'); busyDiag(LV.model.status); };
  /** 嘴还没连上(刚进老师页、换连接、断了在重连)时按了:不接,说一声 */
  const connectingHint = () => { voiceHint('connecting', '正在叫老师,等一下'); busyDiag('connecting'); };
  // ---- 点读(课本的一课,docs/dev/课本.md):课本页上一直能点读。舞台把这一课切好报来(readParts:每块几截、是第几段、是不是一个单元),
  //      孩子轻点一截、按朗读就读;孩子端用共享的 Audio 放这一课的声音(/api/kid/textbook/read:课文整篇一次合成,单元一个一个合成;带每截从第几毫秒起;合成过的有缓存),
  //      第一次要等合成完;照放到第几秒告诉舞台在读哪一块哪一截。
  //      课文读到篇末，语文三张字词表接着读下一组。园地一题、数学一道、拼音一组、科学一栏读完停。
  //      轻点:课文、园地、科学停着 = 只读这一截(读到下一截起点停,它淡淡留着,▶ 从它读下去),在读 = 跳过去接着读;数学 = 从头读完这一块;字词表、英语 PDF = 单独念这一项。
  //      语文、科学和拍照英语书点老师签开气泡，一直听时顶栏「▶ 朗读」读过一次展开成 ▶/❚❚ · ⏭ · 倍速,翻课、回首页才收回;⏭ = 下一块。读到哪停的报给服务端记一笔(下一轮老师在「孩子做的」里看到)。
  //      谁让谁在 liveStep(reading:按 ▶ 时老师在说、在想就停下这一轮,读的时候老师不出声);这里只取、放,告诉舞台在读哪一截(lsShow 的 read) ----
  const READ_TICK_MS = 100, READ_GUIDE_TICK_MS = 45, READ_LEAD_MS = 120;
  /** 只读一截:看进度看得勤一点,在下一截第一个字前这么多毫秒停 */
  const READ_ONE_TICK_MS = 30, READ_ONE_EARLY_MS = 60;
  /** 记流水的两条线:在读、放到第几秒这么久没变 = 进度不动;报读完时看到的进度离课文最后一个字还差这么多秒 = 提前读完 */
  const READ_STALL_MS = 3000, READ_EARLY_S = 2;
  /** menu 记气泡入口，intent 记出声后是否保留气泡，byButton 限定读完提示，finish 是重听起点。
   *  at = 这几块属于哪一页;k / s = 第几块第几截;mode = playing 在读、loading 在等合成、paused 停着;from = 这一回从哪一块读起;
   *  times = 这一页的声音里第 k 块第 s 句从第几毫秒起(拿到才有),end = 最后一个字读完是第几秒;req = 第几回要(停了、翻走了,晚到的作废);
   *  seen = 上一次看到放到第几秒,moved = 它上一次变是什么时刻,stalled = 这一回不动记过了;
   *  one = 这一回只读一截(字词表只念一项);stopAt = 只读一截时读到第几毫秒停(null = 读到该停的地方);resume = ❚❚ 停在一截中间,▶ 从 pausedAt 那一秒接着读;
   *  done = 第 k 块(一个单元)整块读完了,整块淡淡留着,▶ 再听这一块;shown = 这一课读过了,顶栏展开成 ▶/❚❚ · ⏭ · 倍速(翻课、回首页才收回) */
  const RD = { menu: null, intent: null, finish: null, byButton: false, wait: '', timer: 0, guide: null, closedGuide: null, guideAudio: false, clock: null, at: '', revision: null, generation: undefined, nos: [], parts: [], info: [], loaded: '', turns: [], turn: null, k: -1, s: 0, mode: '', from: -1, times: null, end: 0, req: 0, tick: 0, rate: 1, seen: 0, moved: 0, stalled: false, one: false, clause: false, stopAt: null, resume: false, pausedAt: 0, done: false, shown: false };
  /** 倍速(rate):老师气泡或顶栏选,换课留着、关老师页回到 1×;放慢不改音高(浏览器的 preservesPitch 缺省开着),底色照放到第几秒走自己对得上 */
  const READ_RATES = [1.25, 1, 0.75, 0.5];
  /** 把倍速放到共享的 Audio 上(换 src 会回到 defaultPlaybackRate,两个都设);点读一块、别的声音放之前设回 1 */
  const readRate = (r) => { try { audioEl.defaultPlaybackRate = r; audioEl.playbackRate = r; } catch {} };
  /** 点读一块(下面 hearTap)、长按一个字念它(pickSay):id / label = 在念哪一块(念字时 id 是空的);say = 念的那个字和读音;at = 它属于哪一页;
   *  mode = loading 在等合成 / playing 在念;req = 第几回(停了、换了,晚到的作废) */
  const ZR = { id: '', label: '', say: null, at: '', mode: '', req: 0 };
  /** 在念一块或一个字 */
  const zrOn = () => Boolean(ZR.id || ZR.say);
  /** 这一页能不能点读:实时老师页、这位老师有点读的声音、课本的一课(不是目录)或能朗读的照片页(activity 头上 read: aloud,拍的英语书)。
   *  切出来几块是舞台报的(readParts),一块都没有就不出「▶ 朗读」 */
  const readOk = () => { const p = LS.on && LS.l ? lessonPage(LS.l) : null; return Boolean(LV.on && !REEL && S.tutor && S.tutor.hasVoice && p && ((p.kind === 'book' && p.title !== '目录') || (p.kind === 'photo' && p.read))); };
  const guideOk = () => { const p = LS.on && LS.l && lessonPage(LS.l); return Boolean(!REEL && S.tutor && p?.kind === 'book' && (p.layout === 'math' || p.layout === 'prose') && p.title !== '目录'); };
  const guideMethod = () => RD.guide && RD.info[RD.k]?.guide?.methods.find(m => m.id === RD.guide.method);
  const activeTool = () => {
    const q = LS.l?.practice, tool = q && lessonPage(LS.l).kid.cuts?.[cutStateKey(lessonPage(LS.l).kid, q)];
    return tool?.revision === LS.material?.revision ? tool : undefined;
  };
  /** 正在演示就定格示范，回到草稿后截整道题，保留收起前的停点。回信端口只接这一次的图。 */
  const squarePosition = () => {
    const m = LS.material, s = LS.square;
    return !RD.guide && s && m?.revision && m.page === LS.l?.at && s.page === m.page
      ? { base: m.page, key: s.key, revision: m.revision, generation: m.generation, ...(s.prose ? { prose: s.prose } : { square: s.square }) } : null;
  };
  const freezeGuide = () => {
    const q = LS.l?.practice, m = LS.material, square = squarePosition();
    const guide = square ? null : guidePosition(), cut = activeTool();
    const practice = square ?? (q && !RD.guide && m?.page === LS.l.at && m.revision
      ? { base: m.page, key: practiceKey(q), revision: m.revision, generation: m.generation,
          ...(cut?.revision === m.revision ? { cut: { moves: cut.moves, open: cut.open } } : {}) } : null);
    if (!guide && !practice) return null;
    const position = { ...(guide ? { guide } : {}), ...(practice ? { practice } : {}) };
    LS.answer = !square && practice && { ...practice, job: null };
    // 语文跟学由家庭服务按已存的笔迹出图，不截屏。
    if (square?.prose || square?.square.closed) return Promise.resolve(position);
    return new Promise(resolve => {
      const { port1, port2 } = new MessageChannel();
      const finish = image => { clearTimeout(timer); port1.close(); resolve(typeof image === 'string' ? { ...position, image } : position); };
      const timer = setTimeout(() => finish(), 1800);
      port1.onmessage = e => finish(e.data);
      postStage(practice ? { type: 'practiceShot', base: practice.base, key: practice.key } : { type: 'guideShot', position: guide }, [port2]);
    }).catch(() => position);
  };
  const clearGuide = () => {
    RD.closedGuide = null;
    if (RD.guide) { RD.guide = null; RD.guideAudio = false; RD.clock = null; drawStageCaption(''); }
  };
  /** 课后题的讲解放在所有朗读块后面，零截。朗读的时刻、前后段和起读位置只看前面有截的块。 */
  const readCount = () => {
    const end = RD.parts.indexOf(0);
    return end < 0 ? RD.parts.length : end;
  };
  const readReady = () => RD.at === LS.l?.at && (RD.guide ? guideOk() : readOk() && readCount() > 0);
  /** 第 k 块是哪种(舞台报的 info):list = 字词表的一组(轻点只念一项)· unit = 园地一题(轻点同课文，读到这一题末尾)、数学一道(轻点从头读完)· column = 科学一栏(轻点同课文)· '' = 课文的标题、段(读到篇末)。
   *  有叫法的单元各自合成。语文三张字词表整组朗读时，读完一组自动接同表下一组。 */
  const readKind = (k) => { const i = RD.info[k]; return !i?.label ? '' : i.list ? 'list' : i.column ? 'column' : 'unit'; };
  /** 语文园地、课后附文的一题:有自己的音轨和读完停的地方，点一截的走法、提前量照课文 */
  const proseUnit = (k) => readKind(k) === 'unit' && lessonPage(LS.l)?.layout === 'prose';
  const wordTable = (k) => ['识字表', '写字表', '词语表'].includes(RD.info[k]?.list);
  const hasNextGroup = (k = RD.k) => !RD.one && !RD.guide && wordTable(k) && k + 1 < readCount() &&
    RD.info[k + 1]?.list === RD.info[k].list;
  /** ⏭ 和读完一块后 ▶ 的读屏名,照这一块是什么 */
  const READ_NEXT = { '': '下一段', unit: '下一题', list: '下一组', column: '下一栏' };
  const READ_AGAIN = { unit: '这一题再听一遍', list: '这一组再听一遍', column: '这一栏再听一遍' };
  /** 拍的英语书一块一块(栏目):⏭ 和 ▶ 的读屏名 */
  const readNext = (k) => (RD.info[k]?.lang === 'en' ? '下一块' : READ_NEXT[readKind(k)] || '下一段');
  const readAgain = (k) => (RD.info[k]?.lang === 'en' ? '这一块再听一遍' : READ_AGAIN[readKind(k)] || '');
  const bookQuery = (p) => new URLSearchParams({ b: p.src, p: p.pages[0] + '-' + p.pages[p.pages.length - 1], ...(p.entry ? { e: p.entry } : { l: p.title }) }).toString();
${libSource('english-reading')}
${libSource('table-reading')}
  const englishBook = () => {
    const p = LS.on && LS.l && lessonPage(LS.l);
    return p?.kind === 'book' && p.layout === 'english' && p.title !== '目录';
  };
  // 英语整题的词时间可能是均分的。单击用独立声音，只有朗读按钮才从题首放整题。
  const separateItem = () => RD.one && (readKind(RD.k) === 'list' || englishBook());
  const englishFromStart = () => englishBook() && RD.k >= 0 && (RD.one || (RD.mode === 'paused' && !RD.resume));
  const englishUrl = ({ k, s, z }) => {
    const q = new URLSearchParams(bookQuery(lessonPage(LS.l)));
    q.set('tutor', S.tutor.name);
    if (z) { q.set('z', z); q.set('meta', '1'); }
    else { q.set('unit', k); if (s !== undefined) q.set('item', s); }
    if (LS.material?.page === LS.l.at) {
      q.set('revision', LS.material.revision);
      if (LS.material.generation) q.set('generation', LS.material.generation);
    }
    return '/api/kid/textbook/' + (z ? 'say?' : 'read?') + q;
  };
  let englishTargets = [];
  const englishReading = new EnglishReading(url => api('GET', url), () =>
    !document.hidden && !S.gated && !S.pending && readOk() && englishBook() && RD.at === LS.l.at
      && LV.model.status === 'quiet' && RD.mode !== 'loading' && !zrOn());
  const prepareEnglish = view => {
    if (englishTargets.length && englishBook() && RD.at === LS.l.at)
      englishReading.prepare(englishVisible(englishTargets, view).map(englishUrl));
  };
  const clearEnglish = () => { englishTargets = []; englishReading.clear(); };
  /** 课本照这一课(/api/kid/textbook/read);拍的英语书照那张照片的第几块(/api/kid/photo/read) */
  const readUrl = (audio, k = RD.k, one = RD.one) => {
    if (englishBook()) return englishUrl({ k, s: RD.one ? RD.s : undefined });
    const ph = RD.info[k]?.photo;
    const q = new URLSearchParams(ph ? { p: ph.src } : bookQuery(lessonPage(LS.l)));
    q.set('tutor', S.tutor.name);
    const kind = readKind(k);
    if (kind) { q.set('unit', ph ? ph.u : k); if (one && kind === 'list') q.set('item', RD.s); }
    if (RD.guide) {
      q.set('guide', RD.guide.id); q.set('method', RD.guide.method);
      if (RD.guide.clip) { q.set('clip', RD.guide.clip); q.set('from', RD.guide.from); }
      if (RD.revision) q.set('revision', RD.revision);
      if (LS.material?.generation && LS.material.revision === RD.revision) q.set('generation', LS.material.generation);
    }
    if (audio) q.set('audio', '1');
    return new URL((ph ? '/api/kid/photo/read?' : '/api/kid/textbook/read?') + q, location.href).href;
  };
  const readingAudio = (id) => '/api/kid/reading/' + id + '.mp3';
  // 字词表换了读法后，按这份时间表的音频编号取声音，避免浏览器复用同组的旧录音。
  const readAudioUrl = () => (RD.guide || englishBook() || wordTable(RD.k)) && RD.audio ? new URL(readingAudio(RD.audio), location.href).href : readUrl(true);
  // 窗内只取已缓存的组。即使正在点一个字，也用不带 item 的整组地址查找本地文件。
  const tableReading = new TableReading(url => api('GET', url), readingAudio);
  const tableUrl = k => readUrl(false, k, false);
  const prepareVisibleGroups = () => {
    if (document.hidden || !readOk() || RD.at !== LS.l.at || !RD.info.some((_, k) => wordTable(k))) return;
    const boxes = RD.info.map((part, k) => wordTable(k) ? part.box : undefined);
    tableReading.show(visibleTableGroups(boxes, LS.readWindow).map(tableUrl));
  };
  document.addEventListener('visibilitychange', prepareVisibleGroups);
  // 只在整组出声后准备同表后两组。提前下载不触发播放、计时或高亮。
  const prepareGroups = () => {
    const next = [];
    if (!document.hidden) {
      for (let k = RD.k; next.length < 2 && hasNextGroup(k); k++) next.push(tableUrl(k + 1));
    }
    tableReading.prepare(wordTable(RD.k) ? tableUrl(RD.k) : '', next);
  };
  const playReaderStop = () => {
    if (!PLAY.reader) return;
    PLAY.reader = false; playRec({ k: 'reader', audio: null, pos: 0, rate: 1 });
  };
  const playReaderStart = (audio, rate) => {
    if (!audio) return;
    PLAY.reader = true;
    playRec({ k: 'reader', audio, rate, pos: Math.round((audioEl.currentTime || 0) * 1000) });
  };
  /** 暂停后继续、音频切到字幕都只算一次。换一种讲法即使同为提示，也要报给老师。 */
  let startedGuide = null;
  const recordGuide = (done) => {
    const q = LS.l?.practice, g = RD.guide;
    if (!g || !q || RD.at !== LS.l.at || q.page !== RD.info[RD.k]?.guide?.page || q.zone !== g.id || q.start !== g.defaultFrom) return;
    if (!done && startedGuide === g) return;
    startedGuide = done ? null : g;
    const help = guideHint(g) ? 'hint' : 'example';
    LS.answer = null;
    const event = { key: practiceKey(q), help, method: g.method, ...(g.clip === 'peek' ? { peek: true } : {}), ...(done ? { done: true } : {}) };
    lsKid({ t: 'guided', ...event }, { k: 'guided', ...event });
  };
  const readMode = (m) => {
    readerMode(m);
    if (m === 'playing' && RD.from < 0) { RD.from = RD.k; prepareGroups(); }
    if (RD.guide && m !== 'paused') RD.guideAudio = m === 'playing' && !RD.clock;
    if (m === 'playing' && RD.guide) recordGuide(false);
    if (RD.mode === m) return;
    RD.mode = m; if (m === 'playing') playReaderStart(RD.audio, RD.rate); else playReaderStop(); if (RD.guide) cvCap(); lsShow();
  };
  /** 读到哪停的报给服务端(一回一条);done = 读到了该停的地方 */
  const readReport = (done) => {
    const from = RD.nos[RD.from], to = RD.nos[Math.max(0, Math.min(RD.k, RD.nos.length - 1))];
    const ok = RD.from >= 0 && S.thread && LS.l && RD.at === LS.l.at && from !== undefined && to !== undefined;
    // 只听了题里的一截，不能跟老师说成听了整题
    const clause = RD.clause;
    RD.from = -1; RD.clause = false;
    if (RD.guide) { if (done) recordGuide(true); return; }
    if (ok && readKind(RD.k)) {
      const part = RD.info[RD.k], text = part.label + (part.list ? (RD.one ? '第' + (RD.s + 1) + (part.list === '词语表' || part.list === '单词' ? '个词' : part.list === '汉语拼音' ? '项' : '个字') : '的' + part.list) : clause ? '里的一句' : '');
      lvSend({ t: 'board', body: { k: 'hear', thread: S.thread, base: RD.at, text } });
    } else if (ok) lvSend({ t: 'board', body: { k: 'read', thread: S.thread, base: RD.at, from, to, ...(done ? { done: true } : {}), ...(RD.rate !== 1 ? { rate: RD.rate } : {}) } });
  };
  /** 每句的时间:有了直接给;没有叫服务端合成(第一次要等);块数、句数对不上 = 读不了。课文是整篇的,一个单元只有它自己 */
  const readLoad = async () => {
    const url = readUrl(false);
    if (RD.times && RD.loaded === url) return true;
    const at = RD.at, req = RD.req, k = RD.k, s = RD.s;
    const unit = Boolean(readKind(k)), single = separateItem();
    const clip = single && wordTable(k) && tableReading.item(tableUrl(k), s, RD.parts[k]);
    const j = clip || (englishBook() ? await englishReading.load(url)
      : wordTable(k) && !RD.one ? await tableReading.load(url) : await api('GET', url).catch(() => null));
    const t = j && Array.isArray(j.times) ? j.times : null;
    if (RD.at !== at || RD.req !== req || !t || (englishBook() && !j.audio)) return false;
    if (unit) {
      if (t.length !== 1 || !Array.isArray(t[0]) || t[0].length !== (single ? 1 : RD.guide?.count ?? guideMethod()?.captions.length ?? RD.parts[k])) return false;
      RD.times = []; RD.times[k] = [];
      if (single) RD.times[k][s] = t[0][0];
      else if (RD.guide?.clip) t[0].forEach((ms, i) => { RD.times[k][i + RD.guide.from] = ms; });
      else RD.times[k] = t[0];
    } else {
      // 课后独立选读的材料有自己的音轨，不占正文时间。它们仍在前后切换的列表中。
      const unitStart = RD.info.findIndex(info => info?.label);
      const proseCount = unitStart < 0 ? readCount() : Math.min(unitStart, readCount());
      if (t.length !== proseCount || t.some((x, i) => !Array.isArray(x) || x.length !== RD.parts[i])) return false;
      RD.times = t;
    }
    RD.audio = j.audio; RD.loaded = url;
    RD.calibrated = wordTable(k) && j.items?.length === RD.parts[k];
    RD.turns = Array.isArray(j.turns) ? j.turns.map((t) => unit ? { ...t, k } : t) : [];
    RD.end = (Number(j.end) || 0) / 1000;
    return true;
  };
  /** 声音不对劲,记一笔流水(孩子端什么也不显示):early = 离读完还远就报读完了,stall = 在读、进度不动(底色跟着进度走,也就停住了) */
  const readOdd = (what) => {
    const a = audioEl;
    kidLog.read(what, { tutor: S.tutor ? S.tutor.name : '', thread: S.thread || '', base: RD.at, block: RD.nos[RD.k], line: RD.s, pos: a.currentTime, seen: RD.seen, end: RD.end, dur: a.duration, ready: a.readyState, paused: a.paused, rate: RD.rate });
  };
  const readTurn = (k, s, ms) => {
    const edges = RD.turns.filter((t) => t.k === k && t.s === s);
    return edges.filter((t) => t.at <= ms).at(-1) || edges[0] || null;
  };
  // 没有配音时，字幕也能走完全题。暂停与倍速都用同一支钟。
  const guideSeconds = () => RD.clock ? RD.clock.sec + (RD.mode === 'playing' ? (performance.now() - RD.clock.at) / 1000 * RD.rate : 0) : audioEl.currentTime;
  const captionTimes = captions => {
    let end = 0;
    const times = captions.map(text => {
      const start = end; end += Math.max(850, 400 + [...text].length * 220); return start;
    });
    return { times, end };
  };
  const silentGuide = (from) => {
    const m = guideMethod();
    if (!m) return;
    const offset = RD.guide.clip ? RD.guide.from : 0;
    const { times, end } = captionTimes(m.captions.slice(offset, offset + (RD.guide.count ?? m.captions.length)));
    RD.times = []; RD.times[RD.k] = new Array(offset).concat(times);
    RD.end = end / 1000; RD.loaded = ''; RD.audio = null;
    const sec = from > 0 ? from : RD.times[RD.k][RD.s] / 1000;
    RD.clock = { sec, at: performance.now() }; readMode('playing'); readWatch(sec);
  };
  /** 放到第几秒 → 在读哪一块哪一句(只往后走:从一块起读时先放的那一点不算回到上一句) */
  const readTick = () => {
    if (LV.model.status !== 'reading' || !RD.times || RD.k < 0) return;
    const pos = guideSeconds();
    if (RD.clock && pos >= RD.end) { readDone(); return; }
    if (pos !== RD.seen) { RD.seen = pos; RD.moved = Date.now(); RD.stalled = false; }
    else if (!RD.stalled && Date.now() - RD.moved >= READ_STALL_MS) { RD.stalled = true; readOdd('stall'); }
    // 只读一截:底色不往后走,读到下一截第一个字前停(停下以后那一截淡淡留着)
    if (RD.one) {
      const turn = readTurn(RD.k, RD.s, pos * 1000);
      if (RD.turn !== turn) { RD.turn = turn; lsShow(); }
      if (RD.stopAt !== null && pos * 1000 >= RD.stopAt - READ_ONE_EARLY_MS) { RD.one = false; RD.stopAt = null; liveDispatch({ type: 'readStop' }); }
      return;
    }
    const crosses = RD.turns.some((t) => t.k === RD.k && t.s === RD.s);
    // 校准过的字词起点已在发音前留了一小段空白，不再套用课文的提前量。
    const t = pos * 1000 + (crosses || RD.guide || RD.calibrated ? 0 : READ_LEAD_MS * RD.rate);
    let k = RD.k, s = RD.s;
    RD.times.forEach((x, kk) => x.forEach((ms, ss) => { if (ms <= t && (kk > k || (kk === k && ss > s))) { k = kk; s = ss; } }));
    const turn = readTurn(k, s, pos * 1000);
    const motion = RD.guide && guideMethod()?.moving?.includes(s);
    const share = motion && guideMethod()?.sharing?.includes(s);
    const frames = share ? 72 : 24;
    const span = Math.min(share ? 6500 : 1450, Math.max(1, ((RD.times[k][s + 1] ?? RD.end * 1000) - RD.times[k][s]) * .85));
    const fraction = motion ? Math.round(frames * Math.max(0, Math.min(1, (t - RD.times[k][s]) / span))) / frames : 1;
    if (k !== RD.k || s !== RD.s || RD.turn !== turn || (RD.guide && RD.guide.fraction !== fraction)) {
      RD.k = k; RD.s = s; RD.turn = turn;
      if (RD.guide) { RD.guide.fraction = fraction; cvCap(); }
      lsShow();
    }
  };
  const readQuiet = () => { clearInterval(RD.tick); RD.tick = 0; };
  /** 从第 sec 秒起看着放到哪了 */
  const readWatch = (sec) => { readQuiet(); RD.seen = sec; RD.moved = Date.now(); RD.stalled = false; RD.tick = setInterval(readTick, RD.one || RD.calibrated ? READ_ONE_TICK_MS : RD.guide ? READ_GUIDE_TICK_MS : READ_TICK_MS); };
  /** 课文读到篇末，字词表读到表末，其他单元读到本块末尾。单点一项仍只念这一项。 */
  const readDone = () => {
    readQuiet();
    if (LV.model.status !== 'reading' || RD.k < 0) return;
    // 随书讲解若提前报 ended（差两秒以上，短片段按时长的五分之一），从当前步骤接着走字幕。
    if (RD.guide && !RD.clock && RD.end - Math.max(RD.seen, audioEl.currentTime) > Math.min(READ_EARLY_S, RD.end / 5)) {
      readOdd('early'); readFail(); return;
    }
    if (!RD.guide && RD.end - RD.seen > READ_EARLY_S) readOdd('early');
    RD.clock = null;
    const kind = readKind(RD.k), single = RD.one;
    readReport(true);
    // 自然换组不退出 reading，也不打开气泡。下一组重新计时、记录像，沿用当前倍速。
    if (hasNextGroup() && readReady() && !S.pending && !S.gated && !document.hidden) {
      RD.k++; RD.s = 0; RD.turn = null;
      readPlay();
      return;
    }
    RD.one = false; RD.resume = false; RD.stopAt = null;
    RD.turn = null;
    if (!kind) { RD.k = -1; RD.s = 0; }
    else if (!single) { RD.s = RD.guide ? (RD.guide.clip ? RD.guide.from + RD.guide.count : guideMethod().captions.length) - 1 : 0; RD.done = true; if (RD.guide) RD.guide.fraction = 1; }
    if (RD.byButton && !single && readerPage() && !press && !S.pending) {
      RD.finish = kind ? RD.k : 0;
      RD.menu = {};
    }
    RD.byButton = false;
    readMode(kind ? 'paused' : '');
    liveDispatch({ type: 'readEnded' });
    // 从教具看示范时保留整幅图，别让重听气泡挡住刚分好的盘子。仍可点老师签看选项。
    if (RD.guide && choiceAvailable() && !activeTool()?.open && lessonPage(LS.l).layout === 'math') choiceShow(guideChoice());
  };
  /** 读不下去了(没配声音、合成失败、放不出来):停下,底色收起,不出错 */
  const readFail = () => {
    if (LV.model.status !== 'reading') return;
    readQuiet();
    if (RD.guide) {
      RD.req++;
      audioEl.onended = audioEl.onerror = audioEl.onplaying = null;
      audioEl.pause(); playReaderStop();
      silentGuide(0);
      return;
    }
    readReport(false);
    RD.one = false; RD.resume = false; RD.stopAt = null; RD.done = false;
    clearGuide(); RD.k = -1; RD.s = 0; readMode('');
    liveDispatch({ type: 'readEnded' });
  };
  /** 从第 RD.k 块第 RD.s 截起放(只读一截的记下停在哪;at = ❚❚ 停在的那一秒,从它接着)。每回都重装(Audio 上已经是这一课的声音也重装,声音在浏览器缓存里),不在原来那个播放上跳:
   *  2026-11-26 iPad(Safari 27.2)整篇读完后点段首、跳回去放,几秒就报读完、之后几回底色停在第一截(推断是播放进度乱了,电脑上没复现);
   *  2026-11-27 Mac 的 WKWebView 实测:放着的时候直接跳不再发 playing,钮会一直转圈 */
  const readFrom = (at) => {
    const a = audioEl, src = readAudioUrl(), unit = Boolean(readKind(RD.k)), single = separateItem(), req = RD.req;
    const begin = RD.times[RD.k][RD.s] ?? RD.times[RD.k][0], lead = !unit || (proseUnit(RD.k) && !RD.guide) ? READ_LEAD_MS * RD.rate : 0;
    // 字词表的一项、英语 PDF 的一句都从片段开头放到自然结束。
    const sec = at > 0 ? at : unit && (single || !RD.s || (RD.guide?.clip && RD.s === RD.guide.from)) ? 0 : Math.max(0, (begin - lead) / 1000);
    RD.turn = readTurn(RD.k, RD.s, sec * 1000);
    const next = RD.times[RD.k][RD.s + 1] ?? (RD.times[RD.k + 1] ? RD.times[RD.k + 1][0] : null);
    RD.stopAt = RD.one && !single ? next : null;
    readRate(RD.rate);
    // 点读用本地片段，从头连读用本地整组。若设备打不开，只重试一次对应的原地址。
    const group = wordTable(RD.k) && tableUrl(RD.k);
    const local = group && sec === 0 && tableReading.source(group, RD.audio);
    const failed = () => {
      // 同一个文件可能同时触发 error 和 play() 拒绝。改用原地址后忽略前一次失败，保留等待计时。
      if (req !== RD.req || (local && a.src !== local)) return;
      if (local && RD.mode === 'loading') {
        tableReading.drop(group);
        readFrom(at);
      } else readFail();
    };
    a.onended = () => { if (req === RD.req) readDone(); };
    a.onerror = failed;
    a.onplaying = () => { if (req === RD.req) readMode('playing'); };
    a.src = local || src + '#t=' + sec.toFixed(2);
    readRate(RD.rate);
    const pr = a.play(); if (pr && pr.catch) pr.catch(e => { if (e?.name !== 'AbortError') failed(); });
    readWatch(sec);
  };
  /** playRead:念一块、念一个字的去念;❚❚ 停在一截中间的从那一秒接着读(Audio 上还是这一课的声音就直接接着放),不然从 RD.k 块 RD.s 截起读 */
  const readPlay = () => {
    if (zrOn()) { hearPlay(); return; }
    if (RD.k < 0) { setTimeout(() => liveDispatch({ type: 'readEnded' }), 0); return; }
    const a = audioEl, resume = RD.resume && RD.mode === 'paused' && RD.pausedAt > 0;
    RD.resume = false;
    if (RD.guide && (S.gated || !S.tutor.hasVoice || (resume && RD.clock))) { silentGuide(resume ? RD.pausedAt : 0); return; }
    RD.clock = null;
    if (resume && RD.times && RD.loaded === readUrl(false) &&
      (a.src === tableReading.source(RD.loaded, RD.audio) || a.src.split('#')[0] === readAudioUrl()) &&
      Math.abs(a.currentTime - RD.pausedAt) < 0.5 && !a.ended) {
      const req = ++RD.req;
      readMode('playing');
      readRate(RD.rate);
      a.onended = () => { if (req === RD.req) readDone(); }; a.onerror = () => { if (req === RD.req) readFail(); }; a.onplaying = null;
      const pr = a.play(); if (pr && pr.catch) pr.catch(e => { if (req === RD.req && e?.name !== 'AbortError') readFail(); });
      readWatch(a.currentTime);
      return;
    }
    const req = ++RD.req, at = RD.at, from = resume ? RD.pausedAt : 0;
    readMode('loading');
    readLoad().then((ok) => {
      if (req !== RD.req || RD.at !== at || LV.model.status !== 'reading') return;
      if (!ok) { if (RD.guide) silentGuide(from); else readFail(); return; }
      readFrom(from);
    });
  };
  /** stopRead:停在这一秒,那一截留着淡底色;还在等合成的作废。点读一块、念一个字的直接停(再点从头念) */
  const readStop = () => {
    if (zrOn()) { hearHalt(); return; }
    RD.req++;
    readQuiet();
    const silentAt = RD.clock ? guideSeconds() : 0;
    try { audioEl.onended = audioEl.onerror = audioEl.onplaying = null; audioEl.pause(); RD.pausedAt = RD.mode === 'playing' ? (RD.clock ? silentAt : audioEl.currentTime) : 0; } catch { RD.pausedAt = 0; }
    if (RD.k < 0) return;
    if (RD.guide) RD.resume = RD.pausedAt > 0;
    readReport(false);
    readMode('paused');
  };
  /** 在响的点读先停下(换一处读、切段、点读一块、念一个字):记一笔读到哪,声音停,晚到的作废;停着的不动 */
  const readHalt = () => {
    if (zrOn()) hearHalt();
    else if (LV.model.status === 'reading' && RD.k >= 0) {
      readReport(false); RD.req++; readQuiet(); playReaderStop();
      try { audioEl.onended = audioEl.onerror = audioEl.onplaying = null; audioEl.pause(); } catch {}
    }
    RD.turn = null;
  };
  /** 开读(liveStep 的 read):老师在说、在想就停下这一轮(脑在写的那一轮写完也不念,同轻点签);顶栏展开 */
  const readGo = () => {
    const pending = S.pending;
    RD.closedGuide = null; LS.answer = null;
    if (!ZR.say) choiceClear();
    if (!zrOn()) RD.shown = true;
    const fx = liveDispatch({ type: 'read', pending });
    if (pending && fx.some((f) => f.kind === 'hush')) { if (LV.turnJob) LV.hushed.add(LV.turnJob); S.pending = false; renderSubtitle(); }
    lsShow();
  };
  /** 舞台报的:这一课切好了(每块几截、各是第几段、是不是单元)。换了页、切法变了就从头记(倍速、顶栏展开留着);对不上 = false */
  const readPartsSet = (m) => {
    if ((!readOk() && !guideOk()) || (m.page && m.page !== LS.l.at) || !Array.isArray(m.parts) || !Array.isArray(m.nos) || m.parts.length !== m.nos.length) return false;
    const info = Array.isArray(m.info) ? m.info : [];
    const material = LS.material?.page === LS.l.at ? LS.material : null;
    const revision = material?.revision ?? null, generation = material?.generation;
    if (RD.revision === revision && RD.generation === generation && RD.at === LS.l.at && RD.parts.join() === m.parts.join() && RD.nos.join() === m.nos.join() && JSON.stringify(RD.info) === JSON.stringify(info)) return true;
    // 拍的英语书:以前那天的照片认完晚到,块多出来、往后挪;照哪张照片第几块认回正在读的那块,接着读
    const same = (x, y) => Boolean(x && y && x.src === y.src && x.u === y.u);
    const was = RD.at === LS.l.at && RD.k >= 0 ? RD.info[RD.k]?.photo : null;
    const now = was ? info.findIndex((x) => same(x?.photo, was)) : -1;
    if (now >= 0 && m.parts[now] === RD.parts[RD.k]) {
      const from = RD.from >= 0 ? RD.info[RD.from]?.photo : null, t = RD.times && RD.times[RD.k];
      if (from) RD.from = info.findIndex((x) => same(x?.photo, from));
      RD.info = info; RD.parts = m.parts.slice(); RD.nos = m.nos.slice();
      if (RD.times) { RD.times = []; if (t) RD.times[now] = t; }
      RD.k = now;
      return true;
    }
    if (RD.guide || ((englishBook() || wordTable(RD.k)) && RD.at && LV.model.status === 'reading')) {
      readHalt(); clearGuide(); if (LV.model.status === 'reading') liveDispatch({ type: 'readEnded' });
    }
    tableReading.clear();
    clearEnglish();
    RD.closedGuide = null;
    readerReset(); RD.info = info; RD.loaded = ''; RD.turns = []; RD.turn = null;
    RD.at = LS.l.at; RD.revision = revision; RD.generation = generation; RD.parts = m.parts.slice(); RD.nos = m.nos.slice(); RD.k = -1; RD.s = 0; RD.mode = ''; RD.from = -1; RD.times = null; RD.end = 0;
    RD.one = false; RD.stopAt = null; RD.resume = false; RD.done = false;
    return RD.parts.length > 0;
  };
  /** 舞台报的:轻点了第 k 块第 s 截。字词表、英语 PDF 只念这一项。数学读整题。课文、园地、科学在读时跳过去接着读，停着只读这一截。 */
  const readTap = (m) => {
    if (typeof m.k !== 'number' || typeof m.s !== 'number' || !readPartsSet(m)) return;
    const guide = RD.info[m.k]?.guide;
    const method = Number.isInteger(m.guideStep) && guideOk() && guide
      ? guide.methods.find(t => t.id === (m.guideMethod ?? guide.methods[0].id)) : null;
    if (m.guideStep !== undefined ? !method || m.guideStep < 0 || m.guideStep >= method.captions.length : !readOk()) return;
    if (!(m.k >= 0 && m.k < RD.parts.length && (method ? m.s === 0 : m.s >= 0 && m.s < RD.parts[m.k]))) return;
    const hint = m.peek ? 'peek' : m.hint ? 'hint' : '';
    if (hint && !method?.clips?.[m.guideStep]?.[hint]) return;
    unlock();
    const going = LV.model.status === 'reading' && !zrOn() && !RD.one;
    readerReset();
    readHalt();
    clearGuide();
    if (method) {
      const clips = method.clips?.[m.guideStep], clip = hint || (clips?.part ? 'part' : '');
      RD.guide = { id: guide.id, method: method.id, from: m.guideStep, defaultFrom: m.origin ?? m.guideStep, fraction: 0,
        ...(clip ? { clip, count: clips[clip] } : {}) };
    }
    const kind = readKind(m.k), whole = kind === 'unit' && (!!method || !proseUnit(m.k));
    RD.k = m.k; RD.s = RD.guide?.from ?? (whole ? 0 : m.s); RD.from = -1; RD.resume = false; RD.done = false; RD.stopAt = null;
    RD.one = englishBook() || kind === 'list' || (!whole && !going);
    RD.clause = RD.one && proseUnit(m.k);
    // 进页就点字时收起开场提示，避免它在每个字的间隙重新出现。
    if (wordTable(m.k) && CV.ghostT) cvGhost(true);
    readGo();
  };
  /** 首次点朗读取窗内一块（块框对 LS.l.view）。一直听用顶栏时，正文仍从题名起。
   *  盖住窗上面三分之一的那块,没有就是上沿在窗里的头一块,都没有从第一块 */
  const readSpot = () => {
    const v = (readerPage() && LS.readWindow) || LS.l?.view;
    if (!Array.isArray(v) || (!readerPage() && !readKind(0))) return 0;
    const boxes = RD.info.slice(0, readCount()).map((i) => (i && Array.isArray(i.box) ? i.box : null)), vh = v[3] - v[1];
    const cover = boxes.findIndex((b) => b && b[1] < v[1] && b[3] > v[1] + vh / 3);
    if (cover >= 0) return cover;
    const top = boxes.findIndex((b) => b && b[1] >= v[1] && b[1] < v[3]);
    return top >= 0 ? top : 0;
  };
  /** ▶ / ❚❚(朗读气泡与顶栏共用):在读 = 停在这一秒;一个单元读完了 = 再听这一块;停着 = 从淡着的那一截读下去(❚❚ 停在一截中间的从那一秒接着);没读过 = 从窗里那一块读(readSpot) */
  const readToggle = () => {
    if (REEL || !readReady()) return;
    unlock();
    if (englishFromStart()) { readBlock(RD.k); return; }
    // 只读一截时按 ▶:不停,接着往下读(字词表只念一项的那份声音只有这一项,换成整组的从这一项起读)
    if (LV.model.status === 'reading' && !zrOn() && RD.one) {
      if (readKind(RD.k) === 'list') { readHalt(); RD.one = false; RD.resume = false; RD.stopAt = null; RD.from = -1; readGo(); }
      else { RD.one = RD.clause = false; RD.stopAt = null; if (RD.mode === 'playing') readWatch(audioEl.currentTime); lsShow(); }
      return;
    }
    if (LV.model.status === 'reading' && !zrOn()) { RD.one = false; RD.stopAt = null; liveDispatch({ type: 'readStop' }); RD.resume = true; lsShow(); return; }
    readHalt();
    if (RD.k < 0) {
      const active = LS.l?.practice ? RD.info.findIndex(pt => pt.guide?.id === LS.l.practice.zone) : -1;
      RD.k = active >= 0 ? active : readSpot(); RD.s = 0; RD.resume = false;
    }
    if (RD.done) { RD.s = RD.guide?.from ?? 0; RD.resume = false; if (RD.guide) { RD.guide.fraction = 0; startedGuide = null; } }
    RD.one = false; RD.done = false; RD.from = -1;
    readGo();
  };
  /** 从一块的开头读。课文的题名、前后段和顶栏的下一块共用同一条播放路径。 */
  const readBlock = (k) => {
    if (REEL || !readReady() || k < 0) return;
    const guide = RD.guide && lessonPage(LS.l)?.layout === 'math' && RD.info[k]?.guide;
    if (k >= readCount() || (!readOk() && !guide)) return;
    unlock();
    readHalt();
    clearGuide();
    if (LS.l?.practice) {
      const question = guide && RD.info[k].box ? { page: guide.page, zone: guide.id, box: guide.practiceBoxes?.[0] ?? RD.info[k].box, start: 0 } : undefined;
      lsKid({ t: 'practice', question }, { k: 'practice', question });
    }
    if (guide) {
      const first = guide.methods[0], count = first.clips?.[0]?.part;
      RD.guide = { id: guide.id, method: first.id, from: 0, defaultFrom: 0, fraction: 0, ...(count ? { clip: 'part', count } : {}) };
    }
    RD.k = k; RD.s = 0; RD.one = false; RD.done = false; RD.resume = false; RD.stopAt = null; RD.from = -1;
    readGo();
  };
  /** 翻走了、关了老师页:这一页的点读作废(在读的停下),顶栏收回 */
  const readForget = () => {
    tableReading.clear();
    clearEnglish();
    choiceClear(); readerReset(); clearGuide(); playReaderStop(); RD.audio = null; RD.info = []; RD.loaded = ''; RD.turns = []; RD.turn = null;
    const was = LV.model.status === 'reading';
    ZR.req++; ZR.id = ''; ZR.label = ''; ZR.say = null; ZR.at = ''; ZR.mode = '';
    readQuiet(); RD.req++; RD.at = ''; RD.revision = null; RD.generation = undefined; RD.parts = []; RD.nos = []; RD.k = -1; RD.s = 0; RD.mode = ''; RD.from = -1; RD.times = null;
    RD.one = false; RD.stopAt = null; RD.resume = false; RD.pausedAt = 0; RD.done = false; RD.shown = false;
    rateClose();
    if (was) setTimeout(() => { if (LV.model.status === 'reading' && RD.k < 0 && !zrOn()) liveDispatch({ type: 'readStop' }); }, 0);
  };
  // ---- 点读一块(分块里写了念法 say 的块,docs/dev/课本.md):舞台报 hear(块的 id、叫法),
  //      孩子端用共享的 Audio 放 /api/kid/textbook/say、练习册的 /api/kid/workbook/say(服务端照分块现取念法、用这位老师点读的声音合成,有缓存);念的时候舞台给那一块铺色(readView 的 zone),
  //      再点同一块停,点别的块换过去;谁让谁同课文点读(liveStep 的 reading)。点了就记一笔(下一轮老师在「孩子做的」里看到),不叫老师。
  //      长按一个字(舞台报 pick)也走这里:田字格弹出来,念这个字(/api/kid/say,带读音的照读音念) ----
  /** 这一页能不能点读一块:实时老师页、这位老师有点读的声音、课本的一课(不是目录;数学、科学也行)或练习册 */
  const hearOk = () => { const p = LS.on && LS.l ? lessonPage(LS.l) : null; return Boolean(LV.on && !REEL && S.tutor && S.tutor.hasVoice && p && ((p.kind === 'book' && p.title !== '目录') || p.kind === 'workbook')); };
  /** 念一个字:老师有点读的声音的实时老师页都行(照片、白纸上也能长按) */
  const sayOk = () => Boolean(LV.on && !REEL && S.tutor && S.tutor.hasVoice && LS.on && LS.l);
  const hearUrl = () => {
    const t = encodeURIComponent(S.tutor.name);
    if (ZR.say) return new URL('/api/kid/say?tutor=' + t + '&t=' + encodeURIComponent(ZR.say.t) + (ZR.say.py ? '&py=' + encodeURIComponent(ZR.say.py) : ''), location.href).href;
    const p = lessonPage(LS.l), z = encodeURIComponent(ZR.id);
    const u = p.kind === 'workbook' ? '/api/kid/workbook/say?tutor=' + t + '&w=' + encodeURIComponent(p.src) + '&z=' + z
      : '/api/kid/textbook/say?tutor=' + t + '&' + bookQuery(p) + '&z=' + z;
    return new URL(u, location.href).href;
  };
  const hearMode = (m) => { if (ZR.mode === m) return; ZR.mode = m; readerWait(m === 'loading' ? ZR : null); lsShow(); };
  const hearEnd = () => { readerWait(null); playReaderStop(); ZR.id = ''; ZR.label = ''; ZR.say = null; ZR.mode = ''; lsShow(); };
  // 换图或从图切到句子时，新声音可能还在合成。先停掉上一词，迟来的事件也不接。
  const hearHalt = () => {
    ZR.req++;
    try { audioEl.onended = audioEl.onerror = audioEl.onplaying = null; audioEl.pause(); } catch {}
    hearEnd();
  };
  /** 放这一块、这个字(playRead 转过来的) */
  const hearPlay = async () => {
    const req = ++ZR.req, a = audioEl;
    const end = () => { if (req !== ZR.req) return; hearEnd(); liveDispatch({ type: 'readEnded' }); };
    playReaderStop(); hearMode('loading');
    const meta = ZR.id && englishBook() ? await englishReading.load(englishUrl({ z: ZR.id }))
      : await api('GET', hearUrl() + '&meta=1').catch(() => null);
    if (req !== ZR.req) return;
    if (!meta?.audio) { end(); return; }
    a.onended = end; a.onerror = end;
    a.onplaying = () => { if (req === ZR.req) { playReaderStart(meta.audio, 1); hearMode('playing'); } };
    readRate(1);
    a.src = readingAudio(meta.audio);
    const pr = a.play(); if (pr && pr.catch) pr.catch((e) => { if (!(e && e.name === 'AbortError')) end(); });
  };
  /** 舞台报的:单击了一块。在念的那一块 = 停;别的块 = 念它(在读课文的先停在那儿) */
  const hearTap = (m) => {
    if (!hearOk() || typeof m.id !== 'string' || !m.id || m.id.length > 80 || typeof m.label !== 'string') return;
    unlock();
    readerReset();
    const reading = LV.model.status === 'reading';
    if (reading && ZR.id === m.id) { liveDispatch({ type: 'readStop' }); return; }
    if (reading && !zrOn()) { readHalt(); RD.k = -1; RD.s = 0; RD.mode = ''; RD.one = false; RD.done = false; }
    else if (zrOn()) hearHalt();
    clearGuide(); ZR.id = m.id; ZR.label = m.label; ZR.say = null; ZR.at = LS.l.at; ZR.mode = '';
    if (S.thread && m.label.trim()) lvSend({ t: 'board', body: { k: 'hear', thread: S.thread, base: LS.l.at, text: m.label.trim().slice(0, 60) } });
    readGo();
  };
  /** 长按了一个字(舞台报 pick):在读的先停在这一秒(▶ 从这里接着读),再念这个字。py = 课本上印的、借来的读音(没有就照合成的) */
  const pickSay = (text, py) => {
    const t = String(text || '').trim();
    if (!sayOk() || !(/^[\u3400-\u9fff]$/.test(t) || /^[A-Za-z][A-Za-z'’-]{0,29}$/.test(t))) return;
    // 老师在说、在想、孩子按着:只弹卡不念(长按看个字不该把老师掐掉)
    const st = LV.model.status;
    if (st === 'mouth' || st === 'lecture' || st === 'holding' || S.pending) return;
    unlock();
    if (LV.model.status === 'reading' && !zrOn()) {
      const resume = !(englishBook() && RD.one);
      RD.one = false; RD.stopAt = null; liveDispatch({ type: 'readStop' }); RD.resume = resume;
    }
    else if (zrOn()) hearHalt();
    ZR.id = ''; ZR.label = ''; ZR.say = { t, py: typeof py === 'string' ? py : '' }; ZR.at = LS.l.at; ZR.mode = '';
    readGo();
  };
  /** 顶栏右边(「目录」左边):能读的一课平时是「▶ 朗读」;读过一次展开成 ▶/❚❚ · ⏭ · 倍速,翻课、回首页才收回。
   *  录像里照记的画;旧录像记的是 reading(当展开) */
  const rdUi = (d) => {
    if (!S.stage) return;
    const guided = d.read?.guide;
    const cut = LS.l?.practice && lessonPage(LS.l).kid.cuts?.[cutStateKey(lessonPage(LS.l).kid, LS.l.practice)];
    $('#stage').classList.toggle('book-guide', Boolean(guided));
    $('#stage').classList.toggle('book-practice', Boolean(LS.l?.practice));
    const series = LS.l?.practice && LS.material?.page === LS.l.at && LS.material?.series?.includes(practiceKey(LS.l.practice));
    $('#stage').classList.toggle('book-grid', Boolean(series));
    $('#stage').classList.toggle('book-cut', Boolean(!guided && cut?.open && cut.revision === d.material));
    $('#stage').classList.toggle('book-suggestion', Boolean(d.read?.suggestion));
    $('#st-guide-tools').hidden = !guided || REEL;
    $('#st-guide-other').hidden = !guided || guideHint(guided) || guideChoices().length < 2;
    $('#st-guide-full').hidden = !guideHint(guided) || Boolean(series && guided?.clip === 'peek');
    $('#st-guide-close').textContent = LS.l?.practice ? '我来试试' : '收起';
    choiceUi(d.choice);
    readerUi(d);
    const can = Boolean(d.readable) && d.read?.reader === undefined, shown = can && Boolean(d.shown ?? d.reading);
    $('#stage').classList.toggle('rdon', shown);
    $('#st-read').hidden = !can || shown;
    $('#st-play').hidden = !shown;
    // 只读一截、只念一项:钮不跟着变(不转圈、不变 ❚❚),这时按 ▶ 从它接着往下读
    const r0 = d.read && !d.read.zone && d.read.k >= 0 && !d.one ? d.read : null;
    const st = r0 && r0.mode === 'loading' ? 'wait' : r0 && r0.mode === 'playing' ? 'on' : 'off';
    const pp = $('#st-pp'), again = st === 'off' && d.again ? d.again : '';
    const ppKey = st + '|' + again;
    if (pp.dataset.s !== ppKey) { pp.dataset.s = ppKey; pp.classList.toggle('on', st === 'on'); pp.innerHTML = st === 'wait' ? ICON.ppSpin : st === 'on' ? ICON.ppPause : ICON.ppPlay; pp.setAttribute('aria-label', st === 'off' ? again || '读下去' : '停下'); }
    const nx = $('#st-nx');
    nx.disabled = !d.next1; nx.setAttribute('aria-label', d.next1 || '下一段');
    const r = $('#st-rate'), tx = (d.rate || 1) + '×';
    if (r.textContent !== tx) r.textContent = tx;
    r.classList.toggle('odd', (d.rate || 1) !== 1);
    r.setAttribute('aria-label', '读得快慢,现在 ' + tx);
    if (!shown) rateClose();
  };
  /** 顶栏要的几样:⏭ 的读屏名(没有下一块是空的)、读完一块后 ▶ 的读屏名 */
  const readBar = () => {
    if (!readReady()) return { next1: '', again: '' };
    const k = Math.max(-1, RD.k) + 1;
    return { next1: k < readCount() && (readOk() || (RD.guide && lessonPage(LS.l)?.layout === 'math' && RD.info[k]?.guide)) ? readNext(k) : '', again: RD.done && RD.k >= 0 ? readAgain(RD.k) : '' };
  };
  const rateClose = () => { $('#cv-rates').hidden = true; $('#cv-rates-x').hidden = true; $('#st-rate').setAttribute('aria-expanded', 'false'); };
  /** 小卡片从倍速钮下面落下来,和它居中对齐(贴不下就靠边) */
  const rateOpen = () => {
    const box = $('#cv-rates');
    box.innerHTML = READ_RATES.map((r) => '<button type="button" role="menuitemradio" data-r="' + r + '" aria-checked="' + (r === RD.rate) + '"' + (r === RD.rate ? ' class="on"' : '') + '>' + r + '×</button>').join('');
    box.hidden = false; $('#cv-rates-x').hidden = false; $('#st-rate').setAttribute('aria-expanded', 'true');
    const b = $('#st-rate').getBoundingClientRect(), st = $('#stage').getBoundingClientRect(), w = box.offsetWidth || 168;
    box.style.left = Math.max(8, Math.min(st.width - w - 8, b.left - st.left + b.width / 2 - w / 2)) + 'px';
    box.style.top = (b.bottom - st.top + 8) + 'px';
  };
  $('#st-read').innerHTML = ICON.ppPlay + '<b>朗读</b>';
  $('#st-read').addEventListener('click', readToggle);
  $('#st-pp').addEventListener('click', readToggle);
  $('#st-guide-full').addEventListener('click', () => {
    const g = RD.guide;
    if (guideHint(g)) playChoice(RD.k, guideChoices().find(o => o.method === g.method));
  });
  $('#st-guide-other').addEventListener('click', () => {
    const g = RD.guide, methods = guideChoices();
    if (!g || methods.length < 2) return;
    const index = methods.findIndex(o => o.method === g.method);
    if (index >= 0) playChoice(RD.k, methods[(index + 1) % methods.length]);
  });
  $('#st-guide-close').addEventListener('click', () => {
    if (!RD.guide || REEL) return;
    if (LV.model.status === 'reading') liveDispatch({ type: 'readStop' });
    const last = guidePosition();
    choiceClear(); clearGuide(); RD.closedGuide = last && { ...last, closed: true };
    RD.k = -1; RD.s = 0; RD.mode = ''; RD.resume = RD.done = false; lsShow();
  });
  $('#st-nx').innerHTML = ICON.ppNext;
  $('#st-nx').addEventListener('click', () => readBlock(Math.max(-1, RD.k) + 1));
  $('#st-rate').addEventListener('click', () => { if ($('#cv-rates').hidden) rateOpen(); else rateClose(); });
  $('#cv-rates-x').addEventListener('click', rateClose);
  // 选一档:换好、收起;在读的立刻变快慢,接着读不重来(暂停着的,接着读时用上)
  const chooseRate = (r) => {
    if (REEL || !READ_RATES.includes(r)) return;
    if (RD.clock) RD.clock = { sec: guideSeconds(), at: performance.now() };
    RD.rate = r;
    if (LV.model.status === 'reading' && !zrOn()) {
      readRate(r);
      if (RD.mode === 'playing') playReaderStart(RD.audio, r);
    }
    rateClose(); lsShow();
  };
  $('#cv-rates').addEventListener('click', (e) => {
    const t = e.target.closest('button[data-r]');
    if (t) chooseRate(Number(t.dataset.r));
  });
${READER_JS}
${EXAMPLE_JS}
${CHOICES_JS}
  /** 发给舞台的点读:null = 这一页不点读;k = -1 没在读,s = 第几截(舞台铺那一截;一截是一个停顿),whole = 这一块整块读完了(整块淡淡铺着);
   *  zone = 在念分块里的哪一块(舞台铺它);clauses = 轻点一截能读(舞台算截、认点中哪一截) */
  const readView = () => {
    if (!$('#hw-offer').hidden) return { k:-1, mode:'', dismiss:true };
    const cl = readOk() ? { clauses: true, ...(readerPage() ? { reader: readerView() } : {}) } : guideOk() ? { guidesOnly: true } : {};
    if ((choices.open && choiceCurrent()) || $('#st-pick').classList.contains('book-bubble')) cl.dismiss = true;
    const a = LS.answer, q = LS.l?.practice;
    if (a?.suggestion && q && !RD.guide && a.base === LS.l.at && a.revision === LS.material?.revision
        && a.generation === LS.material?.generation && a.key === practiceKey(q)) cl.suggestion = a.suggestion;
    if (hearOk() && ZR.id && ZR.at === LS.l.at) return { k: -1, mode: ZR.mode || 'loading', zone: ZR.id, ...cl };
    if (readOk() || guideOk()) return { ...(RD.at === LS.l.at && RD.k >= 0 && RD.mode ? { k: RD.k, s: RD.finish !== null && RD.done ? RD.parts[RD.k] - 1 : RD.s, mode: RD.mode, ...(RD.guide ? { guide: { ...RD.guide } } : {}), ...(RD.done && RD.finish === null ? { whole: true } : {}), ...(RD.turn ? { pdfPage: RD.turn.n } : {}) } : { k: -1, mode: '' }), ...cl };
    return hearOk() ? { k: -1, mode: '' } : null;
  };
  const liveSay = (text) => { if (text) { LV.cap.cur = text; renderSubtitle(); } };
  /** 放得了老师那一段吗:这节课的页集里有小课堂 */
  const lcPlayable = () => Boolean(LS.on && LS.l && LS.l.pages.some((p) => p.kind === 'lecture'));
  /**
   * 放老师那一段(讲稿 [[看 0:19–0:30]] 落在小课堂上的那句念完了):那一句的动作落上(翻回小课堂、看那一段),舞台照 look 放,放完回 phase done → lectureDone 接着念。
   * 落不上(那一节还没拉到、不是这一页了)就算放完了
   */
  const liveLecture = () => {
    const pl = LV.playLine; LV.playLine = null;
    if (LS.on && pl && LS.job === pl.job) lsApply(pl.line + 1);
    const p = LS.on && LS.l ? lessonPage(LS.l) : null;
    if (!p || p.kind !== 'lecture' || !(LS.l.look && LS.l.look.at)) { lsShow(); liveDispatch({ type: 'lectureDone' }); return; }
    // 舞台照 look 放那一段(play = 这一次的 n),放完回 phase done
    LS.playN = LS.l.look.n; LS.key = ''; lsShow();
  };
  const liveRead = (job, line, text, play, echo) => {
    LV.playLine = play ? { job, line } : null;
    // 请他说的那句([[请 说 …]]):放完了轮到他(按钮呼吸)
    LV.endLine = echo ? { job, line, echo } : null;
    if (line === 1 && LS.l && lessonPage(LS.l)?.kid.rings?.some((r) => r.job === job && ringFresh(r))) {
      lsKid({ t: 'ringSecond', job }, { k: 'ringSecond', job });
    }
    lsRead(job, line);
    // 字幕换成这句(这句的动作由 lsTick 落到页上)
    liveSay(text);
  };
  /** 这一下最终没交给老师:不再等,还原「给老师看」。已经开始下一次操作就不碰它的等待状态和笔。 */
  const holdDropped = (m) => {
    if (m.holdId !== hold.id || LV.model.status === 'holding') return;
    hold.id++;
    S.pending = false; VB.photo = false;
    if (LV.inkWas !== null) { LS.inkAt = Math.min(LS.inkAt, LV.inkWas); LV.inkWas = null; lsShow(); }
    if (m.drop === 'unclear') voiceHint('unclear', '没听清,再按住说一次');
    else voiceHint('retry', VOICE_SAYS.retry[0]);
    renderSubtitle();
  };
  /** 脑开始写这一轮:话题定下来,拉今天(讲稿与动作从那里来) */
  const liveTurn = (m) => {
    exampleClear();
    if (m.job) { LV.jobs.add(m.job); LV.turnJob = m.job; }
    LV.inkWas = null;
    if (S.lecture?.sending) lectureSent();
    if (m.thread) {
      if (S.thread && S.thread !== m.thread && PLAY.spoke) playFlush(false);
      S.thread = m.thread; S.date = m.date || S.date || S.day?.date; PLAY.reelId = m.reelId ?? null;
      const image = CV.sent.get(m.paperAt);
      if (image) { playRec({ k: 'paper', when: 'sent', job: m.job, image, at: m.paperAt }); CV.sent.delete(m.paperAt); }
      PLAY.spoke = true; playFlush(false);
    }
    S.newThread = false; S.via = null;
    // 课本做底:老师开了新的一轮,上一节没落完的都落上;从这一轮起数新落的笔
    if (LS.on) {
      lsFinish();
      choiceClear();
      choices.turn = { job:m.job, key:choiceKey() };
      const ids = m.rings?.base === LS.l.at ? m.rings.ids : [];
      LS.l = lessonStep(LS.l, { t: 'ringsSent', job: m.job, ids });
      if (LS.answer && !LS.answer.job) LS.answer.job = m.job;
      else LS.answer = null;
      LS.inkAt = lsInk() - (lessonPage(LS.l)?.kid.rings?.some((r) => !r.job) ? 1 : 0); lsShow();
    }
    S.pending = true; if (!S.waitSince) S.waitSince = Date.now();
    renderSubtitle();
    clearTimeout(S.pollTimer); S.pollTimer = setTimeout(() => loadDay(), 300);
  };
  const liveMsg = (m) => {
    if (TV.wait) TV.wait(m);
    // 读的时候老师不出声:按 ▶ 时停下的那一轮还在路上的字、念到的句(和它的动作)不要(声音 liveStep 丢)
    if (LV.model.status === 'reading' && (m.t === 'tutor' || m.t === 'read')) return;
    switch (m.t) {
      case 'ready': { LV.ready = true; LV.retries = 0; phIdle(); voiceSync(); liveMicOn(); const q = LV.queued; LV.queued = null; if (q) liveSendNow(q[0], q[1]); break; }
      // 一直听:服务端说孩子开口 / 说完;开口时报一次这一轮的上下文(话题),收下时当松手的 body
      case 'vad': {
        if (m.on) {
          const body = liveBody(), square = squarePosition();
          if (square) body.practice = square;
          if (S.lecture?.watch && (BP.base === 'homework' || BP.base === 'workbook')) {
            const lecture = lectureData(S.lecture);
            if (lecture) body.lecture = lecture;
          }
          lvSend({ t: 'ctx', body });
        }
        liveDispatch({ type: 'vad', on: Boolean(m.on) }); break;
      }
      case 'duck': liveDispatch({ type: 'duck' }); break;
      case 'unduck': liveDispatch({ type: 'unduck' }); break;
      case 'down': liveDispatch({ type: 'drop' }); gateCheck(); break;
      case 'end': liveDispatch({ type: 'drop' }); break;
      case 'tutor':
        // 嘴接住的字一到就上字幕;照念的字幕跟 read 走(到点才亮)
        if (m.of !== 'catch') break;
        if (typeof m.done === 'string') { LV.cap.catching = false; if (m.done) LV.cap.cur = m.done; renderSubtitle(); break; }
        if (!m.delta) break;
        // 接住开始:上一句念的请他说那句不再算(放完的是接住,不轮到他)
        if (!LV.cap.catching) { LV.cap.catching = true; LV.endLine = null; LV.playLine = null; LV.cap.cur = ''; }
        LV.cap.cur += m.delta; renderSubtitle();
        break;
      case 'read': liveRead(String(m.job || ''), Number(m.line), String(m.text || ''), m.play === true, m.echo === true); break;
      // 空转写也可能和前一句并在一起交给老师。只有服务端明确说这一下没交才收掉等待。
      case 'kid': if (m.drop) holdDropped(m); else if (LV.model.open && m.text) { S.pending = true; if (!S.waitSince) S.waitSince = Date.now(); renderSubtitle(); } break;
      case 'turn': liveTurn(m); break;
      case 'flush': liveDispatch({ type: 'flush' }); break;
      case 'err': S.pending = false; renderSubtitle(); break;
      default: break;
    }
  };
  /** 一直听时推不推:liveStep 的(关麦、小课堂那一段、点读)再加页面的——这会儿能不能发(小课堂还没看完、只读)、到了每天的上限;
   *  变了才告诉服务端 gate(关的时候孩子说到一半的那句作废)。每块声音来时看一眼,能不能发变了不用另外通知 */
  const liveGateSync = () => {
    const on = liveGate(LV.model) && canSend();
    if (on !== LV.gateOn) { LV.gateOn = on; lvSend({ t: 'gate', on }); }
    return on;
  };
  /** 一直听要那路常开的麦克风接到采音节点上(按住说是按下时才接) */
  const liveMicOn = () => {
    if (!LV.on || !LV.model.open || !LV.audio) return;
    micOpen().then(() => (mic.stream && LV.audio ? LV.audio.use(mic.stream) : null)).catch(() => {});
  };
  /** 孩子这一句的上下文(话题、设备、首页按钮):按住说松手时带上,一直听开口时报一次 */
  const liveBody = () => {
    const body = { device: S.device };
    // 新话题只由按钮开(via,服务端定);别的接着这个话题
    if (!S.newThread && S.thread) body.thread = S.thread;
    if (S.via) body.via = S.via;
    return body;
  };
  /**
   * 一直听还是按住说:activity 头上写了 listen: open 的一直听(口语课这种一问一答多的);别的照 cotutor.json 的 live.listen,缺省按住说。
   * 孩子端没有开关:10-20 真跑,孩子想一下停住、「老师。」「那。」、旁边的话都成了一句
   */
  /** 老师页一律是课页老师签的样子，录像也照它 */
  const liveFace = (t) => {
    document.body.classList.add('live');
    $('#tutor').style.setProperty('--tc', colorOf(t));
    teacherButton.avatar(avatarEl(t));
  };
  const liveOpen = (intent, keepGuide = false) => {
    if (LV.ws) liveClose();
    if (!keepGuide) liveDispatch({ type: 'reset' });
    LV.gateOn = false;
    liveDispatch({ type: 'listen', open: Boolean(intent && intent.listen === 'open') || Boolean(S.tutor && S.tutor.listen === 'open') });
    LV.on = true; LV.ready = false; LV.cap = { cur: '', catching: false }; LV.jobs = new Set(); LV.hushed = new Set(); LV.turnJob = null;
    liveFace(S.tutor);
    if (!LV.audio) {
      LV.audio = makeAudio();
      LV.audio.muted = false;
      LV.audio.onStall = (s) => liveStallDiag(s);
      // 按着才推;一直听时推不推看 liveGate(关麦、小课堂时不推)
      // 松了手、还在等板(给老师看在导出上传):状态还是按着,声音不再推
      // 试用推着配音时麦克风那路不推(按住说、一直听都是)
      LV.audio.onChunk = (ab) => { if (TV.feeding) return; if (((LV.model.status === 'holding' && !LV.letGo) || liveGateSync()) && LV.ws && LV.ws.readyState === 1) LV.ws.send(ab); };
      LV.audio.onLevel = (v) => {
        if (LV.model.status === 'holding') {
          const lv = Math.min(1, v * 4);
          holdLvRec(lv);
          teacherButton.level(lv);
          // 2026-12-06 iPad:峰值 RMS 只有 0.01 的长句也能完整转写。和 micProbe 一样只查纯零。
          if (v > 0 && !hold.signal) {
            hold.signal = true; clearTimeout(VB.silentT);
            if (teacherButton.el.dataset.voice === 'hold-silent') voiceSync();
          }
          if (LV.diag && v > LV.diag.peak) LV.diag.peak = v;
          return;
        }
        if (LV.gateOn) { const lv = Math.min(1, v * 6); $('#lv-mic').style.setProperty('--lv', String(lv)); teacherButton.level(lv); }
      };
    }
    LV.audio.wake().catch(() => {});
    // 麦克风之前开在别的 AudioContext 里:放掉,下面 micWarm 重开在实时这个里
    if (mic.ac && mic.ac !== LV.audio.ctx) micDrop();
    LV.retries = 0;
    liveConnect();
  };
  /** 连嘴:开 WebSocket(进老师页、断了以后重连都走这里);连上(ready)之前按住说话不接,打字排着 */
  const liveConnect = () => {
    const ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/api/live/' + encodeURIComponent(S.tutor.name) + '/ws' + (LV.model.open ? '?listen=open' : ''));
    ws.binaryType = 'arraybuffer';
    LV.ws = ws;
    let wsOpenAt = 0;
    ws.onopen = () => { wsOpenAt = Date.now(); if (LV.ws === ws) { lvSend({ t: 'view', w: innerWidth, h: innerHeight }); } };
    ws.onmessage = (e) => {
      if (LV.ws !== ws) return;
      if (typeof e.data !== 'string') { liveDispatch({ type: 'audio' }, e.data); return; }
      let m; try { m = JSON.parse(e.data); } catch { return; }
      liveMsg(m);
    };
    // 不是孩子自己收的(liveClose 先摘了 onclose):记一笔流水,没连上还是连上又断(7.3)
    ws.onclose = () => { if (LV.ws === ws) { kidLog.live(wsOpenAt > 0, wsOpenAt ? Date.now() - wsOpenAt : 0); liveDispatch({ type: 'drop' }); } };
    micWarm();
  };
  /** 连不上、断了(liveStep 的 retry):收掉这条连接,回到「正在叫老师」,2、4、8… 秒后再连,最长 30 秒;一直连不上就一直等(原因在家长端的流水里) */
  const liveRetry = () => {
    const ws = LV.ws; LV.ws = null; LV.ready = false; LV.letGo = false; LV.guideFrame = null;
    if (ws) { ws.onclose = null; try { ws.close(); } catch {} }
    clearTimeout(LV.retryTimer);
    if (!LV.on || !S.tutor) return;
    LV.retries = (LV.retries || 0) + 1;
    phIdle(); voiceSync(); renderSubtitle();
    LV.retryTimer = setTimeout(() => { if (LV.on && S.tutor && !LV.ws) liveConnect(); }, Math.min(30000, 1000 * 2 ** Math.min(LV.retries, 5)));
  };
  /** 实时那个 AudioContext 关掉(连着它的麦克风也放掉);下次要用(进实时、开麦克风、按住)再起新的 */
  const liveAudioDrop = () => {
    if (!LV.audio || !LV.audio.ctx) return;
    if (mic.ac === LV.audio.ctx) micDrop();
    LV.audio.close();
  };
  document.addEventListener('visibilitychange', () => { if (document.hidden) liveAudioDrop(); else liveMicOn(); });
  /** 放音那一路被系统停了(iPad 拍照后常这样,2026-12-04 真机一整轮没声音):孩子点哪儿都顺手接回来(makeAudio 的 revive,在跑着就什么都不做)。
   *  点按是手势,停着的 resume 在手势里最稳;舞台在 iframe 里,它报上来的点、挪也试一次 */
  const liveRevive = (by) => { if (LV.on && LV.audio) LV.audio.revive(by); };
  document.addEventListener('touchend', () => liveRevive('tap'), { capture: true, passive: true });
  document.addEventListener('click', () => liveRevive('tap'), true);
  /** 停着的那一段记一行诊断(where: audio):停了多久、从什么状态、最后是谁接回来的;一下子就起来的(刚起的那个在等 resume)不记 */
  const liveStallDiag = (s) => {
    if (s.ok && s.ms < 300) return;
    const row = { where: 'audio', tutor: S.tutor ? S.tutor.name : null, ua: navigator.userAgent, ...s };
    try { fetch('/api/kid/voice-diag', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(row), keepalive: true }).catch(() => {}); } catch {}
  };
  // 输入条里的麦克风(一直听时):关麦 / 开麦
  $('#lv-mic').addEventListener('click', (e) => { e.stopPropagation(); if (LV.on) liveDispatch({ type: LV.model.muted ? 'unmute' : 'mute' }); });
  /** 收:告诉服务端挂了、关连接、清嘴的声音、关实时那个 AudioContext;页面回到没连嘴的样子(按着的那一下作废) */
  const liveClose = () => {
    const ws = LV.ws; LV.ws = null; LV.ready = false; LV.queued = null; LV.letGo = false; LV.guideFrame = null; clearTimeout(LV.retryTimer);
    if (ws) { ws.onclose = null; try { if (ws.readyState === 1) ws.send(JSON.stringify({ t: 'bye' })); ws.close(); } catch {} }
    liveAudioDrop();
    clearInterval(LV.drain); LV.drain = 0;
    clearVoiceHint(); clearTimeout(VB.silentT); VB.photo = false;
    if (press && !press.held) { clearTimeout(press.timer); press = null; }
    if (!LV.on) return;
    LV.on = false;
    document.body.classList.remove('speaking', 'lv-open');
    if (press && press.live) { clearTimeout(press.timer); press = null; holdEnd('cancel'); setBar(barNext(S.bar, 'holdCancel')); }
    phIdle();
    if (S.tutor) renderSubtitle();
  };
  /** 实时的一次按住记一行诊断(/api/kid/voice-diag,where: live):麦克风怎么开的、多久能推声音、推上去的音量峰值、松手时怎么收的;真机上出错是静默的,只有这份能说清 */
  const liveDiagOf = () => { const t0 = Date.now(); const d = { where: 'live', tutor: S.tutor ? S.tutor.name : null, ua: navigator.userAgent, peak: 0, ev: [] }; d.mark = (k, v) => d.ev.push(v === undefined ? [k, Date.now() - t0] : [k, Date.now() - t0, v]); return d; };
  const liveDiagSend = (d) => { if (!d) return; const { mark: _m, ...row } = d; row.peak = Math.round(row.peak * 100) / 100; try { fetch('/api/kid/voice-diag', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(row), keepalive: true }).catch(() => {}); } catch {} };
  /** 按满 150 毫秒:嘴、小课堂那一段停(liveStep),告诉服务端 hold,开始推声音(常开那路麦克风接到采音节点上,第一次要等它开好);
   *  fed = 试用推的是配音,不开麦克风 */
  const liveHold = (fed) => {
    if (exampleCard) exampleBubble(false);
    choiceClear();
    readerClose();
    if ($('#st-pick').classList.contains('book-bubble')) pickHide();
    // 按的是「给老师看」= 板和这句话给脑
    LV.holdKind = press && press.give ? 'give' : null;
    LV.letGo = false;
    $('#st-go').classList.toggle('holding', LV.holdKind === 'give');
    setBar(barNext(S.bar, 'holdStart'));
    silence();
    clearVoiceHint(); hold.audioAt = 0; hold.signal = Boolean(fed); voiceSync();
    holdRec('down');
    LV.holdAt = Date.now();
    const gesture = press;
    const d = LV.diag = liveDiagOf();
    liveDispatch({ type: 'press' });
    LV.guideFrame = freezeGuide();
    renderSubtitle();
    const ready = () => { hold.audioAt = Date.now(); voiceSync(); holdRec('audio'); };
    if (fed) { d.mark('fed'); ready(); return; }
    micOpen().then((how) => { d.mark('mic', how); return mic.stream && LV.audio ? LV.audio.use(mic.stream) : Promise.reject(new Error('no mic')); }).then(() => { d.mark('audio', LV.audio.ctx ? LV.audio.ctx.state : ''); if (press === gesture && press?.live) ready(); }, (e) => d.mark('fail', String(e && (e.name || e.message))));
  };
  /** 松手:告诉服务端 release。太短(不到 0.4 秒)、麦克风没开上、aborted(触摸被收走、切走、关页)都作废(hush),没交转写就不说没听清。
   *  没有上滑取消:签在屏幕边的正中,往上只是沿着边走、还压到「给老师看」(2026-12-01 实测:一周里孩子上滑取消的 49 次几乎都没出声,说长句时手指一偏整段就丢)。
   *  sys = 不是孩子松的手,是系统抢走了这次触摸(pointercancel:iPadOS 底部手势等);行为照旧发出去,voice-diag 记 cancel 不记 up,好分清 */
  const liveRelease = (aborted, sys) => {
    const long = Date.now() - LV.holdAt >= 400;
    const keep = !aborted && Boolean(hold.audioAt) && long;
    clearTimeout(VB.silentT); hold.audioAt = 0;
    const kind = LV.holdKind; LV.holdKind = null;
    const frameAtPress = LV.guideFrame; LV.guideFrame = null;
    $('#st-go').classList.remove('holding');
    const d = LV.diag; LV.diag = null;
    if (d) { d.mark(sys ? 'cancel' : 'up', keep ? 'sent' : aborted ? 'abort' : !long ? 'short' : 'nomic'); liveDiagSend(d); }
    holdEnd(keep ? 'sent' : 'cancel');
    setBar(barNext(S.bar, keep ? 'holdEnd' : 'holdCancel'));
    if (LV.audio) LV.audio.wake().catch(() => {});
    if (!LV.on) return;
    if (!keep) {
      liveDispatch({ type: 'cancel' });
      // 按住「给老师看」没说出话(太短、麦克风没开上):照轻点交画;作废的不交
      if (kind === 'give' && !aborted) { giveTap(); renderSubtitle(); return; }
      if (!aborted) voiceHint(long ? 'retry' : 'tap', long ? VOICE_SAYS.retry[0] : '');
      renderSubtitle();
      return;
    }
    // 「给老师看」按住说:舞台导出、存好那张板,这一句带着它交给脑(没说清服务端照交板);板没交成这一下作废
    // 板上有他新画的(没交):按头像说话也一样,话连板此刻的图一起交;只点字、没画就不附图
    const ink = penInk(), inkWas = LS.inkAt, ws = LV.ws, id = hold.id;
    const body = liveBody();
    LV.letGo = id;
    Promise.all([frameAtPress, ink ? stageGive() : null, S.lecture ? lectureBody().catch(() => null) : null]).then(([frame, patch, lb]) => {
      if (LV.letGo === id) LV.letGo = false;
      if (LV.ws !== ws || hold.id !== id || LV.model.status !== 'holding') return;
      if (ink && !patch) { liveDispatch({ type: 'cancel' }); renderSubtitle(); return; }
      if (patch) {
        LV.inkWas = kind === 'give' ? null : inkWas;
        Object.assign(body, patch, { give: kind === 'give' });
        if (patch.paperAt && frame?.image && !frame.practice) CV.sent.set(patch.paperAt, frame.image);
        VB.photo = true;
      }
      if (frame) Object.assign(body, frame);
      if (lb) body.lecture = lb;
      liveDispatch({ type: 'release' }, body);
      S.pending = true; S.waitSince = Date.now(); renderSubtitle();
    });
  };
  /** 打字、拍照、给老师看:同说了一句,脑写(liveStep 的 send) */
  const liveSendNow = (text, opts) => {
    choiceClear();
    silence();
    const body = { text, ...liveBody() }, ws = LV.ws;
    if (opts.action) body.action = opts.action;
    if (opts.paperAt) body.paperAt = opts.paperAt;
    if (opts.photos && opts.photos.length) body.photos = opts.photos;
    const go = (lb, frame) => {
      if (LV.ws !== ws) return;
      if (lb) body.lecture = lb;
      if (frame) {
        Object.assign(body, frame);
        if (opts.paperAt && frame.image && !frame.practice) CV.sent.set(opts.paperAt, frame.image);
      }
      liveDispatch({ type: 'send' }, body);
      VB.photo = Boolean(body.photos?.length || body.action === 'submit');
      S.pending = true; S.waitSince = Date.now(); renderSubtitle();
    };
    if (opts.guideFrame) opts.guideFrame.then(frame => go(null, frame));
    else if (S.lecture) lectureBody().then(go, () => go(null)); else go(null);
  };
  // ---- 试用:打的字当孩子说的。配成孩子的声音(/api/kid/trial/voice,一个固定的童声),当麦克风推给嘴,服务端分不出是打的:
  //      按住说的,装成按住(liveHold),声音照真的快慢 100 毫秒一块推,推完松手(liveRelease),打断、按住多久、给老师看都同真的;
  //      一直听的,推的这会儿麦克风不推、gate 开着,推完接着推静音直到服务端说说完了(vad off),再等这句判完(kid 收下 / skip 放过)才把 gate 交回麦克风
  //      (判完前关 gate,服务端会把那句作废)。配音没成(没 key、网络)提示一句再照打字发 ----
  const tvSleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const tvPush = (ab) => { if (LV.ws && LV.ws.readyState === 1) LV.ws.send(ab); };
  /** 按钮跟着推的这块的音量动(同麦克风那路的 onLevel) */
  /** 配音 → 16k 单声道 PCM16,100 毫秒一块(同 audio-client 推的),不到半秒的后面补静音(松手太短算没说);{ error: null } = 没有这个口子 */
  const trialPcm = async (text) => {
    let r;
    try { r = await fetch('/api/kid/trial/voice', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text }) }); } catch { return { error: '连不上服务' }; }
    if (r.status === 404) return { error: null };
    if (!r.ok) { let msg = ''; try { msg = (await r.json()).message || ''; } catch {} return { error: msg || 'HTTP ' + r.status }; }
    try {
      // 解到 16k 的上下文里,浏览器顺手重采样
      const buf = await new OfflineAudioContext(1, 1, 16000).decodeAudioData(await r.arrayBuffer());
      const ch = buf.getChannelData(0);
      const chunks = [];
      for (let i = 0; i < ch.length || chunks.length < 5; i += 1600) {
        const pcm = new Int16Array(1600);
        for (let j = 0; j < 1600 && i + j < ch.length; j++) { const v = Math.max(-1, Math.min(1, ch[i + j])); pcm[j] = v < 0 ? v * 32768 : v * 32767; }
        chunks.push(pcm.buffer);
      }
      return { chunks };
    } catch (e) { return { error: '配音解不开(' + String(e && (e.name || e.message)) + ')' }; }
  };
  /** 发不了(没连上、老师在想、上一句还在推):字放回输入条 */
  const typedBack = (t) => { setBar(barNext(S.bar, 'tap')); typed.value = t; typeHeard.put(t); };
  /** 按住说的:装成按住满 150 毫秒,推完松手;中途被收了(换老师、断了、孩子真按了一下)就不松 */
  const trialHold = async (chunks) => {
    press = { held: true, live: true, onTap: () => {}, timer: 0, fed: true };
    liveHold(true);
    for (const c of chunks) {
      if (!press || !press.fed || LV.model.status !== 'holding') return;
      tvPush(c);
      await tvSleep(100);
    }
    if (!press || !press.fed) return;
    press = null;
    liveRelease(false, false);
  };
  /** 一直听的:见上 */
  const trialOpen = async (chunks) => {
    const seen = { stopped: false, judged: false };
    TV.wait = (m) => { if (m.t === 'vad' && m.on === false) seen.stopped = true; if (m.t === 'kid' || m.t === 'skip') seen.judged = true; };
    try {
      if (!LV.gateOn) { LV.gateOn = true; lvSend({ t: 'gate', on: true }); }
      for (const c of chunks) { if (!LV.on) return; tvPush(c); await tvSleep(100); }
      const quiet = new Int16Array(1600);
      for (const until = Date.now() + 6000; !seen.stopped && Date.now() < until && LV.on; ) { tvPush(quiet.slice().buffer); await tvSleep(100); }
      for (const until = Date.now() + 8000; seen.stopped && !seen.judged && Date.now() < until && LV.on; ) await tvSleep(100);
    } finally {
      TV.wait = null;
      // gate 交回麦克风:关着麦的这里告诉服务端关
      if (LV.on) liveGateSync();
    }
  };
  const trialSay = async (text) => {
    const t = (text || '').trim();
    if (!t) return;
    if (TV.feeding) { typedBack(t); return; }
    if (!LV.ready) { connectingHint(); typedBack(t); return; }
    unlock();
    if (LV.audio) LV.audio.wake().catch(() => {});
    TV.feeding = true;
    try {
      const v = await trialPcm(t);
      if (!v.chunks) { if (v.error) toast('配音没成,按打字发了:' + v.error); send(t); return; }
      if (!LV.on || !LV.ready) { typedBack(t); return; }
      if (LV.model.open) await trialOpen(v.chunks); else await trialHold(v.chunks);
    } finally { TV.feeding = false; }
  };
  /** 共用按住手势:各入口自己的长按门限(签 150 毫秒、「给老师看」300 毫秒)到了才开始推声音,松手就发 */
  const bindHold = (el, onTap, give = false) => {
    let handledAt = -Infinity;
    const begin = (id) => {
      if (press || LV.letGo || S.bar === 'typing') return;
      if (give && (el.disabled || !penInk() || !LV.on || !LV.ready || LV.model.open || document.body.classList.contains('pending'))) return;
      unlock();
      if (LV.on && !LV.ready) { connectingHint(); return; }
      // 实时老师在想时也接:按住 = 我还没说完(服务端把那一轮先压着,说了才丢);11-30 孩子松手早了马上再按,被「老师在想」挡回去
      if (document.body.classList.contains('pending') && !LV.on) { busyHint(); return; }
      if (LV.on && LV.audio) LV.audio.wake().catch(() => {});
      const gesture = { id, el, give, held: false, live: false, timer: 0 };
      press = gesture;
      gesture.timer = setTimeout(() => {
        if (press !== gesture || !LV.on || !LV.ready || LV.model.open) return;
        gesture.held = true; gesture.live = true; liveHold();
      }, give ? 300 : 150);
      return true;
    };
    const finish = (id, system, abort) => {
      if (press?.el !== el || press.id !== id) return;
      const p = press; press = null;
      handledAt = performance.now();
      clearTimeout(p.timer);
      if (p.held) liveRelease(abort, system);
      else if (!abort) onTap();
    };
    el.addEventListener('pointerdown', e => {
      if (!e.isPrimary || e.button !== 0) return;
      if (begin(e.pointerId)) {
        e.preventDefault();
        el.setPointerCapture(e.pointerId);
      }
    });
    el.addEventListener('pointerup', e => finish(e.pointerId, false, false));
    el.addEventListener('pointercancel', e => finish(e.pointerId, true, false));
    el.addEventListener('lostpointercapture', e => finish(e.pointerId, true, true));
    window.addEventListener('blur', () => { if (press?.el === el) finish(press.id, true, true); });
    el.addEventListener('contextmenu', e => e.preventDefault());
    if (give) {
      // 短按已交过图；单独的 click 也支持键盘及只能轻点的状态。
      el.addEventListener('click', () => { if (performance.now() - handledAt >= 800 && !LV.letGo) onTap(); });
    } else if (el !== mid) {
      el.addEventListener('keydown', e => {
        if (e.key === 'Escape') { finish('keyboard', true, true); return; }
        if (e.key !== 'Enter' && e.key !== ' ') return;
        e.preventDefault();
        if (e.repeat) return;
        begin('keyboard');
      });
      el.addEventListener('keyup', e => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); finish('keyboard', false, false); }
      });
      el.addEventListener('blur', () => finish('keyboard', true, true));
    }
  };
  bindHold(mid, () => setBar(barNext(S.bar, 'tap')));
  /** 轻点老师签可开关一直听的麦克风、开合朗读或作业例题气泡，老师在说、在想或其他页在读就停下。 */
  const holdTap = () => {
    if (LV.on && LV.model.open) { liveDispatch({ type: LV.model.muted ? 'unmute' : 'mute' }); voiceHint(LV.model.muted ? 'mute' : 'unmute'); return; }
    if (RD.menu) { readerClose(); return; }
    if ($('#st-pick').classList.contains('book-bubble')) {
      pickHide();
      if (readerTapOk()) return;
    }
    if (choices.open) { choiceClose(); return; }
    const card = choiceCurrent();
    if (card) { choiceShow(card); return; }
    if (exampleTapOk()) { exampleBubble($('#hw-offer').hidden); return; }
    if (readerTapOk()) { readerOpen(); return; }
    if (LV.on && LV.ready && liveStop()) return;
    voiceHint('tap');
  };
  /** 停下这一轮或在读的课本(liveStep 的 stop);停了回 true:头像缩一下、泡泡「好,我先停下。」。脑还在写的那一轮服务端写完也不念,孩子端不再等它(LV.hushed) */
  const liveStop = () => {
    const pending = S.pending;
    if (!liveDispatch({ type: 'stop', pending }).some((f) => f.kind === 'hush' || f.kind === 'stopRead')) return false;
    if (pending && LV.turnJob) LV.hushed.add(LV.turnJob);
    S.pending = false;
    teacherButton.nod();
    voiceHint('stop');
    renderSubtitle();
    return true;
  };
  bindHold($('#cv-hold'), holdTap);
  $('#cv-hold').addEventListener('pointerdown', () => { if (S.stage) cvGhost(true); });
  bindHold($('#st-go'), giveTap, true);
  // 试用:舞台上那颗「打字」;老师页上直接敲键盘(没按着、没在别的输入框里、能发的时候)= 点了打字,敲的那个字照常落进刚 focus 的框;Esc 收起
  if (TRIAL) {
    document.body.classList.add('trial');
    $('#cv-type .ic').innerHTML = ICON.keyboard;
  }
  if (TRIAL && !REEL) {
    $('#cv-type').addEventListener('click', () => setBar(barNext(S.bar, 'tap')));
    document.addEventListener('keydown', (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.isComposing) return;
      if (S.bar === 'typing') { if (e.key === 'Escape') { e.preventDefault(); typed.value = ''; typed.blur(); setBar(barNext(S.bar, 'blur')); } return; }
      if (e.key !== 'Enter' && e.key.length !== 1) return;
      const t = e.target;
      if (t && t !== document.body && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(t.tagName))) return;
      if (!S.tutor || !canSend() || press || S.bar !== 'idle' || psEl.classList.contains('on')) return;
      if (e.key === 'Enter') e.preventDefault();
      setBar(barNext(S.bar, 'tap'));
    });
  }

  // ---- 发照片屏:拍 / 选了先到这里——看一眼、裁剪 / 圈画 / 转 90°、配一句话,再一条消息发出去 ----
  // 坐标都在 photo-edit(内联在上面),这里只管画和点。原图只留 objectURL,导出时再解一次(几张 12MP 常驻内存 iPad 吃不消)
  const PS = { items: [], at: 0, mode: 'view', busy: false, work: null, drag: null, pen: null, sc: 1, R: null, raf: 0, preview: null };
  const psEl = $('#ps'), cv = $('#ps-cv'), cropEl = $('#ps-crop');
  const loadImg = (url) => new Promise((resolve, reject) => { const im = new Image(); im.onload = () => resolve(im); im.onerror = () => reject(new Error('图读不出')); im.src = url; });
  const psScaled = (im, side) => {
    const w = im.naturalWidth, hh = im.naturalHeight, k = Math.min(1, side / Math.max(w, hh));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(w * k)); canvas.height = Math.max(1, Math.round(hh * k));
    canvas.getContext('2d').drawImage(im, 0, 0, canvas.width, canvas.height);
    return canvas;
  };
  /** 一批照片只常驻小缩略图，编辑哪张才解那张大图。 */
  const psItem = async (file) => {
    const url = URL.createObjectURL(file);
    try {
      const im = await loadImg(url);
      const w = im.naturalWidth, hh = im.naturalHeight;
      if (!w || !hh) throw new Error('空图');
      return { url, thumb: psScaled(im, 112), edit: newEdit(w, hh), path: null };
    } catch { URL.revokeObjectURL(url); return null; }
  };
  const drawStrokes = (ctx, strokes) => {
    ctx.strokeStyle = PEN_COLOR; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (const st of strokes) {
      ctx.lineWidth = st.width; ctx.beginPath(); ctx.moveTo(st.pts[0].x, st.pts[0].y);
      for (const p of st.pts.slice(1)) ctx.lineTo(p.x, p.y);
      if (st.pts.length === 1) ctx.lineTo(st.pts[0].x + 0.01, st.pts[0].y);
      ctx.stroke();
    }
  };
  /** 把编辑后的图里 R 那块画上去:图坐标 × sc = 画布 px;src 是原图或显示底图(都按原图宽高铺) */
  const paintEdit = (ctx, src, e, R, sc) => {
    ctx.setTransform(sc, 0, 0, sc, -R.x * sc, -R.y * sc);
    const m = rotMatrix(e); ctx.transform(m[0], m[1], m[2], m[3], m[4], m[5]);
    ctx.drawImage(src, 0, 0, e.w, e.h);
    ctx.setTransform(sc, 0, 0, sc, -R.x * sc, -R.y * sc);
    drawStrokes(ctx, e.strokes);
  };
  const psExport = async (it) => {
    const im = await loadImg(it.url);
    const plan = exportPlan(it.edit);
    const c = document.createElement('canvas'); c.width = plan.w; c.height = plan.h;
    paintEdit(c.getContext('2d'), im, it.edit, plan.src, plan.scale);
    return c.toDataURL('image/jpeg', 0.82);
  };
  const psCur = () => PS.items[PS.at];
  const psCropFrame = () => {
    const r = PS.work, sc = PS.sc, W = PS.R.w * sc, H = PS.R.h * sc;
    const x = r.x * sc, y = r.y * sc, w = r.w * sc, hh = r.h * sc;
    const put = (el, l, t, ww, h2) => { el.style.left = l + 'px'; el.style.top = t + 'px'; el.style.width = Math.max(0, ww) + 'px'; el.style.height = Math.max(0, h2) + 'px'; };
    const d = cropEl.querySelectorAll('.dim');
    put(d[0], 0, 0, W, y); put(d[1], 0, y + hh, W, H - y - hh); put(d[2], 0, y, x, hh); put(d[3], x + w, y, W - x - w, hh);
    put(cropEl.querySelector('.fr'), x, y, w, hh);
  };
  /** 画当前那张:裁剪时看整张 + 框,其余时候看裁好的那块 + 笔画 */
  const psRender = () => {
    const it = psCur(); if (!it) return;
    const e = it.edit, full = rotatedSize(e);
    const R = PS.mode === 'crop' ? { x: 0, y: 0, w: full.w, h: full.h } : region(e);
    const box = $('#ps .view'), cs = getComputedStyle(box);
    const bw = box.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight), bh = box.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    const sc = fitScale(R.w, R.h, Math.max(bw, 40), Math.max(bh, 40));
    PS.sc = sc; PS.R = R;
    const dw = Math.round(R.w * sc), dh = Math.round(R.h * sc), dpr = window.devicePixelRatio || 1;
    cv.style.width = dw + 'px'; cv.style.height = dh + 'px';
    const pw = Math.round(dw * dpr), ph = Math.round(dh * dpr);
    if (cv.width !== pw || cv.height !== ph) { cv.width = pw; cv.height = ph; }
    const ctx = cv.getContext('2d'); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, pw, ph);
    if (PS.preview?.item !== it) {
      const preview = PS.preview = { item: it, image: it.thumb };
      loadImg(it.url).then(im => {
        if (PS.preview === preview) { preview.image = psScaled(im, 2048); psRender(); }
      }).catch(() => {});
    }
    paintEdit(ctx, PS.preview.image, e, R, sc * dpr);
    if (PS.mode === 'crop') psCropFrame();
  };
  const psDraw = () => { if (!PS.raf) PS.raf = requestAnimationFrame(() => { PS.raf = 0; psRender(); }); };
  const photoSlots = () => ${KID_IMAGE_LIMIT} - (S.lecture?.marks.filter(k => k.image && !S.lecture.done.includes(lcKey(k))).length || 0);
  const psUi = () => {
    const strip = $('#ps-strip');
    strip.replaceChildren(...(PS.items.length > 1 ? PS.items.map((it, i) => h('div', { class: 't' + (i === PS.at ? ' on' : ''), on: { click: () => { if (PS.busy || i === PS.at) return; PS.at = i; psUi(); psRender(); } } }, it.thumb, h('button', { type: 'button', class: 'x', 'aria-label': '去掉这张', html: ICON.closeSm, on: { click: (e) => { e.stopPropagation(); psDrop(i); } } }))) : []));
    strip.style.display = PS.mode === 'view' && PS.items.length > 1 ? '' : 'none';
    const limit = photoSlots();
    $('#ps-count').textContent = PS.items.length > 1 ? '已选 ' + PS.items.length + ' 张' + (PS.items.length > limit ? (PS.owner ? '，一次最多放 ' : '，这次最多发 ') + limit + ' 张' : '') : '';
    $('#ps-go').disabled = PS.busy || PS.items.length > limit;
    const n = psCur() ? psCur().edit.strokes.length : 0;
    $('#ps-p-undo').disabled = !n; $('#ps-p-clear').disabled = !n;
  };
  const psTools = (mode) => {
    psEl.classList.toggle('ps-drawing', mode === 'pen');
    cropEl.hidden = mode !== 'crop';
    $('#ps-tools').hidden = mode !== 'view'; $('#ps-crop-bar').hidden = mode !== 'crop'; $('#ps-pen-bar').hidden = mode !== 'pen';
    $('#ps-foot').hidden = mode !== 'view';
  };
  const psMode = (mode) => {
    const it = psCur(); if (!it) return;
    if (mode === 'crop') { const f = rotatedSize(it.edit); PS.work = it.edit.crop || { x: 0, y: 0, w: f.w, h: f.h }; }
    if (mode !== PS.mode) playRec({ k: 'ps', e: 'tool', tool: mode });
    PS.mode = mode; PS.drag = null; PS.pen = null;
    psTools(mode);
    psUi(); psRender();
  };
  /** 改了这张:之前传上去的不作数 */
  const psEdit = (e) => { const it = psCur(); it.edit = e; it.path = null; };
  const psReset = () => {
    for (const it of PS.items) URL.revokeObjectURL(it.url);
    Object.assign(PS, { items: [], at: 0, mode: 'view', busy: false, work: null, drag: null, pen: null, preview: null });
  };
  const psClose = () => {
    psReset(); psEl.classList.remove('on');
    if (PS.owner) { $('#tutor').append(psEl); PS.owner = null; $('#ps-t-pen').hidden = false; }
  };
  const psDrop = (i) => {
    if (PS.busy) return;
    URL.revokeObjectURL(PS.items[i].url);
    PS.items.splice(i, 1);
    if (!PS.items.length) { psClose(); return; }
    PS.at = Math.min(PS.at > i ? PS.at - 1 : PS.at, PS.items.length - 1);
    psUi(); psRender();
  };
  const psRecipient = () => {
    if (PS.owner) {
      $('#ps-to').replaceChildren(avatarEl(PS.owner), h('b', {}, PS.owner.display + '的课件夹'));
      $('#ps-go').textContent = '放进课件'; $('#ps-go').style.background = colorOf(PS.owner);
      $('#ps-t-pen').hidden = true;
      return;
    }
    $('#ps-to').replaceChildren(avatarEl(S.tutor), h('span', {}, h('small', {}, '发给 '), h('b', {}, S.tutor.display)));
    $('#ps-go').textContent = '发给' + S.tutor.display; $('#ps-go').style.background = colorOf(S.tutor);
  };
  const psOpen = async (files, owner = null) => {
    if (!files.length || (!owner && (!S.tutor || !canSend() || S.pending))) return;
    const chooseAgain = (note) => { $('#sheet-note').textContent = note; $('#sheet-note').hidden = false; $('#sheet').classList.add('on'); };
    const limit = photoSlots();
    if (!owner && files.length > limit) { chooseAgain('选了 ' + files.length + ' 张，这次最多发 ' + limit + ' 张。请从相册选出这次要发的照片。'); return; }
    const visit = tutorVisit, items = [];
    // 逐张解原图，避免 iPad 同时解开一批相机照片。
    for (const file of files) {
      const it = await psItem(file);
      if (it) items.push(it);
      if (visit !== tutorVisit || !it) {
        for (const item of items) URL.revokeObjectURL(item.url);
        if (!owner && visit === tutorVisit) chooseAgain('有一张照片打不开，请重新选择这次要发的照片。');
        return;
      }
    }
    psReset(); PS.items = items;
    if (owner) {
      if (CW.owner !== owner.name) { psReset(); return; }
      PS.owner = owner;
      PS.key = 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
        const n = crypto.getRandomValues(new Uint8Array(1))[0] & 15;
        return (c === 'x' ? n : (n & 3) | 8).toString(16);
      });
      document.body.append(psEl);
    }
    psEl.classList.add('on');
    psRecipient();
    playRec({ k: 'ps', e: 'open' });
    psMode('view');
  };
  for (const f of document.querySelectorAll('input[type=file]')) wireFile(f);
  $('#ps-t-crop').addEventListener('click', () => psMode('crop'));
  $('#ps-t-pen').addEventListener('click', () => psMode('pen'));
  $('#ps-t-rot').addEventListener('click', () => { playRec({ k: 'ps', e: 'tool', tool: 'rot' }); psEdit(rotateEdit(psCur().edit)); psRender(); });
  $('#ps-c-full').addEventListener('click', () => { PS.work = { x: 0, y: 0, w: PS.R.w, h: PS.R.h }; psCropFrame(); });
  $('#ps-c-ok').addEventListener('click', () => { const e = setCrop(psCur().edit, PS.work); if (JSON.stringify(e.crop) !== JSON.stringify(psCur().edit.crop)) psEdit(e); psMode('view'); });
  $('#ps-p-undo').addEventListener('click', () => { const e = psCur().edit; psEdit({ ...e, strokes: e.strokes.slice(0, -1) }); psUi(); psRender(); });
  $('#ps-p-clear').addEventListener('click', () => { psEdit({ ...psCur().edit, strokes: [] }); psUi(); psRender(); });
  $('#ps-p-ok').addEventListener('click', () => psMode('view'));
  // 裁剪框:四角改大小、框里平移;显示 px 换成图坐标交给 dragCrop
  cropEl.addEventListener('pointerdown', (e) => {
    const g = e.target.closest('[data-g]'); if (!g || PS.drag) return;
    e.preventDefault(); try { cropEl.setPointerCapture(e.pointerId); } catch {}
    PS.drag = { id: e.pointerId, g: g.dataset.g, x: e.clientX, y: e.clientY, from: PS.work };
  });
  cropEl.addEventListener('pointermove', (e) => {
    const d = PS.drag; if (!d || d.id !== e.pointerId) return;
    PS.work = dragCrop(d.from, d.g, (e.clientX - d.x) / PS.sc, (e.clientY - d.y) / PS.sc, PS.R.w, PS.R.h, CROP_MIN_PX / PS.sc);
    psCropFrame();
  });
  const cropUp = (e) => { if (PS.drag && PS.drag.id === e.pointerId) PS.drag = null; };
  cropEl.addEventListener('pointerup', cropUp); cropEl.addEventListener('pointercancel', cropUp);
  // 红笔:一次只认一根手指(手掌压着屏不算第二笔)
  const toImg = (e) => { const b = cv.getBoundingClientRect(); return { x: PS.R.x + (e.clientX - b.left) / PS.sc, y: PS.R.y + (e.clientY - b.top) / PS.sc }; };
  cv.addEventListener('pointerdown', (e) => {
    if (PS.mode !== 'pen' || PS.pen) return;
    e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch {}
    const st = newStroke(psCur().edit, toImg(e));
    psEdit({ ...psCur().edit, strokes: [...psCur().edit.strokes, st] });
    PS.pen = { id: e.pointerId, st }; psUi(); psDraw();
  });
  cv.addEventListener('pointermove', (e) => { if (!PS.pen || PS.pen.id !== e.pointerId) return; PS.pen.st.pts.push(toImg(e)); psDraw(); });
  const penUp = (e) => { if (PS.pen && PS.pen.id === e.pointerId) PS.pen = null; };
  cv.addEventListener('pointerup', penUp); cv.addEventListener('pointercancel', penUp);
  window.addEventListener('resize', () => { if (psEl.classList.contains('on')) psRender(); });
  $('#ps-cancel').addEventListener('click', () => { if (!PS.busy) { playRec({ k: 'ps', e: 'cancel' }); psClose(); } });
  // 发:逐张导出(转 → 裁 → 画 → 缩到长边 PHOTO_MAX_SIDE)上传拿 path,全拿到再发一条 {text, photos};传不上去屏不关、编辑留着,再点一次只传没传上的
  $('#ps-go').addEventListener('click', async () => {
    if (PS.busy || !PS.items.length || PS.items.length > photoSlots()) return;
    if (PS.owner) { await cwPut(); return; }
    if (!S.tutor || !canSend() || S.pending) return;
    PS.busy = true; psUi();
    const name = S.tutor.name;
    try {
      for (const it of PS.items) if (!it.path) { const data = await psExport(it); const r = await api('POST', CONV + name + '/photos', { image: data }); it.path = r.path; it.w = r.w; it.h = r.h; }
    } catch (e) {
      PS.busy = false; psUi();
      if (e && e.status === 404) { psClose(); closeTutor(); }
      return;
    }
    const photos = PS.items.map((it) => it.path);
    const sized = PS.items.map((it) => ({ path: it.path, w: it.w, h: it.h }));
    playRec({ k: 'ps', e: 'send', photo: photos[PS.at] });
    psClose();
    // 只发照片(2026-10-21 撤了配一句话:孩子一次都没用过;实时老师先说「我看一看图片」,孩子接着说就行)
    if (S.tutor && S.tutor.name === name) { send('', { photos }); bpPhotos(sized); }
  });

  // ---- 启动与心跳:不通就头像灰,什么都不报 ----
  if (REEL) reelBoot();
  else if (PREVIEW) loadHome().then(() => { const f = debug.get('front'); if (f) window.cotutorPreviewSet({ front: f }); pvTell({ act: 'ready', order: [...K.names] }); });
  else loadHome().then(() => {
    let saved;
    try { saved = JSON.parse(sessionStorage.getItem('kid-resume')); } catch {}
    try { sessionStorage.removeItem('kid-resume'); } catch {}
    const tutor = debug.get('tutor') || saved?.tutor;
    // 地址栏里的 tutor 只管这一次打开:读完就去掉,只留 device。孩子之后从首页换了老师地址栏不跟着变,
    // 留着的话刷新(或 Safari 自己重载、服务重启后的自动重载)永远回到地址栏里那位(2026-10-08 真机:在数学小课堂刷新跳到语文老师)
    try { const q = new URLSearchParams(); if (debug.get('device')) q.set('device', debug.get('device')); const rest = q.toString(); if (location.search !== (rest ? '?' + rest : '')) history.replaceState(null, '', location.pathname + (rest ? '?' + rest : '')); } catch {}
    const t = S.home?.tutors.find((x) => x.name === tutor);
    if (!t || S.offline || tutorVisit) return;
    const visit = tutorVisit;
    const restore = async () => {
      const ref = debug.get('tutor') ? await api('GET', CONV + t.name + '/today') : saved;
      if (!ref?.thread || !ref.date || visit !== tutorVisit) return;
      const page = await api('GET', lessonUrl(t.name, ref.date, ref.thread) + '&resume=1');
      if (page.lesson && visit === tutorVisit && (!S.gated || page.base === 'textbook') && !S.offline) openTutor(t, { ...page, thread: ref.thread, date: ref.date });
    };
    restore().catch(() => {});
  });
  /** 服务换了新代码:孩子手上没事时重载,回到原来那位老师。正按着、在打字、在等老师、老师正在念、舞台或发照片屏开着,都先不动 */
  const staleReload = () => {
    if (!stale || document.hidden || REEL) return;
    if (press || S.pending || S.stage || S.bar !== 'idle' || !mineEl.hidden || psEl.classList.contains('on')) return;
    location.reload();
  };
  setInterval(() => { staleReload(); if (S.tutor) { if (!S.pending) loadDay(); if (S.gated) gateCheck(); } else loadHome(); }, 5000);
  // 离线页(offline-sw.ts):电脑关了、睡着了时,点开主屏幕图标看到「老师们还没到」,不是浏览器的报错。只在 https(或 localhost)上有;回放、预览里不装
  if (!REEL && !PREVIEW && window.isSecureContext && 'serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
  document.addEventListener('visibilitychange', () => { if (!document.hidden) (S.tutor ? loadDay() : loadHome()); });
  // 刷新只续这一次访问的日期和话题。
  if (!REEL && !PREVIEW) window.addEventListener('pagehide', () => { if (S.tutor) stashFront(); try { if (S.tutor && S.thread && S.date && LS.on) sessionStorage.setItem('kid-resume', JSON.stringify({ tutor: S.tutor.name, date: S.date, thread: S.thread })); else sessionStorage.removeItem('kid-resume'); } catch {} });
})();
</script>
</html>
`;

const KID_PAGE_SRC = PAGE.replace('__BOARD_JS__', () => libSource('kid-board')).replace('__LESSON_JS__', () => (['book-grid-legacy', 'book-sort-moves', 'book-ruler-moves', 'book-route-moves', 'book-cards-moves', 'book-petals', 'book-work-moves', 'book-cut', 'lesson'] as const).map(libSource).join('\n')).replace('__WORD_DRAW_JS__', () => wordDrawJs()).replace('__PHONICS_JS__', () => libSource('phonics')).replace('__PHOTO_JS__', () => libSource('photo-edit')).replace('__REEL_JS__', () => libSource('reel')).replace('__PLAY_OUTBOX_JS__', () => libSource('outbox')).replace('__LIVE_JS__', () => libSource('live-board')).replace('__AUDIO_JS__', () => AUDIO_CLIENT_JS).replace('__VOICE_VIEW_JS__', () => libSource('voice-view')).replace('__VOICE_JS__', () => VOICE_JS).replace('__VOICE_CSS__', () => VOICE_CSS).replace('__REEL_DOCK_CSS__', () => REEL_DOCK_CSS).replace('__REEL_DOCK_HTML__', () => REEL_DOCK_HTML).replace('__REEL_DOCK_JS__', () => REEL_DOCK_JS).replace('__NEUTRAL_COLOR__', () => JSON.stringify(NEUTRAL_COLOR)).replace('__BRAND_CSS__', () => BRAND_CSS).replace('__BRAND_JS__', () => BRAND_JS)
  .replace('__CAMERA_22__', () => JSON.stringify(cameraSvg(22))).replace('__CAMERA_28__', () => JSON.stringify(cameraSvg(28))).replace('__ALBUM_28__', () => JSON.stringify(albumSvg(28)));
export const KID_PAGE = KID_PAGE_SRC.replace('__PAGE_V__', createHash('sha1').update(KID_PAGE_SRC).digest('hex').slice(0, 8));

export interface KidPageMode {
  /** 录像里孩子的屏幕(/reel):孩子端的样子,数据是 /reel 给的一个话题,只读、不记、点不动 */
  reel?: boolean;
  /** 家长端「首页」里的预览(/preview):孩子端首页本身,点了告诉家长页,不跳走、不记看过了 */
  preview?: boolean;
  /** 试用(sandbox 的 serve):家长、开发者在电脑上试,键盘直接打字、舞台上露「打字」 */
  trial?: boolean;
}

/** 孩子端页面(录像、预览也是它):标题(已转义)填进去;mode 见 KidPageMode,不给 = 孩子端 */
export function kidPage(title: string, mode: KidPageMode = {}, stageV = '0', themeV = '0'): string {
  return KID_PAGE.replaceAll('__TITLE__', title).replace('__SHORT__', title).replace('__MODE__', JSON.stringify(mode)).replace('__STAGE_V__', stageV).replace('__THEME_V__', themeV);
}
