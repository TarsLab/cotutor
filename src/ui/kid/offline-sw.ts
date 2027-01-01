/**
 * 孩子端的离线页(Service Worker,GET /sw.js):电脑关了、睡着了、服务没在跑时,平板上打开孩子端看到的不是浏览器的报错,是「老师们休息中」。
 * 和页面开着时断线的样子(kid-page 的 #rest)同一句:都是「电脑那边连不上」;「老师们还没到」是百炼没配好,另一回事。
 * 孩子端永远没有错误:这一页只说老师们休息、叫爸爸妈妈,不说连接、不说服务器。
 * 页面开着时断线由页面自己管(灰掉、「老师们休息中」);这一页只在重新打开(iPad 把网页 App 清出内存后再点开、刷新)时出现。
 *
 * 只接管孩子端那几页的打开(导航);接口、静态文件、别的页面一律不碰。不缓存任何东西:平时原样走网络,孩子看不到旧页面;
 * 连不上或 12 秒没回应才给离线页,它每 5 秒问一次 /api/health,通了就自己刷新回去。
 * Service Worker 只在安全上下文里有(https 且平板信任了根证书,或 localhost);http 时孩子端照旧,什么都不变。
 * 改了这个文件就改 VERSION:平板上的旧 worker 靠脚本内容变了才换。
 */
import { PAPER_CSS } from '../shared/paper.ts';

const VERSION = '4';

/** 断线后重开没有首页的图可取。用同一套纸边和内嵌夜景，连字体、图标也不依赖家庭服务。 */
const OFFLINE_HTML = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="theme-color" content="#3f4f8c"><title>老师们休息中</title>
<style>
  ${PAPER_CSS}
  body {
    margin:0; box-sizing:border-box; min-height:100vh; min-height:100svh;
    padding:calc(16px + env(safe-area-inset-top)) calc(16px + env(safe-area-inset-right))
      calc(28px + env(safe-area-inset-bottom)) calc(16px + env(safe-area-inset-left));
    display:grid; place-items:center; background:linear-gradient(#3f4f8c,#6c7bb2 56%,#b8c6db);
    color:var(--ctl-ink); text-align:center; font-family:"Songti SC",STSong,serif;
  }
  main { width:min(100%,486px); min-width:0; }
  svg { display:block; width:100%; height:auto; max-height:36svh; filter:drop-shadow(0 4px 3px #1a245533); }
  section { position:relative; padding:18px; border-radius:7px 16px 16px 7px; background:var(--ctl-paper); box-shadow:var(--ctl-edge); }
  h1 { margin:0; font-size:clamp(22px,4vw,28px); letter-spacing:.06em; }
  p { margin:8px 0 0; font:500 clamp(16px,2.7vw,18px)/1.65 -apple-system,"PingFang SC",sans-serif; color:#4f4738; }
  span { display:inline-block; }
</style></head><body>
<main id="off">
  <svg viewBox="0 0 480 164" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
    <g fill="#fff3cb">
      <path d="M132 20a37 37 0 1 0 42 46 35 35 0 0 1-42-46Z"/>
      <path d="M206 39l3 9 8 2-8 3-3 9-3-9-8-3 8-2zm146-26 2 7 7 2-7 2-2 7-2-7-7-2 7-2z"/>
      <circle cx="54" cy="70" r="3"/><circle cx="256" cy="21" r="2"/><circle cx="411" cy="55" r="3"/>
    </g>
    <path fill="#98b9d2" d="M20 164Q79 94 181 128Q275 46 375 114L460 164Z"/>
    <path fill="#477e95" d="M40 164Q101 74 248 143Q359 72 440 164Z"/>
    <path fill="#f5dfb3" d="M263 147V81l41-33 43 34v65Z"/>
    <path fill="#a85844" d="M250 86l54-45 55 45-7 8-48-38-48 38Z"/>
    <path fill="#ffe47f" stroke="#865a47" stroke-width="4" d="M286 92h36v32h-36Zm18 0v32m-18-16h36"/>
    <path fill="#21596b" d="M178 152l24-52H189l24-42 23 42h-12l23 52Zm177-3 31-59 29 59Z"/>
    <path fill="#317579" d="M8 164Q95 102 247 145Q371 115 472 164Z"/>
    <path fill="#56988f" d="M40 164Q191 124 351 164Z"/>
  </svg>
  <section><h1>老师们休息中</h1><p><span>叫爸爸妈妈来看一下</span><br><span>家里那台电脑是不是关了、睡着了</span></p></section>
</main>
<script>setInterval(function(){fetch("/api/health",{cache:"no-store"}).then(function(r){if(r.ok)location.reload()}).catch(function(){})},5000)</script>
</body></html>`;

export const KID_SW_JS = `// cotutor 孩子端的离线页 v${VERSION}(src/ui/kid/offline-sw.ts)
const KID = new Set(['/', '/dictation', '/dictation/']);
const WAIT_MS = 12000;
const OFFLINE = ${JSON.stringify(OFFLINE_HTML)};
self.addEventListener('install', () => { self.skipWaiting(); });
self.addEventListener('activate', (e) => { e.waitUntil(self.clients.claim()); });
self.addEventListener('fetch', (e) => {
  const r = e.request;
  if (r.mode !== 'navigate' || r.method !== 'GET') return;
  const u = new URL(r.url);
  if (u.origin !== self.location.origin || !KID.has(u.pathname)) return;
  const offline = () => new Response(OFFLINE, { status: 200, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });
  e.respondWith(Promise.race([
    fetch(r).catch(() => null),
    new Promise((resolve) => { setTimeout(() => resolve(null), WAIT_MS); }),
  ]).then((res) => res || offline()));
});
`;
