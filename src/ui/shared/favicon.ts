/**
 * 网页图标(浏览器标签上那枚):所有页面都是 cotutor 的 logo「一起教」双 C(几何在 logo.ts),
 * 不跟着老师换(老师的头像缩到 16 px 认不出)。主屏幕图标是纸雕的,在 icon.ts;这里太小,仍用平线。
 * 纸色圆底上墨色大 C、陶土色小 C(24 px 以下那一档),深色的标签栏上也看得见;SVG 给认 SVG 的浏览器,PNG 给 Safari 这些。
 */
import { encodePng } from './png.ts';
import { LOGO_CLAY, LOGO_INK, LOGO_PAPER, LOGO_SMALL, logoBody, logoHit } from './logo.ts';

/** 网页上引图标的两行。PNG 带 sizes 写在前面,Chrome 才不会放着 SVG 不用 */
export function faviconLinks(): string {
  return '<link rel="icon" href="/favicon-32.png" sizes="32x32" type="image/png">\n<link rel="icon" href="/favicon.svg" type="image/svg+xml">';
}

/** /favicon.svg、/favicon-32.png(/favicon.ico 给同一张 PNG);不是这几条路由 null */
export function faviconResponse(path: string): { body: Uint8Array; contentType: string } | null {
  if (path === '/favicon.svg') return { body: Buffer.from(faviconSvg()), contentType: 'image/svg+xml; charset=utf-8' };
  if (path === '/favicon-32.png' || path === '/favicon.ico') return { body: faviconPng(), contentType: 'image/png' };
  return null;
}

/** 两个 C 在纸色圆底里占多大(圆底半径 50,大 C 外沿 46.5 × 0.86 ≈ 40,四周留一圈纸色) */
const TAB_MARK = 0.86;

export function faviconSvg(): string {
  const k = TAB_MARK;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="64" height="64"><circle cx="50" cy="50" r="50" fill="${LOGO_PAPER}"/>`
    + `<g transform="translate(50 50) scale(${k}) translate(-50 -50)">${logoBody(LOGO_SMALL, { outer: LOGO_INK, inner: LOGO_CLAY })}</g></svg>`;
}

// ---- PNG:4×4 超采样 ----

type RGB = [number, number, number];
const rgb = (hex: string): RGB => {
  const v = parseInt(hex.slice(1), 16);
  return [(v >> 16) & 0xff, (v >> 8) & 0xff, v & 0xff];
};
const SS = 4;
const pngCache = new Map<number, Buffer>();

/** 网页图标的 PNG:纸色圆底,圆外透明 */
export function faviconPng(size = 32): Buffer {
  const n = Math.min(256, Math.max(16, Math.round(size)));
  const hit = pngCache.get(n);
  if (hit) return hit;
  const ink = rgb(LOGO_INK), clay = rgb(LOGO_CLAY), disc = rgb(LOGO_PAPER);
  // 100 见方的画布铺满 n×n,两个 C 按 TAB_MARK 缩在中间
  const colorAt = (u: number, v: number): RGB | null => {
    const on = logoHit(50 + (u - 50) / TAB_MARK, 50 + (v - 50) / TAB_MARK, LOGO_SMALL);
    if (on) return on === 'out' ? ink : clay;
    return Math.hypot(u - 50, v - 50) <= 50 ? disc : null;
  };
  const unit = 100 / n;
  const px = Buffer.alloc(n * n * 4);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      let r = 0;
      let g = 0;
      let b = 0;
      let k = 0;
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const c = colorAt((x + (sx + 0.5) / SS) * unit, (y + (sy + 0.5) / SS) * unit);
          if (!c) continue;
          r += c[0];
          g += c[1];
          b += c[2];
          k++;
        }
      }
      const off = (y * n + x) * 4;
      if (k) {
        px[off] = Math.round(r / k);
        px[off + 1] = Math.round(g / k);
        px[off + 2] = Math.round(b / k);
      }
      px[off + 3] = Math.round((255 * k) / (SS * SS));
    }
  }
  const out = encodePng(n, px, 4);
  pngCache.set(n, out);
  return out;
}
