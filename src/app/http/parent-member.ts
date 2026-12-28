/**
 * 家长「设置 → 会员内容」。浏览器只与当前孩子的服务通信。自动检查不下载课本包。
 * GET    /api/parent/member               设备状态、教材匹配依据、已装的套与实际孩子首页入口
 * POST   /api/parent/member/login/start   {label} 获取短时确认链接和本机请求编号
 * POST   /api/parent/member/login/poll    {attemptId} 由本机向云端领取，等待中返回 202
 * POST   /api/parent/member/login/cancel  {attemptId} 立即清除本机配对秘密
 * POST   /api/parent/member/logout        {} 退出当前电脑，覆盖同一系统用户下的所有孩子
 * POST   /api/parent/member/catalog     {} 查询当前孩子可下载的套
 * POST   /api/parent/member/pull        {id} 安装或更新一套，保留家长的修改
 * POST   /api/parent/member/textbooks   {} 手动刷新目录，在本机比对原件和安装状态
 * POST   /api/parent/member/textbooks/check {} 检查更新，24 小时内沿用目录，离线可读旧目录
 * POST   /api/parent/member/textbooks/preview {source,sha256} 只取样课和试听片段，无需原件
 * POST   /api/parent/member/textbooks/install {source,sha256} 按原件与成品双指纹首次安装
 * POST   /api/parent/member/textbooks/compare {source,sha256} 比对底稿、现用分块和新版
 * POST   /api/parent/member/textbooks/update {source,sha256,token,take} 仅在 take 指定的冲突页采用新版
 * POST   /api/parent/member/textbooks/rollback {source,token} 本机恢复更新前的分块
 */
import { z } from 'zod';
import { MemberId } from '../../schema/member.ts';
import { MemberTextbookSchema } from '../../schema/zone-pack.ts';
import { compareMemberTextbook, installMemberTextbook, listMemberTextbooks, previewMemberTextbook, updateMemberTextbook } from '../textbook-download.ts';
import { rollbackBasicZonePack, ZoneInstallConflict, ZoneMergeConflict } from '../../memory/textbook-install.ts';
import { kidHomeView } from '../../runtime/home/store.ts';
import { PACKAGE_VERSION } from '../cli/skeleton.ts';
import { randomUUID } from 'node:crypto';
import { startMemberLogin, logoutMember, memberStatus } from '../member/auth.ts';
import { memberBooks, memberMessage, MemberRequestError, memberSession } from '../member/client.ts';
import { readMemberSources, recordedMemberParts } from '../member/install.ts';
import type { AppContext, RouteResult } from './app.ts';

const start = z.strictObject({ label: z.string().trim().min(1).max(32).optional() });
const attempt = z.strictObject({ attemptId: z.uuid() });
type Pair = Awaited<ReturnType<typeof startMemberLogin>>;
const pending = new WeakMap<AppContext, { id: string; pair: Pair; polling: boolean }>();
const selection = z.strictObject({ id: MemberId });
const bookSelection = MemberTextbookSchema.pick({ source: true, sha256: true });
const token = z.string().regex(/^[0-9a-f]{64}$/);
const bookUpdate = bookSelection.extend({ token, take: z.array(z.int().positive()).refine(pages => new Set(pages).size === pages.length) });
const bookRollback = bookSelection.pick({ source: true }).extend({ token });
const empty = z.strictObject({});
const bad = (message: string): RouteResult => ({ status: 400, json: { error: 'bad_request', message } });

async function installedItems({ ws, now }: AppContext) {
  const sources = await readMemberSources(ws);
  const records = Object.entries(sources.items);
  if (!records.length) return [];
  const pages = await kidHomeView(ws, now(), false);
  return records.map(([id, record]) => {
    const parts = recordedMemberParts(ws, record.files);
    let lectureUnavailable = false;
    const paths = parts.flatMap(part => {
      const found = [];
      for (const page of pages) {
        const button = page.buttons.find(b => b.kind === 'lecture' ? part.kind !== 'workbook' && b.bundle === part.name : part.kind === 'workbook' && b.workbook === part.name);
        if (button) found.push({ kind: part.kind, tutor: ws.config.tutors[page.tutor].display, label: button.label });
      }
      if (part.kind !== 'workbook' && !found.length) lectureUnavailable = true;
      return found;
    });
    const lectures = paths.filter(p => p.kind !== 'workbook');
    const openings = lectures.length ? lectures : paths;
    const title = record.title ?? openings[0]?.label ?? parts.find(p => p.kind === 'workbook')?.name ?? id;
    return { id, title, version: record.version, parts, openings, lectureUnavailable };
  }).sort((a, b) => a.title.localeCompare(b.title, 'zh'));
}

export async function parentMemberRoute(method: string, url: URL, ctx: AppContext, body: unknown): Promise<RouteResult> {
  if (url.search) return bad('会员操作只使用当前孩子的设置。');
  const path = url.pathname.slice('/api/parent/member'.length);
  try {
    if (path === '' && method === 'GET') {
      const [session, match, installed] = await Promise.all([
        memberStatus().catch(e => ({ active: false, problem: memberMessage(e) })),
        memberBooks(ctx.ws, ctx.now()), installedItems(ctx),
      ]);
      const kid = ctx.ws.config.kid;
      return { status: 200, json: { title: ctx.ws.config.title, child: kid.name?.trim() || kid.slug, session, match, installed } };
    }
    if (path === '/login/start' && method === 'POST') {
      const input = start.safeParse(body);
      if (!input.success) return bad('请填写电脑名称。');
      const pair = await startMemberLogin(input.data.label);
      const id = randomUUID();
      pending.set(ctx, { id, pair, polling: false });
      setTimeout(() => {
        if (pending.get(ctx)?.id === id) pending.delete(ctx);
      }, 120_000).unref();
      return { status: 200, json: { attemptId: id, link: pair.link, expires: pair.expires, check: pair.check } };
    }
    if ((path === '/login/poll' || path === '/login/cancel') && method === 'POST') {
      const input = attempt.safeParse(body);
      if (!input.success) return bad('缺少登录请求编号。');
      const current = pending.get(ctx);
      if (!current || current.id !== input.data.attemptId) return { status: 410, json: { error: 'expired', message: '请重新发起登录。' } };
      if (current.polling) return { status: 409, json: { error: 'busy', message: '正在确认登录，请稍后再试。' } };
      if (path === '/login/cancel') {
        pending.delete(ctx);
        return { status: 200, json: { cancelled: true } };
      }
      current.polling = true;
      try {
        const state = await current.pair.claim();
        if (!state) return { status: 202, json: { waiting: true } };
        if (pending.get(ctx) === current) pending.delete(ctx);
        return { status: 200, json: state };
      } catch (e) {
        if (pending.get(ctx) === current && e instanceof MemberRequestError && e.status < 500) pending.delete(ctx);
        throw e;
      } finally { current.polling = false; }
    }
    if (path === '/logout' && method === 'POST') {
      if (!empty.safeParse(body).success) return bad('退出登录无需其他信息。');
      pending.delete(ctx);
      return { status: 200, json: await logoutMember() };
    }
    if (path === '/catalog' && method === 'POST') {
      if (!empty.safeParse(body).success) return bad('教材从当前孩子的配置读取。');
      const service = await memberSession(PACKAGE_VERSION);
      return { status: 200, json: await service.catalog(ctx.ws, ctx.now()) };
    }
    if (path === '/pull' && method === 'POST') {
      const input = selection.safeParse(body);
      if (!input.success) return bad('请选择目录中的一套内容。');
      const service = await memberSession(PACKAGE_VERSION);
      const { item, kept, differences } = await service.pull(ctx.ws, input.data.id);
      return { status: 200, json: { item, kept, differences } };
    }
    if ((path === '/textbooks' || path === '/textbooks/check') && method === 'POST') {
      if (!empty.safeParse(body).success) return bad('课本目录不接收家庭资料。');
      return { status: 200, json: await listMemberTextbooks(ctx.ws, ctx.now(), path === '/textbooks/check') };
    }
    if (['/textbooks/install', '/textbooks/preview', '/textbooks/compare'].includes(path) && method === 'POST') {
      const input = bookSelection.safeParse(body);
      if (!input.success) return bad('请选择目录中的一册基础分块。');
      if (path === '/textbooks/preview') return { status: 200, json: await previewMemberTextbook(input.data) };
      if (path === '/textbooks/compare') return { status: 200, json: await compareMemberTextbook(ctx.ws, input.data) };
      return { status: 200, json: await installMemberTextbook(ctx.ws, input.data, () => ctx.ws) };
    }
    if (path === '/textbooks/update' && method === 'POST') {
      const input = bookUpdate.safeParse(body);
      if (!input.success) return bad('请确认本次更新，选择要采用新版的冲突页。');
      return { status: 200, json: await updateMemberTextbook(ctx.ws, input.data, () => ctx.ws) };
    }
    if (path === '/textbooks/rollback' && method === 'POST') {
      const input = bookRollback.safeParse(body);
      if (!input.success) return bad('请选择要恢复的课本版本。');
      return { status: 200, json: await rollbackBasicZonePack(ctx.ws, input.data.source, input.data.token) };
    }
    if (['', '/login/start', '/login/poll', '/login/cancel', '/logout', '/catalog', '/pull',
      '/textbooks', '/textbooks/check', '/textbooks/install', '/textbooks/preview', '/textbooks/compare', '/textbooks/update', '/textbooks/rollback',
    ].includes(path)) return { status: 405, json: { error: 'method_not_allowed' } };
    return { status: 404, json: { error: 'not_found' } };
  } catch (e) {
    if (e instanceof ZoneMergeConflict) return { status: 409, json: { error: 'textbook_merge', message: e.message } };
    if (e instanceof ZoneInstallConflict) return { status: 409, json: { error: 'textbook_changed', message: e.message } };
    if (e instanceof MemberRequestError) return { status: e.status, json: { error: e.reason, message: e.message } };
    return { status: 400, json: { error: 'member', message: memberMessage(e) } };
  }
}
