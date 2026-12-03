/** 会员命令的人读与 JSON 输出。与家长端共用本机验码、查目录、整套安装。 */
import { MemberId } from '../../schema/member.ts';
import { UsageError, loadWorkspace } from '../workspace.ts';
import { activateMember, forgetMember, memberMessage, MemberRequestError, memberSession, memberStatus } from '../member/client.ts';

export async function memberCommand(args: string[], opts: { workspace?: string; json: boolean; force: boolean; version: string }): Promise<void> {
  const [sub, argument] = args;
  const output = (data: unknown, message: string) => process.stdout.write((opts.json ? JSON.stringify(data) : message) + '\n');
  try {
    if (sub === 'forget') {
      await forgetMember();
      output({ ok: true }, '本机已忘记激活码。');
      return;
    }
    if (sub === 'activate' || sub === 'status') {
      const state = sub === 'activate' ? await activateMember(argument) : await memberStatus();
      output(state, 'exp' in state ? '编号尾号 ' + state.tail + '，等级 ' + state.tier + '，会员有效期到 ' + state.exp + '。' : '本机还没有激活码。');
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
