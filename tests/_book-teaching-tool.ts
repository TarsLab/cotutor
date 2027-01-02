/** 合成三问用来交叉检查制稿、签名、家庭取件与交卷，不依赖真书或私有讲稿。 */
import { compileGuideUnit, guideAnchor } from '../src/memory/textbook-guide-pack.ts';
import { jsonDigest } from '../src/memory/textbook-pack.ts';
import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { BookIndex, PackedPage, Workspace, ZonePage } from '../src/schema/index.ts';

const sha256 = 'a'.repeat(64), zone = '3-2', method = '试一试';
const page: PackedPage = {
  page: 7, printed: 3, name: '3', kind: '正文', base: 'b'.repeat(64),
  zones: [{ id: zone, kind: 'problem', box: [60, 50, 900, 490], label: '看图' }],
};
const content = { source: { sha256, bytes: 10, pages: 10 }, revision: 1, layout: 'math', extractor: 1, toc: [],
  lessons: [{ title: '图形', unit: null, no: '一', kind: 'lesson', from: 3, to: 3, pages: [7, 7] }], pages: [page] };
const base = JSON.stringify({ v: 4, sha256: jsonDigest(content), content });
const anchor = guideAnchor(page, page.zones[0]);
const hits = ['认一认', '拉一拉', '再试试'];
const ref = { id: 'unregistered-bars', api: 2, slot: 'frame', modes: ['guide', 'paper'], params: { span: 128 }, stateVersion: 1 };
const tools = hits.map((_, i) => ({ kind: 'instrument', ref: i === 1 ? ref : { ...ref, modes: ['guide'] } }));
export const judge = '({cells}) => ({verdict: cells.every(c => c.keys.includes(c.read)) ? "correct" : "retry"})';
const checker = { id: 'shape-check', sha256: createHash('sha256').update(judge).digest('hex'), bytes: Buffer.byteLength(judge) };
const cells = ['选项', '边数'];
const source = {
  zone, page: 7, anchor,
  activity: { layout: 'mathLesson', heading: '图形', badge: '2', printed: [], extra: true, pencil: 300,
    groups: [cells], fields: [[], [0, 1], []], keys: [['乙'], ['4']], sequence: [0, 1, 2],
    judges: [null, checker, null],
    parts: hits.map((prompt, i) => ({ prompt, tool: tools[i], lines: 1,
      sheet: { v: 1, params: {}, ...(i === 1 && { id: 'shape-input' }) }, blanks: i === 1 ? [
      { kind: 'choice', label: '选择图形', choices: ['甲', '乙'] }, { kind: 'digits', label: '边的条数' },
    ] : [] })),
  },
  feedback: { complete: '说说你的发现。', retry: '再试一次。' },
  prep: [{ method, goal: '观察变化', when: '犹豫', needs: '认识边', hint: '看看两边', stop: '能说出变化' }],
  teaching: { intent: '辨认形状', parts: hits.map(hit => ({
    hit, focus: '边的变化', facts: ['边长不变'], needs: '认识边', difficulty: '比较', misconception: '混淆', evidence: '说出变化',
    approaches: [{ method, name: '比较', when: '犹豫', check: '能说出来', hint: '试拉', stop: '让孩子接着说' }],
  })) },
  explanation: {
    targets: Object.fromEntries(hits.map((h, i) => [h, [[100, 100 + i * 100, 800, 190 + i * 100]]])),
    methods: [{ id: method, name: method, steps: hits.flatMap(hit => [
      { hit, say: hit, hintSteps: 1, partSteps: 2 }, { say: '比较前后的形状。' },
    ]) }],
    follow: { v: 1, entries: hits.map((hit, i) => ({ kind: 'lesson', hit, title: hit, frames: [
      { phase: 'ready', gesture: 'tap', caption: '先看', speech: '先看左边。', ms: 0 },
      { phase: i ? 'move' : 'ready', gesture: i ? 'drag' : 'tap', caption: '再看', speech: '看右边。', ms: 0 },
      { phase: 'fill', caption: '比较', speech: '说一说。', ms: 1500, demo: ['形状变化'] },
    ] })) },
  },
};
const entries = hits.map((hit, i) => ({
  kind: 'lesson', hit, picture: { kind: 'mathLesson', tool: structuredClone(tools[i]) },
  beats: [
    { step: 0, action: { gesture: 'tap', from: [215, 167] }, revealed: [] },
    { step: 1, action: i ? { gesture: 'drag', from: [100, 90], to: [180, 120] } : { gesture: 'tap', from: [585, 167] }, revealed: [] },
    { step: 2, revealed: i === 1 ? cells.map(c => '7.' + c) : [] },
  ],
}));
const stage = { v: 1, source: sha256, questions: [{ zone, anchor, entries }] };
const compile = (q = source, s = stage) => compileGuideUnit(base, [{ name: '题稿', text: JSON.stringify(q) }], [], JSON.stringify(s));
export { base, compile, entries, sha256, source, stage, zone };

/** 家庭接口和浏览器探针共用一张有选择、手写两格的模拟原页。 */
export async function installMathPractice(ws: Workspace, file: string, now: Date) {
  const { PDFDocument } = await import('@napi-rs/canvas');
  const { bookIndexOf, pages } = await import('./_book.ts');
  const { vaultZonesDir, writeZonePages } = await import('../src/memory/textbook-zones.ts');
  const { rememberBook } = await import('../src/runtime/journal/book-last.ts');
  const doc = new PDFDocument();
  for (const pg of pages) {
    const g = doc.beginPage(pg.w, pg.h);
    g.font = '20px sans-serif';
    g.fillText('图形', 100, 70);
    doc.endPage();
  }
  const pdf = doc.close(), sha = createHash('sha1').update(pdf).digest('hex').slice(0, 16);
  const index: BookIndex = { ...bookIndexOf(), sha, file, layout: 'math' };
  index.lessons = [{ ...index.lessons[0], title: '图形', from: 6, to: 6, pages: [7, 7] }];
  const cache = join(ws.root, '.cotutor', 'textbooks');
  await mkdir(ws.paths.textbooks, { recursive: true });
  await mkdir(cache, { recursive: true });
  await writeFile(join(ws.paths.textbooks, file), pdf);
  await writeFile(join(cache, sha + '.json'), JSON.stringify(index));
  const sheets = compile().content.pages as ZonePage[];
  await writeZonePages(vaultZonesDir(ws.paths.textbooks, sha), index, sheets, 'workbench');
  await rememberBook(ws, file, '图形', now);
  return { sheets, source: createHash('sha256').update(pdf).digest('hex') };
}
