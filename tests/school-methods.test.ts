/** 在相同课名、不同版本或页码的书里核对学校进度，老师只收到该版本已经教到的教材方法。 */
import assert from 'node:assert/strict';
import methods from '../assets/教材讲法.json' with { type: 'json' };
import { schoolTeaching } from '../src/memory/textbook-methods.ts';
import { bookLessonKey } from '../src/schema/textbook.ts';
import { bookIndexOf } from './_book.ts';

const base = bookIndexOf();
for (const method of methods) {
  const pages = [-1, 0, 1].map(i => ({ ...base.pages[0], n: method.page + i, printed: method.printed + i }));
  const lesson = { ...base.lessons[0], title: '本课', pages: [pages[0].n, pages[2].n] as [number, number] };
  const index = { ...base, sha256: method.source, pages, lessons: [lesson] };
  const entry = bookLessonKey(lesson);
  const mark = { entry, page: method.page };
  assert.deepEqual(schoolTeaching(index, null).guides, []);
  assert.ok(!schoolTeaching(index, { entry, page: method.page - 1 }).guides.includes(method.guide));
  assert.ok(schoolTeaching(index, mark).guides.includes(method.guide));
  assert.deepEqual(schoolTeaching({ ...index, sha256: '0'.repeat(64) }, mark).guides, []);
  const differentPages = pages.map(p => ({ ...p, printed: p.printed + 5 }));
  assert.deepEqual(schoolTeaching({ ...index, pages: differentPages }, mark).guides, []);
}
console.log('学校标记、教材版本和已学页范围选材通过');
