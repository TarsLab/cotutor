/** 家长主动调用的会员命令。仅目录和下载清单使用 Bearer，取对象存储的文件另发请求。 */
import { homedir } from 'node:os';
import { join } from 'node:path';
import { rm } from 'node:fs/promises';
import { MEMBER_LOCAL_URL, MEMBER_PUBLIC_KEYS, MemberActivationSchema, MemberCatalogSchema, MemberDownloadSchema, MemberErrorSchema, MemberId, memberBook, memberCompatible } from '../../schema/member.ts';
import { EDITIONS } from '../../schema/editions.ts';
import type { Workspace } from '../../schema/workspace.ts';
import { listBooks, bookHalf } from '../../memory/textbook-pdf.ts';
import { scanVault } from '../../memory/vault.ts';
import { pickNotes } from '../../memory/vault-notes.ts';
import { gradeOfSemester } from '../../memory/grade.ts';
import { localDate } from '../../shared/time.ts';
import { loadWorkspace, UsageError } from '../workspace.ts';
import { verifyMemberCode, memberDay } from './code.ts';
import { readOptional, writeJson } from './files.ts';
import { installMemberItem } from './install.ts';

export const localMemberHost = (url: URL): boolean => ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname);
export function memberHttpUrl(value: string): URL {
  const url = new URL(value);
  if (url.username || url.password || !(url.protocol === 'https:' || (url.protocol === 'http:' && localMemberHost(url)))) throw new Error('会员服务和下载地址需要 HTTPS，本机可用 HTTP。');
  return url;
}
async function publicKeys(): Promise<Readonly<Record<string, string>>> {
  const file = process.env.COTUTOR_MEMBER_TEST_KEYS;
  if (!file) return MEMBER_PUBLIC_KEYS;
  if (!process.env.COTUTOR_MEMBER_URL || !localMemberHost(memberHttpUrl(process.env.COTUTOR_MEMBER_URL))) throw new Error('测试公钥只能配合显式指定的本机会员服务。');
  const keys = await readOptional(file);
  if (!keys || typeof keys !== 'object' || Array.isArray(keys) || !Object.values(keys).every(v => typeof v === 'string' && v.startsWith('-----BEGIN PUBLIC KEY-----'))) throw new Error('本机测试公钥表读不出来。');
  return keys as Record<string, string>;
}

async function catalogParams(ws: Workspace, version: string): Promise<URLSearchParams> {
  const names = await listBooks(ws.paths.textbooks, null);
  const books = names.map(memberBook).filter(b => b !== null);
  const params = new URLSearchParams({ cotutor: version });
  if (books.length) params.set('books', [...new Set(books.map(b => b.name))].join(','));
  if (new Set(books.map(b => b.subject)).size < Object.keys(EDITIONS).length) {
    const vault = await scanVault(ws);
    const now = new Date();
    const semester = pickNotes(vault.notes, vault.files, { date: localDate(now) }).semester;
    const grade = gradeOfSemester(semester);
    if (grade) {
      params.set('grade', String(grade));
      params.set('term', semester?.endsWith('下') ? '下' : semester?.endsWith('上') ? '上' : bookHalf(now)[0]);
    }
  }
  return params;
}

export async function memberCommand(args: string[], opts: { workspace?: string; json: boolean; force: boolean; version: string }): Promise<void> {
  const [sub, argument] = args;
  const output = (data: unknown, message: string) => process.stdout.write((opts.json ? JSON.stringify(data) : message) + '\n');
  const file = join(homedir(), '.config', 'cotutor', 'member.json');
  try {
    if (sub === 'forget') {
      await rm(file, { force: true });
      output({ ok: true }, '本机已忘记激活码。');
      return;
    }
    const saved = sub === 'activate' ? { code: argument } : await readOptional(file);
    if (saved === undefined && sub === 'status') { output({ active: false }, '本机还没有激活码。'); return; }
    if (saved === undefined) throw new Error('请先用 cotutor member activate 激活。');
    const activation = MemberActivationSchema.safeParse(saved);
    if (!activation.success) throw new Error('激活码记录读不出来，请重新激活。');
    const { code } = activation.data;
    const keys = await publicKeys();
    const verify = () => verifyMemberCode(code, keys);
    const p = sub === 'status' ? verifyMemberCode(code, keys, new Date(), false) : verify();
    if (sub === 'activate' || sub === 'status') {
      if (sub === 'activate') await writeJson(file, { code, activatedAt: new Date().toISOString() });
      output({ active: memberDay() <= p.exp, tail: p.id.slice(-4), tier: p.tier, exp: p.exp }, `编号尾号 ${p.id.slice(-4)}，等级 ${p.tier}，会员有效期到 ${p.exp}。`);
      return;
    }
    const ws = loadWorkspace(opts.workspace);
    const base = memberHttpUrl(process.env.COTUTOR_MEMBER_URL || MEMBER_LOCAL_URL);
    async function request(path: string, body?: unknown) {
      verify();
      const res = await fetch(new URL(path, base), { method: body ? 'POST' : 'GET', redirect: 'error', signal: AbortSignal.timeout(30_000),
        headers: { Authorization: 'Bearer ' + code, ...(body ? { 'Content-Type': 'application/json' } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
      const reply: unknown = await res.json();
      if (!res.ok) {
        const err = MemberErrorSchema.safeParse(reply);
        throw Object.assign(new Error(err.success ? err.data.message : '会员服务暂时没有返回结果。'), { status: res.status });
      }
      return reply;
    }
    const catalog = async () => MemberCatalogSchema.parse(await request('/v1/catalog?' + await catalogParams(ws, opts.version))).items;
    if (sub === 'list') {
      const items = await catalog();
      output({ items }, items.map(i => i.title + '（' + i.id + '，第 ' + i.version + ' 版）').join('\n') || '当前教材还没有能下载的内容。');
      return;
    }
    const byTitle = async () => {
      const hits = (await catalog()).filter(i => i.title === argument);
      if (hits.length !== 1) throw new Error(hits.length ? '有几套同名内容，请用目录里的编号下载。' : '目录中没有这一套。');
      return hits[0].id;
    };
    const download = async (id: string) => MemberDownloadSchema.parse(await request('/v1/items/' + id + '/download', { cotutor: opts.version }));
    const looksLikeId = MemberId.safeParse(argument).success;
    let id = looksLikeId ? argument : await byTitle();
    let manifest;
    try { manifest = await download(id); }
    catch (e) {
      if (!looksLikeId || (e as { status?: number }).status !== 404) throw e;
      id = await byTitle();
      manifest = await download(id);
    }
    if (!memberCompatible(opts.version, manifest.item.minCotutor)) throw new Error('这一套需要 cotutor ' + manifest.item.minCotutor + '。');
    if (manifest.item.id !== id) throw new Error('下载清单与请求的编号不符。');
    const result = await installMemberItem(ws, manifest, opts.force, async url => {
      verify();
      return fetch(memberHttpUrl(url), { redirect: 'error', signal: AbortSignal.timeout(300_000) });
    });
    const lines = ['已装好「' + manifest.item.title + '」第 ' + manifest.item.version + ' 版。', ...result.kept.flatMap(n => {
      const d = result.differences[n];
      return ['保留家长改过的文件 ' + n, ...(d.lines?.length ? d.lines : ['本机 ' + (d.local ?? '已删去') + '，上架版 ' + (d.incoming ?? '已删去')])];
    }), ...result.backups.map(n => '已备份 ' + n)];
    output({ id, version: manifest.item.version, ...result }, lines.join('\n'));
  } catch (e) {
    throw new UsageError(e instanceof Error && e.name !== 'ZodError' ? e.message : '会员服务的清单或本机的来源记录格式不对。');
  }
}
