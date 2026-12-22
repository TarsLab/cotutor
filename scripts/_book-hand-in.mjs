/**
 * 数学答卷共用的交卷探针。临时家庭仍走正式批改和点读接口，只有识图与配音用替身。
 * 在答卷上核对收到的那一句、实际开始播放的音频和迟于讲评出现的勋章。
 */
import assert from 'node:assert/strict';

export const played = paper => paper.evaluate(() => window.lessonStarts);

// 孩子补单位或写两位数时，收起老师的话不能让下一笔和上一笔错开。
export async function keepWritingBox(surface, action) {
  const before = await surface.boundingBox();
  const result = await action();
  const after = await surface.boundingBox();
  assert.ok(before && after && Object.keys(before).every(k => Math.abs(before[k] - after[k]) < 1),
    '继续写时书写区位置和尺寸稳定 ' + JSON.stringify({ before, after }));
  return result;
}

export async function handIn(page, paper, question) {
  const before = await played(paper);
  // 本机替身可能很快。记录界面经过的状态，避免按固定时间截屏猜测是否出现过。
  await paper.evaluate(root => {
    const check = () => {
      const state = root.querySelector('.bk-paper-feedback')?.dataset.state;
      if (state === 'checking') window.paperCheck = true;
      if (state === 'complete' && root.querySelector('.bk-paper-number[data-medal="false"]')) window.paperBeforeMedal = true;
    };
    window.paperCheck = window.paperBeforeMedal = false;
    window.paperObserver = new MutationObserver(check);
    window.paperObserver.observe(root, { childList: true, attributes: true, subtree: true });
  });
  const [response, audio] = await Promise.all([
    page.waitForResponse(async r => r.url().includes('/grid-grade?') && r.request().method() === 'POST' &&
      (!r.ok() || (await r.json()).verdict !== 'pending'), { timeout: 10500 }),
    page.waitForResponse(r => r.url().includes('/grid-voice?') && new URL(r.url()).searchParams.has('feedback'), { timeout: 12000 }),
    paper.locator('.bk-page-submit').tap(),
  ]);
  assert.equal(response.status(), 200);
  const grade = await response.json();
  const query = new URL(audio.url()).searchParams;
  assert.equal(query.get('tutor'), 'math-tutor');
  assert.ok(grade.feedback?.voice && grade.feedback.text);
  assert.equal(query.get('feedback'), grade.feedback.voice);
  assert.equal(audio.status(), 200);
  const state = grade.verdict === 'correct' ? grade.medal ? 'complete' : 'partial'
    : ['unclear', 'unavailable'].includes(grade.verdict) ? grade.verdict : 'retry';
  const feedback = paper.locator('.bk-paper-feedback[data-state="' + state + '"]');
  await feedback.waitFor({ timeout: 4500 });
  assert.equal(await feedback.textContent(), grade.feedback.text);
  const face = process.argv.includes('--ink-http') ? '.paper-face' : '#cv-hold';
  await page.locator('#stage.paper-feedback ' + face).waitFor({ timeout: 4500 }).catch(async error => {
    const details = await page.locator('#stage').evaluate(stage => ({
      body: document.body.className, stage: stage.className,
      faces: [...stage.querySelectorAll('.paper-face, #cv-hold')].map(el => [el.className, getComputedStyle(el).display]),
    }));
    throw new Error('讲评缺少老师头像 ' + JSON.stringify(details), { cause: error });
  });
  assert.equal(await page.locator('#stage .paper-face:visible, #stage #cv-hold:visible').count(), 1, '讲评时只显示一个老师头像');
  const notes = question.teacher?.feedback;
  if (notes && (grade.medal || grade.verdict === 'retry')) {
    assert.equal(grade.feedback.text, grade.medal ? notes.complete : notes.retry, question.id + ' 读本题的讲评');
  }
  await page.waitForFunction(n => document.querySelector('#st-frame').contentWindow.lessonStarts > n, before, { timeout: 4500 });
  const stages = await paper.evaluate(() => {
    window.paperObserver.disconnect();
    return { checking: window.paperCheck, beforeMedal: window.paperBeforeMedal };
  });
  assert.ok(stages.checking, '先显示老师正在看');
  if (grade.medal) {
    assert.ok(stages.beforeMedal, '先回应，再颁章');
    await paper.locator('.bk-paper-number[data-medal=true]').waitFor({ timeout: 5000 });
    assert.equal(await paper.locator('.bk-page-submit, .bk-lesson-next, .bk-paper-edit').count(), 0);
  }
  return response;
}
