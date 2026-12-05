/**
 * 孩子端的 CDP 验收使用临时 workspace 的真实 HTTP 和 WebSocket 服务。probe-layout 看课页上的逐句动作与刷新续课，probe-play 对照字幕、打字、转屏和录像只读，
 * probe-home 检查三种屏幕的页签、原生停靠、续着的册和进门,probe-hanzi-card 看老师写给孩子看的田字格(贴着圈的那一处、拼音、收起、白纸页)。
 * 需要本机 Chrome。CHROME 可指定路径，COTUTOR_SKIP_PROBES=1 可跳过。
 */
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { check, done } from './_check.ts';

const chrome = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
if (process.env.COTUTOR_SKIP_PROBES === '1') { console.log('skip:COTUTOR_SKIP_PROBES=1,探针不跑'); done(); }
if (!existsSync(chrome)) { console.log(`skip:没有 Chrome(${chrome}),探针不跑;装了 Chrome 或 export CHROME=<路径> 再跑`); done(); }

const scripts = fileURLToPath(new URL('../scripts/', import.meta.url));
for (const name of ['probe-layout', 'probe-play', 'probe-home', 'probe-hanzi-card']) {
  const r = spawnSync(process.execPath, [`${scripts}${name}.mjs`], { encoding: 'utf8', timeout: 180_000, env: { ...process.env, COTUTOR_PROBE_TIMEOUT: '150' } });
  const out = `${r.stdout ?? ''}${r.stderr ?? ''}`;
  const ok = r.status === 0 && out.includes('全过');
  check(`${name}:全过`, ok, ok ? '' : `exit ${r.status}${r.signal ? ` ${r.signal}` : ''}\n${out.trim().split('\n').slice(-40).join('\n')}`);
}
done();
