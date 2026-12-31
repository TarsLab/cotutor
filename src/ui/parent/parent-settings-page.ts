/**
 * 家长端「设置」(/parent/settings):设一次就不常动的。备份和诊断信息也放这(parent-setup.ts)。课页上老师站哪边(cotutor.json 的 kid.hand)。
 * 两张示意图是 shared/side-art.ts,点一张就存。孩子在首页点老师、「站到那边」改的是同一个设置:哪边改了,另一边都跟着变。
 * 孩子端首页的接口带着它(/api/kid/home 的 hand),孩子下次进课页就换过来。
 * 零依赖内联脚本,只走 /api/parent/settings(GET 读,PATCH {kid: {hand}} 改)。
 * 用 String.raw:脚本里的反斜杠原样留着;脚本里不写反引号和 ${。
 */
import { faviconLinks } from '../shared/favicon.ts';
import { BRAND_FOOTER, BRAND_JS } from '../shared/brand.ts';
import { SETTINGS_CSS, SETTINGS_HEADER, MEMBER_ICON } from './settings-shell.ts';
import { pageDomJs } from '../shared/page-dom.ts';
import { SIDE_ART_CSS, SIDE_ART_JS } from '../shared/side-art.ts';
import { STAND_CSS, STAND_JS } from '../shared/teacher-stand.ts';
import { TEXTBOOK_BADGE_CSS, TEXTBOOK_BADGE_JS } from './parent-textbook-notice.ts';

export const PARENT_SETTINGS_PAGE = String.raw`<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="apple-mobile-web-app-capable" content="yes">
<link rel="manifest" href="/parent/manifest.webmanifest">
${faviconLinks()}
<title>家长 · 设置</title>
<style>
${SETTINGS_CSS}
${TEXTBOOK_BADGE_CSS}
${STAND_CSS}${SIDE_ART_CSS}  .gh { font-size:13px; color:var(--mute); padding:8px 16px 6px; }
  .acts { display:flex; flex-wrap:wrap; gap:8px; padding:0 3px 12px; }
  .act { display:inline-flex; align-items:center; min-height:44px; padding:0 14px; border:0; border-radius:10px; background:var(--paper, transparent); box-shadow:0 0 0 1px var(--line); color:inherit; font-size:15px; text-decoration:none; cursor:pointer; }
  .act[disabled] { opacity:.5; }
  #rep-text { margin:0 3px 12px; padding:10px 12px; max-height:320px; overflow:auto; border-radius:10px; box-shadow:0 0 0 1px var(--line); font:12px/1.55 ui-monospace,Menlo,Consolas,monospace; white-space:pre-wrap; overflow-wrap:anywhere; }
  .grp { background:var(--card); border-radius:14px; padding:14px; display:flex; flex-direction:column; gap:12px; }
  .q { font-size:16px; font-weight:500; padding:0 2px; }
  .grp.member-entry { position:relative; flex-direction:row; align-items:center; gap:12px; color:inherit; text-decoration:none; }
  #member-entry { color:inherit; text-decoration:none; }
  #member-entry::after { position:absolute; content:""; inset:0; }
  .member-entry #textbook-badge { position:relative; }
  .member-entry .icon { flex:none; display:grid; place-items:center; width:42px; height:42px; color:var(--accent); background:#f6e9dd; border-radius:11px; }
  .member-entry .note { display:block; }
  .member-entry .arrow { margin-left:auto; color:var(--dim); font-size:22px; }
  .hands { --w:min(212px,34vw); display:grid; grid-template-columns:1fr 1fr; gap:12px; }
  .hand { position:relative; display:flex; flex-direction:column; align-items:center; gap:8px; padding:10px 10px 12px; border:2px solid var(--line); border-radius:14px; background:#fff; cursor:pointer; -webkit-tap-highlight-color:transparent; }
  .side-face > img { width:100%; height:100%; object-fit:cover; }
  .hand .lb { font-size:15px; color:var(--dim); }
  .hand.on { border-color:var(--accent); }
  .hand.on .lb { color:var(--ink); font-weight:600; }
  .hand .ck { position:absolute; top:-9px; right:-9px; width:22px; height:22px; border-radius:50%; background:var(--accent); color:#fff; display:none; place-items:center; }
  .hand.on .ck { display:grid; }
  .hand:disabled { cursor:default; opacity:.6; }
  .note { font-size:13px; color:var(--mute); line-height:1.55; padding:0 2px; }
  #toast { position:fixed; left:50%; bottom:calc(env(safe-area-inset-bottom) + 24px); transform:translateX(-50%); max-width:min(560px,calc(100% - 32px)); padding:12px 18px; border-radius:16px; background:#2b2b2bee; color:#fff; font-size:15px; display:none; z-index:20; white-space:pre-line; }
  #toast.on { display:block; }
  @media (min-width:1000px) {
    .gh { padding:8px 6px 6px; }
  }
</style></head><body>
<div class="wrap">
  ${SETTINGS_HEADER}
  <div>
    <div class="gh">孩子的平板</div>
    <div class="grp">
      <div class="q" id="hand-q">老师站哪边</div>
      <div class="hands" id="hands" role="radiogroup" aria-labelledby="hand-q"></div>
      <div class="note">上课的时候,老师的头像贴在这一边,孩子按着他说话,另一边留给写字。用右手写字的孩子,老师站左边顺手。孩子在首页点老师,也能让他站到另一边。下次进课页就换过来。</div>
    </div>
  </div>
  <div>
    <div class="gh">学习内容</div>
    <div class="grp member-entry">
      <span class="icon">${MEMBER_ICON}</span>
      <span>
        <a href="/parent/member" id="member-entry" aria-describedby="member-note"><b>会员内容</b></a>
        <a id="textbook-badge" href="/parent/member#textbook-updates" hidden></a>
        <small class="note" id="member-note">登录家庭会员，给当前孩子下载课本分块、小课堂和练习册。</small>
      </span>
      <span class="arrow" aria-hidden="true">›</span>
    </div>
  </div>
  <div>
    <div class="gh">备份</div>
    <div class="grp">
      <div class="note" id="bk-note">读取中……</div>
      <div class="acts"><button type="button" class="act" id="bk-go">现在备份一份</button></div>
    </div>
  </div>
  <div>
    <div class="gh">遇到问题</div>
    <div class="grp">
      <div class="note">生成一份诊断信息,发给开发者或帮你的 AI 助手,不用来回问。里面没有孩子的对话、照片、录音、档案和 key,名字和 IP 已经抹掉。不会自动发出去,你可以先看一遍。</div>
      <div class="acts"><button type="button" class="act" id="rep-go">生成诊断信息</button></div>
      <pre id="rep-text" hidden></pre>
      <div class="acts" id="rep-acts" hidden><button type="button" class="act" id="rep-copy">复制</button><a class="act" href="https://github.com/TarsLab/cotutor/issues/new?template=bug.yml" target="_blank" rel="noopener">到 GitHub 反馈</a></div>
    </div>
  </div>
  ${BRAND_FOOTER}
</div>
<div id="toast"></div>
<script>
(() => {
${BRAND_JS}
  // $ / h / toast / api(page-dom.ts,几页共用)
${pageDomJs(3200)}
${TEXTBOOK_BADGE_JS}
  const CHECK = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"></path></svg>';
${STAND_JS}${SIDE_ART_JS}  // hand(cotutor.json 的键,哪只手写字)→ 老师站哪边:right(缺省)= 左边
  const CHOICES = [{ hand: 'right', side: 'left', label: '左边' }, { hand: 'left', side: 'right', label: '右边' }];
  const face = () => { const t = S && S.tutor; return !t ? '' : hasTurn(t) ? dollEl(t) : /[.](png|jpe?g|webp|svg)$/i.test(t.avatar) ? h('img', { src: '/api/kid/avatar/' + t.name + '?a=' + encodeURIComponent(t.avatar), alt: '' }) : t.avatar; };
  let S = null; let busy = false;
  const draw = () => {
    const box = $('#hands');
    box.replaceChildren(...CHOICES.map((c) => {
      const on = S && S.hand === c.hand;
      return h('button', { type: 'button', class: 'hand' + (on ? ' on' : ''), role: 'radio', 'aria-checked': on ? 'true' : 'false', disabled: busy || !S, on: { click: () => pick(c) } },
        h('span', { class: 'ck', html: CHECK }), sideArt(c.side, face()), h('span', { class: 'lb' }, c.label));
    }));
  };
  const pick = async (c) => {
    if (!S || busy || S.hand === c.hand) return;
    busy = true; draw();
    try { await api('PATCH', '/api/parent/settings', { kid: { hand: c.hand } }); S.hand = c.hand; toast('存好了:老师站' + c.label + '。孩子下次进课页就换过来'); }
    catch (e) { toast('没改成:' + e.message); }
    busy = false; draw();
  };
  const load = async () => {
    try { S = await api('GET', '/api/parent/settings'); } catch (e) { toast('读不到:' + e.message); }
    if (S) {
      document.title = S.title + ' · 家长 · 设置'; $('#title').textContent = S.title;
      const kid = S.kid || '当前孩子';
      $('#member-note').textContent = S.member?.count ? kid + '已装好' + (S.member.title ? '「' + S.member.title + '」' : S.member.count + ' 套内容') + '。' : '登录家庭会员，给' + kid + '下载课本分块、小课堂和练习册。';
    }
    draw();
  };
  // 备份:只读和「现在备一份」;恢复要停服务,在终端里做,这里说怎么做
  const bkLoad = async () => {
    const d = await api('GET', '/api/parent/backups').catch(() => null);
    const note = $('#bk-note');
    if (!d) { note.textContent = '读不到备份的情况'; return; }
    const last = d.list[0];
    const mb = (n) => (n / 1024 / 1024).toFixed(1) + ' MB';
    note.textContent = (last ? '最近一份 ' + new Date(last.at).toLocaleString() + ',' + last.files + ' 个文件,' + mb(last.bytes) + ';一共留着 ' + d.list.length + ' 份。' : '还没有备份。') + '放在 ' + d.dir + '。服务开着时每天自动备一份,升级前也备一份;录音占地方,不在备份里。要恢复:在这台电脑的终端里跑 ' + d.commands.list + ' 看有哪些,再 ' + d.commands.restore + '。';
  };
  $('#bk-go').addEventListener('click', async () => {
    const b = $('#bk-go');
    b.disabled = true;
    try { await api('POST', '/api/parent/backups', {}); toast('备份好了'); } catch (e) { toast('没备份成:' + e.message); }
    b.disabled = false;
    bkLoad();
  });
  // 诊断信息:先给人看,复制是人点的;不自动发
  $('#rep-go').addEventListener('click', async () => {
    const b = $('#rep-go');
    b.disabled = true;
    try {
      const r = await api('GET', '/api/parent/report');
      $('#rep-text').textContent = r.text;
      $('#rep-text').hidden = false;
      $('#rep-acts').hidden = false;
    } catch (e) { toast('没生成成:' + e.message); }
    b.disabled = false;
  });
  $('#rep-copy').addEventListener('click', async () => {
    const text = $('#rep-text').textContent;
    try {
      await navigator.clipboard.writeText(text);
      toast('复制好了');
    } catch {
      // 不是 https 的地址没有剪贴板接口:选中,让人自己复制
      const range = document.createRange();
      range.selectNodeContents($('#rep-text'));
      const sel = getSelection();
      sel.removeAllRanges();
      sel.addRange(range);
      toast('已选中,按复制');
    }
  });
  draw();
  load();
  bkLoad();
  watchTextbookBadge();
})();
</script>
</body></html>
`;
