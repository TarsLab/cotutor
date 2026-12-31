/**
 * 孩子在首页点老师(src/ui/kid/home-view.ts 的气泡,存在 mine.ts)能改的两样:老师的样子、老师站哪边。别的设置都在家长端。
 *
 *   PUT  /api/kid/mine         {tutor, avatar}:avatar 是 /api/kid/home 里这位老师 faces 的 value;或 {hand: 'left' | 'right'}
 *   POST /api/kid/mine/build   {tutor}:要去 figshot 给这位老师搭一个。figshot 存盘直接改 avatar,先把家长自己填的那张记下(avatarOwn)
 *
 * 能挑哪些随 /api/kid/home 下发,不另读。一次只收一样,多出来的键也拒:孩子端不带凭证,这里是 cotutor.json 唯一开给它写的口子。
 */
import { listTutors } from '../../schema/index.ts';
import { patchConfig } from '../workspace.ts';
import type { AppContext, RouteResult } from './app.ts';
import { avatarPatch, keepOwnAvatar } from './avatars.ts';

const BAD: RouteResult = { status: 400, json: { error: 'bad_request' } };

export async function kidMineRoute(method: string, p: string, ctx: AppContext, body: unknown): Promise<RouteResult | null> {
  const build = p === '/api/kid/mine/build';
  if (!build && p !== '/api/kid/mine') return null;
  if (method !== (build ? 'POST' : 'PUT')) return { status: 405, json: { error: 'method_not_allowed' } };
  if (!body || typeof body !== 'object' || Array.isArray(body)) return BAD;
  const b = body as Record<string, unknown>;
  const keys = Object.keys(b).sort().join();
  const tutor = listTutors(ctx.ws.config, { kidOnly: true }).find((t) => t.name === b.tutor)?.name;
  let patch: Record<string, unknown>;
  if (build) {
    if (keys !== 'tutor' || !tutor) return BAD;
    const own = keepOwnAvatar(ctx.ws, tutor);
    if (!own.avatarOwn) return { status: 200, json: { ok: true } };
    patch = { tutors: { [tutor]: own } };
  } else if (keys === 'hand') {
    if (b.hand !== 'left' && b.hand !== 'right') return BAD;
    // 缺省的 right 不写进文件
    patch = { kid: { hand: b.hand === 'left' ? 'left' : null } };
  } else {
    const face = keys === 'avatar,tutor' && tutor ? avatarPatch(ctx.ws, tutor, b.avatar) : null;
    if (!face) return BAD;
    patch = { tutors: { [tutor!]: face } };
  }
  await patchConfig(ctx.ws, patch, { also: ['kid'] });
  await ctx.reload();
  return { status: 200, json: { ok: true } };
}
