#!/usr/bin/env node
/**
 * 老师签气泡的字体:站酷快乐体(SIL OFL 1.1,出处写在仓库根的 NOTICE),只取固定话术和动作
 * (VOICE_SAYS 和 BUBBLE_WORDS)用到的字,向 Google Fonts 要一份子集(css2 的 text=),
 * base64 写进 src/ui/kid/bubble-font.ts,内联进页面(离线也有,孩子端不连外网)。
 * 改了话术或按钮跑一次:pnpm run gen:bubble-font。字体里缺字就报出来、不写。
 */
import { writeFileSync } from 'node:fs';

const { VOICE_SAYS } = await import('../src/ui/kid/voice-view.ts');
const { BUBBLE_WORDS } = await import('../src/ui/kid/bubble-actions.ts');
const chars = [...new Set([...Object.values(VOICE_SAYS).flat(), ...BUBBLE_WORDS].join(''))].filter((c) => c.trim()).sort().join('');
// Google Fonts 照 User-Agent 给格式:报一个普通的桌面浏览器,拿 woff2
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36';
const css = await (await fetch('https://fonts.googleapis.com/css2?family=ZCOOL+KuaiLe&text=' + encodeURIComponent(chars), { headers: { 'user-agent': UA } })).text();
const url = /url\((https:[^)]+)\) format\('woff2'\)/.exec(css)?.[1];
if (!url) { console.error('Google Fonts 没给 woff2:\n' + css.slice(0, 300)); process.exit(1); }
// 子集里真有的字看 unicode-range(没有的字 Google 直接不放)
const range = /unicode-range:\s*([^;]+);/.exec(css)?.[1] ?? '';
const covered = new Set(range.split(',').flatMap((r) => {
  const m = /U\+([0-9a-f]+)(?:-([0-9a-f]+))?/i.exec(r.trim());
  if (!m) return [];
  const a = parseInt(m[1], 16), b = m[2] ? parseInt(m[2], 16) : a;
  return Array.from({ length: b - a + 1 }, (_, k) => String.fromCodePoint(a + k));
}));
const missing = [...chars].filter((c) => !covered.has(c));
if (missing.length) { console.error('站酷快乐体里没有:' + missing.join('') + '(换个说法)'); process.exit(1); }
const font = Buffer.from(await (await fetch(url)).arrayBuffer());
writeFileSync(new URL('../src/ui/kid/bubble-font.ts', import.meta.url), `/**
 * 老师签气泡的字体:站酷快乐体的子集,包含 VOICE_SAYS 和 BUBBLE_WORDS 用到的字。
 * Copyright 2018 The ZCOOL KuaiLe Project Authors (https://github.com/googlefonts/zcool-kuaile),
 * SIL Open Font License 1.1(https://openfontlicense.org,仓库根的 NOTICE 里也写着)。由 scripts/gen-bubble-font.mjs 生成,别手改。
 */
/** 这份子集里有的字 */
export const BUBBLE_CHARS = ${JSON.stringify(chars)};
/** woff2,base64(${font.length} 字节) */
export const BUBBLE_FONT = '${font.toString('base64')}';
`);
console.log(`气泡字体:${chars.length} 个字,${font.length} 字节`);
