/**
 * 家长「设置 → 会员内容」。浏览器只与当前孩子的服务通信。目录和下载要由家长主动发起。
 * GET    /api/parent/member             本机码的摘要、教材匹配依据、已装的套与实际孩子首页入口
 * PUT    /api/parent/member/activation  {code} 在本机激活或换码
 * DELETE /api/parent/member/activation  忘记家庭共用码
 * POST   /api/parent/member/catalog     {} 查询当前孩子可下载的套
 * POST   /api/parent/member/pull        {id} 安装或更新一套，保留家长的修改
 */
import { z } from 'zod';
import { MemberId } from '../../schema/member.ts';
import { kidHomeView } from '../../runtime/home/store.ts';
import { PACKAGE_VERSION } from '../cli/skeleton.ts';
import { activateMember, forgetMember, memberBooks, memberMessage, MemberRequestError, memberSession, memberStatus } from '../member/client.ts';
import { readMemberSources, recordedMemberParts } from '../member/install.ts';
import type { AppContext, RouteResult } from './app.ts';

const activation = z.strictObject({ code: z.string().trim().min(1).max(4096) });
const selection = z.strictObject({ id: MemberId });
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
      const [license, match, installed] = await Promise.all([
        memberStatus().catch(e => ({ active: false, problem: memberMessage(e) })),
        memberBooks(ctx.ws, ctx.now()), installedItems(ctx),
      ]);
      const kid = ctx.ws.config.kid;
      return { status: 200, json: { title: ctx.ws.config.title, child: kid.name?.trim() || kid.slug, license, match, installed } };
    }
    if (path === '/activation' && method === 'PUT') {
      const input = activation.safeParse(body);
      if (!input.success) return bad('请粘贴完整的激活码。');
      return { status: 200, json: await activateMember(input.data.code) };
    }
    if (path === '/activation' && method === 'DELETE') {
      if (body !== undefined && !empty.safeParse(body).success) return bad('忘记激活码无需其他信息。');
      await forgetMember();
      return { status: 200, json: { active: false } };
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
    if (['', '/activation', '/catalog', '/pull'].includes(path)) return { status: 405, json: { error: 'method_not_allowed' } };
    return { status: 404, json: { error: 'not_found' } };
  } catch (e) {
    if (e instanceof MemberRequestError) return { status: e.status, json: { error: e.reason, message: e.message } };
    return { status: 400, json: { error: 'member', message: memberMessage(e) } };
  }
}
