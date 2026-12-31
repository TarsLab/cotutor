/**
 * 孩子首页和模型入口共用的能力判断。每次取当前配置，家长换 key 或老师换运行时后不用重启。
 * 这里只答能不能发起新的模型请求。已装录音、纸笔和本地判题各自按材料决定。
 */
import { ttsModelOf, ttsTarget, type TtsOptions } from '../../media/tts.ts';
import { cardVoice } from '../../schema/index.ts';
import type { Runner } from '../../runtime/runner.ts';
import type { Bailian } from './bailian.ts';

type Context = { runner: Runner; bailian: Bailian };
export interface ModelCapabilities {
  live: boolean;
  /** 实时老师的状态，不含凭据或模型原始报错。 */
  state: 'unconfigured' | 'blocked' | 'offline' | 'ready';
  vision: boolean;
  tts: boolean;
  bookkeep: boolean;
}

/** 业务空间只在实时老师和按量配音时必需。缺少业务空间不能一并关闭看图和记账。 */
export function canUsePayg(bailian: Bailian): boolean {
  return !bailian.blocked() && bailian.trouble()?.kind !== 'network';
}

export function liveState(bailian: Bailian): ModelCapabilities['state'] {
  if (!bailian.status().ready) return 'unconfigured';
  if (bailian.blocked()) return 'blocked';
  return canUsePayg(bailian) ? 'ready' : 'offline';
}

/** 缺凭据或服务不可用时，精确缓存仍能播放。试音须按实际选中的音色判断。 */
export function speechOptions({ runner, bailian }: Context, voice: string, cached = false): TtsOptions {
  const env = runner.env ?? process.env;
  if (cached) return { cacheDir: runner.ws.dirs.tts, env, cacheOnly: true };
  const target = ttsTarget(ttsModelOf(voice), env);
  const cacheOnly = 'error' in target || (!target.plan && !env.COTUTOR_TTS_ENDPOINT?.trim() && !canUsePayg(bailian));
  return { cacheDir: runner.ws.dirs.tts, env, cacheOnly };
}

export function modelCapabilities(ctx: Context, tutor: string): ModelCapabilities {
  const { runner, bailian } = ctx;
  const state = liveState(bailian);
  const voice = cardVoice(runner.ws.config.tutors, tutor);
  return {
    state, live: state === 'ready', vision: runner.canLook(),
    tts: Boolean(voice && !speechOptions(ctx, voice).cacheOnly),
    bookkeep: runner.canBookkeep(tutor),
  };
}
