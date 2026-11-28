/**
 * 探针别出声:起 Chrome 加 QUIET_ARGS(`--mute-audio`,静 <audio> 与 WebAudio)。
 * 想听声音调试:COTUTOR_PROBE_SOUND=1 node scripts/probe-xxx.mjs
 */
export const LOUD = process.env.COTUTOR_PROBE_SOUND === '1';

export const QUIET_ARGS = LOUD ? [] : ['--mute-audio'];
