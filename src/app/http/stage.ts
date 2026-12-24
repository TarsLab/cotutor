/**
 * 舞台包的静态文件:dist/stage/(esbuild 打的 stage.js / stage.css / index.html)+ /stage/fonts/(excalidraw 的字体)。
 * 字体由 build:stage 拷进 dist/stage/fonts/,npm 装的包里没有 excalidraw(它只在打包时用);开发时没打包就从 node_modules 现取。
 * 没打包(开发时没跑 pnpm run build:stage)→ null,页面开重卡舞台时什么都不出现,doctor 点名。
 */
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { readFile, stat } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { KID_LOG_JS } from '../../ui/kid/kid-log.ts';

export const STAGE_DIR = fileURLToPath(new URL('../../../dist/stage/', import.meta.url));

/**
 * excalidraw 的字体目录(dist/prod/fonts/):从包入口现解析,不写死 `../../../node_modules/`——
 * npm 扁平安装时依赖在消费者的 node_modules 里,不在本包下,写死的话装出来的 /stage/fonts/ 全 404。
 */
function excalidrawFontsDir(): string {
  try {
    return join(dirname(createRequire(import.meta.url).resolve('@excalidraw/excalidraw')), 'fonts') + sep;
  } catch {
    return fileURLToPath(new URL('../../../node_modules/@excalidraw/excalidraw/dist/prod/fonts/', import.meta.url));
  }
}

/** 字体目录:舞台包里带了(dist/stage/fonts/)就用它,运行时不要 excalidraw 这个包;没带从 excalidraw 包里取 */
export function fontsDir(stageDir = STAGE_DIR): string {
  const bundled = join(stageDir, 'fonts') + sep;
  return existsSync(bundled) ? bundled : excalidrawFontsDir();
}

export const FONTS_DIR = fontsDir();

export const MIME: Record<string, string> = {
  html: 'text/html; charset=utf-8',
  js: 'text/javascript; charset=utf-8',
  // pdf.js(dist/stage/pdf/):模块、字符映射表、标准字体
  mjs: 'text/javascript; charset=utf-8',
  bcmap: 'application/octet-stream',
  wasm: 'application/wasm',
  pfb: 'application/octet-stream',
  css: 'text/css; charset=utf-8',
  json: 'application/json; charset=utf-8',
  mp3: 'audio/mpeg',
  wav: 'audio/wav',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  svg: 'image/svg+xml',
  woff2: 'font/woff2',
  woff: 'font/woff',
  ttf: 'font/ttf',
};

export const ext = (p: string): string => p.slice(p.lastIndexOf('.') + 1).toLowerCase();

export function stageBuilt(): boolean {
  return existsSync(join(STAGE_DIR, 'stage.js')) && existsSync(join(STAGE_DIR, 'index.html'));
}

export interface StaticFile {
  file: string;
  contentType: string;
}

/** 根目录以内的一个文件(越界、不存在、不是文件 → null) */
export async function fileUnder(root: string, rel: string): Promise<StaticFile | null> {
  const base = resolve(root);
  const file = resolve(base, rel);
  if (!rel || rel.includes('\0') || (file !== base && !file.startsWith(base + sep))) return null;
  const type = MIME[ext(file)];
  if (!type) return null;
  if (!(await stat(file).catch(() => null))?.isFile()) return null;
  return { file, contentType: type };
}

let versionCache: { stamp: string; hash: string } | null = null;

/** 将实际 JS、CSS 的内容版本放进舞台地址和录像；文件未动时只检查元数据。 */
export async function stageVersion(): Promise<string> {
  const files = ['stage.js', 'stage.css'].map(name => join(STAGE_DIR, name));
  const stats = await Promise.all(files.map(f => stat(f).catch(() => null)));
  if (!stats[0]) return '0';
  const stamp = stats.map(s => s && [s.size, s.mtimeMs].join('/')).join('|');
  if (versionCache?.stamp === stamp) return versionCache.hash;
  const hash = createHash('sha256');
  for (const [i, file] of files.entries()) if (stats[i]) hash.update(await readFile(file));
  versionCache = { stamp, hash: hash.digest('hex').slice(0, 12) };
  return versionCache.hash;
}

/** /stage/ 的 index.html,stage.js / stage.css 带上版本;调用方当 html 发(不缓存)。没打包 → null */
export async function stageIndex(): Promise<string | null> {
  const html = await readFile(join(STAGE_DIR, 'index.html'), 'utf8').catch(() => null);
  if (html === null) return null;
  const v = await stageVersion();
  // 舞台开在 iframe 里,自己装孩子端流水的出错监听(kid-log.ts):只记出错,不报打开
  const log = `<script>${KID_LOG_JS}  kidLog.start({ page: 'stage', mode: 'stage', v: '${v}' });\n</script>\n`;
  return html.replace('<script', () => `${log}<script`).replace('/stage/stage.js', `/stage/stage.js?v=${v}`).replace('/stage/stage.css', `/stage/stage.css?v=${v}`);
}

/** /stage/ → index.html;/stage/stage.js|css;/stage/fonts/<路径> → excalidraw 的字体目录 */
export async function stageAsset(pathname: string): Promise<StaticFile | null> {
  if (!pathname.startsWith('/stage/')) return null;
  const rel = pathname.slice('/stage/'.length);
  if (rel.startsWith('fonts/')) return fileUnder(FONTS_DIR, rel.slice('fonts/'.length));
  return fileUnder(STAGE_DIR, rel === '' ? 'index.html' : rel);
}

/** 课包文件 /api/bundles/<id>/<路径> → <bundles>/<id>/<路径>(id 只认小写字母数字连字符) */
export async function bundleAsset(bundlesDir: string, pathname: string): Promise<StaticFile | null> {
  const m = /^\/api\/bundles\/([a-z0-9][a-z0-9-]*)\/(.+)$/.exec(pathname);
  if (!m) return null;
  return fileUnder(join(bundlesDir, m[1]), m[2]);
}
