/**
 * cotutor 标志的纸雕图，和主屏幕用的 web app manifest。图在包根 assets/logo/，重画见 scripts/scenery/logo.py。
 * 首页左上角的纸标四周透明。主屏幕图标是同一块陶土色的纸，铺满、不透明(iOS 的图标不该有透明)，供 iPad / iPhone 等设备「添加到主屏幕」时取用。
 * Safari 也会在站点根目录找图标。HTML 里只声明网页图标和清单，Safari 标签可以继续用小尺寸的网页图标(favicon.ts 的平线双 C)。
 */
import { fileURLToPath } from 'node:url';

const logoFile = (name: string): string => fileURLToPath(new URL('../../../assets/logo/' + name, import.meta.url));
/** 孩子端首页左上角的纸标，GET /kid/logo.webp */
export const LOGO_MARK_FILE = logoFile('mark.webp');

/** 192 和 512 像素图标进清单，180 像素图标供 Safari 从站点根目录取用。 */
export const ICON_SIZES = [180, 192, 512] as const;
export const APPLE_TOUCH_ICON_PATHS: readonly string[] = ['/apple-touch-icon.png', '/apple-touch-icon-precomposed.png'];

/** 一张边长 size 的图标 PNG */
export const appIconFile = (size: (typeof ICON_SIZES)[number]): string => logoFile(`icon-${size}.png`);

/** manifest:iOS 16.4+ 与安卓都按它装;apple-* meta 留着给老系统。家长端有自己的一份(start_url / scope 不同,加到主屏幕才分得开) */
export function webManifest(title: string, opts: { startUrl?: string; scope?: string } = {}): Record<string, unknown> {
  const name = title.trim() || 'cotutor';
  return {
    name,
    short_name: name,
    start_url: opts.startUrl ?? '/',
    scope: opts.scope ?? '/',
    display: 'standalone',
    orientation: 'any',
    background_color: '#f6f4ee',
    theme_color: '#f6f4ee',
    lang: 'zh-CN',
    icons: ICON_SIZES.filter((s) => s !== 180).map((s) => ({ src: `/icon-${s}.png`, sizes: `${s}x${s}`, type: 'image/png' })),
  };
}
