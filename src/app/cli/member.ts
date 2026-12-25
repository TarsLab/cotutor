/** 会员命令的人读与 JSON 输出。与家长端共用登录状态、查目录、整套安装。 */
import { MemberId } from '../../schema/member.ts';
import { UsageError, loadWorkspace } from '../workspace.ts';
import { memberMessage, MemberRequestError, memberSession } from '../member/client.ts';
import { startMemberLogin, logoutMember, memberStatus } from '../member/auth.ts';
import { setTimeout as delay } from 'node:timers/promises';
import { openTarget } from './tray.ts';

async function login(label?: string, noBrowser = false) {
  const { link, check, claim } = await startMemberLogin(label);
  process.stderr.write('请在浏览器中登录，核对 ' + check + ' 后确认。链接两分钟内有效，取消请按 Ctrl+C。\n' + link + '\n');
  if (!noBrowser) openTarget(process.platform, link);
  for (;;) {
    const state = await claim();
    if (state) return state;
    await delay(2000);
  }
}

export async function memberCommand(args: string[], opts: { workspace?: string; json: boolean; force: boolean; version: string; label?: string; noBrowser?: boolean }): Promise<void> {
  const [sub, argument] = args;
  const output = (data: unknown, message: string) => process.stdout.write((opts.json ? JSON.stringify(data) : message) + '\n');
  try {
    if (sub === 'logout') {
      output(await logoutMember(), '这台电脑已退出，已装的内容仍可使用。');
      return;
    }
    if (sub === 'login' || sub === 'status') {
      const state = sub === 'login' ? await login(opts.label, opts.noBrowser) : await memberStatus();
      if (!state.loggedIn) output(state, '本机尚未登录。运行 cotutor member login 登录家庭会员。');
      else {
        const date = (value: string) => new Date(value).toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai', hourCycle: 'h23' });
        const membership = state.active ? '会员有效至 ' + date(state.coverageEnd) + '（北京时间）。' : '会员已到期，已装的内容仍可使用。';
        const session = state.sessionExpiresAt ? '\n本机登录有效至 ' + date(state.sessionExpiresAt) + '（北京时间）。'
          + (state.sessionMaxEnd && Date.parse(state.sessionExpiresAt) < Date.parse(state.sessionMaxEnd)
            ? '联网使用会员功能会自动延长登录，最迟 ' + date(state.sessionMaxEnd) + ' 需重新登录。' : '届时需重新登录。') : '';
        const books = state.books?.length ? '\n已开通讲解：' + state.books.join('、') + '。' : '';
        output(state, '「' + state.label + '」已登录，电脑名额 ' + state.slots + '/2。' + membership + books + session);
      }
      return;
    }
    const session = await memberSession(opts.version);
    const ws = loadWorkspace(opts.workspace);
    if (sub === 'list') {
      const { items } = await session.catalog(ws);
      output({ items }, items.map(i => i.title + '（' + i.id + '，第 ' + i.version + ' 版）').join('\n') || '当前教材还没有能下载的内容。');
      return;
    }
    const byTitle = async () => {
      const hits = (await session.catalog(ws)).items.filter(i => i.title === argument);
      if (hits.length !== 1) throw new Error(hits.length ? '有几套同名内容，请用目录里的编号下载。' : '目录中没有这一套。');
      return hits[0].id;
    };
    const isId = MemberId.safeParse(argument).success;
    let result;
    try { result = await session.pull(ws, isId ? argument : await byTitle(), opts.force); }
    catch (e) {
      if (!isId || !(e instanceof MemberRequestError) || e.status !== 404) throw e;
      result = await session.pull(ws, await byTitle(), opts.force);
    }
    const { item, kept, differences, backups } = result;
    const lines = ['已装好「' + item.title + '」第 ' + item.version + ' 版。', ...kept.flatMap(n => {
      const d = differences[n];
      return ['保留家长改过的文件 ' + n, ...(d.lines?.length ? d.lines : ['本机 ' + (d.local ?? '已删去') + '，上架版 ' + (d.incoming ?? '已删去')])];
    }), ...backups.map(n => '已备份 ' + n)];
    output({ id: item.id, version: item.version, kept, differences, backups }, lines.join('\n'));
  } catch (e) { throw new UsageError(memberMessage(e)); }
}
