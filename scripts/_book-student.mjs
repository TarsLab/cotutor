/** 课本探针的独立回答。每次另开临时目录和空会话，模拟孩子只收他能看到的讲词和画面，不接老师的历史、工具、档案或评分。 */
import assert from 'node:assert/strict';
import { readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { createBrain, FACTORY_API_RUNTIMES } from '../src/brain/index.ts';
import { compatibleLine } from '../src/shared/qianwen.ts';
import { probeDir } from './_guard.mjs';

export async function askStudent(systemBody, prompt, images = []) {
  if (!process.argv.includes('--live-brain')) throw new Error('模拟作答需要显式指定 --live-brain');
  const config = { runtimes: { default: 'api', ...FACTORY_API_RUNTIMES } };
  const root = probeDir('cotutor-book-transfer-');
  const brain = createBrain({ workspace: () => ({ root, config }), line: model => compatibleLine(model) });
  try {
    const req = { agent: 'simulation', prompt, images, systemBody, session: null, tools: 'off', readDirs: [] };
    const plan = brain.plan(req);
    assert.ok(!plan.resume);
    const id = 'student';
    const files = { history: join(root, id + '.jsonl'), log: join(root, id + '.log'), err: join(root, id + '.err') };
    const run = brain.start(req, plan, { tutor: req.agent, files, stall: { ms: 90000 } },
      { onStart() {}, onTool() {}, onText() {}, onExit() {} });
    const { transcript: { final }, tools, warnings } = await run.done;
    if (images.length) assert.deepEqual(warnings, [], '模拟作答需要完整画面');
    assert.ok(final.ok && final.text && !tools.length, id + ' 没有取得独立回答');
    const model = JSON.parse(readFileSync(files.history, 'utf8').trim()).model;
    assert.ok(model && model !== 'fake-stream');
    return { model, systemBody, prompt, speech: final.text.trim() };
  } finally { rmSync(root, { recursive: true, force: true }); }
}
