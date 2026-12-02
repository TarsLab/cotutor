/**
 * 做课包用的浏览器:起本机的 Chrome(无头、自己的临时 profile,不碰平时用的那个),
 * 走 DevTools 协议(CDP)开页面、等、取值、截图。不另装浏览器:烤画面、截图与孩子端是同一种渲染就够。
 * 每条命令都有超时(回包不来就报错,不挂着);收尾杀进程、删临时 profile,出错也在 finally 里收(scripts/_guard.mjs 那次的教训:无头 Chrome 挂了两天)。
 * Chrome 在哪:环境变量 CHROME > macOS 的 /Applications/Google Chrome.app > Windows 的 Chrome、再 Edge(装在 Program Files 或自己的 AppData 下,不在 PATH 里)
 * > PATH 里的 google-chrome / chromium(Windows 带 .exe)。Edge 是 Windows 10/11 自带的 Chromium,CDP 一样,烤出的画面一字不差(2026-11-02 在 Windows 上对过)。
 */
import { spawn, type ChildProcess } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';
import { UsageError } from '../../../shared/errors.ts';

const MAC_CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const PATH_NAMES = ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser'];
/** Windows:先 Chrome 后 Edge,每样依次看全机装的、32 位的、只给自己装的 */
const WIN_BROWSERS = [['Google', 'Chrome', 'Application', 'chrome.exe'], ['Microsoft', 'Edge', 'Application', 'msedge.exe']];
const WIN_ROOTS = ['ProgramFiles', 'ProgramFiles(x86)', 'LOCALAPPDATA'];
/** 一条 CDP 命令最多等多久 */
const SEND_MS = 60_000;

/** 课包、录像和页面探针都用临时 Chrome。macOS 即使另设 profile 也会请求登录钥匙串，验收时用模拟钥匙串即可。 */
export function quietChromeArgs(sound = false, platform: NodeJS.Platform = process.platform): string[] {
  const args = sound ? [] : ['--mute-audio'];
  if (platform === 'darwin') args.push('--use-mock-keychain');
  return args;
}

/** 本机 Chrome(Windows 上没有 Chrome 就是 Edge)的可执行文件;找不到 null */
export function chromePath(env: NodeJS.ProcessEnv = process.env, platform: NodeJS.Platform = process.platform): string | null {
  const set = env.CHROME?.trim();
  if (set) return existsSync(set) ? set : null;
  if (platform === 'darwin' && existsSync(MAC_CHROME)) return MAC_CHROME;
  if (platform === 'win32') {
    for (const parts of WIN_BROWSERS) {
      for (const root of WIN_ROOTS) {
        const dir = env[root];
        if (dir && existsSync(join(dir, ...parts))) return join(dir, ...parts);
      }
    }
  }
  const exe = platform === 'win32' ? '.exe' : '';
  for (const dir of (env.PATH ?? '').split(delimiter)) {
    for (const name of PATH_NAMES) if (dir && existsSync(join(dir, name + exe))) return join(dir, name + exe);
  }
  return null;
}

export interface Page {
  goto(url: string): Promise<void>;
  /** 轮询到页面里这个表达式为真;超时报错 */
  waitFor(expr: string, timeoutMs?: number): Promise<void>;
  evaluate<T>(expr: string): Promise<T>;
  /** 截一个元素(CSS 选择器)那一块,png */
  screenshot(selector: string): Promise<Buffer>;
}

/** Chrome 起来时在 stderr 报 DevTools 的地址 */
function devtoolsUrl(chrome: ChildProcess): Promise<string> {
  return new Promise((resolve, reject) => {
    let err = '';
    const timer = setTimeout(() => reject(new Error(`Chrome 15 秒没起来:${err.trim().slice(-300)}`)), 15_000);
    chrome.stderr?.on('data', (d: Buffer) => {
      err += d.toString();
      const m = /DevTools listening on (ws:\/\/\S+)/.exec(err);
      if (m) { clearTimeout(timer); resolve(m[1]); }
    });
    chrome.once('error', (e) => { clearTimeout(timer); reject(e); });
    chrome.once('exit', (code) => { clearTimeout(timer); reject(new Error(`Chrome 退出了(${code}):${err.trim().slice(-300)}`)); });
  });
}

type Send = (method: string, params?: Record<string, unknown>, sessionId?: string) => Promise<Record<string, unknown>>;

async function connect(url: string): Promise<{ send: Send; close(): void }> {
  const ws = new WebSocket(url);
  await new Promise<void>((resolve, reject) => {
    ws.addEventListener('open', () => resolve(), { once: true });
    ws.addEventListener('error', () => reject(new Error('连不上 Chrome 的 DevTools')), { once: true });
  });
  let seq = 0;
  const pending = new Map<number, { resolve(v: Record<string, unknown>): void; reject(e: Error): void; timer: NodeJS.Timeout }>();
  ws.addEventListener('message', (e) => {
    const m = JSON.parse(String(e.data)) as { id?: number; result?: Record<string, unknown>; error?: { message: string } };
    const p = m.id === undefined ? undefined : pending.get(m.id);
    if (!p) return;
    pending.delete(m.id!);
    clearTimeout(p.timer);
    if (m.error) p.reject(new Error(m.error.message));
    else p.resolve(m.result ?? {});
  });
  const send: Send = (method, params = {}, sessionId) =>
    new Promise((resolve, reject) => {
      const id = ++seq;
      const timer = setTimeout(() => { pending.delete(id); reject(new Error(`Chrome 没回 ${method}(${SEND_MS / 1000} 秒)`)); }, SEND_MS);
      pending.set(id, { resolve, reject, timer });
      ws.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }));
    });
  return {
    send,
    close() {
      for (const p of pending.values()) { clearTimeout(p.timer); p.reject(new Error('关了')); }
      pending.clear();
      ws.close();
    },
  };
}

/** 起一个 Chrome、开一页交给 fn;不论成败都收干净 */
export async function withBrowser<T>(fn: (page: Page) => Promise<T>, opts: { width?: number; height?: number; env?: NodeJS.ProcessEnv } = {}): Promise<T> {
  const bin = chromePath(opts.env);
  if (!bin) throw new UsageError('找不到 Chrome:装 Google Chrome,或环境变量 CHROME 指到 Chrome / Chromium / Edge 的可执行文件');
  const width = opts.width ?? 1280;
  const height = opts.height ?? 960;
  const profile = await mkdtemp(join(tmpdir(), 'cotutor-chalk-'));
  const chrome = spawn(bin, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', ...quietChromeArgs(), '--hide-scrollbars', `--user-data-dir=${profile}`, '--remote-debugging-port=0', `--window-size=${width},${height}`, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  try {
    const cdp = await connect(await devtoolsUrl(chrome));
    try {
      const { targetId } = await cdp.send('Target.createTarget', { url: 'about:blank' });
      const { sessionId } = await cdp.send('Target.attachToTarget', { targetId, flatten: true });
      const s = (method: string, params?: Record<string, unknown>): Promise<Record<string, unknown>> => cdp.send(method, params, String(sessionId));
      await s('Page.enable');
      await s('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
      const evaluate = async <T>(expression: string): Promise<T> => {
        const r = (await s('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })) as { result?: { value?: unknown }; exceptionDetails?: { exception?: { description?: string }; text?: string } };
        if (r.exceptionDetails) throw new Error(`页面里出错:${r.exceptionDetails.exception?.description ?? r.exceptionDetails.text ?? '?'}`);
        return r.result?.value as T;
      };
      const page: Page = {
        async goto(url) {
          const r = await s('Page.navigate', { url });
          if (typeof r.errorText === 'string' && r.errorText) throw new Error(`打不开 ${url}:${r.errorText}`);
        },
        async waitFor(expr, timeoutMs = 30_000) {
          const until = Date.now() + timeoutMs;
          while (!(await evaluate<boolean>(`Boolean(${expr})`).catch(() => false))) {
            if (Date.now() > until) throw new Error(`页面 ${timeoutMs / 1000} 秒没好(${expr})`);
            await new Promise((r) => setTimeout(r, 100));
          }
        },
        evaluate,
        async screenshot(selector) {
          const box = await evaluate<{ x: number; y: number; width: number; height: number } | null>(`(() => { const el = document.querySelector(${JSON.stringify(selector)}); if (!el) return null; const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height }; })()`);
          if (!box || box.width < 1 || box.height < 1) throw new Error(`页面里没有 ${selector}`);
          const r = await s('Page.captureScreenshot', { format: 'png', clip: { ...box, scale: 1 } });
          return Buffer.from(String(r.data), 'base64');
        },
      };
      return await fn(page);
    } finally {
      cdp.close();
    }
  } finally {
    chrome.kill();
    await Promise.race([new Promise((r) => (chrome.exitCode !== null || chrome.signalCode !== null ? r(null) : chrome.once('exit', r))), new Promise((r) => setTimeout(r, 3000))]);
    await rm(profile, { recursive: true, force: true }).catch(() => {});
  }
}
