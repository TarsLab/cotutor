/**
 * 二年级签名整册安装后直接向生产舞台发送课页。拦住第一题的真实响应，再用另一题演练失败恢复。
 * 等待中关窗、重开、切题都在同一课里操作，验证请求合并、迟到的答卷与已打开的画面互不干扰。
 */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { lessonStep } from '../src/board/lesson.ts';
import { updateLesson } from '../src/runtime/journal/lesson-store.ts';
import { SQUARES_SOURCE } from '../src/schema/book-squares.ts';

export async function checkPaperStage({ service, file, ws }, release, generation) {
  const upper = release.source === SQUARES_SOURCE;
  const [a, b] = upper ? ['27-1.1', '27-1.2'] : ['12-1.1', '12-1.2'];
  const n = release.units.flatMap(u => u.parts.questions).find(q => q.zone === a).page;
  const gridSession = { tutor: 'math-tutor', date: '2026-01-10', thread: '0930-1' };
  const { tutor, date, thread } = gridSession;
  const lesson = await updateLesson(ws, tutor, date, thread, l => lessonStep(l, { t: 'act', act: { k: '翻', page: {
    kind: 'book', id: file + '#' + n, src: file, title: '独立答卷', layout: 'math', pages: [n],
    cut: 0, pick: false, notebook: { source: release.source, tops: [0] },
  } } }));
  const { webkit } = createRequire(resolve(process.env.PLAYWRIGHT_CORE, 'package.json'))('playwright-core');
  const browser = await webkit.launch();
  const hold = Promise.withResolvers();
  try {
    const tab = await browser.newPage({ viewport: { width: 900, height: 1366 }, hasTouch: true,
      isMobile: true, serviceWorkers: 'block', reducedMotion: 'reduce' });
    tab.setDefaultTimeout(15000);
    const requests = [], tools = [], errors = [];
    tab.on('pageerror', e => errors.push(e.message));
    tab.on('request', r => {
      const { pathname, searchParams: q } = new URL(r.url());
      if (pathname === '/api/kid/textbook/tool' && q.get('mode') === 'answer') tools.push(q.get('id'));
    });
    await tab.route('**/api/kid/textbook/paper?*', async route => {
      const query = new URL(route.request().url()).searchParams, id = query.get('id');
      requests.push(Object.fromEntries(query));
      if (id === a) await hold.promise;
      // 一册模拟请求失败，另一册模拟拿到正文却与摘要不符。两次都必须允许重新开卷。
      if (id === b && requests.filter(r => r.id === b).length === 1)
        return route.fulfill(upper ? { status: 503 } : { json: { paper: { rows: [{}] } } });
      return route.continue();
    });
    await tab.addInitScript(() => addEventListener('message', e => {
      if (e.data?.source === 'cotutor-stage' && e.data.type === 'ready') window.stageReady = true;
    }));
    await tab.goto(service.base + '/stage/');
    await tab.waitForFunction(() => window.stageReady);
    const lines = tab.waitForResponse('**/api/kid/textbook/lines?*');
    await tab.evaluate(m => window.postMessage(m, location.origin), {
      source: 'cotutor-stage', type: 'lesson', id: 'lesson:probe', lesson, hand: 'right', gridSession,
    });
    const summary = await (await lines).json();
    assert.equal(summary.generation, generation);
    const pencil = id => tab.locator('.bk-page-pencil[data-zone="' + id + '"]');
    const busy = tab.locator('.bk-page-guide[aria-busy="true"]');
    const paper = id => tab.locator('.bk-lesson-paper[data-zone="' + id + '"]');
    const ready = id => paper(id).locator('[data-sheet-ready="true"]').first().waitFor();
    const close = async item => {
      await item.locator('.bk-page-close').tap();
      await item.waitFor({ state: 'detached' });
    };
    const requested = id => tab.waitForRequest(r => r.url().includes('/textbook/paper?') &&
      new URL(r.url()).searchParams.get('id') === id);
    await pencil(a).waitFor();
    for (const id of [a, b]) assert.equal(summary.activities[id].paper, undefined);
    assert.deepEqual(requests, []);
    assert.deepEqual(tools, []);
    await Promise.all([requested(a), pencil(a).tap()]);
    await close(busy);
    await pencil(a).tap();
    await close(busy);
    await Promise.all([requested(b), pencil(b).tap()]);
    await busy.waitFor({ state: 'detached' });
    assert.deepEqual(tools, []);
    await pencil(b).tap();
    await ready(b);
    const late = tab.waitForResponse(r => r.url().includes('/textbook/paper?') &&
      new URL(r.url()).searchParams.get('id') === a);
    hold.resolve();
    assert.equal((await late).status(), 200);
    await ready(b);
    assert.equal(await paper(a).count(), 0);
    await close(paper(b));
    await pencil(a).tap();
    await ready(a);
    await close(paper(a));
    await pencil(b).tap();
    await ready(b);
    assert.deepEqual(requests, [a, b, b].map(id => ({ b: file, generation, page: String(n), id, key: summary.activities[id].paperKey })));
    assert.deepEqual([...new Set(tools)], [b, a]);
    assert.deepEqual(errors, []);
    console.log('WebKit 断网开卷、同题去重、切题、迟到响应、失败后重试和再开通过', a, b);
  } finally {
    hold.resolve();
    await browser.close();
  }
}
