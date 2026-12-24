/**
 * 孩子端四个页面探针各起一个临时 Chrome。不同工作区可能同时验收，
 * 从本次用户目录读 Chrome 自己选定的端口，避免接到另一份测试的标签页。
 */
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { spawn } from './_guard.mjs';
import { QUIET_ARGS } from './_quiet.mjs';

export function probeChrome(tmp, { hideScrollbars = true } = {}) {
  const chrome = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
  const profile = join(tmp, 'chrome');
  const browser = spawn(chrome, [
    ...QUIET_ARGS, '--headless=new', '--disable-gpu', '--no-sandbox', ...(hideScrollbars ? ['--hide-scrollbars'] : []),
    '--autoplay-policy=no-user-gesture-required', '--remote-debugging-port=0', '--window-size=1180,820',
    '--user-data-dir=' + profile, 'about:blank',
  ], { stdio: 'ignore' });

  async function connect() {
    for (let i = 0; i < 40; i++) {
      if (browser.exitCode !== null || browser.signalCode !== null) throw new Error('Chrome 已退出');
      let url;
      try {
        const file = await readFile(join(profile, 'DevToolsActivePort'), 'utf8');
        const port = Number(file.split('\n')[0]);
        const list = await (await fetch('http://127.0.0.1:' + port + '/json')).json();
        url = list.find(t => t.type === 'page')?.webSocketDebuggerUrl;
      } catch { /* 文件、调试服务和首个标签页依次就绪。 */ }
      if (url) {
        const ws = new WebSocket(url);
        await new Promise((resolve, reject) => {
          ws.onopen = resolve;
          ws.onerror = () => reject(new Error('Chrome 调试连接失败'));
        });
        return ws;
      }
      await sleep(250);
    }
    throw new Error('Chrome 没起来');
  }
  return { browser, connect };
}
