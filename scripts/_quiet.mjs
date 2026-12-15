/**
 * 页面探针用 QUIET_ARGS 启动临时 Chrome，在 macOS 上使用模拟钥匙串。默认静音（<audio> 与 WebAudio）。
 * 想听声音调试:COTUTOR_PROBE_SOUND=1 node scripts/probe-xxx.mjs
 */
import { quietChromeArgs } from '../src/app/cli/chalk/browser.ts';

export const LOUD = process.env.COTUTOR_PROBE_SOUND === '1';

// WebKit 没有 Chrome 的启动参数。两种引擎默认拿同样的等长静音，保留寻址、倍速和逐字时间。
export const PROBE_WAV = LOUD ? 'tone' : 'silent';

export const QUIET_ARGS = quietChromeArgs(LOUD);
