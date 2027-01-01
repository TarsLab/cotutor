/** 主屏幕图标与 manifest:iPad「添加到主屏幕」用的两样——渲好的 PNG(边长对、不透明、剪的是 logo.ts 那两个 C)、清单是 standalone。首页左上角的纸标也在这里查。 */
import { loadImage } from '@napi-rs/canvas';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ICON_SIZES, LOGO_MARK_FILE, appIconFile, webManifest } from '../src/ui/shared/icon.ts';
import { LOGO_BIG, OUT_R } from '../src/ui/shared/logo.ts';
import { decodePng } from '../src/ui/shared/png.ts';
import { check, done } from './_check.ts';

for (const size of ICON_SIZES) {
  const file = readFileSync(appIconFile(size)), { w, h, px } = decodePng(file)!;
  // IHDR 的第 25 字节是色彩类型，2 是没有 alpha 的真彩
  check(`${size} 的图标边长对、不透明`, w === size && h === size && file[25] === 2);
  // 100 见方的坐标 → 像素：标志缩到九成，画面横着看得到 128（scripts/scenery/logo.py）。deg 顺时针，0 是右
  const light = (r: number, deg: number): number => {
    const at = (v: number): number => Math.round(size * (.5 + r * v * .9 / 128)), a = deg * Math.PI / 180;
    const k = (at(Math.sin(a)) * size + at(Math.cos(a))) * 3;
    return (px[k] + px[k + 1] + px[k + 2]) / 3;
  };
  const big = [90, 180, 270].map(a => light(OUT_R, a)), small = [118, 208, 298].map(a => light(LOGO_BIG.inR, a));
  const ground = [light(OUT_R, 0), light(LOGO_BIG.inR, LOGO_BIG.tilt), light(0, 0), light(60, 225)];
  check(`${size} 的图标上大 C 开口朝右、小 C 侧着头，大的比小的亮`, Math.min(...big) > 215 && small.every(v => v > 170 && v < 215) && Math.max(...ground) < 130, JSON.stringify([big, small, ground].map(x => x.map(Math.round))));
}
{
  const mark = await loadImage(readFileSync(LOGO_MARK_FILE));
  check('首页纸标够三倍屏用', mark.width === 162 && mark.height === 162);
}

{
  const m = webManifest('小明的老师们');
  check('清单是 standalone、从首页起', m.display === 'standalone' && m.start_url === '/' && m.scope === '/');
  check('名字用标题', m.name === '小明的老师们' && m.short_name === '小明的老师们');
  check('标题空了兜底', webManifest('  ').name === 'cotutor');
  check('图标列 192 / 512(180 是 apple-touch-icon,不进清单)', JSON.stringify(m.icons) === JSON.stringify([{ src: '/icon-192.png', sizes: '192x192', type: 'image/png' }, { src: '/icon-512.png', sizes: '512x512', type: 'image/png' }]));
}

{
  // 页面 + 路由:meta / link 指到哪,哪就得给得出东西
  const home = mkdtempSync(join(tmpdir(), 'cotutor-page-'));
  process.env.HOME = home;
  const { initWorkspace } = await import('../src/app/cli/init.ts');
  const { loadWorkspace } = await import('../src/app/workspace.ts');
  const { createContext, route } = await import('../src/app/http/app.ts');
  const { root } = await initWorkspace({ slug: 'ming', name: '小明', dir: join(home, 'ws') });
  const ctx = createContext(loadWorkspace(root));
  const get = (path: string) => route('GET', path, ctx);
  const page = (await get('/')).html ?? '';
  check('页面没留占位符', !page.includes('__TITLE__') && !page.includes('__SHORT__'));
  check('主屏幕三件套 meta 都在', page.includes('name="apple-mobile-web-app-capable" content="yes"') && page.includes('apple-mobile-web-app-status-bar-style') && page.includes('name="apple-mobile-web-app-title" content="小明的老师们"'));
  // Safari 标签会优先用页面声明的 apple-touch-icon，主屏幕的备用图标放在站点根目录。
  check('页面没有 apple-touch-icon', !page.includes('apple-touch-icon'));
  for (const href of ['/manifest.webmanifest', '/icon-180.png', '/icon-192.png']) {
    if (href === '/manifest.webmanifest') check(`页面引了 ${href}`, page.includes(`href="${href}"`));
    const r = await get(href);
    check(`${href} 给得出`, r.status === 200, JSON.stringify(r.status));
    if (href.endsWith('.png')) check(`${href} 是 PNG`, r.contentType === 'image/png' && r.file === appIconFile(href === '/icon-180.png' ? 180 : 192));
    else check('清单的 content-type', (r.contentType ?? '').startsWith('application/manifest+json'));
  }
  for (const path of ['/apple-touch-icon.png', '/apple-touch-icon-precomposed.png']) {
    const icon = await get(path);
    check(`Safari 从 ${path} 取到 180 像素的双 C`, icon.status === 200 && icon.contentType === 'image/png' && icon.file === appIconFile(180));
  }
  const logo = await get('/kid/logo.webp');
  check('首页左上角是纸标，不写标题', page.includes('<img id="home-mark" src="/kid/logo.webp" alt="cotutor"') && logo.contentType === 'image/webp' && logo.file === LOGO_MARK_FILE && !page.includes('<h1>小明的老师们'));
  check('没登记的尺寸 404', (await get('/icon-64.png')).status === 404);
  rmSync(home, { recursive: true, force: true });
  check('尺寸表就这三个', ICON_SIZES.join() === '180,192,512');
}

done();
