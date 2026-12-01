/** 工作台老师签和孩子端共用状态、签与泡泡的画法。 */
import { mkdtempSync, realpathSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { check, done } from './_check.ts';

const home = realpathSync(mkdtempSync(join(tmpdir(), 'cotutor-dev-voice-home-')));
process.env.HOME = home;
delete process.env.COTUTOR_WORKSPACE;

const { initWorkspace } = await import('../src/app/cli/init.ts');
const { loadWorkspace } = await import('../src/app/workspace.ts');
const { createContext, route } = await import('../src/app/http/app.ts');
const { VOICE_GALLERY_PAGE } = await import('../src/ui/dev/voice-gallery-page.ts');
const { VOICE_CSS, VOICE_JS } = await import('../src/ui/kid/voice-ui.ts');
const { DEV_CSS } = await import('../src/ui/dev/dev-theme.ts');
const { VOICE_SCENES } = await import('../src/ui/dev/voice-scenes.ts');
const { kidPage } = await import('../src/ui/kid/kid-page.ts');

const { root } = await initWorkspace({ slug: 'ming', name: '小明' });
const ctx = createContext(loadWorkspace(root));
const r = await route('GET', '/dev/voice', ctx);
check('/dev/voice 开得出来', r.status === 200 && typeof r.html === 'string' && r.html === VOICE_GALLERY_PAGE);
check('样张用工作台的色板', VOICE_GALLERY_PAGE.includes(DEV_CSS));
const kid = kidPage('t', {}, 'v');
check('样张和孩子端老师页用的是 voice-ui.ts 同一份画法', VOICE_GALLERY_PAGE.includes(VOICE_JS) && VOICE_GALLERY_PAGE.includes(VOICE_CSS) && kid.includes(VOICE_JS) && kid.includes(VOICE_CSS));
check('孩子端头像的动作只定义在 voice-ui.ts(老师页里不再有 av-talk / lv-ring 这些关键帧)', !/@keyframes (av-(talk|spin|breathe|turn|listen|nod)|lv-(ring|phone))/.test(kid));
check('压纸那条线删干净了(按住签时页面不再变形)', !/paperPress|paperRaster|paper-folded|paper-light|lessonPaper/.test(kid + VOICE_GALLERY_PAGE));
check('占位符都换掉了', !/__[A-Z_]+__/.test(VOICE_GALLERY_PAGE));
const js = VOICE_GALLERY_PAGE.slice(VOICE_GALLERY_PAGE.indexOf('<script>') + 8, VOICE_GALLERY_PAGE.lastIndexOf('</script>'));
let parses = true;
try { new Function(js); } catch (e) { parses = false; console.error(String(e)); }
check('样张的内联脚本能解析', parses);
check('场景表每一格都在样张里', VOICE_SCENES.every((s) => VOICE_GALLERY_PAGE.includes(s.name)));
check('气泡的字体内联在页面里(孩子端不连外网)', /@font-face \{ font-family:'CotutorBubble'; src:url\(data:font\/woff2;base64,/.test(VOICE_CSS) && !/fonts\.(googleapis|gstatic)\.com/.test(kid));
check('泡泡的尖角从边框起、平头,不伸进气泡里', VOICE_JS.includes('stroke-linecap="butt"') && VOICE_CSS.includes('.vb-tail { position:absolute; top:100%;'));
check('C 环只在淡着、闲着时画', VOICE_CSS.includes('.vb.ghost.vb-rest .vb-av .ring, .vb.ghost.vb-rest .vb-av .face { opacity:.3; }') && VOICE_CSS.includes('.vb-av .ring { opacity:0;'));
check('减弱动态效果时泡泡不弹、不晃', VOICE_CSS.includes('prefers-reduced-motion:reduce'));
done();
