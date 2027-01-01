/**
 * 听写两页(语文 page.ts、英文 en-page.ts)共用的按钮:同一套字、同一套图标、同一份样式。
 * 起因:两页的按钮各抄一份,英文页第一版起就没有图标,字也各叫各的(擦掉 / 擦掉重写 / 擦掉这一格);修了几次都只修点名的那几颗,又漂开。
 * 两页的按钮只从这里出:页面里写死的用 btn(),脚本里现建的用 ico() 与 lbl();按钮上的字在 <span> 里,换字只换 span。
 * tests/dictation.test.ts 查两页每颗按钮都带图标、写字那排的字一样;再加一种按钮,先在 ICON 里加图标。
 * 字符串里没有反斜杠与反引号:插进各页的模板字符串。
 */
import { cameraSvg, playSvg } from '../kid/photo-ui.ts';

const svg = (paths: string, stroke = 'currentColor'): string =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="${stroke}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;

export const ICON = {
  /** 再念:喇叭 */
  again: svg('<path d="M11 5L6 9H3v6h3l5 4V5z"></path><path d="M15.5 8.5a5 5 0 0 1 0 7"></path><path d="M18.5 5.5a9 9 0 0 1 0 13"></path>'),
  /** 撤销 */
  undo: svg('<path d="M9 14L4 9l5-5"></path><path d="M4 9h11a5 5 0 0 1 0 10h-3"></path>'),
  /** 擦掉:橡皮 */
  clear: svg('<path d="M20 20H8l-4-4 10-10 6 6-6 6"></path>'),
  /** 不会写,给答案:灯泡 */
  reveal: svg('<path d="M9 18h6"></path><path d="M10 21h4"></path><path d="M12 3a6 6 0 0 0-4 10.5c.8.8 1 1.5 1 2.5h6c0-1 .2-1.7 1-2.5A6 6 0 0 0 12 3z"></path>'),
  /** 写好了、对好了:勾 */
  done: svg('<path d="M5 12.5l4.5 4.5L19 7.5"></path>'),
  /** 看笔顺:圈里一个播放 */
  order: svg('<circle cx="12" cy="12" r="9"></circle><path d="M10 8.5v7l5.5-3.5z"></path>'),
  /** 再看一遍、从头写:转一圈 */
  replay: svg('<path d="M3 12a9 9 0 1 0 3-6.7"></path><path d="M3 4v5h5"></path>'),
  /** 开始、接着写:播放(拍照屏「接着写」同一个) */
  start: playSvg(),
  /** 再写一遍:笔 */
  write: svg('<path d="M4 20h4L19 9l-4-4L4 16v4z"></path><path d="M13.5 6.5l4 4"></path>'),
  /** 拿开书上的字 / 垫上书上的字(英文是蓝字):两张叠着的纸,蓝的 */
  overlay: svg('<rect x="3" y="3" width="13" height="13" rx="2"></rect><rect x="8" y="8" width="13" height="13" rx="2"></rect>', '#4f86d1'),
  /** 交上去:纸飞机 */
  send: svg('<path d="M21 3L10 14"></path><path d="M21 3l-7 18-4-7-7-4z"></path>'),
  /** 看看写的:眼睛 */
  look: svg('<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"></path><circle cx="12" cy="12" r="3"></circle>'),
  /** 回首页 */
  home: svg('<path d="M3 11l9-8 9 8"></path><path d="M5 10v10h14V10"></path>'),
  /** 加一个词 */
  add: svg('<path d="M12 5v14"></path><path d="M5 12h14"></path>'),
  /** 上一笔 / 下一笔 */
  prev: svg('<path d="M15 18l-6-6 6-6"></path>'),
  next: svg('<path d="M9 18l6-6-6-6"></path>'),
  /** 重拍:和孩子端别处拍照同一个相机 */
  camera: cameraSvg(),
  /** 点一下(对一对底栏的提示):手指 */
  tap: svg('<path d="M9 11V5.5a1.5 1.5 0 0 1 3 0V11"></path><path d="M12 10.5V9a1.5 1.5 0 0 1 3 0v2"></path><path d="M15 10.5a1.5 1.5 0 0 1 3 0V15a6 6 0 0 1-6 6h-.5a6 6 0 0 1-4.6-2.2L4.6 16a1.5 1.5 0 0 1 2.3-1.9L9 16.5"></path>'),
} as const;

export type IconName = keyof typeof ICON;

/** 写字那排(两页一样):再念、撤销、擦掉、不会写,给答案、写好了 */
export const WRITE_TOOLS = ['再念', '撤销', '擦掉', '不会写,给答案', '写好了'] as const;

/** 选课、拍照和选词共用。原生选择器让触屏和键盘都能直接选择遍数。 */
export const REPEAT_PICKER = `<select class="dict-repeat" aria-label="每个词念几遍" hidden>
  <option value="1">每词念 1 遍</option><option value="2">每词念 2 遍</option><option value="3">每词念 3 遍</option>
</select>`;

/** 在听写开始前改遍数，不打断正在念的词。录像和预览不读写孩子的选择。 */
export const repeatPickerJs = (key: 'zhRepeat' | 'enRepeat'): string => `
  var canChoose = !q.has('reel') && !q.has('preview') && window.top === window;
  var repeatCount = canChoose ? kidPrefs.get('${key}') : 2;
  if (canChoose) {
    var pickers = document.querySelectorAll('.dict-repeat');
    pickers.forEach(function (select) {
      select.value = String(repeatCount);
      select.hidden = false;
      select.addEventListener('change', function () {
        repeatCount = Number(select.value);
        kidPrefs.set('${key}', repeatCount);
        pickers.forEach(function (other) { other.value = select.value; });
      });
    });
  }
`;

/**
 * 对一对的底栏(两页一样):钉在屏幕底下,左边一句提示、右边「对好了」,词再多也不用滑到底找它(2026-11-09 iPad 真机)。
 * 那页的 #v-check 要一屏高、只滚中间,并给出 --vx-l / --vx-r(.view 的左右内边距):底栏伸到屏幕两边
 */
export const CHECK_FOOT_CSS = `
  .cfoot { flex:none; display:flex; align-items:center; justify-content:space-between; gap:12px; margin:0 calc(-1 * var(--vx-r)) 0 calc(-1 * var(--vx-l)); padding:14px var(--vx-r) calc(env(safe-area-inset-bottom) + 14px) var(--vx-l); background:var(--ctl-paper); border-top:1px solid var(--ctl-rule); box-shadow:0 -4px 12px #463a2910; }
  .cfoot .ctip { display:flex; align-items:center; gap:10px; min-width:0; font-size:16px; color:var(--dim); }
  .cfoot .ctip svg { width:22px; height:22px; flex:none; }
  @media (max-width: 600px) { .cfoot .ctip { display:none; } .cfoot { justify-content:flex-end; } }`;
export const checkFoot = (icon: IconName, tip: string): string =>
  `<div class="cfoot"><span class="ctip">${ICON[icon]}<span>${tip}</span></span>${btn('main', 'done', '对好了', 'id="c-done"')}</div>`;

/** 页面里写死的按钮:图标在字前面;attrs 原样拼进标签(id、data-*、hidden……);label 空 = 只有图标,要写 aria-label */
export const btn = (cls: string, icon: IconName, label: string, attrs = ''): string =>
  `<button class="${cls}" type="button"${attrs ? ' ' + attrs : ''}>${ICON[icon]}${label ? `<span>${label}</span>` : ''}</button>`;

/** 脚本里现建的按钮:h('button', {...}, ico('write'), lbl('再写一遍'));换字用 setLbl(按钮, 字, 图标) */
export const BTN_JS = `
  /**
   * 主按钮换了意思之后半秒内点不动:换屏、换字、看笔顺换成照着写时调 guard();
   * 连点、手快时第二下不落到新的意思上(10-18 孩子「我来写」原地变「写好了」)。样子是先淡着再亮,不出字;录像里不调
   */
  var guardUntil = 0, guardTimer = 0;
  var guard = function () {
    guardUntil = Date.now() + 500;
    var ms = document.querySelectorAll('.main'); for (var i = 0; i < ms.length; i++) ms[i].classList.add('arm');
    clearTimeout(guardTimer);
    guardTimer = setTimeout(function () { var ms = document.querySelectorAll('.main.arm'); for (var i = 0; i < ms.length; i++) ms[i].classList.remove('arm'); }, 500);
  };
  document.addEventListener('click', function (e) { if (Date.now() < guardUntil && e.target.closest && e.target.closest('.main')) { e.stopPropagation(); e.preventDefault(); } }, true);
  var ICON = { ${Object.entries(ICON).map(([k, v]) => `${k}: '${v}'`).join(', ')} };
  var ico = function (n) { var t = document.createElement('template'); t.innerHTML = ICON[n]; return t.content.firstChild; };
  var lbl = function (t) { var s = document.createElement('span'); s.textContent = t; return s; };
  var setLbl = function (b, t, n) { b.replaceChildren(ico(n), lbl(t)); };
`;

/** 铅笔只在选课、选词和写字卡的纸签上。图案与字格分离，缩放或落笔时不参与定位。 */
const pencil = encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 60">
  <g transform="translate(6 51) rotate(-43)">
    <path fill="#87512c" d="M0 0L14 -8H58Q63 -8 63 -3V5Q63 9 58 9H14Z"/>
    <path fill="#ffdaa0" d="M0 -1L15 -9V7Z"/>
    <path fill="#173e4b" d="M0 -1L6 -4V2Z"/>
    <path fill="#efa529" d="M14 -9H50V7H14L16 2L14 -3L16 -6Z"/>
    <path fill="#ffdb66" d="M14 -9H49V-4H15L16 -6Z"/>
    <path fill="#ca7323" d="M16 2H49V7H14Z"/>
    <rect fill="#e77f6c" x="50" y="-9" width="13" height="16" rx="5"/>
    <rect fill="#ffaf9a" x="54" y="-7" width="7" height="4" rx="2"/>
    <rect fill="#4b9890" x="46" y="-10" width="9" height="18" rx="2"/>
    <path fill="#a2dbcb" d="M47 -8H54V-4H47Z"/>
  </g></svg>`);

/** 听写本共用书脊、桌面和照片边。阴影画在纸外，实际作答大小仍由各页的尺子决定。 */
export const NOTEBOOK_CSS = `
  :root {
    --spine:radial-gradient(circle at 9px 21px,#a39279 2px,#d6c7ae 3px,#fff 3.5px,transparent 4px) 0 0/17px 42px repeat-y,
      linear-gradient(to right,#dfd2ba45,transparent 16px,#e1d6bd 17px,#fff 18px,transparent 19px);
    --pen:url("data:image/svg+xml,${pencil}");
  }
  body { background:var(--ctl-desk); }
  body #back.tinted { box-shadow:var(--ctl-key); background-image:linear-gradient(125deg,#fff2,transparent); }
  .shot .frame, .shotin { box-shadow:0 0 0 5px var(--ctl-paper),0 8px 0 #d6c4a3,0 11px 20px #51361d30; }
  #v-pick #p-lesson { color:var(--ctl-pine); }
  #v-pick .add input { background:var(--ctl-paper); box-shadow:inset 0 2px 4px #76644918; }
  @media (max-width:700px) { :root { --spine:linear-gradient(to right,#d2c6af55,transparent 6px); } }
`;

/** 两页同一份:次按钮白底、主按钮老师的颜色(--sc),图标 22 / 24 px;页面要有 --sc、--line、--tutor-line、--tutor-ink */
export const BTN_CSS = `
  .tool, .dict-repeat, .word-button.alt, .ask { box-shadow:var(--ctl-stack); }
  .main, .word-button { box-shadow:var(--ctl-key); }
  :is(.tool,.main,.word-button,.ask):active:not(:disabled) { box-shadow:inset 0 2px 3px #1d3a3436; }
  :is(button,select,input):focus-visible { outline:3px solid var(--ctl-pine); outline-offset:3px; }
  #p-lesson { min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
  /* 保留系统菜单，收起时用与旁边按钮相同的触摸高度。 */
  .dict-repeat { flex:none; appearance:none; -webkit-appearance:none; height:46px; padding:0 32px 0 14px; border:1px solid var(--tutor-line); border-radius:24px; color:var(--tutor-ink); font:inherit; font-size:16px; cursor:pointer;
    background:var(--ctl-paper) url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'%3E%3Cpath d='M3 6l5 5 5-5' fill='none' stroke='%2366625b' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E") no-repeat right 11px center / 16px; }
  .tool { display:inline-flex; align-items:center; justify-content:center; gap:8px; min-height:56px; padding:0 20px; border-radius:28px; border:1px solid transparent; background:var(--ctl-paper); font-size:17px; }
  .tool.sm { min-height:48px; font-size:15px; padding:0 16px; }
  .tool:disabled { opacity:.4; }
  .tool svg { width:22px; height:22px; flex:none; }
  .tool.reveal { border:2px solid #efce80; background:var(--ctl-cream); color:#704612; font-weight:600; }
  .main { display:inline-flex; align-items:center; justify-content:center; gap:10px; min-height:64px; padding:0 40px; border-radius:32px; border:0; background:linear-gradient(125deg,#fff2,transparent 60%),var(--sc); color:#fff; font-size:20px; font-weight:600; }
  .main svg { width:24px; height:24px; flex:none; stroke-width:2.2; }
  .main:disabled { opacity:.45; }
  .main { transition:opacity .25s; }
  .main.arm { opacity:.45; transition:none; }
`;
