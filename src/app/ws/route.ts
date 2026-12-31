/**
 * 实时老师的那条 WebSocket:WS /api/live/<老师>/ws,一次连接一个 LiveCall(call.ts)。
 * serve.ts 的 upgrade 里接一行。没有的、关着的、藏着的老师回 404，实时服务不可用回 503。
 * ?listen=open = 一直听(孩子不用按);缺省按住说。
 */
import type { IncomingMessage } from 'node:http';
import type { Duplex } from 'node:stream';
import { LiveCall, type LiveApp } from '../../runtime/live/call.ts';
import { acceptWebSocket, isUpgrade } from './ws.ts';
import { cookieOf, remoteHttp } from '../http/access.ts';
import { DEVICE_COOKIE } from '../../schema/kid-device.ts';
import type { Bailian } from '../machine/bailian.ts';
import { liveState } from '../machine/model-capabilities.ts';

type LiveContext = LiveApp & { bailian: Bailian };

export interface LiveRouteDeps {
  /** realtime 端点(测试、探针换假的);不给用真的 */
  endpoint?: string;
  env?: NodeJS.ProcessEnv;
  /** 测试:心跳间隔、多久没动静停跳、输入多少 token 换连接 */
  heartbeatMs?: number;
  keepAliveMs?: number;
  swapTokens?: number;
  idleSwapMs?: number;
  echoWaitMs?: number;
  stallMs?: number;
  heardWaitMs?: number;
  idleCutMs?: number;
  maxTakeMs?: number;
  onFinished?(tutor: string, why: string): void;
}

/** 接升级的函数;openCalls = 现在开着几通(serve 看它定这台电脑能不能睡) */
export type LiveUpgrade = ((req: IncomingMessage, socket: Duplex, head: Buffer, ctx: LiveContext) => Promise<boolean>) & { openCalls(): number };

export function makeLiveUpgrade(deps: LiveRouteDeps = {}): LiveUpgrade {
  const open = new Set<LiveCall>();
  const liveUpgrade = async function liveUpgrade(req: IncomingMessage, socket: Duplex, head: Buffer, ctx: LiveContext): Promise<boolean> {
    const m = /^\/api\/live\/([a-z0-9][a-z0-9-]*)\/ws(?:\?.*)?$/.exec(req.url ?? '');
    if (!m || !isUpgrade(req)) return false;
    const tutor = m[1];
    const cfg = ctx.runner.ws.config;
    const refuse = (status: number, why: string): boolean => { socket.end(`HTTP/1.1 ${status} ${why}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`); return true; };
    // upgrade 不经过普通 HTTP 路由。局域网明文连接不能开通话或录像。
    if (remoteHttp(req.socket)) return refuse(403, 'Forbidden');
    const t = cfg.tutors[tutor];
    if (!t || !t.enabled || t.hidden) return refuse(404, 'not live');
    // 只有测试能显式注入端点来模拟故障恢复。家庭请求一律在升级前检查，不新建通话和录像。
    if (!deps.endpoint && liveState(ctx.bailian) !== 'ready') return refuse(503, 'Service Unavailable');
    const env = deps.env ?? ctx.runner.env ?? process.env;
    const endpoint = deps.endpoint ?? (env.COTUTOR_LIVE_ENDPOINT || undefined);
    let call: LiveCall | null = null;
    const sock = acceptWebSocket(req, socket, head, {
      onText: (x) => call?.onText(x),
      onBinary: (b) => call?.onAudio(b),
      onClose: () => call?.onSocketClose(),
    });
    const listen = new URL(req.url ?? '', 'http://x').searchParams.get('listen') === 'open' ? 'open' : 'hold';
    call = new LiveCall(sock, { ctx, tutor, deviceId: cookieOf(req.headers.cookie, DEVICE_COOKIE), listen, endpoint, env, heartbeatMs: deps.heartbeatMs, keepAliveMs: deps.keepAliveMs, swapTokens: deps.swapTokens, idleSwapMs: deps.idleSwapMs, echoWaitMs: deps.echoWaitMs, stallMs: deps.stallMs, heardWaitMs: deps.heardWaitMs, idleCutMs: deps.idleCutMs, maxTakeMs: deps.maxTakeMs, onFinished: (why) => { if (call) open.delete(call); deps.onFinished?.(tutor, why); } });
    open.add(call);
    void call.start();
    return true;
  };
  return Object.assign(liveUpgrade, { openCalls: () => open.size });
}

/** 探针:COTUTOR_LIVE_ENDPOINT 指到假百炼 */
export const liveUpgrade = makeLiveUpgrade();
