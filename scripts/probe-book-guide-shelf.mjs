/** 在临时家庭比较 1 册与 20 册的本机讲稿读取。另 19 册使用独立 PDF 与已安装单元，模型与会员服务均无需联网。 */
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { syncBuiltinESMExports } from 'node:module';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createServer } from 'node:http';

const [pdf, packFile] = process.argv.slice(2);
if (!pdf || !packFile)
  throw new Error('用法：node scripts/probe-book-guide-shelf.mjs <人教数学二上.pdf> <讲稿成品.zones.json>');
const temp = mkdtempSync(join(tmpdir(), 'cotutor-guides-shelf-'));
process.env.HOME = temp;
const originalRead = fs.readFile,
  io = [];
fs.readFile = function (path, ...args) {
  if (typeof path === 'string' && /\/textbook-(?:zones|guides)\//.test(path)) io.push(path);
  return originalRead.call(fs, path, ...args);
};
syncBuiltinESMExports();
let server;
try {
  const { initWorkspace } = await import('../src/app/cli/init.ts');
  const { loadWorkspace } = await import('../src/app/workspace.ts');
  const { createHandler, createContext } = await import('../src/app/http/app.ts');
  const { bookIndex, pdfIdentity } = await import('../src/memory/textbook-pdf.ts');
  const { installZonePack } = await import('../src/memory/textbook-install.ts');
  const { jsonDigest } = await import('../src/memory/textbook-pack.ts');
  const { makePdf } = await import('../tests/_text-pdf.ts');
  const { root } = await initWorkspace({ slug: 'shelf', dir: join(temp, 'child') });
  const ws = loadWorkspace(root),
    name = '数学二年级上册-人教版.pdf';
  const cache = join(root, '.cotutor', 'textbooks');
  await fs.mkdir(ws.paths.textbooks, { recursive: true });
  await fs.copyFile(resolve(pdf), join(ws.paths.textbooks, name));
  const pack = await fs.readFile(resolve(packFile), 'utf8');
  await installZonePack(ws, pack);
  const index = await bookIndex(ws.paths.textbooks, cache, name);
  const lesson = index.lessons
    .filter((l) => l.pages[0] <= 81 && l.pages[1] >= 81)
    .sort((a, b) => a.pages[1] - a.pages[0] - (b.pages[1] - b.pages[0]))[0];
  assert.ok(lesson, '样本须含印刷第 76 页');
  server = createServer(createHandler(createContext(ws)));
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port;
  const lines = new URL('/api/kid/textbook/lines', base);
  for (const [k, v] of Object.entries({ b: name, p: lesson.pages.join('-'), l: lesson.title, summary: '1' }))
    lines.searchParams.set(k, v);
  const first = await (await fetch(lines)).json();
  assert.ok(first.followZones?.includes('76-1.3'));
  const question = new URL('/api/kid/textbook/guide', base);
  question.search = new URLSearchParams({ b: name, generation: first.generation, page: '81', id: '76-1.3' });
  async function measure(url) {
    const ms = [];
    let bytes, files;
    for (let i = 0; i < 21; i++) {
      io.length = 0;
      const start = performance.now();
      const res = await fetch(url);
      assert.equal(res.status, 200);
      bytes = (await res.arrayBuffer()).byteLength;
      const elapsed = performance.now() - start;
      files = new Set(io).size;
      if (i) ms.push(elapsed);
    }
    ms.sort((a, b) => a - b);
    return { bytes, files, medianMs: +ms[9].toFixed(2), p95Ms: +ms[18].toFixed(2) };
  }
  const single = { lines: await measure(lines), question: await measure(question) };
  for (let n = 2; n <= 20; n++) {
    const f = '数学扩展册-' + n + '.pdf',
      path = join(ws.paths.textbooks, f);
    await fs.writeFile(path, makePdf([['EDITION ' + n]]));
    const identity = await pdfIdentity(path),
      idx = await bookIndex(ws.paths.textbooks, cache, f);
    const content = {
      source: { sha256: identity.sha256, bytes: identity.bytes, pages: 1 },
      layout: 'math',
      extractor: idx.v,
      revision: 1,
      toc: [],
      lessons: [],
      pages: [
        {
          page: 1,
          name: '1',
          kind: '正文',
          printed: 1,
          base: jsonDigest(idx.pages[0]),
          zones: [
            {
              id: '1-1',
              kind: 'problem',
              label: '例题',
              box: [0, 0, 1000, 1000],
              explanation: { methods: [{ id: 'one', name: '观察', steps: [{ say: '观察这一行。' }] }] },
            },
          ],
        },
      ],
    };
    await installZonePack(ws, JSON.stringify({ v: 4, sha256: jsonDigest(content), content }));
  }
  const twenty = { lines: await measure(lines), question: await measure(question) };
  for (const endpoint of ['lines', 'question'])
    for (const k of ['bytes', 'files']) assert.equal(single[endpoint][k], twenty[endpoint][k]);
  console.log(JSON.stringify({ one: single, twenty }, null, 2));
} finally {
  if (server?.listening) await new Promise((r) => server.close(r));
  fs.readFile = originalRead;
  syncBuiltinESMExports();
  await fs.rm(temp, { recursive: true, force: true });
}
