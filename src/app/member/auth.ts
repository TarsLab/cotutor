/** 家长页面和 CLI 共用。浏览器只拿确认链接，配对秘密留在发起进程，设备会话按服务地址隔离。 */
import { createHash } from 'node:crypto';
import { mkdir, rm } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { z } from 'zod';
import { GuideWithdrawalSchema, MemberClaimSchema, MemberDeviceKey, MemberErrorSchema, MemberPairSchema, MemberRefreshSchema, MemberStatusSchema, MemberToken, type MemberStatus } from '../../schema/member.ts';
import { readOptional, writeJson } from './files.ts';

const endpoint = 'https://cotutor-env-d2g0rrl8m08d46dec-1257277811.ap-shanghai.app.tcloudbase.com/cotutor-beta';
const accessOnly = z.strictObject({ base: z.string(), token: MemberToken });
const saved = z.union([accessOnly.extend({ refreshToken: MemberToken, deviceId: z.uuid() }), accessOnly]);
// 设备标识只让云端认出常用电脑，没有登录权限。退出、过期和改密只清除当前会话。
const remembered = z.strictObject({ base: z.string(), deviceKey: MemberDeviceKey });
type Credential = z.infer<typeof saved>;
const local = (url: URL) => ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname);
export function memberHttpUrl(value: string): URL {
  const url = new URL(value);
  if (url.username || url.password || !(url.protocol === 'https:' || (url.protocol === 'http:' && local(url)))) throw new Error('会员服务和下载地址需要 HTTPS，本机可用 HTTP。');
  return url;
}

function target() {
  const url = memberHttpUrl(process.env.COTUTOR_MEMBER_URL || endpoint);
  if ((!local(url) && url.href.replace(/\/+$/, '') !== endpoint) || url.search || url.hash || !/^\/[A-Za-z0-9_./-]*$/.test(url.pathname)) {
    throw new Error('会员服务只支持官方地址或本机测试地址。');
  }
  const base = url.href.replace(/\/+$/, '');
  const dir = join(homedir(), '.config', 'cotutor', 'member-sessions');
  const stem = join(dir, createHash('sha256').update(base).digest('hex'));
  return { base, dir, file: stem + '.json', deviceFile: stem + '.device' };
}
type Target = ReturnType<typeof target>;

function readRecord(file: string) {
  return readOptional(file).catch(e => {
    if (e instanceof SyntaxError) return null;
    throw e;
  });
}
async function readCredential(t: Target): Promise<Credential | null> {
  const parsed = saved.safeParse(await readRecord(t.file));
  return parsed.success && parsed.data.base === t.base ? parsed.data : null;
}
/** 本机目录缓存和后台更新用它区分登录。新设备会话按同一登录的固定标识区分，兼容没有设备标识的老凭据。 */
export async function memberCacheScope() {
  const login = await readCredential(target());
  if (!login) return null;
  return createHash('sha256').update(login.base).update('\0').update('deviceId' in login ? login.deviceId : login.token).digest('hex');
}
async function readDeviceKey(t: Target) {
  const parsed = remembered.safeParse(await readRecord(t.deviceFile));
  return parsed.success && parsed.data.base === t.base ? parsed.data.deviceKey : undefined;
}

// 不同孩子的服务和 CLI 可能同时续期。异步等写锁，让同进程的持锁请求也能继续走网络。
async function withLock<T>(t: Target, run: () => Promise<T>): Promise<T> {
  const { DatabaseSync } = await import('node:sqlite');
  await mkdir(t.dir, { recursive: true, mode: 0o700 });
  const lock = new DatabaseSync(join(t.dir, 'lock.sqlite'));
  try {
    const deadline = Date.now() + 26_000;
    for (;;) {
      try { lock.exec('BEGIN IMMEDIATE'); break; }
      catch (e) {
        if ((e as {errcode?: number}).errcode !== 5) throw e;
        if (Date.now() >= deadline) throw new Error('另一处正在更新登录，请稍后重试。');
        await delay(50);
      }
    }
    return await run();
  } finally { lock.close(); }
}

export class MemberRequestError extends Error {
  status: number;
  reason: string;
  constructor(status: number, reason: string, message: string) {
    super(message);
    this.status = status;
    this.reason = reason;
  }
}

export class GuideWithdrawn extends MemberRequestError {
  readonly revisions: number[];
  constructor(revisions: number[]) {
    super(410, 'guide_withdrawn', '当前讲稿已撤回。');
    this.revisions = revisions;
  }
}

const errors: Record<string, string> = {
  invalid_label: '请用 1 至 32 个汉字、字母或数字为电脑命名。',
  invalid_pair: '确认信息无效，请重新发起登录。',
  unauthorized: '这台电脑已退出，请重新登录。',
  membership_expired: '会员已到期，已装的内容仍可继续使用。',
  book_not_owned: '这一册的讲解还没有开通，已装的内容仍可继续使用。',
  expired: '确认链接已过期或已用过，请重新登录。',
  slot_changed: '登录位置有变化，请重新登录并核对电脑名称。',
  switch_limited: '换机次数已达上限，请稍后重试。已登录的电脑仍可使用。',
  selection_required: '两台电脑都已登录，请在浏览器中选择要退出的电脑。',
  route_missing: '会员服务暂未提供此内容。',
};
const network = () => new MemberRequestError(503, 'network', '连不上会员服务，请检查网络后重试。');
async function call(t: Target, path: string, body?: unknown, token?: string) {
  let res: Response;
  try {
    res = await fetch(t.base + path, {
      method: body ? 'POST' : 'GET', redirect: 'error', signal: AbortSignal.timeout(path.startsWith('/v1/items/') ? 30_000 : 12_000),
      headers: {
        ...(token ? { Authorization: 'Bearer ' + token } : {}),
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...(!body && path.startsWith('/v1/guides/') ? { 'X-Cotutor-Guide-Delivery': 'batch' } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
  } catch { throw network(); }
  const reply: unknown = await res.json().catch(() => {
    // 连接可能在收到响应头后才断开，此时云端同样可能已完成轮换。
    if (res.ok && path === '/api/refresh') throw network();
    return null;
  });
  if (!res.ok) {
    if (res.status === 410 && token && !body) {
      const parsed = GuideWithdrawalSchema.safeParse(reply);
      const url = new URL(path, t.base);
      if (parsed.success) {
        const { source, extractor, revision, withdrawn } = parsed.data;
        if (['guides', 'page-guides', 'programs'].some(type => url.pathname === '/v1/' + type + '/v4/' + extractor + '/' + source + '.json') &&
            url.searchParams.get('current') === String(revision)) throw new GuideWithdrawn(withdrawn);
      }
    }
    const err = MemberErrorSchema.safeParse(reply);
    const reason = err.success ? err.data.reason : 'service';
    if (reason === 'switch_limited' && err.success && err.data.retryAt) {
      const at = new Date(Math.ceil(Date.parse(err.data.retryAt) / 1000) * 1000);
      const time = at.toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai', hourCycle: 'h23' });
      throw new MemberRequestError(res.status, reason, '换机次数已达上限。请在 ' + time + '（北京时间）后重试。已登录的电脑仍可使用。');
    }
    const message = Object.hasOwn(errors, reason) ? errors[reason] : err.success && !path.startsWith('/api/') ? err.data.message : '';
    throw new MemberRequestError(res.status, reason, message || '会员服务暂时没有返回结果。');
  }
  return { status: res.status, reply };
}

const unauthorized = () => new MemberRequestError(401, 'unauthorized', errors.unauthorized);
const denied = (e: unknown) => e instanceof MemberRequestError && e.status === 401 &&
  (e.reason === 'unauthorized' || e.reason === 'access_expired');
function sameLogin(a: Credential, b: Credential) {
  return 'deviceId' in a && 'deviceId' in b ? a.deviceId === b.deviceId : a.token === b.token;
}
function currentDevice(result: MemberStatus) {
  const devices = result.devices.filter(d => d.current);
  if (devices.length !== 1) throw new Error('无法确认这台电脑的登录状态。');
  return devices[0];
}

// 在写锁内重读。遇到别的进程已经完成轮换，复用新令牌；退出、换户时绝不替新登录发出旧请求。
async function refresh(t: Target, failed: Credential): Promise<Credential> {
  const current = await readCredential(t);
  if (!current || !sameLogin(failed, current)) throw unauthorized();
  if (current.token !== failed.token) return current;
  if (!('refreshToken' in current)) throw unauthorized();

  const rotate = () => call(t, '/api/refresh', { refreshToken: current.refreshToken });
  // 服务器可能已经轮换，但响应在途中丢失。以同一刷新令牌在幂等窗口内补发一次。
  const { reply } = await rotate().catch(e => {
    if (e instanceof MemberRequestError && e.reason === 'network') return rotate();
    throw e;
  });
  const next = MemberRefreshSchema.safeParse(reply);
  if (!next.success || currentDevice(next.data).id !== current.deviceId) throw network();
  const updated = { ...current, token: next.data.token, refreshToken: next.data.refreshToken };
  await writeJson(t.file, updated);
  return updated;
}

async function forgetIfCurrent(t: Target, credential: Credential) {
  await withLock(t, async () => {
    if ((await readCredential(t))?.token === credential.token) await rm(t.file, { force: true });
  });
}

// 每次会员请求最多续期并重试一次。会员到期、网络故障或网关临时错误不能清除登录。
async function authenticated(t: Target, initial: Credential, path: string, body?: unknown) {
  let current = initial;
  try {
    try { return await call(t, path, body, current.token); }
    catch (e) {
      if (!denied(e)) throw e;
      current = await withLock(t, () => refresh(t, initial));
      return await call(t, path, body, current.token);
    }
  } catch (e) {
    if (!denied(e)) throw e;
    await forgetIfCurrent(t, current);
    throw unauthorized();
  }
}

export async function memberRequest() {
  const t = target(), login = await readCredential(t);
  if (!login) throw new MemberRequestError(401, 'missing_session', '本机尚未登录，请先在家长端登录或运行 cotutor member login。');
  return async (path: string, body?: unknown) => {
    const latest = await readCredential(t);
    if (!latest || !sameLogin(login, latest)) throw unauthorized();
    return (await authenticated(t, latest, path, body)).reply;
  };
}

function summary(result: MemberStatus) {
  const current = currentDevice(result);
  return {
    loggedIn: true as const, label: current.label, active: result.active, slots: result.devices.length,
    coverageEnd: result.coverageEnd, betaEnd: result.betaEnd,
    sessionExpiresAt: result.sessionExpiresAt, sessionMaxEnd: result.sessionMaxEnd,
    ...(result.books ? { books: result.books } : {}),
  };
}
const loggedOut = { loggedIn: false, active: false } as const;
export async function memberStatus() {
  const t = target(), current = await readCredential(t);
  if (!current) return loggedOut;
  try {
    const { reply } = await authenticated(t, current, '/v1/me');
    return summary(MemberStatusSchema.parse(reply));
  } catch (e) {
    if (!denied(e)) throw e;
    return loggedOut;
  }
}

export async function logoutMember() {
  const t = target(), current = await readCredential(t);
  if (!current) return loggedOut;
  try {
    const { reply } = await authenticated(t, current, '/api/logout', {});
    if (!z.object({ loggedOut: z.literal(true) }).safeParse(reply).success) throw network();
    await withLock(t, async () => {
      const latest = await readCredential(t);
      if (latest && sameLogin(current, latest)) await rm(t.file, { force: true });
    });
  } catch (e) {
    if (!denied(e)) throw e;
  }
  return loggedOut;
}

export async function startMemberLogin(label = '家庭电脑') {
  if (!/^[\p{L}\p{N} ._()-]{1,32}$/u.test(label) || !label.trim()) throw new Error(errors.invalid_label);
  const already = '这台电脑已登录，切换家庭前请先退出。';
  if ((await memberStatus()).loggedIn) throw new Error(already);
  const t = target();
  // 首次发起登录的进程先把服务端签发的标识落盘，另一孩子的服务或 CLI 共用同一台电脑。
  const { ticket, secret, link, check, expires, deviceKey } = await withLock(t, async () => {
    if (await readCredential(t)) throw new Error(already);
    const previous = await readDeviceKey(t);
    const { reply } = await call(t, '/api/pair', { client: 'cli', label: label.trim(), deviceKey: previous });
    const pair = MemberPairSchema.parse(reply);
    if (![t.base + '#pair=' + pair.ticket, t.base + '/#pair=' + pair.ticket].includes(pair.link)) throw new Error('会员确认链接与服务地址不一致。');
    if (pair.deviceKey && pair.deviceKey !== previous) await writeJson(t.deviceFile, { base: t.base, deviceKey: pair.deviceKey });
    return pair;
  });
  const deadline = Math.min(expires * 1000, Date.now() + 120_000);
  const claim = async () => withLock(t, async () => {
    if (Date.now() >= deadline) throw new MemberRequestError(410, 'expired', errors.expired);
    if (await readCredential(t)) throw new Error('这台电脑已经登录，请刷新登录状态。');
    if (deviceKey && await readDeviceKey(t) !== deviceKey) throw new Error('本机设备标识已变更，请重新发起登录。');
    const result = await call(t, '/api/claim', { ticket, secret });
    if (result.status === 202) return null;
    const data = MemberClaimSchema.parse(result.reply);
    const state = summary(data);
    const credential = { base: t.base, token: data.token,
      ...(data.refreshToken ? { refreshToken: data.refreshToken, deviceId: currentDevice(data).id } : {}),
    };
    try { await writeJson(t.file, credential); }
    catch (e) {
      await call(t, '/api/logout', {}, data.token).catch(() => undefined);
      throw e;
    }
    return state;
  });
  return { link, check, expires: deadline / 1000, claim };
}
