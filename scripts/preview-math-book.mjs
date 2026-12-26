/**
 * 本机整册试课。node scripts/preview-math-book.mjs <原件.pdf> <带音试课文件.zones.json> [印刷页] [--check]
 * 只向临时试用副本导入，不开放家庭 HTTP 大文件上传。离线重启后给出本机地址，退出清空本次试课。
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { probeDir } from './_guard.mjs';
import { pageService } from './_page-service.mjs';
import { loadWorkspace } from '../src/app/workspace.ts';
import { bookLesson } from '../src/board/lesson-fit.ts';
import { bookCut, bookSheets } from '../src/chalk/index.ts';
import { generationId } from '../src/memory/textbook-disk.ts';
import { installZonePack } from '../src/memory/textbook-install.ts';
import { bookIndex } from '../src/memory/textbook-pdf.ts';
import { rememberBook } from '../src/runtime/journal/book-last.ts';
import { mathSource } from '../src/schema/book-squares.ts';

const { positionals, values } = parseArgs({ allowPositionals: true, options: { check: { type: 'boolean' } } });
const [pdf, path, n = '1'] = positionals;
assert.ok(pdf && path && positionals.length <= 3 && /^[1-9]\d{0,2}$/.test(n), '需要课本 PDF、试课文件和可选的印刷页');
const file = basename(pdf);
const service = await pageService(probeDir('cotutor-preview-math-'), {
  mathTextbook: resolve(pdf), textbookPreset: false, sandbox: true, offlineOnly: true, practiceOnly: true,
});
try {
  const ws = loadWorkspace(service.workspace);
  assert.ok(ws.sandbox, '仅允许在试用副本中操作');
  const installed = await installZonePack(ws, readFileSync(path, 'utf8'));
  const index = await bookIndex(ws.paths.textbooks, join(ws.root, '.cotutor', 'textbooks'), file, 'installed');
  assert.ok(index && mathSource(index.sha256) && generationId(index) && installed.guideAudio?.clips, '请用本册带音的整册试课文件');
  const unit = index.lessons.find(l => !l.parent && l.from <= +n && l.to >= +n);
  assert.ok(unit, '课本没有这一印刷页');
  const lesson = bookLesson(index, unit);
  const sheets = bookSheets(lesson.pages, undefined, bookCut(index.pages));
  const y = sheets.find(s => s.n === unit.pages[0] + (+n - unit.from)).top;
  await rememberBook(ws, file, unit.title, new Date(), [0, y, 1000, y + 700]);
  await service.restartOffline();
  const home = await fetch(service.base + '/api/kid/home');
  assert.equal(home.status, 200);
  assert.equal((await home.json()).ready, false, '试课不能申请通话');
  assert.equal(service.offlineFetches, 0);
  console.log(file, '已加载', installed.pages, '页。普通样音', installed.guideAudio.clips, '份，脚本样音随题。');
  console.log('本机试课从', unit.title, '第', n, '页开始。进入数学老师的课本，可从目录切换单元。');
  if (!values.check) {
    console.log('打开', service.base, '。试课使用模拟老师，关闭终端后本次作答清空。');
    await new Promise(resolve => process.once('SIGINT', resolve));
  }
} finally { await service.close(); }
