/** 英语点读接口和孩子端探针共用的一页课本。不同修订沿用同一 PDF，只改第二句和插图的念法，供旧课页重听。 */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { PDFDocument } from '@napi-rs/canvas';
import { jsonDigest, linePermille, pdfIdentity } from '../src/lib/textbook.ts';
import { indexBookFile } from '../src/memory/textbook-pdf.ts';
import { installZonePack } from '../src/memory/textbook-install.ts';
import { bookLessonKey, type Workspace, type ZonePack } from '../src/schema/index.ts';

export async function installEnglishBook(ws: Workspace, revision = 1) {
  const file = '英语-课堂探险.pdf', title = 'Unit 2 In class!', path = join(ws.paths.textbooks, file);
  const printed = ['Listen.', 'Three tables.', 'Two pens.'];
  if (!existsSync(path)) {
    const doc = new PDFDocument(), page = doc.beginPage(1000, 1000);
    page.font = '36px sans-serif';
    printed.forEach((text, i) => page.fillText(text, 350, 200 + i * 100));
    page.fillStyle = '#d2e4fa';
    page.fillRect(700, 210, 130, 140);
    doc.endPage();
    mkdirSync(ws.paths.textbooks, { recursive: true });
    writeFileSync(path, doc.close());
  }
  const { sha256, bytes } = await pdfIdentity(path);
  const index = await indexBookFile(path, join(ws.root, '.cotutor', 'textbooks'), file);
  const page = index.pages[0], rows = page.lines.map(l => linePermille(page, l));
  const sents = [...printed];
  if (revision > 1) sents[1] = 'Five chairs.';
  const content: ZonePack['content'] = {
    source: { sha256, bytes, pages: 1 }, extractor: index.v, revision, layout: 'english', toc: [],
    lessons: [{ title, from: 1, to: 1, pages: [1, 1], unit: null, no: null, kind: 'lesson' }],
    pages: [{ page: 1, printed: 1, name: '1', kind: '正文', base: jsonDigest(page),
      zones: [{ id: '1-1', kind: 'problem', label: '第 1 题', box: [300, 130, 900, 450], rows: [], children: [
        ...sents.map((say, i) => ({ id: '1-1.' + (i + 1), kind: 'sub' as const, label: '第 ' + (i + 1) + ' 句', box: rows[i], rows: [rows[i]], say })),
        { id: '1-1.4', kind: 'figure', label: '插图', box: [700, 210, 830, 350], rows: [], say: revision > 1 ? 'desk' : 'teacher' },
      ] }],
    }],
  };
  await installZonePack(ws, JSON.stringify({ v: 4, content, sha256: jsonDigest(content) }));
  return { file, title, sents, rows, e: bookLessonKey(content.lessons[0]), p: '1-1' };
}
