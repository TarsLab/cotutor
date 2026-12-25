/**
 * 品牌标记(src/ui/shared/brand.ts,LICENSE 附加条件第 2 条):家长端各页的页脚、PIN 页、工作台页头都带;
 * 孩子端的页面(含家长端 iframe 里开的 /reel、/preview)不带页脚与仓库链接;录像两页是全屏播放器,不带。
 * 「XX的老师们」前面的 logo:家长端记录与首页彩色,孩子端首页跟标题同色。
 */
import { mkdtempSync, realpathSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { check, done } from './_check.ts';

const home = realpathSync(mkdtempSync(join(tmpdir(), 'cotutor-brand-home-')));
process.env.HOME = home;
delete process.env.COTUTOR_WORKSPACE;

const { initWorkspace } = await import('../src/app/cli/init.ts');
const { loadWorkspace } = await import('../src/app/workspace.ts');
const { createContext, route } = await import('../src/app/http/app.ts');
const { gatePage } = await import('../src/app/http/access.ts');
const { BRAND_FOOTER, BRAND_NAME, BRAND_URL } = await import('../src/ui/shared/brand.ts');
const { LOGO_CLAY } = await import('../src/ui/shared/logo.ts');

const MARK = 'data-cotutor-brand';
const BRANDED = ['/parent', '/parent/home', '/parent/settings', '/parent/member', '/parent/dictation', '/dev'];
const KID = ['/', '/reel', '/preview', '/dictation', '/dictation?lang=en'];
const PLAYERS = ['/parent/dictation/reel'];

const { root } = await initWorkspace({ slug: 'ming', name: '小明' });
const ctx = createContext(loadWorkspace(root));
const html = async (p: string): Promise<string> => {
  const r = await route('GET', p, ctx);
  return r.status === 200 && typeof r.html === 'string' ? r.html : '';
};

check('页脚带 logo、名字、仓库链接', BRAND_FOOTER.includes('<svg') && BRAND_FOOTER.includes(`>${BRAND_NAME}<`) && BRAND_FOOTER.includes(`href="${BRAND_URL}"`));
for (const p of BRANDED) {
  const h = await html(p);
  check(`${p} 带品牌标记`, h.includes(MARK) && h.includes(BRAND_URL), h ? '没找到' : '页面没开出来');
}
check('PIN 页带品牌标记', gatePage('小明').includes(MARK));
for (const p of [...KID, ...PLAYERS]) {
  const h = await html(p);
  check(`${p} 开得出来`, h.length > 0);
  check(`${p} 不带品牌标记`, !h.includes(MARK) && !h.includes(BRAND_URL));
}
/** 标题前那颗:#ct-mark 里的 SVG */
const mark = (h: string): string => /<span id="ct-mark"[^>]*>(<svg[\s\S]*?<\/svg>)/.exec(h)?.[1] ?? '';
for (const p of ['/parent', '/parent/home']) check(`${p} 标题前是彩色的 logo`, mark(await html(p)).includes(`stroke="${LOGO_CLAY}"`), p);
for (const p of ['/', '/reel', '/preview']) {
  const m = mark(await html(p));
  check(`${p} 标题前是单色的 logo(跟标题同色)`, m.includes('stroke="currentColor"') && !m.includes(LOGO_CLAY), p);
}
// 回首页的胶囊「‹ logo」:老师页、听写、小课堂舞台同一颗单色 logo,不放老师头像、不动
const { BACK_LOGO } = await import('../src/ui/shared/brand.ts');
const { BACK_CONTENT, BACK_CAPSULE_CSS, BACK_CAPSULE_JS, TUTOR_FACE_JS } = await import('../src/ui/kid/tutor-face.ts');
check('胶囊的 logo 单色、不挂动作', BACK_LOGO.includes('stroke="currentColor"') && !BACK_LOGO.includes(LOGO_CLAY) && !/ct-(draw|nod|hover)/.test(BACK_LOGO));
const backOf = (h: string): string => /<button id="st-x"[^>]*>([\s\S]*?)<\/button>/.exec(h)?.[1] ?? '';
for (const p of ['/', '/reel']) {
  const b = backOf(await html(p));
  check(`${p} 老师页的胶囊里是那颗 logo、没有老师头像`, b.includes(BACK_LOGO) && !b.includes('c-av') && !b.includes('class="av"'), b.slice(0, 120));
}
check('听写的胶囊里是同一颗 logo、不塞老师头像', TUTOR_FACE_JS.includes(BACK_LOGO) && !/backCapsule[\s\S]*tutorAvatar\(/.test(TUTOR_FACE_JS.slice(TUTOR_FACE_JS.indexOf('var backCapsule'))));
// 胶囊带上老师:填这位老师的颜色,不接首字,两处一份——老师页、听写(tutor-face.ts 的 BACK_TINT_*);小课堂是一节课里的一页,用老师页的胶囊
const { BACK_TINT_JS, BACK_TINT_CSS, TUTOR_FACE_CSS } = await import('../src/ui/kid/tutor-face.ts');
const { SUBJECT_COLORS } = await import('../src/ui/shared/tutor-color.ts');
check('胶囊着色:填老师的颜色加 .tinted,不接首字', !BACK_TINT_JS.includes('bk-ini') && !BACK_TINT_CSS.includes('bk-ini') && BACK_TINT_JS.includes("classList.toggle('tinted'") && BACK_TINT_CSS.includes('#back.tinted { background:var(--bk)') && BACK_TINT_CSS.includes('#back.tinted .ct-logo { color:#fff; }'));
check('听写的胶囊用同一份着色(set 走 backTint)', TUTOR_FACE_JS.includes(BACK_TINT_JS) && TUTOR_FACE_CSS.includes(BACK_TINT_CSS) && /set: function \(t\) \{ backTint\(el, t\); \}/.test(TUTOR_FACE_JS));
const kidHtml = await html('/');
check('课页、课件夹、改线页与听写共用返回键的箭头、标志、样式和按压反馈', backOf(kidHtml) === BACK_CONTENT && kidHtml.includes(BACK_CAPSULE_JS.trim()) && TUTOR_FACE_JS.includes(BACK_CAPSULE_JS) && TUTOR_FACE_CSS.includes(BACK_CAPSULE_CSS) && kidHtml.includes(BACK_CAPSULE_CSS.replaceAll('#back', ':is(#st-x, #cw-back, #ln-back)').trim()));
check('首页牌上的首字用 tutorInitial，取首字只有一处', (kidHtml.match(/Array\.from\(t\.display \|\| ''\)\[0\]/g) ?? []).length === 1);
/** 服务端插进页面的那位老师(BACK_TUTOR) */
const backTutor = (h: string): { color: string; initial?: string } | null => { const m = /BACK_TUTOR = (null|\{[^;]*\});/.exec(h); return m ? JSON.parse(m[1]) : null; };
const zh = backTutor(await html('/dictation?tutor=chinese-tutor')), en = backTutor(await html('/dictation?lang=en&tutor=english-tutor')), dflt = backTutor(await html('/dictation'));
check('听写页出页面就带上念的老师:语文 = 语文的颜色(不带首字)', zh?.color === SUBJECT_COLORS['语文'] && zh.initial === undefined, JSON.stringify(zh));
check('英文听写:英语老师的颜色', en?.color === SUBJECT_COLORS['英语'], JSON.stringify(en));
check('听写页没带老师:reader 缺省给语文老师(听写一定有念的老师)', dflt?.color === SUBJECT_COLORS['语文'], JSON.stringify(dflt));
check('页面里没有剩下 __BACK_TUTOR__ 占位符', ![await html('/dictation'), await html('/dictation?lang=en')].some((h) => h.includes('__BACK_TUTOR__')));
check('家长端的占位符换掉了', !(await html('/parent')).includes('__BRAND__') && !(await html('/')).includes('__BRAND__') && !(await html('/')).includes('__MARK__') && !(await html('/parent')).includes('__MARK__'));

done();
