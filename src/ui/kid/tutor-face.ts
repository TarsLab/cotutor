/**
 * 老师的脸:学科色 + C 形开口环 + 白底圆里的图或字。学科色服务端定好随老师下发(t.color,src/ui/shared/tutor-color.ts)。
 * 课页、课件夹和听写共用左上角的返回胶囊。课页直接出在顶栏里，其余由 backCapsule 创建。
 * 脚本是 ES5、没有反斜杠与反引号(插进各页的模板字符串)。
 */

import { BACK_LOGO } from '../shared/brand.ts';
import { tutorColors } from '../shared/tutor-color.ts';

/**
 * 回首页胶囊带上老师:整颗填这位老师的颜色(同首页牌上那块首字小牌),箭头、logo 白色;是哪位老师只看颜色,不接首字(省宽,课本页顶栏放得下居中的 ▶ 和倍速);
 * 还不知道是哪位老师时用浅底。去哪里由所在页决定。
 * tutorInitial 是首页牌上那块首字小牌(.fc)的取法:名字(display)的第一个字。tests/brand.test.ts 盯着几处一个样子。
 */
export const BACK_TINT_JS = `
  var tutorInitial = function (t) { return t ? (Array.from(t.display || '')[0] || '') : ''; };
  var backTint = function (el, t) {
    if (!el) return;
    var c = (t && t.color) || '';
    el.classList.toggle('tinted', Boolean(c));
    if (c) el.style.setProperty('--bk', c); else el.style.removeProperty('--bk');
    el.setAttribute('aria-label', c && t.display ? '回首页(' + t.display + ')' : '回首页');
  };
`;

/** 着色的胶囊(#back 上加 .tinted、--bk 是老师的颜色) */
export const BACK_TINT_CSS = `
  #back.tinted { background:var(--bk); border-color:var(--bk); color:#fff; }
  #back.tinted .ct-logo { color:#fff; }
  #back.tinted .bk-ic { color:#ffffffd9; }
`;

/** 静态顶栏与脚本创建的按钮都用这一对图标，箭头不随系统字体变化。 */
export const BACK_CONTENT = `<i class="bk-ic"><svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"></path></svg></i>${BACK_LOGO}`;

export const BACK_CAPSULE_JS = `
  ${BACK_TINT_JS}
  var backCapsule = function (onClick, id) {
    var el = document.createElement('button'); el.type = 'button'; el.id = id || 'back'; el.setAttribute('aria-label', '回首页');
    el.innerHTML = '${BACK_CONTENT}';
    el.addEventListener('click', onClick);
    return { el: el, set: function (t) { backTint(el, t); } };
  };
`;

export const BACK_CAPSULE_CSS = `
  :root { --back-top:calc(env(safe-area-inset-top) + 12px); --back-left:calc(env(safe-area-inset-left) + 16px); }
  #back { display:flex; flex:none; align-items:center; gap:2px; width:auto; height:48px; padding:0 4px 0 8px; border-radius:24px; background:#fffffff0; border:1px solid var(--line); box-shadow:0 4px 16px #46371e2e; color:var(--ink); cursor:pointer; transition:transform .2s ease-out, filter .2s ease-out; }
  #back[hidden] { display:none; }
  #back .bk-ic { width:24px; height:24px; color:var(--dim); display:grid; place-items:center; }
  #back .ct-logo { display:block; flex:none; overflow:visible; color:var(--ink); margin:0 8px 0 4px; }
  @media (hover:hover) { #back:hover { filter:brightness(.97); } }
  #back:active { transform:scale(.94); filter:brightness(.92); transition-duration:.06s; }
  @media (prefers-reduced-motion:reduce) { #back, #back:active { transition:none; transform:none; } }
  ${BACK_TINT_CSS}
`;

/** 服务端出页面时就知道是哪位老师(听写的念的老师、口语课链接带的 ?tutor=):把颜色、名字插进页面,胶囊打开就是对的颜色;不知道 → null(浅底只放 logo) */
export function backTutorOf(tutors: Readonly<Record<string, { display?: string; subject?: string; color?: string }>>, name: string | null | undefined): { color: string; display: string } | null {
  if (!name || !tutors[name]) return null;
  const color = tutorColors(tutors)[name];
  return color ? { color, display: tutors[name].display ?? name } : null;
}

/** 插进页面脚本的那一段 JSON(< 换掉,免得关掉 script) */
export const backTutorJson = (b: { color: string; display: string } | null): string => JSON.stringify(b).replace(/</g, '\\u003c');

/** 听写页用:tutorAvatar(t) → 一个 .tfav(大小由所在处的样式定);backCapsule(onClick) → { el, set(t) }(「‹ logo」,set(t) 填这位老师的颜色,t 为空浅底);t = /api/kid/home 里 tutors 的一项(name、display、avatar、color) */
export const TUTOR_FACE_JS = `
  var tutorAvatar = function (t) {
    var av = document.createElement('span'); av.className = 'tfav'; av.style.color = t.color;
    av.innerHTML = '<svg class="ring" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="44"></circle></svg>';
    var face = document.createElement('span'); face.className = 'face';
    if (t.avatar && /[.](png|jpe?g|webp|svg)$/i.test(t.avatar)) { var img = document.createElement('img'); img.src = '/api/kid/avatar/' + encodeURIComponent(t.name); img.alt = ''; img.draggable = false; face.append(img); }
    else face.textContent = t.avatar || (t.subject || t.display || '?').slice(0, 1);
    av.append(face);
    return av;
  };
  ${BACK_CAPSULE_JS}
`;

export const TUTOR_FACE_CSS = `
  ${BACK_CAPSULE_CSS}
  #back { position:fixed; top:var(--back-top); left:var(--back-left); z-index:20; }
  .tfav { position:relative; font-weight:700; display:grid; place-items:center; flex:none; }
  .tfav .ring { position:absolute; left:0; top:0; width:100%; height:100%; overflow:visible; pointer-events:none; }
  .tfav .ring circle { fill:none; stroke:currentColor; stroke-width:8; stroke-linecap:round; stroke-dasharray:221.17 55.29; transform-origin:50px 50px; transform:rotate(36deg); }
  .tfav .face { position:absolute; left:15%; top:15%; width:70%; height:70%; border-radius:50%; background:#fff; overflow:hidden; display:grid; place-items:center; font-size:.76em; line-height:1; color:inherit; }
  .tfav img { width:100%; height:100%; object-fit:cover; pointer-events:none; -webkit-user-drag:none; -webkit-touch-callout:none; -webkit-user-select:none; user-select:none; }
  .bk-slot { width:100px; height:48px; flex:none; }
  .layer-x { width:48px; height:48px; border-radius:50%; background:#fffffff0; border:1px solid var(--line); box-shadow:0 2px 10px #00000018; display:grid; place-items:center; color:var(--dim); flex:none; cursor:pointer; }
  .layer-x svg { width:24px; height:24px; }
`;

/** 叠上来的一层(逐笔看、再写一遍)右上角的 ×,照老师页舞台的关 */
export const LAYER_X = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"></path></svg>';
