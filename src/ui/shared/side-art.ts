/**
 * 「老师站哪边」的示意图:一台横着的平板,老师的头像贴在左边或右边,另一边是写字的纸。现画的,不是截图。
 * 孩子首页「我的」(kid/mine.ts)和家长端「设置」(parent/parent-settings-page.ts)用同一张,头像由各页自己给，出厂娃娃给两面的那条(teacher-stand.ts)，脸朝着纸。
 * 图宽由页面的 --w 定。脚本靠页面的 h(page-dom.ts);会插进模板字符串,不写反斜杠、反引号。
 */
export const SIDE_ART_CSS = `
  .side-art { position:relative; display:block; box-sizing:border-box; width:var(--w); height:calc(var(--w) * .66); border:max(4px,calc(var(--w) * .028)) solid #37332d; border-radius:calc(var(--w) * .085); background:#fffefb; overflow:hidden; }
  .side-art svg.pg { position:absolute; inset:0; width:100%; height:100%; display:block; }
  .side-art.right svg.pg { left:-20%; }
  .side-art.left { --turn:0; }
  .side-art.right { --turn:1; }
  .side-face { position:absolute; top:50%; left:4%; transform:translateY(-50%); width:calc(var(--w) * .2); height:calc(var(--w) * .2); border-radius:50%; overflow:hidden; background:#fff; box-shadow:0 0 0 2px #fff,0 2px 7px #3c281450; display:grid; place-items:center; font-size:calc(var(--w) * .11); line-height:1; }
  .side-art.right .side-face { left:auto; right:4%; }
`;
export const SIDE_ART_JS = `
  /** 示意图:side = 老师站哪边('left' / 'right'),face = 头像的节点 */
  const sideArt = (side, face) => h('span', { class: 'side-art ' + side, 'aria-hidden': 'true',
    html: '<svg class="pg" viewBox="0 0 180 116" preserveAspectRatio="none"><g fill="#e6dfd0"><rect x="52" y="18" width="66" height="7" rx="3.5"></rect><rect x="52" y="36" width="112" height="5" rx="2.5"></rect><rect x="52" y="48" width="96" height="5" rx="2.5"></rect><rect x="52" y="60" width="106" height="5" rx="2.5"></rect></g><path d="M56 92c5-12 11-12 12 0s7 12 12 0 7-12 12 0 7 12 12 0" fill="none" stroke="#7a4fc9" stroke-width="3" stroke-linecap="round"></path></svg>' },
    h('span', { class: 'side-face' }, face));
`;
