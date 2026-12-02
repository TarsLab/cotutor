/**
 * 页面探针用 QUIET_ARGS 启动临时 Chrome，在 macOS 上使用模拟钥匙串。默认静音（<audio> 与 WebAudio）。
 * 想听声音调试:COTUTOR_PROBE_SOUND=1 node scripts/probe-xxx.mjs
 */
import { quietChromeArgs } from '../src/app/cli/chalk/browser.ts';

export const LOUD = process.env.COTUTOR_PROBE_SOUND === '1';

export const QUIET_ARGS = quietChromeArgs(LOUD);
