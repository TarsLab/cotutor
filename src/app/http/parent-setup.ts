/**
 * 家长端首次自学引导、备份和诊断。年级、课本和孩子端分开确认，百炼与平板语音放在可选的 AI 老师设置里。
 *
 *   GET  /api/parent/setup          {steps: [{id, done, required, title, detail, commands?, grades?}]}
 *   POST /api/parent/setup/grade    {grade: 1-6}:档案没写学期时,按年级算出 school_start 写进档案
 *   GET  /api/parent/report         {text}:诊断信息(cli/report.ts,已抹掉名字和 key,给人先看再发)
 *   GET  /api/parent/backups        {dir, list: [...], commands}(给家长抄的命令,Windows 上带 .cmd)
 *   POST /api/parent/backups        现在备份一份
 *
 * 年级和机器设置取 doctor 的结果。课本按孩子首页能点开的封面算，寒假可先放下册，其他科不用等。
 */
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { schoolStartFor, setSchoolStart } from '../../memory/vault-notes.ts';
import { scanVault } from '../../memory/vault.ts';
import { readDevices } from '../../runtime/journal/kid-log.ts';
import { cliLine } from '../../shared/upgrade.ts';
import { redactHome } from '../workspace.ts';
import { BUILD } from '../build.ts';
import { backupsOf, listBackups, makeBackup } from '../cli/backup.ts';
import { doctorWorkspace } from '../cli/doctor.ts';
import { bookNeeds, inboxNames } from '../cli/textbook-inbox.ts';
import { buildReport } from '../cli/report.ts';
import type { AppContext, RouteResult } from './app.ts';

export interface SetupStep {
  id: string;
  done: boolean;
  /** 首次用课本自学的步骤。其余是可选功能或建议。 */
  required: boolean;
  title: string;
  detail: string;
  /** 要在这台电脑的终端里跑的 */
  commands?: string[];
  /** 这一步直接在页面上选年级 */
  grades?: boolean;
  link?: { href: string; text: string };
}

async function bookStep(ctx: AppContext, now: Date): Promise<SetupStep> {
  const needs = await bookNeeds(ctx.ws, now);
  const step = (done: boolean, title: string, detail: string, text?: string): SetupStep => ({
    id: 'book', required: true, done, title, detail, ...(text ? { link: { href: '/parent/books', text } } : {}),
  });
  const shown = needs.find(t => t.onHome && t.choices.length)?.choices[0];
  if (shown) return step(true, '《' + shown.file.replace(/\.pdf$/i, '') + '》已在孩子首页', '点封面就能翻书。');
  if (needs.some(t => t.onHome && t.all.length))
    return step(false, '选一本放到孩子首页', '已经有课本了。在课本页点「在学这本」或打开「首页摆出来」。', '去选课本');
  if (needs.some(t => t.all.length))
    return step(false, '打开课本入口', '课本已经放好了。请在下方选中对应的老师，打开「在孩子的首页上」和课本开关。');
  if ((await inboxNames(ctx.ws)).length)
    return step(false, '确认课本版本', '上传的 PDF 还在「待整理」。请到课本页核对版本，放好后再给孩子打开。', '查看待整理');
  return step(false, '放一本课本', '请准备孩子使用的课本 PDF。寒假想预习，可以先放下册。', '去放课本');
}

export async function setupSteps(ctx: AppContext): Promise<SetupStep[]> {
  const now = ctx.now();
  const [doc, book, devices] = await Promise.all([
    doctorWorkspace(ctx.ws.root, { probeEnv: true, firewall: false, now }), bookStep(ctx, now), readDevices(ctx.ws),
  ]);
  const by = (name: string) => doc.checks.find((c) => c.name === name);
  const https = Boolean(ctx.listen?.().https);
  const certOnDisk = by('https')?.ok === true;
  const profile = by('vault.profile');
  const steps: SetupStep[] = [
    {
      id: 'semester', done: !!profile?.ok, required: true, title: '选择孩子现在的年级',
      detail: '按学期选课本，换学期时会自动换册。', grades: !profile?.ok,
    },
    book,
    {
      id: 'tablet', done: Object.keys(devices).length > 0, required: true, title: '打开孩子端',
      detail: https ? '平板和电脑连同一个家庭 Wi-Fi，用平板相机扫孩子码。'
        : '只在可信的家庭网络使用 HTTP。在家庭电脑上完成设置，平板只扫孩子码。',
      link: { href: '#kidqr', text: '查看二维码' },
    },
    { id: 'bailian', done: ctx.bailian.status().ready, required: false, title: '开启 AI 老师', detail: '老师对话、识图和合成新语音需要百炼。' },
    {
      id: 'https', done: https, required: false, title: '在平板上和老师说话',
      detail: '平板语音通话需要 HTTPS。' + (certOnDisk ? '电脑上已有证书，请重启服务。' : '请在家庭电脑上签证书并重启服务。') + '再按说明让平板信任根证书。',
      link: { href: 'https://github.com/TarsLab/cotutor/blob/main/docs/iPad与iPhone.md', text: '一步步的说明' },
      commands: (certOnDisk ? ['cotutor service restart'] : ['cotutor cert', 'cotutor service restart']).map((c) => cliLine(c)),
    },
  ];
  const access = by('server.access');
  if (https && access) steps.push({
    id: 'pin', done: access.ok, required: false, title: '给家长端设个密码',
    detail: '给家长端和工作台上锁，防止同一网络的其他人查看家庭记录。',
    commands: [cliLine('cotutor pin')],
  });
  const sleep = by('mac.sleep') ?? by('windows.sleep');
  if (sleep) steps.push({ id: 'sleep', done: sleep.ok, required: false, title: '别让这台电脑睡着', detail: sleep.ok ? sleep.detail : sleep.fix ?? sleep.detail });
  return steps;
}

export async function parentSetupRoute(method: string, p: string, ctx: AppContext, body: unknown): Promise<RouteResult | null> {
  if (p === '/api/parent/setup') {
    if (method !== 'GET') return { status: 405, json: { error: 'method_not_allowed' } };
    return { status: 200, json: { steps: await setupSteps(ctx) } };
  }
  if (p === '/api/parent/setup/grade') {
    if (method !== 'POST') return { status: 405, json: { error: 'method_not_allowed' } };
    const grade = typeof body === 'object' && body !== null ? (body as { grade?: unknown }).grade : undefined;
    if (typeof grade !== 'number' || !Number.isInteger(grade) || grade < 1 || grade > 6) return { status: 400, json: { error: 'bad_request', message: '年级要 1 到 6' } };
    const found = (await scanVault(ctx.ws)).notes.find((n) => n.props.cotutor === 'profile');
    if (!found) return { status: 409, json: { error: 'no_profile', message: '还没有档案:在终端里跑 cotutor init 补一篇' } };
    if (found.props.school_start?.trim() || found.props.semester?.trim()) return { status: 409, json: { error: 'already_set', message: '档案里已经写了学期,要改就直接改档案' } };
    const file = join(ctx.ws.paths.vault, found.path);
    await writeFile(file, setSchoolStart(await readFile(file, 'utf8'), schoolStartFor(grade, ctx.now())));
    return { status: 200, json: { ok: true } };
  }
  if (p === '/api/parent/report') {
    if (method !== 'GET') return { status: 405, json: { error: 'method_not_allowed' } };
    const t = ctx.bailian.trouble();
    const text = await buildReport(ctx.ws, {
      now: ctx.now(),
      health: { version: BUILD.version, started: BUILD.started, mode: process.env.COTUTOR_SERVICE ? 'service' : 'foreground', scheme: ctx.listen?.().https ? 'https' : 'http', bailianTrouble: t, configError: ctx.configError },
    });
    return { status: 200, json: { text } };
  }
  if (p === '/api/parent/backups') {
    const target = { root: ctx.ws.root, vault: ctx.ws.paths.vault };
    if (method === 'POST') {
      try {
        const b = await makeBackup(target, { why: 'manual', version: BUILD.version, now: ctx.now() });
        return { status: 200, json: { ok: true, backup: b } };
      } catch (err) {
        return { status: 500, json: { error: 'backup_failed', message: err instanceof Error ? err.message : String(err) } };
      }
    }
    if (method !== 'GET') return { status: 405, json: { error: 'method_not_allowed' } };
    return { status: 200, json: { dir: redactHome(backupsOf(ctx.ws.root)), list: await listBackups(ctx.ws.root), commands: { list: cliLine('cotutor backup list'), restore: cliLine('cotutor backup restore <名字> --yes') } } };
  }
  return null;
}
