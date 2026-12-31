/**
 * 站在书边的老师：脸和 C 环的缺口都朝着书。课页的老师签、只看课本时的临时头像、「老师站哪边」的示意图和 /dev/voice 共用。
 *
 * 朝向只看 CSS 变量 --turn：0 = 站左边朝右，1 = 站右边朝左。页面按站位定在外层(孩子端是 body.hand-left)，里面的脸和环一起跟着变。
 * 出厂木钉娃娃用 avatars/<学科>-turn.webp：一条九格，第一格朝右，最后一格朝左，中间是转身(出处见 scripts/avatars/peg.py)。
 * 转身时环照 --turn 连着转，脸照 --face-turn 一格一格换(首页「站到那边」，src/ui/kid/home-view.ts)。
 * 不用镜像，发簪、眼镜、耳麦不会换边。下半身在图里按白圆裁好了，头从圆上探出来，所以 .doll 比圆大一圈，放在白圆(.face、.side-face)里面。
 * 学科字、emoji 和家长自己的图没有两面，只转 C 环。
 */
export const STAND_CSS = `
  .av.stand .ring { transform:rotateY(calc(var(--turn, 0) * 180deg)); }
  .av.stand .face:has(.doll), .side-face:has(.doll) { overflow:visible; }
  .doll { position:absolute; left:-15.79%; top:-22.37%; width:131.58%; height:131.58%; overflow:hidden; pointer-events:none; }
  .doll img { position:absolute; left:0; top:0; width:900%; max-width:none; height:100%; border-radius:0; object-fit:fill; transform:translateX(calc(var(--face-turn, var(--turn, 0)) * -88.8889%)); }
`;

/** 靠页面的 h(page-dom.ts)。hasTurn = 有没有两面；dollEl = 那条九格图，放进白圆里 */
export const STAND_JS = `
  const hasTurn = (t) => String(t.avatar || '').startsWith('factory:');
  const dollEl = (t) => h('span', { class: 'doll' }, h('img', { src: '/api/kid/avatar/' + t.name + '?a=' + encodeURIComponent(t.avatar) + '&turn=1', alt: '', draggable: 'false' }));
`;
